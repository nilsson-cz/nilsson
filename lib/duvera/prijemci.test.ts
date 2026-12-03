// Spuštění: npx tsx --test lib/duvera/prijemci.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prijemciUpozorneni } from './prijemci'

test('vyloučený nikdy nedostane upozornění', () => {
  assert.deepEqual(
    prijemciUpozorneni([
      { staff_id: 'a', role: 'vybrany' },
      { staff_id: 'b', role: 'druhy' },
      { staff_id: 'c', role: 'vyloucen' },
    ]),
    ['a', 'b'],
  )
})

test('i kdyby byla osoba omylem zároveň čtenář i vyloučená, upozornění nedostane', () => {
  assert.deepEqual(
    prijemciUpozorneni([
      { staff_id: 'a', role: 'vybrany' },
      { staff_id: 'a', role: 'vyloucen' },
      { staff_id: 'b', role: 'eskalace' },
    ]),
    ['b'],
  )
})

test('jenTyto zúží příjemce (eskalace jen nově přidaným), vyloučené nepropustí', () => {
  const ctenari = [
    { staff_id: 'a', role: 'vybrany' },
    { staff_id: 'b', role: 'eskalace' },
    { staff_id: 'c', role: 'vyloucen' },
  ]
  assert.deepEqual(prijemciUpozorneni(ctenari, ['b']), ['b'])
  assert.deepEqual(prijemciUpozorneni(ctenari, ['c']), [])
})
