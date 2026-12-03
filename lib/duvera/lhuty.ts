// lib/duvera/lhuty.ts
// Lhůty schránky důvěry ve školních dnech (PRD D14, TRD §9). Čisté funkce.

import { isWeekend } from '@/lib/school-calendar'

/** Datum v Praze 'RRRR-MM-DD' z ISO časového razítka. */
export function datumPraha(iso: string): string {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' })
}

function dalsiDen(d: string): string {
  const x = new Date(`${d}T12:00:00Z`)
  x.setUTCDate(x.getUTCDate() + 1)
  return x.toISOString().slice(0, 10)
}

/**
 * Počet školních dnů v intervalu (od, do] — den odeslání se nepočítá, dnešek ano.
 * Napsal v pondělí, dnes je středa → 2. Víkendy a dny ze school_holidays se nepočítají.
 */
export function skolniDnyOd(od: string, dnes: string, volno: ReadonlySet<string>): number {
  if (dnes <= od) return 0
  let n = 0
  for (let d = dalsiDen(od); d <= dnes; d = dalsiDen(d)) {
    if (!isWeekend(d) && !volno.has(d)) n++
  }
  return n
}

export type KrokLhuty = 'nic' | 'pripominka' | 'eskalace'

/** Co má tick s čekajícím podnětem udělat (stupeň 0 → připomínka, 1 → eskalace). */
export function krokLhuty(o: {
  stupen: number
  dny: number
  lhutaPripominka: number
  lhutaEskalace: number
}): KrokLhuty {
  if (o.stupen === 0 && o.dny >= o.lhutaPripominka) return 'pripominka'
  if (o.stupen === 1 && o.dny >= o.lhutaEskalace) return 'eskalace'
  return 'nic'
}
