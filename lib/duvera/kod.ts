// lib/duvera/kod.ts
// Kód pisatele schránky důvěry (TRD §3): <přídavné jméno>-<zvíře>-<číslo>,
// např. „zelená-liška-482". Zapamatovatelný, zapsatelný, bez registrace.
//
// V DB se ukládá jen HMAC-SHA256(DUVERA_CODE_PEPPER, normalizovaný kód).
// Normalizace odstraní diakritiku, velikost písmen a oddělovače, takže
// „Zelena Liska 482" i „zelená-liška-482" vedou na stejný podnět.
// Kód se nikde neloguje ani neukládá v čitelné podobě.

import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { PRIDAVNA_JMENA, ZVIRATA, tvarPridavnehoJmena } from './slova'

export const CISLO_OD = 100
export const CISLO_DO = 999

/** Vygeneruje kód k zobrazení (s diakritikou). `rnd(n)` vrací celé číslo 0..n-1. */
export function generujKod(rnd: (n: number) => number = randomInt): string {
  const zvire = ZVIRATA[rnd(ZVIRATA.length)]
  const prid = tvarPridavnehoJmena(PRIDAVNA_JMENA[rnd(PRIDAVNA_JMENA.length)], zvire.rod)
  const cislo = CISLO_OD + rnd(CISLO_DO - CISLO_OD + 1)
  return `${prid}-${zvire.slovo}-${cislo}`
}

/** Počet možných kódů (pro dokumentaci a test entropie). */
export function pocetKombinaci(): number {
  return PRIDAVNA_JMENA.length * ZVIRATA.length * (CISLO_DO - CISLO_OD + 1)
}

/**
 * Normalizace vstupu: malá písmena, bez diakritiky, cokoli mimo [a-z0-9]
 * → pomlčka, sloučené pomlčky, bez pomlček na okrajích.
 */
export function normalizujKod(vstup: string): string {
  return vstup
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Rychlé odmítnutí zjevně nesmyslného vstupu (i ten se počítá jako chybný pokus). */
export function maTvarKodu(normalizovany: string): boolean {
  return /^[a-z]{2,20}-[a-z]{2,20}-\d{3}$/.test(normalizovany)
}

function pepper(): string {
  const p = process.env.DUVERA_CODE_PEPPER
  if (!p) throw new Error('Chybí DUVERA_CODE_PEPPER')
  return p
}

/** HMAC normalizovaného kódu (hex) — hodnota pro duvera_podnet.code_hmac. */
export function kodHmac(vstup: string): string {
  return createHmac('sha256', pepper()).update('kod:' + normalizujKod(vstup)).digest('hex')
}

/** Porovnání dvou hex HMAC v konstantním čase. */
export function stejnyHmac(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb)
}
