// lib/enrollment/postup.ts
// Postup zápisu do 1. ročníku pro hlavní stránku /dashboard/zapis: ze stavu
// žádostí, uzávěrky a termínů spočítá, který krok je hotový a který je na řadě.
// Čistá funkce bez DB (test: lib/enrollment/postup.test.ts).

import { EDITOVATELNE_STAVY, type EnrollmentStav } from './types'

export type KrokKlic =
  | 'prihlasky' | 'uzavreni' | 'body' | 'protokol' | 'nahlizeni'
  | 'rozhodnuti' | 'seznam' | 'doruceni' | 'oznameni' | 'smlouvy'

export type KrokStav = 'hotovo' | 'ted' | 'ceka'

export interface Krok {
  klic: KrokKlic
  nazev: string
  stav: KrokStav
  popis: string
  termin: string | null
  /** false = Nilsson krok zatím neeviduje, stav proto nezná */
  evidovano: boolean
  /** stránka, kde se krok dělá */
  odkaz?: string
}

export interface PocetZadosti {
  odeslane: number
  rozpracovane: number
  rozhodnute: number
}

export interface PostupVstup extends PocetZadosti {
  uzavrenoAt: string | null
  protokolAt: string | null
  zverejnenoAt: string | null
  /** žádosti čekající na rozhodnutí, které už mají návrh */
  sNavrhem: number
  terminZapisu: string | null
  terminNahlizeni: string | null
  terminSeznamu: string | null
  /** dnešní datum v Praze, YYYY-MM-DD */
  dnes: string
}

export function spoctiZadosti(stavy: EnrollmentStav[]): PocetZadosti {
  const odeslane = stavy.filter((s) => !EDITOVATELNE_STAVY.includes(s))
  return {
    odeslane: odeslane.length,
    rozpracovane: stavy.length - odeslane.length,
    rozhodnute: odeslane.filter((s) => s !== 'k_rozhodnuti' && s !== 'dotaznik_odeslan').length,
  }
}

const KOMISE = '/dashboard/zapis/komise'
const VYSLEDKY = '/dashboard/zapis/vysledky'

export function postupZapisu(v: PostupVstup): Krok[] {
  const uzavreno = v.uzavrenoAt !== null
  const protokol = v.protokolAt !== null
  const zverejneno = v.zverejnenoAt !== null
  // Rozhoduje se až po nahlížení do spisu (§ 36 odst. 3 správního řádu).
  const poNahlizeni = zverejneno || (protokol && v.terminNahlizeni !== null && v.dnes > v.terminNahlizeni)
  const pripraveno = v.rozhodnute + v.sNavrhem
  const navrhyHotove = poNahlizeni && v.odeslane > 0 && pripraveno === v.odeslane

  const krok = (klic: KrokKlic, nazev: string, popis: string, hotovo: boolean, naRade: boolean, dalsi: Partial<Krok> = {}): Krok => ({
    klic, nazev, popis, termin: null, evidovano: true,
    stav: hotovo ? 'hotovo' : naRade ? 'ted' : 'ceka', ...dalsi,
  })
  const neevidovany = (klic: KrokKlic, nazev: string, popis: string): Krok =>
    krok(klic, nazev, popis, false, false, { evidovano: false })

  return [
    krok('prihlasky', 'Příjem přihlášek', `Odeslané: ${v.odeslane}, rozpracované: ${v.rozpracovane}`,
      uzavreno, true, { odkaz: '/dashboard/zapis/zadosti' }),
    krok('uzavreni', 'Uzavření přihlášek', 'Potom už nejde přihlášku k zápisu odeslat', uzavreno, false),
    krok('body', 'Zápis a body komise', 'Komise, vztahy k dětem, body', protokol, uzavreno,
      { termin: v.terminZapisu, odkaz: KOMISE }),
    krok('protokol', 'Protokol komise', 'Uzavření zamkne body a pořadí', protokol, false, { odkaz: KOMISE }),
    krok('nahlizeni', 'Nahlížení do spisu', 'Výpis bodů je na detailu žádosti', poNahlizeni, protokol,
      { termin: v.terminNahlizeni, odkaz: '/dashboard/zapis/zadosti' }),
    krok('rozhodnuti', 'Rozhodnutí', `Připraveno: ${pripraveno} z ${v.odeslane}`, zverejneno || navrhyHotove, poNahlizeni,
      { odkaz: VYSLEDKY }),
    krok('seznam', 'Zveřejnění seznamu', 'Registrační čísla na vývěsce a webu', zverejneno, navrhyHotove,
      { termin: v.terminSeznamu, odkaz: VYSLEDKY }),
    neevidovany('doruceni', 'Doručení nepřijatým', 'Datovou schránkou nebo doporučeně'),
    neevidovany('oznameni', 'Oznámení spádovým školám', 'PDF je na detailu žádosti'),
    neevidovany('smlouvy', 'Smlouvy o vzdělávání', 'S rodiči přijatých dětí'),
  ]
}
