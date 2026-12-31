// Spuštění: npx tsx --test lib/enrollment/postup.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { postupZapisu, spoctiZadosti, type PostupVstup } from './postup'

const zaklad: PostupVstup = {
  odeslane: 4, rozpracovane: 1, rozhodnute: 0, sNavrhem: 0, uzavrenoAt: null, protokolAt: null, zverejnenoAt: null,
  terminZapisu: '2027-01-16', terminNahlizeni: '2027-01-18', terminSeznamu: '2027-01-19',
  dnes: '2027-01-10',
}
const naRade = (v: Partial<PostupVstup>) =>
  postupZapisu({ ...zaklad, ...v }).filter((k) => k.stav === 'ted').map((k) => k.klic)

test('počty žádostí podle stavů', () => {
  assert.deepEqual(
    spoctiZadosti(['zalozena', 'dotaznik_rozpracovany', 'k_rozhodnuti', 'dotaznik_odeslan', 'prijat', 'nedostavili_se']),
    { odeslane: 4, rozpracovane: 2, rozhodnute: 2 },
  )
})

const uzavrenoAt = '2027-01-16T12:00:00Z'
const protokolAt = '2027-01-16T15:00:00Z'

test('na řadě je vždy nejvýš jeden krok', () => {
  assert.deepEqual(naRade({}), ['prihlasky'])
  assert.deepEqual(naRade({ uzavrenoAt, dnes: '2027-01-16' }), ['body'])
  assert.deepEqual(naRade({ uzavrenoAt, dnes: '2027-01-19' }), ['body'])
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, dnes: '2027-01-18' }), ['nahlizeni'])
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, dnes: '2027-01-19' }), ['rozhodnuti'])
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, dnes: '2027-01-19', rozhodnute: 1, sNavrhem: 3 }), ['seznam'])
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, dnes: '2027-01-19', rozhodnute: 4, zverejnenoAt: protokolAt }), [])
})

test('návrhy hotové před nahlížením rozhodnutí neuzavřou', () => {
  const k = postupZapisu({ ...zaklad, uzavrenoAt, protokolAt, sNavrhem: 4, dnes: '2027-01-17' })
  assert.equal(k.find((x) => x.klic === 'rozhodnuti')?.stav, 'ceka')
})

test('bez termínu nahlížení a bez žádostí se k rozhodnutí nedojde', () => {
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, terminNahlizeni: null }), ['nahlizeni'])
  assert.deepEqual(naRade({ uzavrenoAt, protokolAt, odeslane: 0, dnes: '2027-01-19' }), ['rozhodnuti'])
})
