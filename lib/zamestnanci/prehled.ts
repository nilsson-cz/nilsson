// lib/zamestnanci/prehled.ts
// Read-only podoba osobního dotazníku: řádky „popisek → hodnota" po sekcích.
// Jediný zdroj pro obrazovku (components/zamestnanci/DotaznikPrehled) i PDF
// formulář pro účetní (lib/zamestnanci/pdf/formular-ucetni). Bez server-only.

import { countryName } from '@/lib/countries'
import type { ValidovanaAdresa } from '@/lib/enrollment/types'
import {
  DRUH_DUCHODU, jeCizinec, RODINNY_STAV, SEKCE_NAZEV, STUPEN_POSTIZENI, VZDELANI, ZDRAVOTNI_POJISTOVNY,
  type DotaznikV1, type Sekce,
} from '@/lib/zamestnanci/dotaznik'

export function datum(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [r, m, d] = iso.split('-')
  return `${Number(d)}. ${Number(m)}. ${r}`
}

function adresa(a: ValidovanaAdresa | null): string {
  if (!a) return ''
  const s = `${a.ulice ? `${a.ulice} ` : ''}${a.cislo}, ${a.psc} ${a.obec}`
  return a.country && a.country !== 'CZ' ? `${s}, ${countryName(a.country)}` : s
}

function anoNe(v: boolean | null): string {
  return v === true ? 'ano' : v === false ? 'ne' : ''
}

export type Radek = [string, string]
export type SekcePrehledu = { sekce: Sekce; nazev: string; radky: Radek[] }

/** Vyplněné řádky dotazníku po sekcích — sdílí obrazovka (DotaznikPrehled) i PDF pro účetní. */
export function prehledDotazniku(d: DotaznikV1, email?: string | null): SekcePrehledu[] {
  const i = d.identita
  const p = d.prohlaseni
  const sekce: [Sekce, Radek[]][] = [
    ['identita', [
      ['Jméno a příjmení', [i.titul_pred, i.jmeno, i.prijmeni].filter(Boolean).join(' ') + (i.titul_za ? `, ${i.titul_za}` : '')],
      ['Rodné příjmení', i.rodne_prijmeni],
      ['Dřívější příjmení', i.drivejsi_prijmeni],
      ['Rodné číslo', i.rodne_cislo],
      ['Datum narození', datum(i.datum_narozeni)],
      ['Pohlaví', i.pohlavi === 'Z' ? 'žena' : i.pohlavi === 'M' ? 'muž' : ''],
      ['Místo narození', [i.misto_narozeni_obec, i.misto_narozeni_stat !== 'CZ' ? countryName(i.misto_narozeni_stat) : ''].filter(Boolean).join(', ')],
      ['Státní příslušnost', countryName(i.statni_prislusnost)],
      ['Rodinný stav', RODINNY_STAV[i.rodinny_stav] ?? ''],
    ]],
    ['kontakt', [['E-mail', email ?? ''], ['Telefon', d.kontakt.telefon]]],
    ['adresy', [
      ['Trvalé bydliště', adresa(d.adresy.trvala)],
      ['Bydliště v ČR', adresa(d.adresy.v_cr)],
      ['Doručovací adresa', adresa(d.adresy.kontaktni)],
    ]],
    ['deti', d.deti.map((x, n): Radek => [`Dítě ${n + 1}`, `${x.jmeno}, nar. ${datum(x.datum_narozeni)}`])],
    ['vzdelani', [
      ['Nejvyšší vzdělání', VZDELANI[d.vzdelani.nejvyssi] ?? ''],
      ['Obor', d.vzdelani.obor],
      ['Škola', d.vzdelani.skola],
      ['Rok ukončení', d.vzdelani.rok_ukonceni],
      ['Současné studium', d.vzdelani.studuje
        ? [d.vzdelani.studium_skola, d.vzdelani.studium_rocnik && `${d.vzdelani.studium_rocnik}. ročník`, d.vzdelani.studium_forma].filter(Boolean).join(', ')
        : ''],
    ]],
    ['mzdove', [
      ['Zdravotní pojišťovna', ZDRAVOTNI_POJISTOVNY[d.mzdove.zdravotni_pojistovna] ?? ''],
      ['Číslo pojištěnce', d.mzdove.cislo_pojistence],
      ['Číslo účtu', d.mzdove.ucet],
      ['IBAN', [d.mzdove.iban, d.mzdove.bic].filter(Boolean).join(' · ')],
    ]],
    ['prohlaseni', [
      ['Pobírá důchod', p.duchod.ano ? `ano — ${DRUH_DUCHODU[p.duchod.druh] ?? p.duchod.druh}, od ${datum(p.duchod.od)}${p.duchod.platce ? `, ${p.duchod.platce}` : ''}` : anoNe(p.duchod.ano)],
      ['Zdravotní postižení', p.postizeni.ano ? `ano — ${STUPEN_POSTIZENI[p.postizeni.stupen] ?? p.postizeni.stupen}, od ${datum(p.postizeni.od)}` : anoNe(p.postizeni.ano)],
      ['Srážky ze mzdy', p.srazky.ano ? `ano — ${p.srazky.popis}` : anoNe(p.srazky.ano)],
      ['Evidence na ÚP', p.evidence_up.ano ? `ano — ${datum(p.evidence_up.od)}${p.evidence_up.do ? ` až ${datum(p.evidence_up.do)}` : ''}` : anoNe(p.evidence_up.ano)],
      ['Jiná výdělečná činnost', p.jina_vydelecna.ano ? `ano — ${p.jina_vydelecna.popis}` : anoNe(p.jina_vydelecna.ano)],
      ...p.predchozi_zamestnani.map((x, n): Radek => [
        `Předchozí zaměstnání ${n + 1}`, `${x.zamestnavatel}, ${datum(x.od)}${x.do ? ` až ${datum(x.do)}` : ''}`,
      ]),
    ]],
    ...(jeCizinec(d) ? [['cizinec', [
      ['Druh pobytu', d.cizinec.druh_pobytu],
      ['Cestovní doklad', [d.cizinec.doklad_cislo, countryName(d.cizinec.doklad_stat), d.cizinec.doklad_organ].filter(Boolean).join(', ')],
    ]] as [Sekce, Radek[]]] : []),
  ]
  return sekce
    .map(([s, radky]) => ({ sekce: s, nazev: SEKCE_NAZEV[s], radky: radky.filter(([, v]) => v) }))
    .filter((x) => x.radky.length > 0)
}
