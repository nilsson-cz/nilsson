/**
 * lib/overeni-kod.ts
 *
 * Sdílené ověřovací kódy pro veřejnou stránku /overeni/<kód>:
 *   • potvrzení o studiu (migrace 170)
 *   • verze dokumentu Pravidla a postupy (migrace 195)
 *
 * 12 znaků z 32prvkové abecedy bez 0/O/1/I ≈ 60 bitů → neuhodnutelné.
 * Čisté funkce (bez server-only), aby šly testovat i použít v UI.
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 32 znaků, bez 0 O 1 I
const KOD_LEN = 12

export function generateKod(randomBytes: (n: number) => Uint8Array): string {
  const bytes = randomBytes(KOD_LEN)
  let out = ''
  for (let i = 0; i < KOD_LEN; i++) out += ALPHABET[bytes[i] % ALPHABET.length] // 256 % 32 = 0 → bez biasu
  return out
}

/** „ABCDEFGHJKLM" → „ABCD-EFGH-JKLM". */
export function formatKod(kod: string): string {
  return kod.match(/.{1,4}/g)?.join('-') ?? kod
}

/** Vstup od uživatele → kanonický kód (velká písmena, bez pomlček/mezer), nebo null. */
export function normalizeKod(input: string): string | null {
  const k = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return /^[A-Z2-9]{12}$/.test(k) ? k : null
}

export function overovaciUrl(baseUrl: string, kod: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/overeni/${formatKod(kod)}`
}
