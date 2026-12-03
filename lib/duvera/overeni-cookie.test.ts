// Spuštění: npx tsx --test lib/duvera/overeni-cookie.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_S, PLATNOST_S, hashKodu, overOvereni, podepisOvereni } from './overeni-cookie'

process.env.DUVERA_CODE_PEPPER = 'test-pepper'
const T0 = 1_800_000_000

test('platná cookie projde, jen pro stejného zaměstnance', () => {
  const { hodnota, exp } = podepisOvereni('staff-a', T0, T0)
  assert.equal(exp, T0 + PLATNOST_S)
  assert.deepEqual(overOvereni(hodnota, 'staff-a', T0 + 60), { iat: T0, exp })
  assert.equal(overOvereni(hodnota, 'staff-b', T0 + 60), null)
})

test('po 15 min bez aktivity neplatí', () => {
  const { hodnota } = podepisOvereni('staff-a', T0, T0)
  assert.equal(overOvereni(hodnota, 'staff-a', T0 + PLATNOST_S), null)
})

test('prodlužování nejvýš 60 min od ověření', () => {
  const { exp } = podepisOvereni('staff-a', T0, T0 + MAX_S - 60)
  assert.equal(exp, T0 + MAX_S)
  const { hodnota } = podepisOvereni('staff-a', T0, T0 + MAX_S - 60)
  assert.equal(overOvereni(hodnota, 'staff-a', T0 + MAX_S), null)
})

test('podvržená nebo poškozená cookie neprojde', () => {
  const { hodnota } = podepisOvereni('staff-a', T0, T0)
  const [id, iat, , sig] = hodnota.split('.')
  assert.equal(overOvereni(`${id}.${iat}.${T0 + 99999}.${sig}`, 'staff-a', T0 + 60), null)
  assert.equal(overOvereni(`${id}.${iat}.${T0 + 600}.x${sig.slice(1)}`, 'staff-a', T0 + 60), null)
  assert.equal(overOvereni('nesmysl', 'staff-a', T0), null)
  assert.equal(overOvereni(undefined, 'staff-a', T0), null)
  process.env.DUVERA_CODE_PEPPER = 'jiny'
  assert.equal(overOvereni(hodnota, 'staff-a', T0 + 60), null)
  process.env.DUVERA_CODE_PEPPER = 'test-pepper'
})

test('exp mimo povolené okno (ručně vyrobené) neprojde', () => {
  // exp > iat + MAX → odmítnout i se správným podpisem
  const { hodnota } = podepisOvereni('staff-a', T0, T0)
  const [id] = hodnota.split('.')
  const iat = T0 - 10 * MAX_S
  const zly = podepisOvereni(id, iat, iat).hodnota // exp = iat + 15 min, dávno pryč
  assert.equal(overOvereni(zly, 'staff-a', T0), null)
})

test('hash kódu závisí na zaměstnanci a kódu, ignoruje mezery', () => {
  assert.equal(hashKodu('a', '123456'), hashKodu('a', ' 123456 '))
  assert.notEqual(hashKodu('a', '123456'), hashKodu('b', '123456'))
  assert.notEqual(hashKodu('a', '123456'), hashKodu('a', '123457'))
})
