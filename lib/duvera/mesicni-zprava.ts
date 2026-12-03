// lib/duvera/mesicni-zprava.ts
// Měsíční zpráva schránky důvěry (metodika „Nevypusť duši", krok 7 a příloha 4;
// migrace 191). Čistá funkce: z metadat podnětů jednoho měsíce sestaví souhrn
// pro zveřejnění. Jen počty — žádná jména, třídy ani obsah. Témata s méně než
// MIN_POCET_TEMA podněty se slučují do „dalších témat", aby malá čísla
// neprozradila pisatele.

import { TEMA_LABEL, jeTema } from './temata'

export const MIN_POCET_TEMA = 3

export interface PodnetProZpravu {
  zdroj: string
  tema: string | null
  stav: string
  vyrazeno: boolean
  /** Hodiny od podnětu do první reakce školy (jen web), jinak null. */
  hodinDoReakce: number | null
}

export interface DataZpravy {
  verze: 1
  mesic: string // 'RRRR-MM-01'
  celkem: number
  web: number
  papir: number
  vyrazeno: number
  /** Témata s aspoň MIN_POCET_TEMA podněty (popisky v době zveřejnění). */
  temata: { nazev: string; pocet: number }[]
  /** Součet ostatních témat a podnětů bez tématu. */
  dalsiTemata: number
  vyreseno: number
  resiSe: number
  /** Medián dnů do první odpovědi (web, 1 desetinné místo), null bez dat. */
  medianDnuReakce: number | null
  /** Podněty z dřívějších měsíců, které se stále řeší. */
  starsiOtevrene: number
}

const MESICE = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec']

/** '2026-11-01' → 'listopad 2026'. */
export function nazevMesice(mesic: string): string {
  const [r, m] = mesic.split('-').map(Number)
  return `${MESICE[m - 1]} ${r}`
}

/** První den předchozího měsíce k datu 'RRRR-MM-DD'. */
export function predchoziMesic(dnes: string): string {
  const [r, m] = dnes.split('-').map(Number)
  return m === 1 ? `${r - 1}-12-01` : `${r}-${String(m - 1).padStart(2, '0')}-01`
}

/** První den následujícího měsíce. */
export function dalsiMesic(mesic: string): string {
  const [r, m] = mesic.split('-').map(Number)
  return m === 12 ? `${r + 1}-01-01` : `${r}-${String(m + 1).padStart(2, '0')}-01`
}

export function jeMesic(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-01$/.test(v)
}

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function sestavZpravu(mesic: string, podnety: readonly PodnetProZpravu[], starsiOtevrene: number): DataZpravy {
  const platne = podnety.filter((p) => !p.vyrazeno)

  const pocty = new Map<string, number>()
  for (const p of platne) {
    const k = jeTema(p.tema) ? p.tema : '-'
    pocty.set(k, (pocty.get(k) ?? 0) + 1)
  }
  const temata: DataZpravy['temata'] = []
  let dalsiTemata = 0
  for (const [k, pocet] of pocty) {
    if (k !== '-' && k !== 'jine' && pocet >= MIN_POCET_TEMA && jeTema(k)) temata.push({ nazev: TEMA_LABEL[k], pocet })
    else dalsiTemata += pocet
  }
  temata.sort((a, b) => b.pocet - a.pocet || a.nazev.localeCompare(b.nazev, 'cs'))

  const hodiny = platne.filter((p) => p.zdroj === 'web').map((p) => p.hodinDoReakce).filter((h): h is number => h !== null)
  const med = median(hodiny)

  return {
    verze: 1,
    mesic,
    celkem: podnety.length,
    web: podnety.filter((p) => p.zdroj === 'web').length,
    papir: podnety.filter((p) => p.zdroj === 'papir').length,
    vyrazeno: podnety.length - platne.length,
    temata,
    dalsiTemata,
    vyreseno: platne.filter((p) => p.stav === 'uzavreno').length,
    resiSe: platne.filter((p) => p.stav !== 'uzavreno').length,
    medianDnuReakce: med === null ? null : Math.round((med / 24) * 10) / 10,
    starsiOtevrene,
  }
}

/** Bezpečné načtení uloženého JSON (jiná verze / poškozená data → null). */
export function precistData(raw: unknown): DataZpravy | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const d = raw as Partial<DataZpravy>
  if (d.verze !== 1 || !jeMesic(d.mesic) || typeof d.celkem !== 'number' || !Array.isArray(d.temata)) return null
  return d as DataZpravy
}
