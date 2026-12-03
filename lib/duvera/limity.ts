// lib/duvera/limity.ts
// Limity pokusů schránky důvěry (TRD §5.3) — čisté výpočty.
// Zápis čítačů do DB (RPC duvera_pokus_inc) přidá F1-b po db:types.
//
// IP adresu neukládáme: klíč = HMAC(pepper, datum Praha | ip). Klíč se denně
// mění, takže ani v DB nejde dlouhodobě sledovat jedno zařízení.

import { createHmac } from 'node:crypto'

export type DruhPokusu = 'kod_chyba' | 'novy_podnet' | 'zprava'

export interface Limit {
  /** Délka okna v minutách. */
  oknoMin: number
  /** Kolik pokusů v okně je ještě povoleno. */
  max: number
}

export const LIMITY = {
  /** 5 chybných kódů / 15 min / zařízení. */
  kodChyba: { oknoMin: 15, max: 5 },
  /** Globální brzda proti hádání z mnoha IP: 300 chybných kódů / hodinu. */
  kodChybaGlobalne: { oknoMin: 60, max: 300 },
  /** 3 nové podněty / hodinu / zařízení. */
  novyPodnet: { oknoMin: 60, max: 3 },
  /** Při výpadku Turnstile přísnější limit: 1 podnět / hodinu / zařízení. */
  novyPodnetBezTurnstile: { oknoMin: 60, max: 1 },
  /** 20 zpráv pisatele / den / podnět. */
  zpravaZaDen: { oknoMin: 24 * 60, max: 20 },
} as const satisfies Record<string, Limit>

/** Klíč pro globální čítač chybných kódů. */
export const KLIC_GLOBALNI = 'global'

/** Začátek okna, do kterého `now` patří (zarovnáno na násobky délky okna od epochy). */
export function zacatekOkna(now: Date, oknoMin: number): Date {
  const ms = oknoMin * 60_000
  return new Date(Math.floor(now.getTime() / ms) * ms)
}

/** Datum v Praze 'RRRR-MM-DD' (Vercel běží v UTC). */
function datumPraha(now: Date): string {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' })
}

/** IP klienta z hlaviček Vercelu; null = neznámá. */
export function ipZHlavicek(h: { get(name: string): string | null }): string | null {
  const xff = h.get('x-forwarded-for')
  const prvni = xff?.split(',')[0]?.trim()
  return prvni || h.get('x-real-ip')?.trim() || null
}

/** Denně se měnící pseudonymní klíč zařízení. Neznámá IP → společný klíč (přísnější). */
export function klicZarizeni(ip: string | null, now: Date = new Date()): string {
  const p = process.env.DUVERA_CODE_PEPPER
  if (!p) throw new Error('Chybí DUVERA_CODE_PEPPER')
  return createHmac('sha256', p)
    .update(`zarizeni:${datumPraha(now)}|${ip ?? 'neznama'}`)
    .digest('hex')
}

/** Překročil čítač limit? `pocet` = počet pokusů v okně VČETNĚ právě zaznamenaného. */
export function prekroceno(pocet: number, limit: Limit): boolean {
  return pocet > limit.max
}
