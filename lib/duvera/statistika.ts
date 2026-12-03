// lib/duvera/statistika.ts
// Agregace statistiky schránky důvěry pro ředitele (F4). Čistá funkce nad
// řádky RPC duvera_statistika() — jen počty, žádná jména ani obsah.

export interface RadekStatistiky {
  mesic: string // 'RRRR-MM-01'
  zdroj: string
  typ_pisatele: string
  tema: string | null
  odpovezeno: boolean
  hodin_do_reakce: number | null
}

export interface SouhrnMesice {
  mesic: string
  celkem: number
  web: number
  papir: number
}

export interface Souhrn {
  celkem: number
  mesice: SouhrnMesice[]
  podleTematu: { tema: string | null; pocet: number }[]
  podleTypu: { typ: string; pocet: number }[]
  /** Podíl webových podnětů s reakcí školy (0–1), null bez webových podnětů. */
  podilOdpovezenoWeb: number | null
  /** Medián hodin od podnětu do první reakce (jen web). */
  medianHodinReakce: number | null
}

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function pocty<K>(xs: K[]): { klic: K; pocet: number }[] {
  const m = new Map<K, number>()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return [...m].map(([klic, pocet]) => ({ klic, pocet })).sort((a, b) => b.pocet - a.pocet)
}

/** Souhrn za řádky od data `od` ('RRRR-MM-DD', porovnává se měsíc). */
export function souhrnStatistiky(radky: readonly RadekStatistiky[], od: string): Souhrn {
  const vybrane = radky.filter((r) => r.mesic >= od.slice(0, 7) + '-01')
  const mesice = new Map<string, SouhrnMesice>()
  for (const r of vybrane) {
    const m = mesice.get(r.mesic) ?? { mesic: r.mesic, celkem: 0, web: 0, papir: 0 }
    m.celkem++
    if (r.zdroj === 'papir') m.papir++
    else m.web++
    mesice.set(r.mesic, m)
  }
  const web = vybrane.filter((r) => r.zdroj === 'web')
  return {
    celkem: vybrane.length,
    mesice: [...mesice.values()].sort((a, b) => b.mesic.localeCompare(a.mesic)),
    podleTematu: pocty(vybrane.map((r) => r.tema)).map(({ klic, pocet }) => ({ tema: klic, pocet })),
    podleTypu: pocty(vybrane.map((r) => r.typ_pisatele)).map(({ klic, pocet }) => ({ typ: klic, pocet })),
    podilOdpovezenoWeb: web.length ? web.filter((r) => r.odpovezeno).length / web.length : null,
    medianHodinReakce: median(web.map((r) => r.hodin_do_reakce).filter((h): h is number => h !== null)),
  }
}
