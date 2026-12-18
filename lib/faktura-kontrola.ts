// lib/faktura-kontrola.ts
// Kontrola člověkem u QR platby z faktury — čisté funkce (bez React/DOM).
// Každé pole nese stav jistoty; QR se ukáže až po potvrzení člověkem a
// potvrzení blokují pole, která člověk ještě neprošel (odhad z textu,
// nesoulad ISDOC × text, chybějící údaj).

import { czIban, parseCzAccount } from '@/lib/spayd'
import type { FakturaPlatba, FakturaVytezeni } from '@/lib/faktura-parse'

export type Pole = { ucet: string; kodBanky: string; iban: string; castka: string; vs: string; ss: string; zprava: string }
export type Klic = keyof Pole

export type Stav =
  | 'isdoc'    // ze strojově čitelné přílohy — spolehlivé
  | 'text'     // odhad z textu PDF — nutno zkontrolovat
  | 'konflikt' // ISDOC a text PDF se liší — nutno prověřit
  | 'chybi'    // nenalezeno — nutno doplnit nebo vědomě nechat prázdné
  | 'overeno'  // člověk potvrdil hodnotu
  | 'rucne'    // člověk hodnotu zadal/opravil
  | 'neutral'  // bez hodnocení (zpráva, volitelná pole)

export const BLOKUJICI: ReadonlySet<Stav> = new Set(['text', 'konflikt', 'chybi'])

export const PRAZDNE_POLE: Pole = { ucet: '', kodBanky: '', iban: '', castka: '', vs: '', ss: '', zprava: '' }
export const NEUTRAL: Record<Klic, Stav> = {
  ucet: 'neutral', kodBanky: 'neutral', iban: 'neutral', castka: 'neutral', vs: 'neutral', ss: 'neutral', zprava: 'neutral',
}

export interface Nesoulad { pole: 'ucet' | 'castka' | 'vs'; isdoc: string; text: string }

/** IBAN z vytěžených údajů (přímo, nebo z čísla účtu + kódu banky). */
export function ibanZ(p: FakturaPlatba): string | null {
  if (p.ucet && p.kodBanky) {
    const a = parseCzAccount(p.ucet, p.kodBanky)
    if (a) return czIban(a)
  }
  return p.iban ? p.iban.replace(/\s/g, '').toUpperCase() : null
}

const ucetText = (p: FakturaPlatba) => (p.ucet && p.kodBanky ? `${p.ucet}/${p.kodBanky}` : p.iban ?? '')

/** Údaje, které se v ISDOC příloze a v textu PDF liší (jen kde jsou oba nalezené). */
export function nesoulady(isdoc: FakturaPlatba, text: FakturaPlatba): Nesoulad[] {
  const out: Nesoulad[] = []
  const ia = ibanZ(isdoc), ta = ibanZ(text)
  if (ia && ta && ia !== ta) out.push({ pole: 'ucet', isdoc: ucetText(isdoc), text: ucetText(text) })
  if (isdoc.castka != null && text.castka != null && Math.abs(isdoc.castka - text.castka) > 0.005) {
    out.push({ pole: 'castka', isdoc: String(isdoc.castka), text: String(text.castka) })
  }
  const nz = (s: string) => s.replace(/^0+/, '')
  if (isdoc.vs && text.vs && nz(isdoc.vs) !== nz(text.vs)) out.push({ pole: 'vs', isdoc: isdoc.vs, text: text.vs })
  return out
}

/** Pole + stavy z vytěžení. Primární zdroj ISDOC, jinak text. */
export function zVytezeni(v: FakturaVytezeni): { pole: Pole; stav: Record<Klic, Stav>; nesoulady: Nesoulad[] } {
  const p = v.isdoc ?? v.text
  const zdroj: Stav = v.isdoc ? 'isdoc' : 'text'
  const pouzijUcet = !!(p.ucet && p.kodBanky)
  const pole: Pole = {
    ucet: p.ucet ?? '',
    kodBanky: p.kodBanky ?? '',
    iban: pouzijUcet ? '' : (p.iban ?? ''),
    castka: p.castka != null ? String(p.castka) : '',
    vs: p.vs ?? '',
    ss: p.ss ?? '',
    zprava: p.cisloFaktury ? `Faktura ${p.cisloFaktury}` : '',
  }
  const ns = v.isdoc ? nesoulady(v.isdoc, v.text) : []
  const konflikt = new Set<Klic>(ns.flatMap((n) => (n.pole === 'ucet' ? ['ucet', 'kodBanky', 'iban'] as Klic[] : [n.pole])))
  const maUcet = pouzijUcet || !!pole.iban

  const urci = (k: Klic, povinne: boolean): Stav => {
    if (konflikt.has(k) && pole[k]) return 'konflikt'
    if (pole[k]) return zdroj
    return povinne ? 'chybi' : 'neutral'
  }
  const stav: Record<Klic, Stav> = {
    ucet: pouzijUcet || !pole.iban ? urci('ucet', true) : 'neutral',
    kodBanky: pouzijUcet || !pole.iban ? urci('kodBanky', true) : 'neutral',
    iban: pouzijUcet ? 'neutral' : urci('iban', !maUcet),
    castka: urci('castka', true),
    vs: urci('vs', true),
    ss: urci('ss', false),
    zprava: 'neutral',
  }
  return { pole, stav, nesoulady: ns }
}
