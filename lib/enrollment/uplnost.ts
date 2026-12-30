// lib/enrollment/uplnost.ts
// Symboly v ředitelském přehledu žádostí: má dítě zadanou spádovou školu,
// předškolní vzdělávání a druhého zákonného zástupce? Čisté funkce bez Supabase.

import type { EnrollmentTyp } from './types'
import { druhyZastupceDuvodLabel, pozvankaOdesla } from './druhy-zastupce'

/** ok = v pořádku, pozor = ověřit/čeká se, info = doložený důvod, chybi, netyka = u přestupu. */
export type UplnostStav = 'ok' | 'pozor' | 'info' | 'chybi' | 'netyka'
export interface Uplnost { stav: UplnostStav; popis: string }

const NETYKA: Uplnost = { stav: 'netyka', popis: 'U přestupu se nesleduje' }

export function spadovaUplnost(a: {
  typ: EnrollmentTyp
  spadova_skola_zdroj: string | null
  spadova_skola_izo: string | null
}, nazev: string | null): Uplnost {
  if (a.typ === 'prestup') return NETYKA
  if (a.spadova_skola_izo) return { stav: 'ok', popis: nazev ?? `IZO ${a.spadova_skola_izo}` }
  if (a.spadova_skola_zdroj === 'nevim') return { stav: 'pozor', popis: 'Neznámá, je potřeba dohledat' }
  return { stav: 'chybi', popis: 'Nezadána' }
}

export function predskolniUplnost(a: {
  typ: EnrollmentTyp
  predchozi_skola_volba: string | null
  predchozi_skola_izo: string | null
  dosavadni_skola: string | null
}): Uplnost {
  if (a.typ === 'prestup') return NETYKA
  const nazev = a.dosavadni_skola?.trim() || null
  switch (a.predchozi_skola_volba) {
    case 'rejstrik':
      if (a.predchozi_skola_izo) return { stav: 'ok', popis: nazev ?? `IZO ${a.predchozi_skola_izo}` }
      break
    case 'zahranici':
      return { stav: 'ok', popis: nazev ? `V zahraničí: ${nazev}` : 'V zahraničí' }
    case 'nechodilo':
      return { stav: 'pozor', popis: 'Nechodilo do mateřské školy (poslední rok je povinný)' }
  }
  if (nazev) return { stav: 'pozor', popis: `Zapsáno ručně: ${nazev}. Dohledejte v rejstříku` }
  return { stav: 'chybi', popis: 'Nezadáno' }
}

export interface SpoluzastupceRadek {
  first_name: string | null
  last_name: string | null
  email: string
  stav: string
  pozvanka_odeslana_at: string | null
}

export function druhyRodicUplnost(duvod: string | null, spoluzastupci: SpoluzastupceRadek[]): Uplnost {
  const jmeno = (g: SpoluzastupceRadek) => [g.first_name, g.last_name].filter(Boolean).join(' ') || g.email
  const potvrdil = spoluzastupci.find((g) => g.stav === 'potvrzeno')
  if (potvrdil) return { stav: 'ok', popis: `${jmeno(potvrdil)}, žádost potvrzena` }
  const pozvan = spoluzastupci.find(pozvankaOdesla)
  if (pozvan) return { stav: 'pozor', popis: `${jmeno(pozvan)}, čeká se na potvrzení` }
  const duvodText = druhyZastupceDuvodLabel(duvod)
  if (duvodText) {
    return { stav: duvod === 'nelze_kontaktovat' ? 'pozor' : 'info', popis: `Nepozván: ${duvodText}` }
  }
  if (spoluzastupci.length > 0) {
    return { stav: 'chybi', popis: `${jmeno(spoluzastupci[0])}, odeslání pozvánky není zaznamenáno` }
  }
  return { stav: 'chybi', popis: 'Nezadán' }
}
