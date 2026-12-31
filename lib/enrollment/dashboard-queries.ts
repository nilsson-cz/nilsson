// lib/enrollment/dashboard-queries.ts
// Server-side query helpery pro ředitelský pohled (/dashboard/zapis).
// Čte přes běžný RLS klient — enrollment_app_staff_read /
// enrollment_guardians_staff_all (migrace 037) povolují SELECT
// director/guide/assistant/vp; stránky samotné navíc gatují jen na
// director (viz page.tsx), ale RLS je širší, kdyby se gate v budoucnu
// uvolnil.

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { odvodRokZapisuZDatumu } from './rok-zapisu'
import {
  druhyRodicUplnost, predskolniUplnost, spadovaUplnost,
  type SpoluzastupceRadek, type Uplnost,
} from './uplnost'
import type { EnrollmentStav, EnrollmentTyp } from './types'

// Rok zápisu: enrollment_applications ho jako sloupec nemá, odvozuje se
// z created_at — sdíleně s přihláškou rodiče.
export { odvodRokZapisuZDatumu }

export function aktualniRokZapisu(): number {
  return odvodRokZapisuZDatumu(new Date())
}

// ── Typy ─────────────────────────────────────────────────────────────────

export interface EnrollmentListRow {
  id: string
  typ: EnrollmentTyp
  stav: EnrollmentStav
  dite_jmeno: string
  dite_prijmeni: string
  datum_narozeni: string
  created_at: string
  spis_id: string | null
  registracni_cislo: string | null
  registracni_cislo_email_at: string | null
  rok_zapisu: number
  vlastnik_jmeno: string | null
  // symboly v přehledu (lib/enrollment/uplnost.ts)
  spadova: Uplnost
  predskolni: Uplnost
  druhy_rodic: Uplnost
}

export interface EnrollmentListFilters {
  stav?: EnrollmentStav | 'all'
  typ?: EnrollmentTyp | 'all'
  rokZapisu?: number | 'all'
}

export interface EnrollmentApplicationDetail {
  id: string
  typ: EnrollmentTyp
  stav: EnrollmentStav
  spis_id: string | null
  registracni_cislo: string | null
  student_id: string | null
  migrated_at: string | null

  dite_jmeno: string
  dite_prijmeni: string
  rodne_cislo: string | null
  datum_narozeni: string
  misto_narozeni: string | null
  statni_obcanstvi: string | null
  pohlavi: string | null

  dite_trvale_bydliste_obec: string
  dite_trvale_bydliste_ulice: string | null
  dite_trvale_bydliste_cislo: string
  dite_trvale_bydliste_psc: string
  dite_bydli_jinde: boolean
  dite_kontaktni_adresa_obec: string | null
  dite_kontaktni_adresa_ulice: string | null
  dite_kontaktni_adresa_cislo: string | null
  dite_kontaktni_adresa_psc: string | null

  zdravotni_pojistovna: string | null
  lekar: string | null
  melo_odklad: boolean
  zdravotni_omezeni: string | null
  dalsi_informace: string | null
  dosavadni_skola: string | null
  specificke_potreby: string
  budouci_rocnik: number | null

  vekova_kategorie: string | null
  vyzaduje_ppp: boolean
  vyzaduje_lekare: boolean
  vyzaduje_specialistu: boolean
  odklad_rezim: string | null
  odklad_ppp_stav: string
  odklad_lekar_stav: string

  prestup_k_datu: string | null
  soucasna_skola: string | null
  soucasna_trida: string | null
  individualni_vzdelavani: boolean | null
  prestup_doporuceni_stav: string | null

  // předchozí škola (migrace 139)
  predchozi_skola_volba: string | null
  predchozi_skola_izo: string | null
  predchozi_skola_stat: string | null

  // spádová škola (jen zápis, migrace 146)
  spadova_skola_izo: string | null
  spadova_skola_zdroj: string | null
  spadova_skola_navrh: string[]
  dite_trvale_bydliste_ruian_kod: string | null

  // prohlášení k druhému zástupci (migrace 212)
  druhy_zastupce_duvod: string | null

  created_at: string
}

export interface EnrollmentGuardianRow {
  id: string
  role_v_zadosti: 'vlastnik' | 'spoluzastupce'
  first_name: string | null
  last_name: string | null
  email: string
  telefon: string | null
  pribuzensky_vztah: string | null
  stav: string
  poradi: number
}

export interface EnrollmentDecisionRow {
  id: number
  rozhodnuti: string
  duvod: string | null
  cilovy_school_year: string | null
  datum_nastupu: string | null
  created_at: string
}

// ── Seznam žádostí ───────────────────────────────────────────────────────

export async function getEnrollmentApplications(
  filters: EnrollmentListFilters = {}
): Promise<EnrollmentListRow[]> {
  const supabase = await createSupabaseServerClient()

  let query = supabase
    .from('enrollment_applications')
    .select(
      'id, typ, stav, dite_jmeno, dite_prijmeni, datum_narozeni, created_at, spis_id, registracni_cislo, registracni_cislo_email_at, spadova_skola_zdroj, spadova_skola_izo, predchozi_skola_volba, predchozi_skola_izo, dosavadni_skola, druhy_zastupce_duvod'
    )
    .order('created_at', { ascending: false })

  if (filters.stav && filters.stav !== 'all') {
    query = query.eq('stav', filters.stav)
  }
  if (filters.typ && filters.typ !== 'all') {
    query = query.eq('typ', filters.typ)
  }

  const { data, error } = await query
  if (error || !data) return []

  const zadosti = data
    .map((r) => ({ ...r, rok_zapisu: odvodRokZapisuZDatumu(r.created_at) }))
    .filter((r) => !filters.rokZapisu || filters.rokZapisu === 'all' || r.rok_zapisu === filters.rokZapisu)
  if (zadosti.length === 0) return []

  // Zástupci a názvy spádových škol — dotažení v druhém kroku, jen pro zobrazené řádky.
  const izoSpadove = [...new Set(zadosti.flatMap((r) => (r.spadova_skola_izo ? [r.spadova_skola_izo] : [])))]
  const [{ data: guardians }, { data: skoly }] = await Promise.all([
    supabase
      .from('enrollment_guardians')
      .select('application_id, role_v_zadosti, first_name, last_name, email, stav, pozvanka_odeslana_at')
      .in('application_id', zadosti.map((r) => r.id))
      .order('poradi', { ascending: true }),
    izoSpadove.length > 0
      ? supabase.from('skolsky_rejstrik').select('izo, nazev').in('izo', izoSpadove)
      : Promise.resolve({ data: [] as { izo: string; nazev: string }[] }),
  ])

  const vlastnik = new Map<string, string>()
  const spoluzastupci = new Map<string, SpoluzastupceRadek[]>()
  for (const g of guardians ?? []) {
    if (g.role_v_zadosti === 'vlastnik') {
      vlastnik.set(g.application_id, [g.first_name, g.last_name].filter(Boolean).join(' '))
    } else {
      spoluzastupci.set(g.application_id, [...(spoluzastupci.get(g.application_id) ?? []), g])
    }
  }
  const nazevSkoly = new Map((skoly ?? []).map((s) => [s.izo, s.nazev]))

  return zadosti.map((r) => ({
    id: r.id,
    typ: r.typ,
    stav: r.stav,
    dite_jmeno: r.dite_jmeno,
    dite_prijmeni: r.dite_prijmeni,
    datum_narozeni: r.datum_narozeni,
    created_at: r.created_at,
    spis_id: r.spis_id,
    registracni_cislo: r.registracni_cislo,
    registracni_cislo_email_at: r.registracni_cislo_email_at,
    rok_zapisu: r.rok_zapisu,
    vlastnik_jmeno: vlastnik.get(r.id) ?? null,
    spadova: spadovaUplnost(r, nazevSkoly.get(r.spadova_skola_izo ?? '') ?? null),
    predskolni: predskolniUplnost(r),
    druhy_rodic: druhyRodicUplnost(r.druhy_zastupce_duvod, spoluzastupci.get(r.id) ?? []),
  }))
}

// Počet žádostí čekajících na rozhodnutí — pro AlertsWidget na /dashboard.
export async function getEnrollmentPendingDecisionCount(): Promise<number> {
  const supabase = await createSupabaseServerClient()
  const { count } = await supabase
    .from('enrollment_applications')
    .select('*', { count: 'exact', head: true })
    .eq('stav', 'k_rozhodnuti')
  return count ?? 0
}

// ── Detail jedné žádosti ─────────────────────────────────────────────────

export async function getEnrollmentApplicationDetail(
  id: string
): Promise<EnrollmentApplicationDetail | null> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from('enrollment_applications')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  return (data as any) ?? null
}

export async function getEnrollmentGuardians(
  applicationId: string
): Promise<EnrollmentGuardianRow[]> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from('enrollment_guardians')
    .select(
      'id, role_v_zadosti, first_name, last_name, email, telefon, pribuzensky_vztah, stav, poradi'
    )
    .eq('application_id', applicationId)
    .order('poradi', { ascending: true })
  return (data as any) ?? []
}

export async function getEnrollmentDecisions(
  applicationId: string
): Promise<EnrollmentDecisionRow[]> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from('enrollment_decisions')
    .select('id, rozhodnuti, duvod, cilovy_school_year, datum_nastupu, created_at')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false })
  return (data as any) ?? []
}

export interface EnrollmentSettingsRow {
  zapis_otevren: boolean
  okno_od: string | null
  okno_do: string | null
  termin_zapisu: string | null
  termin_nahlizeni: string | null
  termin_seznamu: string | null
}

export async function getEnrollmentSettings(): Promise<EnrollmentSettingsRow> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from('enrollment_settings')
    .select('zapis_otevren, okno_od, okno_do, termin_zapisu, termin_nahlizeni, termin_seznamu')
    .eq('id', 1)
    .maybeSingle()
  return data ?? {
    zapis_otevren: false, okno_od: null, okno_do: null,
    termin_zapisu: null, termin_nahlizeni: null, termin_seznamu: null,
  }
}

// ── CSV export dat (jméno dítěte + kontakt primárního zástupce) ─────────

export interface EnrollmentCsvRow {
  registracni_cislo: string
  dite_jmeno: string
  dite_prijmeni: string
  datum_narozeni: string
  typ: EnrollmentTyp
  stav: EnrollmentStav
  vlastnik_jmeno: string
  vlastnik_email: string
  vlastnik_telefon: string
}

export async function getEnrollmentCsvData(
  rokZapisu: number
): Promise<EnrollmentCsvRow[]> {
  const supabase = await createSupabaseServerClient()

  const { data: apps } = await supabase
    .from('enrollment_applications')
    .select('id, registracni_cislo, typ, stav, dite_jmeno, dite_prijmeni, datum_narozeni, created_at')
    .order('created_at', { ascending: false })

  const filtered = ((apps as any[]) ?? []).filter(
    (a) => odvodRokZapisuZDatumu(a.created_at) === rokZapisu
  )
  if (filtered.length === 0) return []

  const ids = filtered.map((a) => a.id)
  const { data: guardians } = await supabase
    .from('enrollment_guardians')
    .select('application_id, first_name, last_name, email, telefon')
    .in('application_id', ids)
    .eq('role_v_zadosti', 'vlastnik')

  const byApp = new Map<string, any>()
  for (const g of (guardians as any[]) ?? []) {
    byApp.set(g.application_id, g)
  }

  return filtered.map((a) => {
    const g = byApp.get(a.id)
    return {
      registracni_cislo: a.registracni_cislo ?? '',
      dite_jmeno: a.dite_jmeno,
      dite_prijmeni: a.dite_prijmeni,
      datum_narozeni: a.datum_narozeni,
      typ: a.typ,
      stav: a.stav,
      vlastnik_jmeno: g ? [g.first_name, g.last_name].filter(Boolean).join(' ') : '',
      vlastnik_email: g?.email ?? '',
      vlastnik_telefon: g?.telefon ?? '',
    }
  })
}
