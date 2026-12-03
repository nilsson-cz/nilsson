// lib/duvera/overeni-cookie.ts
// Podepsaná cookie opětovného ověření zaměstnance pro /dashboard/duvera (TRD §7.1).
// Čisté funkce (bez server-only) → testovatelné.
//
// Hodnota: <staffId>.<iat>.<exp>.<podpis>  (časy v sekundách od epochy)
//   iat = kdy proběhlo ověření e-mailovým kódem (nemění se při prodloužení)
//   exp = konec platnosti; prodlužuje se při aktivitě o 15 min, max. 60 min od iat
//   podpis = HMAC-SHA256(DUVERA_CODE_PEPPER, 'overeni:' + staffId.iat.exp), base64url

import { createHmac, timingSafeEqual } from 'node:crypto'

export const OVERENI_COOKIE = 'duvera_ov'
export const OVERENI_PATH = '/dashboard/duvera'
export const PLATNOST_S = 15 * 60
export const MAX_S = 60 * 60

function podpis(obsah: string): string {
  const p = process.env.DUVERA_CODE_PEPPER
  if (!p) throw new Error('Chybí DUVERA_CODE_PEPPER')
  return createHmac('sha256', p).update('overeni:' + obsah).digest('base64url')
}

/** Nová / prodloužená hodnota cookie. */
export function podepisOvereni(staffId: string, iat: number, nyni: number): { hodnota: string; exp: number } {
  const exp = Math.min(nyni + PLATNOST_S, iat + MAX_S)
  const obsah = `${staffId}.${iat}.${exp}`
  return { hodnota: `${obsah}.${podpis(obsah)}`, exp }
}

/** Platná cookie pro tohoto zaměstnance → { iat, exp }, jinak null. */
export function overOvereni(
  hodnota: string | undefined,
  staffId: string,
  nyni: number,
): { iat: number; exp: number } | null {
  if (!hodnota) return null
  const casti = hodnota.split('.')
  if (casti.length !== 4) return null
  const [id, iatS, expS, sig] = casti
  if (id !== staffId) return null
  const iat = Number(iatS)
  const exp = Number(expS)
  if (!Number.isInteger(iat) || !Number.isInteger(exp)) return null
  if (exp <= nyni || exp > iat + MAX_S || iat > nyni) return null
  let ocekavany: string
  try {
    ocekavany = podpis(`${id}.${iatS}.${expS}`)
  } catch {
    return null
  }
  const a = Buffer.from(sig)
  const b = Buffer.from(ocekavany)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return { iat, exp }
}

/** HMAC 6místného kódu z e-mailu (v DB jen otisk). */
export function hashKodu(staffId: string, kod: string): string {
  const p = process.env.DUVERA_CODE_PEPPER
  if (!p) throw new Error('Chybí DUVERA_CODE_PEPPER')
  return createHmac('sha256', p).update(`overeni-kod:${staffId}:${kod.trim()}`).digest('hex')
}
