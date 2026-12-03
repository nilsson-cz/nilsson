// Spuštění: npx tsx --test lib/turnstile.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { overTurnstile } from './turnstile'

const odpoved = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch

test('bez tajného klíče → chybi_klic', async () => {
  delete process.env.TURNSTILE_SECRET_KEY
  assert.deepEqual(await overTurnstile('t'), { ok: false, duvod: 'chybi_klic' })
})

test('bez tokenu → chybi_token', async () => {
  process.env.TURNSTILE_SECRET_KEY = 's'
  assert.deepEqual(await overTurnstile(''), { ok: false, duvod: 'chybi_token' })
})

test('platný / neplatný token', async () => {
  process.env.TURNSTILE_SECRET_KEY = 's'
  assert.deepEqual(await overTurnstile('t', { fetchImpl: odpoved(200, { success: true }) }), { ok: true })
  assert.deepEqual(await overTurnstile('t', { fetchImpl: odpoved(200, { success: false }) }), { ok: false, duvod: 'neplatny' })
})

test('výpadek služby (HTTP 5xx, síť) → nedostupny', async () => {
  process.env.TURNSTILE_SECRET_KEY = 's'
  assert.deepEqual(await overTurnstile('t', { fetchImpl: odpoved(503, {}) }), { ok: false, duvod: 'nedostupny' })
  const sit = (async () => { throw new TypeError('fetch failed') }) as typeof fetch
  assert.deepEqual(await overTurnstile('t', { fetchImpl: sit }), { ok: false, duvod: 'nedostupny' })
})

test('posílá secret + token, ale ne IP', async () => {
  process.env.TURNSTILE_SECRET_KEY = 's'
  let telo = ''
  const zachyt = (async (_u: unknown, init?: RequestInit) => {
    telo = String(init?.body)
    return new Response(JSON.stringify({ success: true }))
  }) as typeof fetch
  await overTurnstile('tok', { fetchImpl: zachyt })
  const p = new URLSearchParams(telo)
  assert.equal(p.get('secret'), 's')
  assert.equal(p.get('response'), 'tok')
  assert.equal(p.get('remoteip'), null)
})
