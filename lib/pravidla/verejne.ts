/**
 * lib/pravidla/verejne.ts — veřejný seznam dokumentů pro úřední desku webu
 * (PRD D24, TRD F2 §5). Čistá funkce: účinná verze živého dokumentu, jen když
 * je zveřejněná. Žádné interní údaje (popis změn, cílení, potvrzení).
 */

import { formatVerze, porovnejVerze } from './cislovani'

export type VerzeVerejne = {
  id: string
  dokument_id: string
  major: number
  minor: number
  platnost_od: string
  cj: string | null
  schvalil: string | null
  kod: string
  zverejnit_web: boolean
}

export type DokumentVerejne = { id: string; kategorie_id: string; nazev: string; zruseno_k: string | null }
export type KategorieVerejne = { id: string; nazev: string; poradi: number }

export type VerejnaPolozka = {
  id: string
  nazev: string
  kategorie: string
  kategorie_poradi: number
  verze: string
  platnost_od: string
  cj: string | null
  schvalil: string | null
  pdf_url: string
  overeni_url: string
  pripravena: { verze: string; platnost_od: string; pdf_url: string } | null
}

export function sestavVerejne(o: {
  dnes: string
  baseUrl: string
  kategorie: KategorieVerejne[]
  dokumenty: DokumentVerejne[]
  verze: VerzeVerejne[]
}): VerejnaPolozka[] {
  const kat = new Map(o.kategorie.map((k) => [k.id, k]))
  const podleDok = new Map<string, VerzeVerejne[]>()
  for (const v of o.verze) podleDok.set(v.dokument_id, [...(podleDok.get(v.dokument_id) ?? []), v])
  const url = (kod: string) => `${o.baseUrl}/overeni/${kod}`

  const out: VerejnaPolozka[] = []
  for (const d of o.dokumenty) {
    if (d.zruseno_k && d.zruseno_k <= o.dnes) continue
    const serazene = [...(podleDok.get(d.id) ?? [])].sort(porovnejVerze)
    const ucinna = serazene.find((v) => v.platnost_od <= o.dnes)
    if (!ucinna || !ucinna.zverejnit_web) continue
    const budouci = serazene.find((v) => v.platnost_od > o.dnes && v.zverejnit_web && porovnejVerze(v, ucinna) < 0)
    const k = kat.get(d.kategorie_id)
    out.push({
      id: d.id,
      nazev: d.nazev,
      kategorie: k?.nazev ?? '',
      kategorie_poradi: k?.poradi ?? 0,
      verze: formatVerze(ucinna),
      platnost_od: ucinna.platnost_od,
      cj: ucinna.cj,
      schvalil: ucinna.schvalil,
      pdf_url: `${url(ucinna.kod)}/pdf`,
      overeni_url: url(ucinna.kod),
      pripravena: budouci ? { verze: formatVerze(budouci), platnost_od: budouci.platnost_od, pdf_url: `${url(budouci.kod)}/pdf` } : null,
    })
  }
  return out.sort((a, b) => a.kategorie_poradi - b.kategorie_poradi || a.nazev.localeCompare(b.nazev, 'cs'))
}
