'use server'

// app/actions/enrollment-komise.ts
// Komise, body, protokol, losování a zveřejnění výsledků zápisu (migrace 214).
// Oprávnění i zámky vynucuje DB (RLS jen ředitel, triggery, RPC); tady jde
// o kontrolu vstupu a srozumitelné hlášky.

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { aktualniRokZapisu } from '@/lib/enrollment/dashboard-queries'
import { nactiHodnoceni, navrhVzdalenosti } from '@/lib/enrollment/komise-queries'
import {
  chybiKProtokolu, jePotrebaLosovat, nactiTabulku, oduvodneniKapacita, prijatiPodlePoradi, vysledky, VZDALENOST,
} from '@/lib/enrollment/komise'
import type { EnrollmentRozhodnuti } from '@/lib/enrollment/rozhodnuti'
import type { EnrollmentResult } from './enrollment'

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>

const chyba = (error: string) => ({ success: false as const, error })

/** Hlášky z DB mají tvar „KOD: text“; uživateli jen text. */
function zDb(e: { message: string; code?: string }): { success: false; error: string } {
  if (e.code === '23505') return chyba('Takový záznam už existuje.')
  const t = e.message.replace(/^[A-Z_]+: /, '')
  return chyba(t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.'))
}

async function reditel(): Promise<Supabase | null> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.rpc('is_director')
  return data ? supabase : null
}
const JEN_REDITEL = chyba('Tohle smí jen ředitel.')

function hotovo(): { success: true } {
  revalidatePath('/dashboard/zapis', 'layout')
  return { success: true }
}

// ── Komise ───────────────────────────────────────────────────────────────────

export async function pridatClena(jmeno: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (!jmeno.trim()) return chyba('Vyplňte jméno člena komise.')
  const { error } = await supabase.from('enrollment_komise').insert({ rok_zapisu: aktualniRokZapisu(), jmeno: jmeno.trim() })
  return error ? zDb(error) : hotovo()
}

export async function odebratClena(clenId: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const { error } = await supabase.from('enrollment_komise').delete().eq('id', clenId)
  return error ? zDb(error) : hotovo()
}

export async function nastavHodnoti(clenId: string, hodnoti: boolean): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const { error } = await supabase.from('enrollment_komise').update({ hodnoti }).eq('id', clenId)
  return error ? zDb(error) : hotovo()
}

export async function pridatVztah(clenId: string, uchazecId: string, duvod: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (!clenId || !uchazecId || !duvod.trim()) return chyba('Vyberte člena i dítě a popište vztah.')
  const { error } = await supabase.from('enrollment_komise_vztahy')
    .insert({ clen_id: clenId, application_id: uchazecId, duvod: duvod.trim() })
  return error ? zDb(error) : hotovo()
}

export async function odebratVztah(clenId: string, uchazecId: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const { error } = await supabase.from('enrollment_komise_vztahy').delete()
    .eq('clen_id', clenId).eq('application_id', uchazecId)
  return error ? zDb(error) : hotovo()
}

// ── Body ─────────────────────────────────────────────────────────────────────

/** Nahradí všechny body člena obsahem tabulky. Při jediné chybě neuloží nic. */
export async function nacistBody(
  clenId: string, text: string,
): Promise<EnrollmentResult<{ ulozeno: number; chybi: string[] }>> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (text.length > 200_000) return chyba('Tabulka je příliš velká.')

  const { podklady, vsichni } = await nactiHodnoceni(aktualniRokZapisu())
  if (!podklady.clenove.some((c) => c.id === clenId)) return chyba('Člen komise nebyl nalezen.')
  const vylouceni = new Set(podklady.vztahy.filter((v) => v.clenId === clenId).map((v) => v.uchazecId))
  const hodnocene = new Set(podklady.uchazeci.map((u) => u.id))
  const mimo = new Set(vsichni.filter((u) => !hodnocene.has(u.id)).map((u) => u.cislo))
  const n = nactiTabulku(text, podklady.uchazeci, vylouceni, mimo)
  if (n.chyby.length) return chyba(`Nic se neuložilo. ${n.chyby.slice(0, 8).join(' ')}`)

  const { error } = await supabase.from('enrollment_body').upsert(
    n.zaznamy.map((z) => ({ clen_id: clenId, application_id: z.uchazecId, ...z.body, updated_at: new Date().toISOString() })),
  )
  if (error) return zDb(error)
  // Děti, které v nové tabulce body nemají, nesmí držet body z minulého načtení.
  const { error: e2 } = await supabase.from('enrollment_body').delete()
    .eq('clen_id', clenId).not('application_id', 'in', `(${n.zaznamy.map((z) => z.uchazecId).join(',')})`)
  if (e2) return zDb(e2)
  hotovo()
  return { success: true, data: { ulozeno: n.zaznamy.length, chybi: n.chybi } }
}

export async function ulozitKriteria(
  uchazecId: string, vzdalenost: number | null, sourozenec: boolean,
): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (vzdalenost !== null && !VZDALENOST.some((v) => v.body === vzdalenost)) return chyba('Neplatné body za vzdálenost.')
  const { error } = await supabase.from('enrollment_hodnoceni')
    .upsert({ application_id: uchazecId, vzdalenost, sourozenec })
  return error ? zDb(error) : hotovo()
}

/** Doplní body za vzdálenost podle adresy tam, kde ještě nejsou. */
export async function doplnitVzdalenosti(): Promise<EnrollmentResult<{ doplneno: number; zbyva: number }>> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const { podklady } = await nactiHodnoceni(aktualniRokZapisu())
  const bez = podklady.uchazeci.filter((u) => u.vzdalenost === null)
  const navrh = await navrhVzdalenosti(bez)
  const radky = bez.filter((u) => navrh.has(u.id))
    .map((u) => ({ application_id: u.id, vzdalenost: navrh.get(u.id)!, sourozenec: u.sourozenec }))
  if (radky.length) {
    const { error } = await supabase.from('enrollment_hodnoceni').upsert(radky)
    if (error) return zDb(error)
  }
  hotovo()
  return { success: true, data: { doplneno: radky.length, zbyva: bez.length - radky.length } }
}

// ── Protokol a losování ──────────────────────────────────────────────────────

export async function uzavritProtokol(): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const rok = aktualniRokZapisu()
  const { podklady } = await nactiHodnoceni(rok)
  const chybi = chybiKProtokolu(podklady)
  if (chybi.length) return chyba(chybi.join(' '))
  const { error } = await supabase.rpc('enrollment_protokol_uzavrit', { p_rok: rok })
  return error ? zDb(error) : hotovo()
}

export async function otevritProtokol(duvod: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (!duvod.trim()) return chyba('Napište důvod, uloží se do záznamu.')
  const { error } = await supabase.rpc('enrollment_protokol_otevrit', { p_rok: aktualniRokZapisu(), p_duvod: duvod })
  return error ? zDb(error) : hotovo()
}

export async function losovat(pritomni: string): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (!pritomni.trim()) return chyba('Napište, kdo je u losování.')
  const { error } = await supabase.rpc('enrollment_losovat', { p_rok: aktualniRokZapisu(), p_pritomni: pritomni })
  return error ? zDb(error) : hotovo()
}

// ── Návrh rozhodnutí a zveřejnění ────────────────────────────────────────────

const NAVRHY: EnrollmentRozhodnuti[] =
  ['prijat', 'nepryjat_kapacita', 'nepryjat_jiny_duvod', 'odklad', 'stornovano_rodicem', 'nedostavili_se']

export async function ulozitNavrh(uchazecId: string, navrh: EnrollmentRozhodnuti | null): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (navrh !== null && !NAVRHY.includes(navrh)) return chyba('Neplatný návrh.')
  const { error } = await supabase.from('enrollment_hodnoceni').upsert({ application_id: uchazecId, navrh })
  return error ? zDb(error) : hotovo()
}

export async function ulozitKapacitu(kapacita: number): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  if (!Number.isInteger(kapacita) || kapacita < 1 || kapacita > 200) return chyba('Kapacita musí být celé číslo 1–200.')
  const { error } = await supabase.from('enrollment_settings').update({ kapacita }).eq('id', 1)
  return error ? zDb(error) : hotovo()
}

/** Přepíše návrhy hodnocených dětí podle pořadí a kapacity. */
export async function navrhnoutPodlePoradi(): Promise<EnrollmentResult> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const { podklady, rizeni } = await nactiHodnoceni(aktualniRokZapisu())
  if (!rizeni.protokolAt) return chyba('Nejdřív uzavřete protokol komise.')
  const v = vysledky(podklady)
  if (v.some((r) => r.poradi === null)) return chyba('Některé dítě nemá úplné body.')
  if (jePotrebaLosovat(v, rizeni.kapacita)) return chyba('O pořadí rozhoduje shoda bodů, nejdřív losujte.')
  const prijati = prijatiPodlePoradi(v, rizeni.kapacita)
  const { error } = await supabase.from('enrollment_hodnoceni').upsert(v.map((r) => ({
    application_id: r.uchazec.id,
    navrh: (prijati.has(r.uchazec.id) ? 'prijat' : 'nepryjat_kapacita') as EnrollmentRozhodnuti,
  })))
  return error ? zDb(error) : hotovo()
}

/** Vydá všechna rozhodnutí najednou. Od té chvíle výsledek vidí rodiče. Nejde vrátit. */
export async function zverejnitVysledky(prijato: number): Promise<EnrollmentResult<{ rozhodnuti: number }>> {
  const supabase = await reditel()
  if (!supabase) return JEN_REDITEL
  const rok = aktualniRokZapisu()
  const { podklady, rizeni, vsichni } = await nactiHodnoceni(rok)
  const v = vysledky(podklady)
  const navrh = new Map(vsichni.map((u) => [u.id, u.navrh]))
  const duvody = Object.fromEntries(v
    .filter((r) => navrh.get(r.uchazec.id) === 'nepryjat_kapacita')
    .map((r) => [r.uchazec.id, oduvodneniKapacita(r, v.length, rizeni.kapacita)]))
  const { data, error } = await supabase.rpc('enrollment_zverejnit', {
    p_rok: rok, p_prijato: prijato, p_skolni_rok: `${rok}/${rok + 1}`, p_nastup: `${rok}-09-01`, p_duvody: duvody,
  })
  if (error) return zDb(error)
  hotovo()
  revalidatePath('/zapis', 'layout')
  revalidatePath('/dashboard')
  return { success: true, data: { rozhodnuti: data } }
}
