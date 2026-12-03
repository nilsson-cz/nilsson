import 'server-only'

// lib/duvera/fotky.ts
// Fotky zaměstnanců ve výběru „Komu se svěřit" (TRD T8, migrace 190).
// Bucket duvera-foto je PRIVÁTNÍ; ven jdou jen krátkodobé podepsané URL.
// Na veřejný formulář jen u lidí s platným souhlasem staff_media
// (foto zaměstnance na web, lib/staff-consents).

import { randomUUID } from 'node:crypto'
import { dnesPraha, type Admin } from './data'

const BUCKET = 'duvera-foto'
const TTL_S = 3600
export const MAX_FOTO_B = 900 * 1024 // klient zmenšuje na 400×400 JPEG (~50 kB); limit server actions je 1 MB
export const TYPY_FOTO: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** { staff_id: klíč } z nastavení; neplatné hodnoty zahodí. */
export async function mapaFotek(admin: Admin): Promise<Record<string, string>> {
  const { data } = await admin.from('duvera_nastaveni').select('fotky').maybeSingle()
  const raw = data?.fotky
  const out: Record<string, string> = {}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && v) out[k] = v
  }
  return out
}

/** Kdo z `ids` má platný souhlas staff_media (poslední rozhodnutí = granted). */
export async function souhlasFoto(admin: Admin, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set()
  const { data: def } = await admin.from('consent_definitions').select('id').eq('code', 'staff_media').maybeSingle()
  if (!def) return new Set()
  const { data: zaznamy } = await admin
    .from('staff_consent_records')
    .select('staff_id, status, valid_until, decided_at')
    .eq('definition_id', def.id)
    .in('staff_id', ids)
    .order('decided_at', { ascending: false })
  const dnes = dnesPraha()
  const posledni = new Map<string, { status: string; valid_until: string | null }>()
  for (const z of zaznamy ?? []) if (!posledni.has(z.staff_id)) posledni.set(z.staff_id, z)
  return new Set(
    [...posledni].filter(([, z]) => z.status === 'granted' && (!z.valid_until || z.valid_until >= dnes)).map(([id]) => id),
  )
}

async function podepsat(admin: Admin, klice: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>()
  if (!klice.length) return m
  const { data } = await admin.storage.from(BUCKET).createSignedUrls(klice, TTL_S)
  for (const d of data ?? []) if (d.path && d.signedUrl) m.set(d.path, d.signedUrl)
  return m
}

/** Fotky pro veřejný formulář: jen `ids` se souhlasem staff_media. */
export async function fotkyProFormular(admin: Admin, ids: string[]): Promise<Record<string, string>> {
  const mapa = await mapaFotek(admin)
  const sFotkou = ids.filter((id) => mapa[id])
  const souhlas = await souhlasFoto(admin, sFotkou)
  const povolene = sFotkou.filter((id) => souhlas.has(id))
  const urls = await podepsat(admin, povolene.map((id) => mapa[id]))
  const out: Record<string, string> = {}
  for (const id of povolene) {
    const u = urls.get(mapa[id])
    if (u) out[id] = u
  }
  return out
}

/** Pro nastavení (ředitel): URL všech nahraných fotek + kdo má souhlas. */
export async function fotkyProNastaveni(
  admin: Admin,
  ids: string[],
): Promise<{ urls: Record<string, string>; souhlas: string[] }> {
  const mapa = await mapaFotek(admin)
  const [urls, souhlas] = await Promise.all([
    podepsat(admin, ids.filter((id) => mapa[id]).map((id) => mapa[id])),
    souhlasFoto(admin, ids),
  ])
  const out: Record<string, string> = {}
  for (const id of ids) {
    const u = mapa[id] && urls.get(mapa[id])
    if (u) out[id] = u
  }
  return { urls: out, souhlas: [...souhlas] }
}

/** Nahraje fotku a přepíše záznam v nastavení; starou smaže. */
export async function ulozFoto(admin: Admin, staffId: string, bytes: ArrayBuffer, typ: string): Promise<void> {
  const pripona = TYPY_FOTO[typ]
  if (!pripona) throw new Error('typ')
  const klic = `${staffId}/${randomUUID()}.${pripona}`
  const { error } = await admin.storage.from(BUCKET).upload(klic, bytes, { contentType: typ, upsert: false })
  if (error) throw new Error('upload')
  const mapa = await mapaFotek(admin)
  const stary = mapa[staffId]
  mapa[staffId] = klic
  const { error: e2 } = await admin.from('duvera_nastaveni').update({ fotky: mapa }).eq('id', true)
  if (e2) {
    await admin.storage.from(BUCKET).remove([klic])
    throw new Error('nastaveni')
  }
  if (stary) await admin.storage.from(BUCKET).remove([stary])
}

export async function smazFoto(admin: Admin, staffId: string): Promise<void> {
  const mapa = await mapaFotek(admin)
  const stary = mapa[staffId]
  if (!stary) return
  delete mapa[staffId]
  await admin.from('duvera_nastaveni').update({ fotky: mapa }).eq('id', true)
  await admin.storage.from(BUCKET).remove([stary])
}
