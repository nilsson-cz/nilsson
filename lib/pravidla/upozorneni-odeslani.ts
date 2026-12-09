import 'server-only'

/**
 * lib/pravidla/upozorneni-odeslani.ts — odeslání upozornění Pravidel a postupů
 * (TRD F2 §3.3, §4). Načte data service rolí, spočte plán (naplanuj), každou
 * zprávu nejdřív „zarezervuje“ v logu (UNIQUE = zámek souběžných běhů), pak
 * pošle DM / e-mail a doplní kanál.
 *
 * Bezpečný režim: mimo produkci (preview i lokál sdílí prod DB) jen
 * PRAVIDLA_TEST_STAFF_IDS a ostatním se NIC nezapisuje do logu — preview tak
 * „nespotřebuje“ ostrá upozornění.
 * Log do konzole bez jmen a bez textů.
 */

import { createSupabaseAdmin } from '@/lib/supabase-server'
import { isSafeMode } from '@/lib/mikrozpravy/env'
import { VEREJNA_ADRESA } from './storage'
import { dnesPraha } from '@/lib/role'
import { posliZamestnanci, type Kanal } from '@/lib/staff-notify'
import type { StavRadek } from './data'
import { datumCz } from './vstup'
import { PREDMET, naplanuj, zpravaZruseni, type Upozorneni, type Vstup } from './upozorneni'

type Admin = ReturnType<typeof createSupabaseAdmin>

const PAUZA_MS = 250 // Discord rate limit u hromadné vlny

export type Vysledek = { zprav: number; discord: number; email: number; zadny: number; preskoceno: number }

function testovaciIds(): Set<string> | null {
  if (!isSafeMode()) return null
  return new Set((process.env.PRAVIDLA_TEST_STAFF_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean))
}

/** Data pro naplanuj(). */
export async function nactiVstup(admin: Admin, dnes = dnesPraha()): Promise<Vstup> {
  const [stav, verze, dok, lide, role, log] = await Promise.all([
    admin.rpc('pravidla_stav', {}),
    admin.from('pravidla_verze').select('id, dokument_id, major, minor, platnost_od, popis_zmen, priorita'),
    admin.from('pravidla_dokument').select('id, nazev, datum_revize, zruseno_k'),
    admin.from('staff').select('id, role, employment_start, employment_end, user_id').not('user_id', 'is', null),
    admin.from('staff_roles').select('staff_id, role, valid_from, valid_to').eq('role', 'director').lte('valid_from', dnes),
    admin.from('pravidla_notifikace_log').select('typ, staff_id, klic, odeslano_at'),
  ])
  for (const r of [stav, verze, dok, lide, role, log]) if (r.error) throw new Error(r.error.message)

  const reditele = new Set((role.data ?? []).filter((r) => !r.valid_to || r.valid_to >= dnes).map((r) => r.staff_id))
  return {
    dnes,
    baseUrl: VEREJNA_ADRESA,
    stav: (stav.data ?? []) as StavRadek[],
    verze: verze.data ?? [],
    dokumenty: (dok.data ?? []).filter((d) => !d.zruseno_k || d.zruseno_k > dnes),
    lide: (lide.data ?? [])
      .filter((s) => !s.employment_end || s.employment_end >= dnes)
      .map((s) => ({ id: s.id, employmentStart: s.employment_start, reditel: s.role === 'director' || reditele.has(s.id) })),
    log: log.data ?? [],
  }
}

async function kontakty(admin: Admin, ids: string[]) {
  if (!ids.length) return new Map<string, { email: string | null; discordUserId: string | null }>()
  const [{ data: staff }, { data: dc }] = await Promise.all([
    admin.from('staff').select('id, email').in('id', ids),
    admin.from('staff_discord').select('staff_id, discord_user_id').in('staff_id', ids),
  ])
  const discord = new Map((dc ?? []).map((d) => [d.staff_id, d.discord_user_id]))
  return new Map((staff ?? []).map((s) => [s.id, { email: s.email, discordUserId: discord.get(s.id) ?? null }]))
}

/** Rezervace v logu → odeslání → doplnění kanálu. */
export async function odesli(admin: Admin, plan: Upozorneni[]): Promise<Vysledek> {
  const v: Vysledek = { zprav: 0, discord: 0, email: 0, zadny: 0, preskoceno: 0 }
  const test = testovaciIds()
  const prijemci = test ? plan.filter((u) => test.has(u.staffId)) : plan
  v.preskoceno = plan.length - prijemci.length
  const adresar = await kontakty(admin, prijemci.map((u) => u.staffId))

  for (const u of prijemci) {
    const { data: rezervace, error } = await admin
      .from('pravidla_notifikace_log')
      .upsert(
        u.polozky.map((p) => ({ typ: p.typ, staff_id: u.staffId, klic: p.klic, dokument_id: p.dokumentId, verze_id: p.verzeId, kanal: 'zadny' })),
        { onConflict: 'typ,staff_id,klic', ignoreDuplicates: true },
      )
      .select('id')
    if (error) {
      console.error('[pravidla-upozorneni] rezervace selhala:', error.message)
      continue
    }
    if (!rezervace?.length) continue // jiný běh už poslal

    let kanal: Kanal = 'zadny'
    try {
      kanal = await posliZamestnanci(adresar.get(u.staffId) ?? { email: null, discordUserId: null }, { text: u.text, predmet: u.predmet })
    } catch {
      kanal = 'zadny'
    }
    if (kanal !== 'zadny')
      await admin.from('pravidla_notifikace_log').update({ kanal }).in('id', rezervace.map((x) => x.id))
    v.zprav++
    v[kanal]++
    await new Promise((r) => setTimeout(r, PAUZA_MS))
  }
  return v
}

/** Denní tick (cron). dry = jen plán. */
export async function tick(opts: { dry?: boolean } = {}): Promise<{ plan: Upozorneni[]; vysledek: Vysledek | null }> {
  const admin = createSupabaseAdmin()
  const plan = naplanuj(await nactiVstup(admin))
  if (opts.dry) return { plan, vysledek: null }
  const vysledek = await odesli(admin, plan)
  console.log(`[pravidla-upozorneni] tick: ${JSON.stringify(vysledek)}`)
  return { plan, vysledek }
}

/** Okamžitě po nahrání hlavní verze: jen nové povinnosti k jednomu dokumentu. Nikdy nehází. */
export async function upozornitIhned(dokumentId: string): Promise<void> {
  try {
    const admin = createSupabaseAdmin()
    const vstup = await nactiVstup(admin)
    const v = await odesli(admin, naplanuj({ ...vstup, jenDokument: dokumentId, jenPovinnosti: true }))
    console.log(`[pravidla-upozorneni] ihned: ${JSON.stringify(v)}`)
  } catch (e) {
    console.error('[pravidla-upozorneni] ihned selhalo:', e instanceof Error ? e.message : e)
  }
}

/**
 * Zrušení dokumentu (D25): informace všem, koho se týkal. Příjemce určí volající
 * PŘED zrušením (po zrušení k dnešku je pravidla_stav už nevidí). Nikdy nehází.
 */
export async function upozornitZruseni(o: {
  dokumentId: string
  nazev: string
  zrusenoK: string
  poznamka: string | null
  staffIds: string[]
}): Promise<void> {
  try {
    const admin = createSupabaseAdmin()
    const text = zpravaZruseni(o.nazev, o.zrusenoK, o.poznamka)
    const klic = `${o.dokumentId}:${o.zrusenoK}`
    const plan: Upozorneni[] = o.staffIds.map((staffId) => ({
      staffId,
      typ: 'zruseno',
      text,
      predmet: PREDMET.zruseno,
      polozky: [{ typ: 'zruseno', klic, dokumentId: o.dokumentId, verzeId: null }],
    }))
    const v = await odesli(admin, plan)
    console.log(`[pravidla-upozorneni] zrušení: ${JSON.stringify(v)}`)
  } catch (e) {
    console.error('[pravidla-upozorneni] zrušení selhalo:', e instanceof Error ? e.message : e)
  }
}

/** Ruční připomínka nepotvrzeným z detailu verze (max 1× denně na člověka a dokument). */
export async function pripomenoutNepotvrzenym(dokumentId: string): Promise<Vysledek> {
  const admin = createSupabaseAdmin()
  const vstup = await nactiVstup(admin)
  const dok = vstup.dokumenty.find((d) => d.id === dokumentId)
  if (!dok) return { zprav: 0, discord: 0, email: 0, zadny: 0, preskoceno: 0 }
  const plan: Upozorneni[] = vstup.stav
    .filter((r) => r.dokument_id === dokumentId && (r.stav === 'ceka' || r.stav === 'po_lhute'))
    .filter((r) => vstup.lide.some((c) => c.id === r.staff_id))
    .map((r) => ({
      staffId: r.staff_id,
      typ: 'pred_lhutou',
      text: `⏳ **Připomínka:** prosím přečti si dokument *${dok.nazev}* a potvrď seznámení${
        r.lhuta_do ? ` (lhůta ${r.stav === 'po_lhute' ? 'byla' : 'je'} do ${datumCz(r.lhuta_do)})` : ''
      }.\n→ ${vstup.baseUrl}/dashboard/pravidla/${dokumentId}`,
      predmet: PREDMET.pred_lhutou,
      polozky: [{ typ: 'pred_lhutou', klic: `rucne:${dokumentId}:${vstup.dnes}`, dokumentId, verzeId: null }],
    }))
  return odesli(admin, plan)
}
