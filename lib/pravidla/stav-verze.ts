/**
 * lib/pravidla/stav-verze.ts — stav ověřované verze pro /overeni/<kód> (PRD D8, TRD §6.2).
 * Čistá funkce, bez DB.
 */

import { porovnejVerze, type Cislo } from './cislovani'

export type VerzeProStav = Cislo & { id: string; platnost_od: string }

export type StavVerze =
  | { stav: 'zruseno'; zruseno_k: string }
  | { stav: 'budouci'; platnost_od: string }
  | { stav: 'aktualni'; nastupce: VerzeProStav | null }
  | { stav: 'nahrazena'; ucinna: VerzeProStav | null; drobna: boolean }

/**
 * @param v       ověřovaná verze
 * @param vsechny všechny verze dokumentu (včetně `v`)
 * @param zrusenoK datum zrušení dokumentu (nebo null)
 * @param dnes    YYYY-MM-DD v Praze
 */
export function stavVerze(v: VerzeProStav, vsechny: VerzeProStav[], zrusenoK: string | null, dnes: string): StavVerze {
  if (zrusenoK && zrusenoK <= dnes) return { stav: 'zruseno', zruseno_k: zrusenoK }
  if (v.platnost_od > dnes) return { stav: 'budouci', platnost_od: v.platnost_od }

  const serazene = [...vsechny].sort(porovnejVerze)
  const ucinna = serazene.find((x) => x.platnost_od <= dnes) ?? null
  if (ucinna && ucinna.id === v.id) {
    // Nejbližší budoucí verze, která tuhle nahradí (nejnižší z vyšších a budoucích).
    const budouci = serazene.filter((x) => x.platnost_od > dnes && porovnejVerze(x, v) < 0)
    return { stav: 'aktualni', nastupce: budouci.length ? budouci[budouci.length - 1] : null }
  }
  // V je účinná podle data, ale existuje novější účinná verze → nahrazena.
  return { stav: 'nahrazena', ucinna, drobna: !!ucinna && ucinna.major === v.major }
}
