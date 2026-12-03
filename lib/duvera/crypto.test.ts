// Spuštění: npx tsx --test lib/duvera/crypto.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { desifruj, sifrovaniPripraveno, zasifruj } from './crypto'

const K1 = randomBytes(32).toString('base64')
const K2 = randomBytes(32).toString('base64')

function nastav(env: Record<string, string | undefined>) {
  for (const k of ['DUVERA_ENC_KEY', 'DUVERA_ENC_KEY_V2', 'DUVERA_ENC_KEY_VERSION']) delete process.env[k]
  for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v
}

test('zašifruje a dešifruje (včetně češtiny a prázdného textu)', () => {
  nastav({ DUVERA_ENC_KEY: K1 })
  for (const t of ['Ahoj, spolužák mi bere svačinu. 😢', '', 'x'.repeat(5000)]) {
    const enc = zasifruj(t)
    assert.ok(enc.startsWith('v1.'))
    assert.ok(!enc.includes('svačinu'))
    assert.equal(desifruj(enc), t)
  }
})

test('stejný text → pokaždé jiný šifrát (náhodné IV)', () => {
  nastav({ DUVERA_ENC_KEY: K1 })
  assert.notEqual(zasifruj('stejné'), zasifruj('stejné'))
})

test('poškozený šifrát, cizí klíč a nesmysly → null', () => {
  nastav({ DUVERA_ENC_KEY: K1 })
  const enc = zasifruj('tajné')
  const casti = enc.split('.')
  const data = Buffer.from(casti[3], 'base64url')
  data[0] ^= 1
  assert.equal(desifruj([casti[0], casti[1], casti[2], data.toString('base64url')].join('.')), null)
  assert.equal(desifruj('nesmysl'), null)
  assert.equal(desifruj(null), null)
  assert.equal(desifruj('v9.a.b.c'), null)
  nastav({ DUVERA_ENC_KEY: K2 })
  assert.equal(desifruj(enc), null)
})

test('rotace: šifruje se novou verzí, stará data jdou dál číst', () => {
  nastav({ DUVERA_ENC_KEY: K1 })
  const stare = zasifruj('starý podnět')
  nastav({ DUVERA_ENC_KEY: K1, DUVERA_ENC_KEY_V2: K2, DUVERA_ENC_KEY_VERSION: 'v2' })
  const nove = zasifruj('nový podnět')
  assert.ok(nove.startsWith('v2.'))
  assert.equal(desifruj(stare), 'starý podnět')
  assert.equal(desifruj(nove), 'nový podnět')
})

test('fail-closed: bez klíče nebo se špatnou délkou nešifruje', () => {
  nastav({})
  assert.equal(sifrovaniPripraveno(), false)
  assert.throws(() => zasifruj('x'))
  nastav({ DUVERA_ENC_KEY: Buffer.from('kratky').toString('base64') })
  assert.equal(sifrovaniPripraveno(), false)
  assert.throws(() => zasifruj('x'))
  nastav({ DUVERA_ENC_KEY: K1 })
  assert.equal(sifrovaniPripraveno(), true)
})
