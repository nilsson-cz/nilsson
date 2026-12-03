// Spuštění: npx tsx --test lib/duvera/limity.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIMITY, ipZHlavicek, klicZarizeni, prekroceno, zacatekOkna } from './limity'

process.env.DUVERA_CODE_PEPPER = 'test-pepper'

const hlavicky = (h: Record<string, string>) => ({ get: (n: string) => h[n.toLowerCase()] ?? null })

test('zacatekOkna zarovná na násobky okna', () => {
  const t = new Date('2026-12-03T10:37:12Z')
  assert.equal(zacatekOkna(t, 15).toISOString(), '2026-12-03T10:30:00.000Z')
  assert.equal(zacatekOkna(t, 60).toISOString(), '2026-12-03T10:00:00.000Z')
  assert.equal(zacatekOkna(t, 24 * 60).toISOString(), '2026-12-03T00:00:00.000Z')
})

test('ipZHlavicek: první z x-forwarded-for, jinak x-real-ip, jinak null', () => {
  assert.equal(ipZHlavicek(hlavicky({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' })), '1.2.3.4')
  assert.equal(ipZHlavicek(hlavicky({ 'x-real-ip': ' 5.6.7.8 ' })), '5.6.7.8')
  assert.equal(ipZHlavicek(hlavicky({})), null)
})

test('klicZarizeni: neobsahuje IP, stejný v rámci dne, jiný další den i pro jinou IP', () => {
  const den = new Date('2026-12-03T10:00:00Z')
  const k = klicZarizeni('1.2.3.4', den)
  assert.ok(!k.includes('1.2.3.4'))
  assert.match(k, /^[0-9a-f]{64}$/)
  assert.equal(k, klicZarizeni('1.2.3.4', new Date('2026-12-03T20:00:00Z')))
  assert.notEqual(k, klicZarizeni('1.2.3.4', new Date('2026-12-04T10:00:00Z')))
  assert.notEqual(k, klicZarizeni('1.2.3.5', den))
})

test('klicZarizeni: den se počítá v Praze (23:30 UTC = další den)', () => {
  assert.notEqual(
    klicZarizeni('1.2.3.4', new Date('2026-12-03T22:00:00Z')),  // 23:00 Praha, 3. 12.
    klicZarizeni('1.2.3.4', new Date('2026-12-03T23:30:00Z')),  // 00:30 Praha, 4. 12.
  )
})

test('prekroceno: max pokusů projde, další ne', () => {
  assert.equal(prekroceno(5, LIMITY.kodChyba), false)
  assert.equal(prekroceno(6, LIMITY.kodChyba), true)
  assert.equal(prekroceno(1, LIMITY.novyPodnetBezTurnstile), false)
  assert.equal(prekroceno(2, LIMITY.novyPodnetBezTurnstile), true)
})
