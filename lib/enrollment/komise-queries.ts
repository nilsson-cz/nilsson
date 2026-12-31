// lib/enrollment/komise-queries.ts
// Podklady pro hodnocení zápisu (migrace 214). RLS: tabulky komise čte jen
// ředitel. Chyba dotazu vždy vyhodí výjimku: pořadí z neúplných dat by lhalo.

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { odvodRokZapisuZDatumu } from './rok-zapisu'
import { OBLASTI, type Body, type Podklady, type Uchazec } from './komise'
import { EDITOVATELNE_STAVY, type EnrollmentStav } from './types'
import type { EnrollmentRozhodnuti } from './rozhodnuti'

/** Výsledky, se kterými dítě do pořadí nevstupuje. */
export const MIMO_PORADI: EnrollmentRozhodnuti[] = ['odklad', 'nedostavili_se', 'stornovano_rodicem']
const STAVY_MIMO: EnrollmentStav[] = ['odklad', 'nedostavili_se', 'stornovano_rodicem']

export interface UchazecRadek extends Uchazec {
  stav: EnrollmentStav
  navrh: EnrollmentRozhodnuti | null
  ruianKod: string | null
  /** zástupce už v matrice školy je → možná má ve škole sourozence */
  rodicVeSkole: boolean
}

export interface Rizeni {
  uzavrenoAt: string | null
  protokolAt: string | null
  losovanoAt: string | null
  losPritomni: string | null
  zverejnenoAt: string | null
  dokumentId: string | null
  kapacita: number
  terminZapisu: string | null
  terminNahlizeni: string | null
  terminSeznamu: string | null
}

export interface HodnoceniZapisu {
  rok: number
  rizeni: Rizeni
  /** všechny odeslané žádosti ročníku */
  vsichni: UchazecRadek[]
  /** jen děti, které do pořadí vstupují */
  podklady: Omit<Podklady, 'uchazeci'> & { uchazeci: UchazecRadek[] }
}

function data<T>(r: { data: T | null; error: { message: string } | null }, co: string): T {
  if (r.error || r.data === null) throw new Error(`Načtení (${co}) selhalo: ${r.error?.message ?? 'bez dat'}`)
  return r.data
}

export async function nactiRizeni(rok: number): Promise<Rizeni> {
  const supabase = await createSupabaseServerClient()
  const [r, u, n] = await Promise.all([
    supabase.from('enrollment_rizeni').select('*').eq('rok_zapisu', rok).maybeSingle(),
    supabase.from('enrollment_uzaverky').select('uzavreno_at').eq('rok_zapisu', rok).maybeSingle(),
    supabase.from('enrollment_settings')
      .select('kapacita, termin_zapisu, termin_nahlizeni, termin_seznamu').eq('id', 1).single(),
  ])
  if (r.error) throw new Error(`Načtení řízení selhalo: ${r.error.message}`)
  if (u.error) throw new Error(`Načtení uzávěrky selhalo: ${u.error.message}`)
  const s = data(n, 'nastavení')
  return {
    uzavrenoAt: u.data?.uzavreno_at ?? null,
    protokolAt: r.data?.protokol_at ?? null,
    losovanoAt: r.data?.losovano_at ?? null,
    losPritomni: r.data?.los_pritomni ?? null,
    zverejnenoAt: r.data?.zverejneno_at ?? null,
    dokumentId: r.data?.dokument_id ?? null,
    kapacita: s.kapacita,
    terminZapisu: s.termin_zapisu,
    terminNahlizeni: s.termin_nahlizeni,
    terminSeznamu: s.termin_seznamu,
  }
}

export async function nactiHodnoceni(rok: number): Promise<HodnoceniZapisu> {
  const supabase = await createSupabaseServerClient()
  const [rizeni, zadostiR, clenoveR] = await Promise.all([
    nactiRizeni(rok),
    supabase.from('enrollment_applications')
      .select('id, stav, dite_jmeno, dite_prijmeni, registracni_cislo, created_at, dite_trvale_bydliste_ruian_kod')
      .eq('typ', 'zapis').not('registracni_cislo', 'is', null).order('dite_prijmeni'),
    supabase.from('enrollment_komise').select('id, jmeno, hodnoti').eq('rok_zapisu', rok).order('jmeno'),
  ])
  const zadosti = data(zadostiR, 'žádosti').filter((z) =>
    odvodRokZapisuZDatumu(z.created_at) === rok && !EDITOVATELNE_STAVY.includes(z.stav))
  const clenove = data(clenoveR, 'komise')
  const ids = zadosti.map((z) => z.id)
  const clenIds = clenove.map((c) => c.id)

  const [hodnoceniR, vztahyR, bodyR, zastupciR] = await Promise.all([
    supabase.from('enrollment_hodnoceni').select('application_id, vzdalenost, sourozenec, los, navrh').in('application_id', ids),
    supabase.from('enrollment_komise_vztahy').select('clen_id, application_id, duvod').in('clen_id', clenIds),
    supabase.from('enrollment_body').select('*').in('clen_id', clenIds),
    supabase.from('enrollment_guardians').select('application_id').in('application_id', ids).not('existujici_guardian_id', 'is', null),
  ])
  const hodnoceni = new Map(data(hodnoceniR, 'hodnocení').map((h) => [h.application_id, h]))
  const veSkole = new Set(data(zastupciR, 'zástupci').map((g) => g.application_id))

  const vsichni: UchazecRadek[] = zadosti.map((z) => {
    const h = hodnoceni.get(z.id)
    return {
      id: z.id,
      cislo: z.registracni_cislo!,
      jmeno: `${z.dite_prijmeni} ${z.dite_jmeno}`.trim(),
      stav: z.stav,
      vzdalenost: h?.vzdalenost ?? null,
      sourozenec: h?.sourozenec ?? false,
      los: h?.los ?? null,
      navrh: h?.navrh ?? null,
      ruianKod: z.dite_trvale_bydliste_ruian_kod,
      rodicVeSkole: veSkole.has(z.id),
    }
  })

  return {
    rok, rizeni, vsichni,
    podklady: {
      uchazeci: vsichni.filter((u) => !STAVY_MIMO.includes(u.stav) && !(u.navrh && MIMO_PORADI.includes(u.navrh))),
      clenove,
      vztahy: data(vztahyR, 'vztahy').map((v) => ({ clenId: v.clen_id, uchazecId: v.application_id, duvod: v.duvod })),
      body: data(bodyR, 'body').map((b) => ({
        clenId: b.clen_id, uchazecId: b.application_id,
        body: Object.fromEntries(OBLASTI.map((o) => [o.klic, Number(b[o.klic])])) as Body,
      })),
    },
  }
}

// Obce okresu Teplice, které patří pod ORP Bílina (zbytek okresu je ORP Teplice).
const ORP_BILINA = ['Bílina', 'Hostomice', 'Hrobčice', 'Ledvice', 'Lukov', 'Měrunice', 'Ohníč', 'Světec']

/** Návrh bodů za vzdálenost podle trvalého bydliště; mimo okres Teplice nenavrhuje nic. */
export async function navrhVzdalenosti(uchazeci: UchazecRadek[]): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient()
  const kody = [...new Set(uchazeci.flatMap((u) => (u.ruianKod && /^\d+$/.test(u.ruianKod) ? [Number(u.ruianKod)] : [])))]
  if (kody.length === 0) return new Map()
  const [mista, teplice] = await Promise.all([
    supabase.from('ruian_adresni_mista').select('ruian_kod, kod_obce').in('ruian_kod', kody),
    supabase.from('ruian_obce').select('kod_okresu').eq('nazev_obce', 'Teplice').limit(1).maybeSingle(),
  ])
  if (!mista.data || !teplice.data) return new Map()
  const { data: obce } = await supabase.from('ruian_obce').select('kod_obce, kod_okresu, nazev_obce')
    .in('kod_obce', [...new Set(mista.data.map((m) => m.kod_obce))])
  const obec = new Map((obce ?? []).map((o) => [o.kod_obce, o]))
  const obecMista = new Map(mista.data.map((m) => [String(m.ruian_kod), obec.get(m.kod_obce)]))

  const navrh = new Map<string, number>()
  for (const u of uchazeci) {
    const o = u.ruianKod ? obecMista.get(u.ruianKod) : undefined
    if (o && o.kod_okresu === teplice.data.kod_okresu) navrh.set(u.id, ORP_BILINA.includes(o.nazev_obce) ? 9 : 10)
  }
  return navrh
}
