// Spuštění: npx tsx --test lib/duvera/ctenari.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dalsiCtenar, vyberCtenare, type VstupCtenaru } from './ctenari'

const zaklad: VstupCtenaru = {
  vybrany: null,
  vylouceni: [],
  metodici: ['metodik'],
  nahradnici: ['vp', 'reditel'],
  maxVyloucenych: 3,
}

function ids(v: ReturnType<typeof vyberCtenare>) {
  assert.ok(v.ok)
  return v.ctenari.map(c => `${c.staffId}:${c.role}`)
}

test('vybraný třídní + metodik jako druhý', () => {
  assert.deepEqual(ids(vyberCtenare({ ...zaklad, vybrany: 'tridni' })), ['tridni:vybrany', 'metodik:druhy'])
})

test('„nevím" → metodik + první náhradník', () => {
  assert.deepEqual(ids(vyberCtenare(zaklad)), ['metodik:vybrany', 'vp:nahradnik'])
})

test('vybraný je sám metodik → druhý je náhradník', () => {
  assert.deepEqual(ids(vyberCtenare({ ...zaklad, vybrany: 'metodik' })), ['metodik:vybrany', 'vp:nahradnik'])
})

test('metodik vyloučen → náhradník jako druhý', () => {
  assert.deepEqual(
    ids(vyberCtenare({ ...zaklad, vybrany: 'tridni', vylouceni: ['metodik'] })),
    ['tridni:vybrany', 'vp:nahradnik'],
  )
})

test('„nevím" a metodik vyloučen → náhradníci', () => {
  assert.deepEqual(ids(vyberCtenare({ ...zaklad, vylouceni: ['metodik'] })), ['vp:nahradnik', 'reditel:nahradnik'])
})

test('vyloučení výchozích → pojistka najde náhradníka', () => {
  const v = vyberCtenare({ ...zaklad, vylouceni: ['metodik', 'vp'] })
  assert.deepEqual(ids(v), ['reditel:nahradnik'])
  assert.ok(v.ok)
  assert.deepEqual(v.vylouceni, ['metodik', 'vp'])
})

test('vyloučený nikdy není čtenářem (ani ředitel)', () => {
  for (const vylouceni of [['reditel'], ['metodik', 'reditel'], ['vp', 'reditel', 'metodik']]) {
    const v = vyberCtenare({ ...zaklad, vybrany: 'tridni', vylouceni })
    assert.ok(v.ok)
    for (const c of v.ctenari) assert.ok(!vylouceni.includes(c.staffId), `${c.staffId} v ${vylouceni}`)
  }
})

test('vybraný a zároveň vyloučený → chyba', () => {
  assert.deepEqual(vyberCtenare({ ...zaklad, vybrany: 'tridni', vylouceni: ['tridni'] }),
    { ok: false, chyba: 'vybrany_vyloucen' })
})

test('příliš mnoho vyloučených → chyba (duplicitní id se nepočítají)', () => {
  assert.deepEqual(vyberCtenare({ ...zaklad, vylouceni: ['a', 'b', 'c', 'd'] }),
    { ok: false, chyba: 'prilis_vyloucenych' })
  assert.ok(vyberCtenare({ ...zaklad, vylouceni: ['a', 'a', 'b', 'c'] }).ok)
})

test('nikdo nezbyl → zadny_ctenar', () => {
  assert.deepEqual(
    vyberCtenare({ ...zaklad, vylouceni: ['metodik', 'vp', 'reditel'] }),
    { ok: false, chyba: 'zadny_ctenar' },
  )
})

test('vybraný bez metodika i náhradníků → jeden čtenář stačí', () => {
  assert.deepEqual(ids(vyberCtenare({ ...zaklad, vybrany: 'tridni', metodici: [], nahradnici: [] })), ['tridni:vybrany'])
})

test('víc metodiků → druhý metodik má přednost před náhradníkem', () => {
  assert.deepEqual(ids(vyberCtenare({ ...zaklad, metodici: ['m1', 'm2'] })), ['m1:vybrany', 'm2:druhy'])
})

test('dalsiCtenar přeskočí stávající i vyloučené', () => {
  assert.equal(dalsiCtenar({ stavajici: ['tridni'], vylouceni: [], metodici: ['metodik'], nahradnici: ['vp'] }), 'metodik')
  assert.equal(dalsiCtenar({ stavajici: ['tridni', 'metodik'], vylouceni: ['vp'], metodici: ['metodik'], nahradnici: ['vp', 'reditel'] }), 'reditel')
  assert.equal(dalsiCtenar({ stavajici: ['metodik'], vylouceni: ['vp'], metodici: ['metodik'], nahradnici: ['vp'] }), null)
})
