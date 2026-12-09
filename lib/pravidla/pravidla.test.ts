// Spuštění: npx tsx --test lib/pravidla/pravidla.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dalsiCislo, formatVerze } from './cislovani'
import { stavVerze, type VerzeProStav } from './stav-verze'
import { rozmisteniBoxu, bodBoxu, zmenseniObsahu, PRUH, BOX } from './razitko-layout'
import { generateKod, normalizeKod, formatKod } from '../overeni-kod'

test('číslování verzí', () => {
  assert.deepEqual(dalsiCislo(null, false), { major: 1, minor: 0 }) // první je vždy 1.0
  assert.deepEqual(dalsiCislo({ major: 1, minor: 0 }, true), { major: 2, minor: 0 })
  assert.deepEqual(dalsiCislo({ major: 2, minor: 0 }, false), { major: 2, minor: 1 })
  assert.deepEqual(dalsiCislo({ major: 2, minor: 3 }, true), { major: 3, minor: 0 })
  assert.equal(formatVerze({ major: 2, minor: 1 }), '2.1')
})

const v = (id: string, major: number, minor: number, platnost_od: string): VerzeProStav => ({ id, major, minor, platnost_od })

test('stav verze', () => {
  const v1 = v('a', 1, 0, '2026-01-01')
  const v2 = v('b', 2, 0, '2027-02-01') // budoucí
  const dnes = '2026-12-08'
  assert.deepEqual(stavVerze(v1, [v1, v2], null, dnes), { stav: 'aktualni', nastupce: v2 })
  assert.deepEqual(stavVerze(v2, [v1, v2], null, dnes), { stav: 'budouci', platnost_od: '2027-02-01' })
  // po účinnosti v2
  assert.deepEqual(stavVerze(v1, [v1, v2], null, '2027-02-01'), { stav: 'nahrazena', ucinna: v2, drobna: false })
  // drobná oprava
  const v11 = v('c', 1, 1, '2026-06-01')
  assert.deepEqual(stavVerze(v1, [v1, v11], null, dnes), { stav: 'nahrazena', ucinna: v11, drobna: true })
  assert.deepEqual(stavVerze(v11, [v1, v11], null, dnes), { stav: 'aktualni', nastupce: null })
  // zrušení
  assert.deepEqual(stavVerze(v1, [v1], '2026-12-01', dnes), { stav: 'zruseno', zruseno_k: '2026-12-01' })
  assert.deepEqual(stavVerze(v1, [v1], '2027-01-01', dnes), { stav: 'aktualni', nastupce: null })
  // nejbližší ze dvou budoucích
  const v3 = v('d', 3, 0, '2027-09-01')
  assert.deepEqual(stavVerze(v1, [v1, v2, v3], null, dnes), { stav: 'aktualni', nastupce: v2 })
})

test('kódy', () => {
  const k = generateKod((n) => new Uint8Array(n).map((_, i) => i * 7))
  assert.match(k, /^[A-Z2-9]{12}$/)
  assert.equal(normalizeKod(formatKod(k).toLowerCase()), k)
  assert.equal(normalizeKod('ABC'), null)
})

test('rozmístění boxu respektuje CropBox a rotaci', () => {
  const crop = { x: 0, y: 0, width: 595, height: 842 }
  const r0 = rozmisteniBoxu(crop, 0)
  // pravý horní roh A4 na výšku
  assert.equal(r0.x, 595 - 14 - 168)
  assert.equal(r0.y, 842 - 14 - 56)
  assert.equal(r0.rotate, 0)
  // posunutý CropBox
  const r1 = rozmisteniBoxu({ x: 20, y: 30, width: 595, height: 842 }, 0)
  assert.equal(r1.x, 20 + 595 - 14 - 168)
  assert.equal(r1.y, 30 + 842 - 14 - 56)
  // rotace 90 (po směru): zobrazený pravý horní roh = nativní levý horní
  const r90 = rozmisteniBoxu(crop, 90)
  assert.equal(r90.rotate, 90)
  assert.equal(r90.x, 14 + 56)
  assert.equal(r90.y, 842 - 14 - 168)
  const r180 = rozmisteniBoxu(crop, 180)
  assert.equal(r180.x, 14 + 168)
  assert.equal(r180.y, 14 + 56)
  const r270 = rozmisteniBoxu(crop, 270)
  assert.equal(r270.x, 595 - 14 - 56)
  assert.equal(r270.y, 14 + 168)
  // horní pravý roh boxu (168, 56) leží u odpovídajícího nativního rohu
  assert.deepEqual(bodBoxu(r90, 168, 56), { x: 14, y: 842 - 14 })
  assert.deepEqual(bodBoxu(r270, 168, 56), { x: 595 - 14, y: 14 })
  assert.deepEqual(bodBoxu(r180, 168, 56), { x: 14, y: 14 })
})

import { parseVerzeMeta, plusMesice } from './vstup'

test('validace metadat verze', () => {
  const ok = parseVerzeMeta({ platnost_od: '2027-02-01', popis_zmen: ' nové ', lhuta_dni: '14', cilove_role: ['guide', 'guide'] })
  assert.ok(ok.ok)
  if (ok.ok) {
    assert.deepEqual(ok.data.cilove_role, ['guide'])
    assert.equal(ok.data.vyzaduje_potvrzeni, true)
    assert.equal(ok.data.popis_zmen, 'nové')
  }
  assert.equal(parseVerzeMeta({ platnost_od: '2027-02-01', popis_zmen: 'x', lhuta_dni: 16 }).ok, false) // § 305
  assert.equal(parseVerzeMeta({ platnost_od: '2027-02-30', popis_zmen: 'x', lhuta_dni: 14 }).ok, false)
  assert.equal(parseVerzeMeta({ platnost_od: '2027-02-01', popis_zmen: '  ', lhuta_dni: 14 }).ok, false)
  assert.equal(parseVerzeMeta({ platnost_od: '2027-02-01', popis_zmen: 'x', lhuta_dni: 14, cilove_role: ['hacker'] }).ok, false)
})

test('plus měsíce', () => {
  assert.equal(plusMesice('2026-12-08', 12), '2027-12-08')
  assert.equal(plusMesice('2024-02-29', 12), '2025-02-28')
  assert.equal(plusMesice('2026-01-31', 1), '2026-02-28')
})

test('zmenšený obsah končí pod QR boxem při každé rotaci', () => {
  const crop = { x: 20, y: 30, width: 595, height: 842 }
  // nativní → zobrazené souřadnice (inverze k razitko-layout)
  const naZobrazeni = (rot: number, x: number, y: number): [number, number] => {
    const [lx, ly] = [x - crop.x, y - crop.y]
    if (rot === 0) return [lx, ly]
    if (rot === 90) return [ly, crop.width - lx]
    if (rot === 180) return [crop.width - lx, crop.height - ly]
    return [crop.height - ly, lx]
  }
  for (const rot of [0, 90, 180, 270]) {
    const z = zmenseniObsahu(crop, rot)
    const vyskaZobr = rot % 180 ? crop.width : crop.height
    assert.ok(z.s > 0.85 && z.s < 1)
    // všechny rohy strany po zmenšení: nejvyšší bod v zobrazení = výška − PRUH
    const rohy = [
      [crop.x, crop.y],
      [crop.x + crop.width, crop.y],
      [crop.x, crop.y + crop.height],
      [crop.x + crop.width, crop.y + crop.height],
    ].map(([x, y]) => naZobrazeni(rot, z.s * x + z.tx, z.s * y + z.ty))
    const horni = Math.max(...rohy.map((r) => r[1]))
    const dolni = Math.min(...rohy.map((r) => r[1]))
    assert.ok(Math.abs(horni - (vyskaZobr - PRUH)) < 1e-6, `rot ${rot}: horní hrana ${horni}`)
    assert.ok(Math.abs(dolni) < 1e-6, `rot ${rot}: dolní hrana zůstává`)
    // spodek boxu leží nad zmenšeným obsahem
    assert.ok(vyskaZobr - BOX.okraj - BOX.vyska >= horni)
  }
})

import { cyklusOd } from './cyklus'

test('cyklus přeškolení = poslední výročí platnosti (zrcadlo SQL pravidla_cyklus)', () => {
  assert.equal(cyklusOd('2026-09-01', 12, '2027-08-31'), null)
  assert.equal(cyklusOd('2026-09-01', 12, '2027-09-01'), '2027-09-01')
  assert.equal(cyklusOd('2026-09-01', 12, '2029-03-15'), '2028-09-01')
  assert.equal(cyklusOd('2026-08-31', 6, '2027-02-27'), null)
  assert.equal(cyklusOd('2026-08-31', 6, '2027-02-28'), '2027-02-28')
  // výročí se počítá vždy od platnosti, ne od předchozího (zkráceného) výročí
  assert.equal(cyklusOd('2026-08-31', 6, '2027-08-31'), '2027-08-31')
  assert.equal(cyklusOd('2028-02-29', 12, '2029-03-01'), '2029-02-28')
  assert.equal(cyklusOd('2026-09-01', 24, '2028-08-31'), null)
  assert.equal(cyklusOd('2026-09-01', null, '2030-01-01'), null)
  assert.equal(cyklusOd(null, 12, '2030-01-01'), null)
})

import { sestavVerejne } from './verejne'

test('veřejný seznam: jen účinná zveřejněná verze živého dokumentu', () => {
  const v = (o: Partial<Parameters<typeof sestavVerejne>[0]['verze'][number]>) => ({
    id: 'x', dokument_id: 'd1', major: 1, minor: 0, platnost_od: '2026-01-01', cj: null, schvalil: null, kod: 'AAAAAAAAAAAA', zverejnit_web: true, ...o,
  })
  const zaklad = {
    dnes: '2026-12-08', baseUrl: 'https://n.cz',
    kategorie: [{ id: 'k1', nazev: 'Školní legislativa', poradi: 10 }],
    dokumenty: [{ id: 'd1', kategorie_id: 'k1', nazev: 'Školní řád', zruseno_k: null }],
  }
  const [p] = sestavVerejne({ ...zaklad, verze: [v({}), v({ minor: 1, kod: 'BBBBBBBBBBBB', platnost_od: '2026-06-01' })] })
  assert.equal(p.verze, '1.1')
  assert.equal(p.pdf_url, 'https://n.cz/overeni/BBBBBBBBBBBB/pdf')
  // nejnovější účinná je interní → dokument se neukáže (ne starší veřejná)
  assert.equal(sestavVerejne({ ...zaklad, verze: [v({}), v({ major: 2, zverejnit_web: false, kod: 'CCCCCCCCCCCC' })] }).length, 0)
  // budoucí veřejná verze jako „připravená"
  const [b] = sestavVerejne({ ...zaklad, verze: [v({}), v({ major: 2, platnost_od: '2027-01-01', kod: 'DDDDDDDDDDDD' })] })
  assert.deepEqual(b.pripravena, { verze: '2.0', platnost_od: '2027-01-01', pdf_url: 'https://n.cz/overeni/DDDDDDDDDDDD/pdf' })
  // zrušený dokument zmizí
  assert.equal(sestavVerejne({ ...zaklad, dokumenty: [{ ...zaklad.dokumenty[0], zruseno_k: '2026-12-01' }], verze: [v({})] }).length, 0)
})

import { bezOdpovedi, otisk, snimek, validujSadu, vyhodnot, zFormulare } from './kviz'

test('kvíz: validace sady', () => {
  const dobra = [{ text: 'Kdy se zamyká škola?', moznosti: ['v 17:00', ' v 18:00 '], spravna: 1, vysvetleni: '' }]
  const r = validujSadu(dobra)
  assert.ok(r.ok)
  if (r.ok) assert.deepEqual(r.otazky[0], { text: 'Kdy se zamyká škola?', moznosti: ['v 17:00', 'v 18:00'], spravna: 1, vysvetleni: null, zdroj: 'rucne' })
  assert.equal(validujSadu([]).ok, true)
  assert.equal(validujSadu(Array(6).fill(dobra[0])).ok, false)
  const spatne = validujSadu([{ text: 'Kdy?', moznosti: ['a', 'A'], spravna: 3 }])
  assert.ok(!spatne.ok)
  if (!spatne.ok) assert.equal(spatne.chyby.length, 3) // krátký text, duplicita, správná mimo
  assert.equal(validujSadu('x').ok, false)
})

test('kvíz: formulář přepočte index po vynechání prázdných možností', () => {
  const o = zFormulare(' Otázka jedna ', ['A', '', 'C', ''], 2, ' ', 'ai_upraveno')
  assert.deepEqual(o, { text: 'Otázka jedna', moznosti: ['A', 'C'], spravna: 1, vysvetleni: null, zdroj: 'ai_upraveno' })
  assert.equal(zFormulare('Otázka dvě', ['A', 'B', ''], 2, '', 'rucne').spravna, -1)
})

test('kvíz: vyhodnocení, snímek, veřejná podoba, otisk', () => {
  const otazky = [
    { text: 'Otázka 1', moznosti: ['a', 'b'], spravna: 0, vysvetleni: 'proto' },
    { text: 'Otázka 2', moznosti: ['a', 'b', 'c'], spravna: 2, vysvetleni: null },
  ]
  assert.deepEqual(vyhodnot(otazky, [0, 2]), [])
  assert.deepEqual(vyhodnot(otazky, [1, 2]), [1])
  assert.deepEqual(vyhodnot(otazky, [0]), [2])
  assert.deepEqual(vyhodnot(otazky, ['0', 2.0]), [1])
  assert.deepEqual(vyhodnot(otazky, null), [1, 2])
  const v = bezOdpovedi(otazky)
  assert.deepEqual(v[1], { poradi: 2, text: 'Otázka 2', moznosti: ['a', 'b', 'c'] })
  assert.ok(!('spravna' in v[0]))
  assert.deepEqual(snimek(otazky, [0, 2])[1], { poradi: 2, text: 'Otázka 2', moznosti: ['a', 'b', 'c'], odpoved: 2, spravna: 2 })
  assert.equal(otisk(otazky), otisk(v))
  assert.notEqual(otisk(otazky), otisk([{ ...otazky[0], text: 'Jiná' }, otazky[1]]))
})

import { parseDokumentMeta } from './vstup'

test('dokument: Seznámit rodiče (pro_rodice) z formuláře', () => {
  const zaklad = { kategorie_id: '00000000-0000-4000-8000-000000000001', nazev: 'Školní řád' }
  const p = (x: unknown) => {
    const r = parseDokumentMeta({ ...zaklad, pro_rodice: x })
    assert.ok(r.ok)
    return r.ok && r.data.pro_rodice
  }
  assert.equal(p(true), true)
  assert.equal(p('on'), true)
  assert.equal(p(false), false)
  assert.equal(p(undefined), false)
  assert.equal(p('ano'), false)
})
