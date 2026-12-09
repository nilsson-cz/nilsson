import { test } from 'node:test'
import assert from 'node:assert/strict'
import { denTydne, isoTyden, klicPovinnosti, naplanuj, type LogRadek, type Vstup } from './upozorneni'
import type { StavRadek } from './data'

const V2 = { id: 'v20', dokument_id: 'd1', major: 2, minor: 0, platnost_od: '2026-12-01', popis_zmen: 'Nová pravidla šaten.', priorita: false }
const V21 = { ...V2, id: 'v21', minor: 1, popis_zmen: 'Překlep.' }
const D1 = { id: 'd1', nazev: 'Provozní řád', datum_revize: null as string | null }

function r(o: Partial<StavRadek>): StavRadek {
  return {
    staff_id: 's1', dokument_id: 'd1', verze_id: 'v21', major: 2, minor: 1, stav: 'ceka', lhuta_do: '2026-12-20',
    potvrzeni_id: null, potvrzeno_at: null, potvrzeno_verze: null, cyklus_od: null, ...o,
  }
}

function vstup(o: Partial<Vstup>): Vstup {
  return {
    dnes: '2026-12-08', baseUrl: 'https://x.cz', stav: [r({})], verze: [V2, V21], dokumenty: [D1],
    lide: [{ id: 's1', employmentStart: '2020-09-01', reditel: false }], log: [], ...o,
  }
}

const log = (typ: string, klic: string, kdy = '2026-12-01T07:30:00Z', staff_id = 's1'): LogRadek => ({ typ, staff_id, klic, odeslano_at: kdy })
const K = klicPovinnosti('v20', null)

test('datumové pomůcky', () => {
  assert.equal(denTydne('2026-12-07'), 1) // pondělí
  assert.equal(denTydne('2026-12-13'), 7)
  assert.equal(isoTyden('2026-12-08'), '2026-W50')
  assert.equal(isoTyden('2027-01-01'), '2026-W53')
})

test('nová povinnost: klíč hlavní verze, popis změn M.0, jen jednou', () => {
  const [z] = naplanuj(vstup({}))
  assert.equal(z.typ, 'povinnost')
  assert.deepEqual(z.polozky, [{ typ: 'povinnost', klic: K, dokumentId: 'd1', verzeId: 'v20' }])
  assert.match(z.text, /Provozní řád 2\.1/)
  assert.match(z.text, /Nová pravidla šaten/)
  assert.match(z.text, /https:\/\/x\.cz\/dashboard\/pravidla/)
  assert.equal(naplanuj(vstup({ log: [log('povinnost', K)] })).length, 0)
})

test('potvrzeno / netýká se → nic', () => {
  assert.equal(naplanuj(vstup({ stav: [r({ stav: 'potvrzeno' })] })).length, 0)
  assert.equal(naplanuj(vstup({ stav: [r({ stav: 'netyka' })] })).length, 0)
})

test('připomínka 3 dny před lhůtou, jednou', () => {
  const zaklad = { log: [log('povinnost', K)], stav: [r({ lhuta_do: '2026-12-11' })] }
  const [z] = naplanuj(vstup(zaklad))
  assert.equal(z.typ, 'pred_lhutou')
  assert.equal(naplanuj(vstup({ ...zaklad, stav: [r({ lhuta_do: '2026-12-12' })] })).length, 0)
  assert.equal(naplanuj(vstup({ ...zaklad, log: [...zaklad.log, log('pred_lhutou', K)] })).length, 0)
})

test('po lhůtě: hned, pak po 7 dnech, nejvýš 3×', () => {
  const s = [r({ stav: 'po_lhute', lhuta_do: '2026-12-05' })]
  const [z1] = naplanuj(vstup({ stav: s, log: [log('povinnost', K)] }))
  assert.equal(z1.polozky[0].klic, `${K}:1`)
  assert.equal(naplanuj(vstup({ stav: s, log: [log('povinnost', K), log('po_lhute', `${K}:1`, '2026-12-03T07:30:00Z')] })).length, 0)
  const [z2] = naplanuj(vstup({ stav: s, log: [log('povinnost', K), log('po_lhute', `${K}:1`, '2026-12-01T07:30:00Z')] }))
  assert.equal(z2.polozky[0].klic, `${K}:2`)
  const tri = [1, 2, 3].map((n) => log('po_lhute', `${K}:${n}`, '2026-11-01T07:30:00Z'))
  assert.equal(naplanuj(vstup({ stav: s, log: [log('povinnost', K), ...tri] })).length, 0)
})

test('nováček dostane uvítání místo povinnosti, jen jednou', () => {
  const lide = [{ id: 's1', employmentStart: '2026-12-01', reditel: false }]
  const [z] = naplanuj(vstup({ lide }))
  assert.equal(z.typ, 'uvitani')
  assert.match(z.text, /Vítej/)
  assert.equal(z.polozky[0].typ, 'uvitani')
  // druhý dokument později → už běžná povinnost
  const [z2] = naplanuj(vstup({ lide, log: [log('uvitani', 'jiny:-')] }))
  assert.equal(z2.typ, 'povinnost')
})

test('přeškolení: nový cyklus = nová povinnost s klíčem cyklu', () => {
  const s = [r({ cyklus_od: '2027-12-01', verze_id: 'v21' })]
  const [z] = naplanuj(vstup({ stav: s, log: [log('povinnost', K)], dnes: '2027-12-02' }))
  assert.equal(z.polozky[0].klic, klicPovinnosti('v20', '2027-12-01'))
  assert.match(z.text, /přeškolení \(výročí 1\. 12\. 2027\)/)
})

test('víc položek jednoho člověka = jedna zpráva', () => {
  const D2 = { id: 'd2', nazev: 'Školní řád', datum_revize: null }
  const V = { ...V2, id: 'x10', dokument_id: 'd2', major: 1 }
  const zpravy = naplanuj(
    vstup({
      dokumenty: [D1, D2],
      verze: [V2, V21, V],
      stav: [r({}), r({ dokument_id: 'd2', verze_id: 'x10', major: 1, minor: 0, stav: 'po_lhute', lhuta_do: '2026-12-01' })],
      log: [log('povinnost', klicPovinnosti('x10', null))],
    }),
  )
  assert.equal(zpravy.length, 1)
  assert.equal(zpravy[0].polozky.length, 2)
  assert.match(zpravy[0].text, /k potvrzení[\s\S]*uplynula/)
})

test('jenPovinnosti / jenDokument (okamžité odeslání)', () => {
  const s = [r({ stav: 'po_lhute', lhuta_do: '2026-12-01' })]
  assert.equal(naplanuj(vstup({ stav: s, log: [log('povinnost', K)], jenPovinnosti: true })).length, 0)
  assert.equal(naplanuj(vstup({ jenDokument: 'jiny' })).length, 0)
})

test('ředitel: pondělní souhrn po lhůtě a revize s připomínkou po 30 dnech', () => {
  const lide = [
    { id: 's1', employmentStart: '2020-01-01', reditel: false },
    { id: 'r1', employmentStart: '2020-01-01', reditel: true },
  ]
  const s = [r({ stav: 'po_lhute', lhuta_do: '2026-12-01' })]
  const pondeli = naplanuj(vstup({ dnes: '2026-12-07', lide, stav: s, log: [log('povinnost', K), log('po_lhute', `${K}:1`, '2026-12-06T07:00:00Z')] }))
  const souhrn = pondeli.find((z) => z.staffId === 'r1')!
  assert.equal(souhrn.typ, 'souhrn_reditel')
  assert.match(souhrn.text, /Provozní řád 2\.1: 1 člověk/)
  assert.equal(naplanuj(vstup({ dnes: '2026-12-08', lide, stav: [] })).length, 0)

  const dok = [{ ...D1, datum_revize: '2026-11-01' }]
  const [rev] = naplanuj(vstup({ lide, stav: [], dokumenty: dok }))
  assert.deepEqual(rev.polozky[0], { typ: 'revize', klic: 'd1:2026-11-01', dokumentId: 'd1', verzeId: null })
  const poslano = [log('revize', 'd1:2026-11-01', '2026-11-01T07:00:00Z', 'r1')]
  const [rev2] = naplanuj(vstup({ lide, stav: [], dokumenty: dok, log: poslano }))
  assert.equal(rev2.polozky[0].klic, 'd1:2026-11-01:2')
  assert.equal(naplanuj(vstup({ lide, stav: [], dokumenty: dok, log: [...poslano, log('revize', 'd1:2026-11-01:2', '2026-12-01T07:00:00Z', 'r1')] })).length, 0)
})
