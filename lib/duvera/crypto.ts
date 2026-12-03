// lib/duvera/crypto.ts
// Šifrování obsahu schránky důvěry (TRD §4) — text zpráv, důvody eskalace,
// přepisy papírových podnětů. V DB (a tedy v SQL editoru) je jen šifrát.
//
// AES-256-GCM, formát: <verze>.<iv>.<tag>.<data> (části base64url).
// Klíče: DUVERA_ENC_KEY = verze v1 (32 B v base64), DUVERA_ENC_KEY_V2 = v2 …
//        DUVERA_ENC_KEY_VERSION určuje, kterou verzí se šifruje (výchozí v1).
// Vlastní klíč, NEodvozený z CRON_SECRET → jde rotovat samostatně.
//
// Fail-closed: bez klíče encrypt vyhodí výjimku (nikdy neuloží plaintext).

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const VERZE_RE = /^v(\d{1,3})$/

function envKlice(verze: string): string | undefined {
  const m = VERZE_RE.exec(verze)
  if (!m) return undefined
  return m[1] === '1' ? process.env.DUVERA_ENC_KEY : process.env[`DUVERA_ENC_KEY_V${m[1]}`]
}

function klic(verze: string): Buffer {
  const raw = envKlice(verze)
  if (!raw) throw new Error(`Chybí šifrovací klíč schránky důvěry (${verze})`)
  const buf = Buffer.from(raw, 'base64')
  if (buf.length !== 32) throw new Error(`Šifrovací klíč schránky důvěry (${verze}) nemá 32 bajtů`)
  return buf
}

function aktualniVerze(): string {
  const v = process.env.DUVERA_ENC_KEY_VERSION || 'v1'
  if (!VERZE_RE.test(v)) throw new Error('Neplatná DUVERA_ENC_KEY_VERSION')
  return v
}

/** Je šifrování nakonfigurované? (pro „schránka mimo provoz" místo pádu) */
export function sifrovaniPripraveno(): boolean {
  try {
    klic(aktualniVerze())
    return true
  } catch {
    return false
  }
}

export function zasifruj(text: string): string {
  const verze = aktualniVerze()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', klic(verze), iv)
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return [verze, ...[iv, cipher.getAuthTag(), data].map(b => b.toString('base64url'))].join('.')
}

/** null = chybí, poškozené, neznámá verze nebo jiný klíč. */
export function desifruj(enc: string | null | undefined): string | null {
  if (!enc) return null
  const casti = enc.split('.')
  if (casti.length !== 4) return null
  const [verze, ...zbytek] = casti
  const [iv, tag, data] = zbytek.map(p => Buffer.from(p, 'base64url'))
  if (iv.length !== 12 || tag.length !== 16) return null
  try {
    const d = createDecipheriv('aes-256-gcm', klic(verze), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(data), d.final()]).toString('utf8')
  } catch {
    return null
  }
}
