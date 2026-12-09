// lib/odchody.ts
// Odchody ze školy (migrace 192, výjimky 193) — sdílené typy, popisky a bezpečné čtení
// JSON z RPC odchod_portal. Čisté funkce bez DB.

export type OdchodZpusob = 'zz' | 'osoba' | 'samo'

export type OdchodPravidlo = {
  den: number              // 1 = po … 5 = pá
  cas: string              // 'HH:MM'
  zpusob: OdchodZpusob
  osoba_id: string | null  // jen u 'osoba'; null = kdokoli z pověřených
}

export type OdchodPovereni = {
  id: string
  platne_od: string
  created_at: string
  zdroj: string
  potvrdil: string | null
  pravidla: OdchodPravidlo[]
}

/** Způsob u denní výjimky (migrace 193) — navíc jednorázová „jiná osoba". */
export type VyjimkaZpusob = OdchodZpusob | 'jina_osoba'
export type VyjimkaZdroj = 'portal' | 'telefon' | 'osobne' | 'email'

export type OdchodVyjimka = {
  id: string
  datum: string            // 'YYYY-MM-DD'
  cas: string              // 'HH:MM'
  zpusob: VyjimkaZpusob
  osoba_id: string | null
  jina_jmeno: string | null
  jina_telefon: string | null
  jina_vztah: string | null
  poznamka: string | null
  zdroj: string
  created_at: string
  prevzato_at: string | null
  prevzal: string | null   // „Jana N."
  eskalovano_at: string | null
  druzina_odhlaseno: boolean
}

export type OdchodDite = {
  student_id: string
  first_name: string
  last_name: string
  povereni: OdchodPovereni | null
  vyjimky: OdchodVyjimka[]
}

export type OdchodNastaveniPortal = {
  dnes: string
  ted: string
  druzina_od: string
  eskalace_min: number
}

export type PoverenaOsoba = {
  id: string
  jmeno: string
  telefon: string
  vztah: string | null
  deti: string[]
}

export type OdchodPortalData = {
  deti: OdchodDite[]
  osoby: PoverenaOsoba[]
  nastaveni: OdchodNastaveniPortal | null
}

export const DNY: { den: number; kratce: string; nazev: string }[] = [
  { den: 1, kratce: 'Po', nazev: 'pondělí' },
  { den: 2, kratce: 'Út', nazev: 'úterý' },
  { den: 3, kratce: 'St', nazev: 'středa' },
  { den: 4, kratce: 'Čt', nazev: 'čtvrtek' },
  { den: 5, kratce: 'Pá', nazev: 'pátek' },
]

export const ZPUSOB_LABEL: Record<OdchodZpusob, string> = {
  zz: 'vyzvedne zákonný zástupce',
  osoba: 'vyzvedne pověřená osoba',
  samo: 'odchází samo',
}

export const VYJIMKA_ZPUSOB_LABEL: Record<VyjimkaZpusob, string> = {
  ...ZPUSOB_LABEL,
  jina_osoba: 'vyzvedne jiná osoba (jednorázově)',
}

export const VYJIMKA_ZDROJ_LABEL: Record<VyjimkaZdroj, string> = {
  portal: 'rodič v portálu',
  telefon: 'telefonicky',
  osobne: 'osobně',
  email: 'e-mailem',
}

/** Popis výjimky, např. „12:30 · vyzvedne Petr Malý (jednorázově)". */
export function popisVyjimky(v: Pick<OdchodVyjimka, 'cas' | 'zpusob' | 'jina_jmeno'>, osobaJmeno?: string | null): string {
  const cas = v.cas.slice(0, 5)
  if (v.zpusob === 'jina_osoba') return `${cas} · vyzvedne ${v.jina_jmeno ?? 'jiná osoba'} (jednorázově)`
  return popisPravidla({ cas, zpusob: v.zpusob, osoba_jmeno: osobaJmeno })
}

/** ISO den v týdnu (1 = po … 7 = ne) pro datum 'YYYY-MM-DD' — bez vlivu časové zóny. */
export function isoDenVTydnu(datum: string): number {
  const [y, m, d] = datum.split('-').map((n) => parseInt(n, 10))
  const den = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return den === 0 ? 7 : den
}

/** Lidský popis jednoho pravidla, např. „15:30 · vyzvedne babička Jana". */
export function popisPravidla(
  p: { cas: string; zpusob: OdchodZpusob; osoba_jmeno?: string | null },
): string {
  const cas = p.cas.slice(0, 5)
  if (p.zpusob === 'osoba' && p.osoba_jmeno) return `${cas} · vyzvedne ${p.osoba_jmeno}`
  return `${cas} · ${ZPUSOB_LABEL[p.zpusob]}`
}

// ── Bezpečné čtení JSON z RPC (bez přetypování na any) ───────────────────────

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const isZpusob = (v: unknown): v is OdchodZpusob => v === 'zz' || v === 'osoba' || v === 'samo'
const isVyjimkaZpusob = (v: unknown): v is VyjimkaZpusob => isZpusob(v) || v === 'jina_osoba'

function parseVyjimka(v: unknown): OdchodVyjimka | null {
  if (!isObj(v) || !isVyjimkaZpusob(v.zpusob)) return null
  return {
    id: str(v.id),
    datum: str(v.datum),
    cas: str(v.cas),
    zpusob: v.zpusob,
    osoba_id: strOrNull(v.osoba_id),
    jina_jmeno: strOrNull(v.jina_jmeno),
    jina_telefon: strOrNull(v.jina_telefon),
    jina_vztah: strOrNull(v.jina_vztah),
    poznamka: strOrNull(v.poznamka),
    zdroj: str(v.zdroj),
    created_at: str(v.created_at),
    prevzato_at: strOrNull(v.prevzato_at),
    prevzal: strOrNull(v.prevzal),
    eskalovano_at: strOrNull(v.eskalovano_at),
    druzina_odhlaseno: v.druzina_odhlaseno === true,
  }
}

function parseNastaveni(v: unknown): OdchodNastaveniPortal | null {
  if (!isObj(v)) return null
  return {
    dnes: str(v.dnes),
    ted: str(v.ted),
    druzina_od: str(v.druzina_od),
    eskalace_min: typeof v.eskalace_min === 'number' ? v.eskalace_min : 15,
  }
}

function parsePravidlo(v: unknown): OdchodPravidlo | null {
  if (!isObj(v) || typeof v.den !== 'number' || !isZpusob(v.zpusob)) return null
  return { den: v.den, cas: str(v.cas), zpusob: v.zpusob, osoba_id: strOrNull(v.osoba_id) }
}

function parsePovereni(v: unknown): OdchodPovereni | null {
  if (!isObj(v)) return null
  const pravidla = Array.isArray(v.pravidla)
    ? v.pravidla.map(parsePravidlo).filter((p): p is OdchodPravidlo => p !== null)
    : []
  return {
    id: str(v.id),
    platne_od: str(v.platne_od),
    created_at: str(v.created_at),
    zdroj: str(v.zdroj),
    potvrdil: strOrNull(v.potvrdil),
    pravidla,
  }
}

export function parseOdchodPortal(raw: unknown): OdchodPortalData {
  if (!isObj(raw)) return { deti: [], osoby: [], nastaveni: null }
  const deti = Array.isArray(raw.deti)
    ? raw.deti.filter(isObj).map((d) => ({
        student_id: str(d.student_id),
        first_name: str(d.first_name),
        last_name: str(d.last_name),
        povereni: parsePovereni(d.povereni),
        vyjimky: Array.isArray(d.vyjimky)
          ? d.vyjimky.map(parseVyjimka).filter((x): x is OdchodVyjimka => x !== null)
          : [],
      }))
    : []
  const osoby = Array.isArray(raw.osoby)
    ? raw.osoby.filter(isObj).map((o) => ({
        id: str(o.id),
        jmeno: str(o.jmeno),
        telefon: str(o.telefon),
        vztah: strOrNull(o.vztah),
        deti: Array.isArray(o.deti) ? o.deti.filter((x): x is string => typeof x === 'string') : [],
      }))
    : []
  return { deti, osoby, nastaveni: parseNastaveni(raw.nastaveni) }
}

/** Dnešní datum v Praze jako 'YYYY-MM-DD' (Vercel běží v UTC). */
export function dnesPraha(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(now)
}

/**
 * Pravidlo, které platí „dnes" — o víkendu pro nejbližší pondělí.
 * Vrací i den, ke kterému se pravidlo vztahuje (pro popisek „Dnes" / „V pondělí").
 */
export function pravidloProDnes(
  dite: OdchodDite,
  datum: string,
): { den: number; dnes: boolean; pravidlo: OdchodPravidlo | null } {
  const isoDen = isoDenVTydnu(datum)
  const den = isoDen > 5 ? 1 : isoDen
  return {
    den,
    dnes: isoDen <= 5,
    pravidlo: dite.povereni?.pravidla.find((p) => p.den === den) ?? null,
  }
}
