import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jeDiscordId, odhadZPozice, skolniRokZData } from './schvaleni'

test('odhad role z pozice', () => {
  assert.deepEqual(odhadZPozice('Asistentka pedagoga'), { role: 'assistant', typ: 'pedagogicky', sekundarni: [] })
  assert.deepEqual(odhadZPozice('vychovatelka ŠD'), { role: 'guide', typ: 'pedagogicky', sekundarni: ['vychovatel'] })
  assert.deepEqual(odhadZPozice('Průvodce 1. stupně'), { role: 'guide', typ: 'pedagogicky', sekundarni: [] })
  assert.deepEqual(odhadZPozice('učitel, metodik prevence'), { role: 'guide', typ: 'pedagogicky', sekundarni: ['metodik_prevence'] })
  assert.deepEqual(odhadZPozice('Výchovná poradkyně'), { role: 'vp', typ: 'pedagogicky', sekundarni: [] })
  assert.deepEqual(odhadZPozice('Účetní'), { role: 'readonly', typ: 'THP', sekundarni: [] })
  assert.deepEqual(odhadZPozice(''), { role: 'guide', typ: 'pedagogicky', sekundarni: [] })
})

test('školní rok z data', () => {
  assert.equal(skolniRokZData('2026-09-01'), '2026/2027')
  assert.equal(skolniRokZData('2027-01-15'), '2026/2027')
  assert.equal(skolniRokZData('2027-08-31'), '2026/2027')
})

test('Discord ID', () => {
  assert.equal(jeDiscordId('123456789012345678'), true)
  assert.equal(jeDiscordId('jana#1234'), false)
})
