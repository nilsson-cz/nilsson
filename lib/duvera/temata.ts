// lib/duvera/temata.ts
// Témata podnětů — sdílené serverem i klientem (bez server-only).
// Migrace 191 doplnila kategorie z metodiky „Nevypusť duši" (komunikace,
// vybavení a prostředí, aktivity). Pořadí = pořadí v nabídkách.

export const TEMATA = [
  ['sikana', 'Šikana / ubližování'],
  ['vztahy_trida', 'Vztahy ve třídě'],
  ['rodina', 'Doma / rodina'],
  ['zdravi', 'Zdraví / psychika'],
  ['uceni', 'Učení a výuka'],
  ['komunikace', 'Komunikace ve škole'],
  ['vybaveni', 'Vybavení a prostředí školy'],
  ['aktivity', 'Aktivity a zájmy'],
  ['napad_pochvala', 'Nápad / pochvala'],
  ['jine', 'Jiné'],
] as const

export type Tema = (typeof TEMATA)[number][0]

export const TEMA_LABEL = Object.fromEntries(TEMATA) as Record<Tema, string>

export function jeTema(v: unknown): v is Tema {
  return typeof v === 'string' && v in TEMA_LABEL
}
