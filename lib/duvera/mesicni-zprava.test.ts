import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dalsiMesic, jeMesic, nazevMesice, precistData, predchoziMesic, sestavZpravu, type PodnetProZpravu } from './mesicni-zprava'

const p = (o: Partial<PodnetProZpravu> = {}): PodnetProZpravu => ({
  zdroj: 'web', tema: 'sikana', stav: 'resi_se', vyrazeno: false, hodinDoReakce: null, ...o,
})

test('prázdný měsíc', () => {
  const d = sestavZpravu('2026-11-01', [], 2)
  assert.equal(d.celkem, 0)
  assert.deepEqual(d.temata, [])
  assert.equal(d.dalsiTemata, 0)
  assert.equal(d.medianDnuReakce, null)
  assert.equal(d.starsiOtevrene, 2)
})

test('témata pod 3 se slučují, jiné a bez tématu jdou do dalších', () => {
  const d = sestavZpravu('2026-11-01', [
    p(), p(), p({ stav: 'uzavreno' }),
    p({ tema: 'rodina' }), p({ tema: 'rodina' }),
    p({ tema: null }), p({ tema: 'jine' }), p({ tema: 'jine' }), p({ tema: 'jine' }),
  ], 0)
  assert.deepEqual(d.temata, [{ nazev: 'Šikana / ubližování', pocet: 3 }])
  assert.equal(d.dalsiTemata, 6)
  assert.equal(d.vyreseno, 1)
  assert.equal(d.resiSe, 8)
})

test('vyřazené se počítají zvlášť a nejsou v tématech ani stavech', () => {
  const d = sestavZpravu('2026-11-01', [
    p({ vyrazeno: true, stav: 'uzavreno', zdroj: 'papir' }), p(), p({ zdroj: 'papir' }),
  ], 0)
  assert.equal(d.celkem, 3)
  assert.equal(d.web, 1)
  assert.equal(d.papir, 2)
  assert.equal(d.vyrazeno, 1)
  assert.equal(d.vyreseno + d.resiSe, 2)
  assert.equal(d.vyreseno, 0)
})

test('medián dnů do reakce jen z webu', () => {
  const d = sestavZpravu('2026-11-01', [
    p({ hodinDoReakce: 12 }), p({ hodinDoReakce: 36 }), p({ hodinDoReakce: 60 }), p({ zdroj: 'papir', hodinDoReakce: 0 }),
  ], 0)
  assert.equal(d.medianDnuReakce, 1.5)
})

test('měsíce', () => {
  assert.equal(predchoziMesic('2026-01-15'), '2025-12-01')
  assert.equal(predchoziMesic('2026-12-03'), '2026-11-01')
  assert.equal(dalsiMesic('2026-12-01'), '2027-01-01')
  assert.equal(nazevMesice('2026-11-01'), 'listopad 2026')
  assert.ok(jeMesic('2026-09-01'))
  assert.ok(!jeMesic('2026-09-02'))
  assert.ok(!jeMesic('2026-13-01'))
})

test('precistData odmítne cizí tvar', () => {
  assert.equal(precistData(null), null)
  assert.equal(precistData({ verze: 2 }), null)
  const d = sestavZpravu('2026-11-01', [p()], 0)
  assert.deepEqual(precistData(JSON.parse(JSON.stringify(d))), d)
})
