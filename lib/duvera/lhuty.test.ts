import { test } from 'node:test'
import assert from 'node:assert/strict'
import { datumPraha, krokLhuty, skolniDnyOd } from './lhuty'

const nic = new Set<string>()

test('pondělí → středa = 2 školní dny', () => {
  assert.equal(skolniDnyOd('2026-11-30', '2026-12-02', nic), 2)
})

test('stejný den = 0', () => {
  assert.equal(skolniDnyOd('2026-12-02', '2026-12-02', nic), 0)
})

test('víkend se nepočítá: pátek → pondělí = 1', () => {
  assert.equal(skolniDnyOd('2026-12-04', '2026-12-07', nic), 1)
})

test('napsal v sobotu, pondělí = 1, úterý = 2', () => {
  assert.equal(skolniDnyOd('2026-12-05', '2026-12-07', nic), 1)
  assert.equal(skolniDnyOd('2026-12-05', '2026-12-08', nic), 2)
})

test('prázdniny se nepočítají', () => {
  // út 22. 12. → po 4. 1.: 23.–31. 12. a 1. 1. volno, zbytek víkendy → jen 4. 1.
  const volno = new Set(['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'])
  assert.equal(skolniDnyOd('2026-12-22', '2027-01-04', volno), 1)
})

test('datum v budoucnu/minulosti obráceně = 0', () => {
  assert.equal(skolniDnyOd('2026-12-10', '2026-12-01', nic), 0)
})

test('datumPraha: pozdní večer UTC je už další den v Praze', () => {
  assert.equal(datumPraha('2026-12-02T23:30:00Z'), '2026-12-03')
  assert.equal(datumPraha('2026-07-01T22:30:00Z'), '2026-07-02')
})

test('krokLhuty', () => {
  const l = { lhutaPripominka: 2, lhutaEskalace: 4 }
  assert.equal(krokLhuty({ stupen: 0, dny: 1, ...l }), 'nic')
  assert.equal(krokLhuty({ stupen: 0, dny: 2, ...l }), 'pripominka')
  assert.equal(krokLhuty({ stupen: 0, dny: 9, ...l }), 'pripominka')
  assert.equal(krokLhuty({ stupen: 1, dny: 3, ...l }), 'nic')
  assert.equal(krokLhuty({ stupen: 1, dny: 4, ...l }), 'eskalace')
  assert.equal(krokLhuty({ stupen: 2, dny: 20, ...l }), 'nic')
})
