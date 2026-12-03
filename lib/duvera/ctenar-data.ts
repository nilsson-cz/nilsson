import 'server-only'

// lib/duvera/ctenar-data.ts
// Čtení podnětů pro zaměstnance (TRD §7.2). Seznam i detail jdou přes
// serverový klient s RLS (duvera_ma_pristup) → vyloučený ani nečtenář nic
// nedostane, i kdyby aplikace jinde chybovala. Jména zaměstnanců a audit
// řeší admin klient (staff RLS se tu neřeší, audit nemá politiku pro authenticated).

import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { desifruj } from './crypto'
import { nactiLidi } from './data'

export type Stav = 'novy' | 'resi_se' | 'uzavreno'
export { TEMA_LABEL, type Tema } from './temata'
import type { Tema } from './temata'

export const STAV_LABEL: Record<Stav, string> = { novy: 'Nový', resi_se: 'Řeší se', uzavreno: 'Uzavřeno' }
export const ROLE_CTENARE_LABEL: Record<string, string> = {
  vybrany: 'vybraný pisatelem',
  druhy: 'druhý čtenář',
  nahradnik: 'náhradník',
  eskalace: 'přizvaný',
}
export const TYP_LABEL: Record<string, string> = { zak: 'žák', rodic: 'rodič', neuvedeno: 'neuvedeno' }

export interface PodnetRadek {
  id: string
  zdroj: 'web' | 'papir'
  typ: string
  trida: string | null
  tema: Tema | null
  stav: Stav
  /** Uzavřeno jako nevhodné (migrace 191). */
  vyrazeno: boolean
  prijato: string
  cekaNaSkolu: boolean
  posledniPisatel: string | null
  pisatelNavrhUzavrit: boolean
  /** Otevřený podnět bez aktivity 90+ dní → „zvažte uzavření" (TRD §10). */
  dlouhoBezAktivity: boolean
}

const BEZ_AKTIVITY_DNI = 90

function cekaNaSkolu(p: { posledni_pisatel_at: string | null; posledni_skola_at: string | null; stav: string }): boolean {
  return (
    p.stav !== 'uzavreno' &&
    Boolean(p.posledni_pisatel_at) &&
    (!p.posledni_skola_at || p.posledni_skola_at < p.posledni_pisatel_at!)
  )
}

function radek(p: {
  id: string; zdroj: string; typ_pisatele: string; trida_text: string | null; tema: string | null; stav: string
  created_at: string; posledni_pisatel_at: string | null; posledni_skola_at: string | null
  pisatel_navrh_uzavrit_at: string | null; vyrazeno_at: string | null
}): PodnetRadek {
  return {
    id: p.id,
    zdroj: p.zdroj as PodnetRadek['zdroj'],
    typ: p.typ_pisatele,
    trida: p.trida_text,
    tema: p.tema as Tema | null,
    stav: p.stav as Stav,
    vyrazeno: Boolean(p.vyrazeno_at),
    prijato: p.created_at,
    cekaNaSkolu: cekaNaSkolu(p),
    posledniPisatel: p.posledni_pisatel_at,
    pisatelNavrhUzavrit: Boolean(p.pisatel_navrh_uzavrit_at),
    dlouhoBezAktivity:
      p.stav !== 'uzavreno' &&
      Date.now() - Date.parse([p.created_at, p.posledni_pisatel_at, p.posledni_skola_at].filter((x): x is string => Boolean(x)).sort().at(-1)!) >
        BEZ_AKTIVITY_DNI * 86_400_000,
  }
}

const SLOUPCE =
  'id, zdroj, typ_pisatele, trida_text, tema, stav, created_at, posledni_pisatel_at, posledni_skola_at, pisatel_navrh_uzavrit_at, vyrazeno_at, anonymizovano_at'

/** Podněty, kde je přihlášený zaměstnanec čtenářem (RLS). Čekající na školu první. */
export async function mojePodnety(): Promise<PodnetRadek[]> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.from('duvera_podnet').select(SLOUPCE).is('anonymizovano_at', null)
  return (data ?? [])
    .map(radek)
    .sort(
      (a, b) =>
        Number(b.cekaNaSkolu) - Number(a.cekaNaSkolu) ||
        Number(a.stav === 'uzavreno') - Number(b.stav === 'uzavreno') ||
        (b.posledniPisatel ?? b.prijato).localeCompare(a.posledniPisatel ?? a.prijato),
    )
}

export interface ZpravaCtenare {
  id: string
  autor: 'pisatel' | 'skola' | 'system'
  jmeno: string | null
  interni: boolean
  text: string
  kdy: string
}

export interface DetailPodnetu {
  podnet: PodnetRadek
  zpravy: ZpravaCtenare[]
  ctenari: { staffId: string; jmeno: string; role: string }[]
  vylouceni: string[]
  audit: { jmeno: string; akce: string; kdy: string }[]
}

/** Detail podnětu; null = neexistuje NEBO na něj nemám právo (stejná odpověď). */
export async function detailPodnetu(id: string): Promise<DetailPodnetu | null> {
  const supabase = await createSupabaseServerClient()
  const { data: p } = await supabase.from('duvera_podnet').select(SLOUPCE).eq('id', id).maybeSingle()
  if (!p || p.anonymizovano_at) return null

  const [{ data: zpravy }, { data: ctenari }] = await Promise.all([
    supabase
      .from('duvera_zprava')
      .select('id, autor, staff_id, interni, body_enc, created_at')
      .eq('podnet_id', id)
      .order('created_at', { ascending: true }),
    supabase.from('duvera_ctenar').select('staff_id, role').eq('podnet_id', id),
  ])

  const admin = createSupabaseAdmin()
  const { data: audit } = await admin
    .from('duvera_audit')
    .select('staff_id, akce, at')
    .eq('podnet_id', id)
    .order('at', { ascending: false })
    .limit(50)

  const ids = [
    ...new Set([
      ...(zpravy ?? []).map((z) => z.staff_id),
      ...(ctenari ?? []).map((c) => c.staff_id),
      ...(audit ?? []).map((a) => a.staff_id),
    ].filter((x): x is string => Boolean(x))),
  ]
  const { data: staff } = ids.length
    ? await admin.from('staff').select('id, first_name, last_name').in('id', ids)
    : { data: [] as { id: string; first_name: string; last_name: string }[] }
  const jmeno = (sid: string | null) => {
    const s = (staff ?? []).find((x) => x.id === sid)
    return s ? `${s.first_name} ${s.last_name}` : null
  }

  return {
    podnet: radek(p),
    zpravy: (zpravy ?? []).map((z) => ({
      id: z.id,
      autor: z.autor as ZpravaCtenare['autor'],
      jmeno: jmeno(z.staff_id),
      interni: z.interni,
      text: desifruj(z.body_enc) ?? '(Zprávu se nepodařilo dešifrovat.)',
      kdy: z.created_at,
    })),
    ctenari: (ctenari ?? [])
      .filter((c) => c.role !== 'vyloucen')
      .map((c) => ({ staffId: c.staff_id, jmeno: jmeno(c.staff_id) ?? '?', role: c.role })),
    vylouceni: (ctenari ?? []).filter((c) => c.role === 'vyloucen').map((c) => jmeno(c.staff_id) ?? '?'),
    audit: (audit ?? []).map((a) => ({ jmeno: jmeno(a.staff_id) ?? 'systém', akce: a.akce, kdy: a.at })),
  }
}

/** Zapíše „otevřel" do auditu, nejvýš 1× za 10 min na osobu a podnět. */
export async function zapsatOtevreni(podnetId: string, staffId: string): Promise<void> {
  const admin = createSupabaseAdmin()
  const od = new Date(Date.now() - 10 * 60_000).toISOString()
  const { count } = await admin
    .from('duvera_audit')
    .select('id', { count: 'exact', head: true })
    .eq('podnet_id', podnetId)
    .eq('staff_id', staffId)
    .eq('akce', 'otevrel')
    .gte('at', od)
  if ((count ?? 0) === 0) {
    await admin.from('duvera_audit').insert({ podnet_id: podnetId, staff_id: staffId, akce: 'otevrel' })
  }
}

/**
 * Koho lze k podnětu přizvat: aktivní zaměstnanci, kteří podnět nečtou a nejsou
 * vyloučeni. Volat jen po detailPodnetu() (ověřený přístup).
 */
export async function kandidatiEskalace(podnetId: string): Promise<{ id: string; jmeno: string; popisek: string | null }[]> {
  const admin = createSupabaseAdmin()
  const [{ data: ctenari }, lide] = await Promise.all([
    admin.from('duvera_ctenar').select('staff_id').eq('podnet_id', podnetId),
    nactiLidi(admin),
  ])
  const obsazeno = new Set((ctenari ?? []).map((c) => c.staff_id))
  return lide.vsichni.filter((z) => !obsazeno.has(z.id)).map(({ id, jmeno, popisek }) => ({ id, jmeno, popisek }))
}
