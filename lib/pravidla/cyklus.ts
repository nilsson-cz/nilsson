/**
 * lib/pravidla/cyklus.ts — periodické přeškolení (PRD D18, TRD F2 §2.2).
 * Zrcadlo SQL funkce pravidla_cyklus (migrace 196): začátek aktuálního cyklu
 * = poslední výročí platnosti hlavní verze ≤ dnes, NULL = první seznámení.
 * Konec měsíce se zarovná jako v PostgreSQL (31. 8. + 6 měs. = 28./29. 2.).
 */

import { plusMesice } from './vstup'

export function cyklusOd(platnostOd: string | null, intervalMesice: number | null, dnes: string): string | null {
  if (!platnostOd || !intervalMesice || intervalMesice <= 0) return null
  let posledni: string | null = null
  for (let n = 1; n * intervalMesice <= 1200; n++) {
    const vyroci = plusMesice(platnostOd, n * intervalMesice)
    if (vyroci > dnes) break
    posledni = vyroci
  }
  return posledni
}
