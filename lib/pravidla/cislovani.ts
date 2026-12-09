/**
 * lib/pravidla/cislovani.ts — číslování verzí (PRD D5).
 *
 * „Vyžaduje nové potvrzení" = nová hlavní verze (n+1.0),
 * jinak drobná oprava (n.m+1). První verze je vždy 1.0.
 */

export type Cislo = { major: number; minor: number }

export function formatVerze(c: Cislo): string {
  return `${c.major}.${c.minor}`
}

/** Další číslo verze; `posledni` = nejvyšší existující verze dokumentu (nebo null). */
export function dalsiCislo(posledni: Cislo | null, vyzadujePotvrzeni: boolean): Cislo {
  if (!posledni) return { major: 1, minor: 0 }
  return vyzadujePotvrzeni ? { major: posledni.major + 1, minor: 0 } : { major: posledni.major, minor: posledni.minor + 1 }
}

/** Seřazení sestupně (nejnovější první). */
export function porovnejVerze(a: Cislo, b: Cislo): number {
  return b.major - a.major || b.minor - a.minor
}
