// Spuštění: npx tsx --test lib/faktura-kontrola.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nesoulady, zVytezeni } from './faktura-kontrola'
import type { FakturaPlatba } from './faktura-parse'

const base: FakturaPlatba = {
  zdroj: 'isdoc', cisloFaktury: 'FV1', dodavatel: null, ucet: '19-2000145399', kodBanky: '0800',
  iban: null, castka: 12100, mena: 'CZK', vs: '20260142', ks: null, ss: null, splatnost: null,
}

test('ISDOC bez textových údajů: zelená pole, chybějící SS neutrální, nic neblokuje', () => {
  const prazdnyText: FakturaPlatba = { ...base, zdroj: 'text', ucet: null, kodBanky: null, castka: null, vs: null }
  const z = zVytezeni({ isdoc: base, text: prazdnyText, prilohy: ['f.isdoc'] })
  assert.equal(z.stav.ucet, 'isdoc')
  assert.equal(z.stav.castka, 'isdoc')
  assert.equal(z.stav.ss, 'neutral')
  assert.equal(z.stav.iban, 'neutral')
  assert.deepEqual(z.nesoulady, [])
  assert.equal(z.pole.zprava, 'Faktura FV1')
})

test('jen text: pole jsou odhad, chybějící VS je červené', () => {
  const t: FakturaPlatba = { ...base, zdroj: 'text', vs: null }
  const z = zVytezeni({ isdoc: null, text: t, prilohy: [] })
  assert.equal(z.stav.ucet, 'text')
  assert.equal(z.stav.vs, 'chybi')
})

test('nesoulad účtu ISDOC × text označí účet jako konflikt', () => {
  const t: FakturaPlatba = { ...base, zdroj: 'text', ucet: '2000145399', kodBanky: '2010' }
  const z = zVytezeni({ isdoc: base, text: t, prilohy: [] })
  assert.equal(z.nesoulady.length, 1)
  assert.equal(z.nesoulady[0].pole, 'ucet')
  assert.equal(z.stav.ucet, 'konflikt')
  assert.equal(z.stav.castka, 'isdoc')
})

test('stejný účet zapsaný jinak (IBAN vs číslo) a VS s nulami nejsou nesoulad', () => {
  const t: FakturaPlatba = { ...base, zdroj: 'text', ucet: null, kodBanky: null, iban: 'CZ65 0800 0000 1920 0014 5399', vs: '0020260142' }
  assert.deepEqual(nesoulady(base, t), [])
})

test('rozdílná částka je nesoulad', () => {
  const n = nesoulady(base, { ...base, castka: 1210 })
  assert.deepEqual(n.map((x) => x.pole), ['castka'])
})
