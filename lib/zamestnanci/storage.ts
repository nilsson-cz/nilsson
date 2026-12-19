import 'server-only'

// lib/zamestnanci/storage.ts — privátní bucket „zamestnanci" (migrace 209, TRD §6).
//
//   nastup/<nastup_id>/<uuid>.<ext>   příloha osobního dotazníku
//
// Na bucketu nejsou storage politiky → vše jen admin klientem; volající
// (server action) musí předem ověřit, že uživatel smí s nástupem pracovat.
// Soubory netečou přes Vercel funkci: upload přes signed upload URL z prohlížeče,
// stažení přes krátkodobé signed URL.

import { randomUUID } from 'node:crypto'
import { createSupabaseAdmin } from '@/lib/supabase-server'

export const BUCKET = 'zamestnanci'
export const MAX_PRILOHA_B = 10 * 1024 * 1024
export const SIGNED_TTL_S = 300

export const TYPY_PRILOH: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const DRUHY_PRILOH: Record<string, string> = {
  vzdelani: 'Doklad o vzdělání',
  rejstrik_trestu: 'Výpis z rejstříku trestů',
  lekarsky_posudek: 'Lékařský posudek',
  zapoctovy_list: 'Zápočtový list',
  pobyt: 'Doklad o pobytu (cizinec)',
  jine: 'Jiné',
}

type Admin = ReturnType<typeof createSupabaseAdmin>

export function novaCesta(nastupId: string, mime: string): string {
  return `nastup/${nastupId}/${randomUUID()}.${TYPY_PRILOH[mime]}`
}

export function jeCestaNastupu(nastupId: string, cesta: string): boolean {
  return new RegExp(`^nastup/${nastupId}/[0-9a-f-]{36}\\.(pdf|jpg|png|webp)$`).test(cesta)
}

export async function pripravUpload(admin: Admin, cesta: string): Promise<{ path: string; token: string }> {
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(cesta)
  if (error || !data) throw new Error(`Příprava nahrání selhala: ${error?.message ?? 'neznámá chyba'}`)
  return { path: data.path, token: data.token }
}

/** Metadata nahraného objektu (velikost, MIME) nebo null, když neexistuje. */
export async function infoObjektu(admin: Admin, cesta: string): Promise<{ velikost: number; mime: string } | null> {
  const slozka = cesta.slice(0, cesta.lastIndexOf('/'))
  const nazev = cesta.slice(cesta.lastIndexOf('/') + 1)
  const { data, error } = await admin.storage.from(BUCKET).list(slozka, { search: nazev, limit: 5 })
  if (error) throw new Error(`Kontrola souboru selhala: ${error.message}`)
  const o = (data ?? []).find((x) => x.name === nazev)
  if (!o) return null
  const meta = (o.metadata ?? {}) as { size?: number; mimetype?: string }
  return { velikost: Number(meta.size ?? 0), mime: String(meta.mimetype ?? '') }
}

export async function signedUrl(admin: Admin, cesta: string, nazev?: string | null): Promise<string> {
  const { data, error } = await admin.storage.from(BUCKET)
    .createSignedUrl(cesta, SIGNED_TTL_S, nazev ? { download: nazev } : undefined)
  if (error || !data) throw new Error(`Odkaz ke stažení se nepodařilo vytvořit: ${error?.message ?? ''}`)
  return data.signedUrl
}

export async function smazSoubory(admin: Admin, cesty: string[]): Promise<void> {
  if (!cesty.length) return
  const { error } = await admin.storage.from(BUCKET).remove(cesty)
  if (error) throw new Error(`Smazání souborů selhalo: ${error.message}`)
}
