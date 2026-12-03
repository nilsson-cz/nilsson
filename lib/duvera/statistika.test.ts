import { test } from 'node:test'
import assert from 'node:assert/strict'
import { souhrnStatistiky, type RadekStatistiky } from './statistika'

const r = (o: Partial<RadekStatistiky>): RadekStatistiky => ({
  mesic: '2026-11-01', zdroj: 'web', typ_pisatele: 'zak', tema: 'sikana', odpovezeno: true, hodin_do_reakce: 10, ...o,
})

test('prázdno', () => {
  const s = souhrnStatistiky([], '2026-01-01')
  assert.equal(s.celkem, 0)
  assert.equal(s.podilOdpovezenoWeb, null)
  assert.equal(s.medianHodinReakce, null)
})

test('měsíce, zdroje, témata, medián', () => {
  const s = souhrnStatistiky(
    [
      r({}),
      r({ hodin_do_reakce: 30 }),
      r({ mesic: '2026-12-01', zdroj: 'papir', tema: null, odpovezeno: true, hodin_do_reakce: null }),
      r({ mesic: '2026-12-01', odpovezeno: false, hodin_do_reakce: null, tema: 'uceni', typ_pisatele: 'rodic' }),
      r({ mesic: '2025-01-01' }), // mimo období
    ],
    '2026-01-15',
  )
  assert.equal(s.celkem, 4)
  assert.deepEqual(s.mesice, [
    { mesic: '2026-12-01', celkem: 2, web: 1, papir: 1 },
    { mesic: '2026-11-01', celkem: 2, web: 2, papir: 0 },
  ])
  assert.deepEqual(s.podleTematu[0], { tema: 'sikana', pocet: 2 })
  assert.equal(s.podilOdpovezenoWeb, 2 / 3)
  assert.equal(s.medianHodinReakce, 20)
})
