// Spuštění: npx tsx --test lib/zamestnanci/dotaznik.test.ts
// Testovací údaje jsou smyšlené (RČ a účty jen splňují kontrolní součty).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  jePlatnyCeskyUcet, jePlatnyIban, mapujNaJadro, normalizujDotaznik, prazdnyDotaznik,
  predvyplnZRc, validujDotaznik, type DotaznikV1,
} from './dotaznik'

function uplny(): DotaznikV1 {
  const d = prazdnyDotaznik('Jana', 'Testová')
  d.identita = {
    ...d.identita, rodne_cislo: '855115/0003', datum_narozeni: '1985-01-15', pohlavi: 'Z',
    rodne_prijmeni: 'Vzorová', misto_narozeni_obec: 'Teplice', rodinny_stav: 'svobodny',
  }
  d.kontakt.telefon = '+420 777 123 456'
  d.adresy.trvala = { obec: 'Teplice', ulice: 'Testovací', cislo: '1', psc: '41501', ruian_kod: '1', validated_at: '2026-01-01T00:00:00Z', country: 'CZ' }
  d.vzdelani.nejvyssi = 'magistr'
  d.mzdove = { zdravotni_pojistovna: '111', cislo_pojistence: '', ucet: '19-2000145399/0800', iban: '', bic: '' }
  d.prohlaseni.duchod.ano = false
  d.prohlaseni.postizeni.ano = false
  d.prohlaseni.srazky.ano = false
  d.prohlaseni.evidence_up.ano = false
  d.prohlaseni.jina_vydelecna.ano = false
  d.potvrzeni = { pravdivost: true, gdpr: true }
  return d
}

test('účet a IBAN', () => {
  assert.equal(jePlatnyCeskyUcet('19-2000145399/0800'), true)
  assert.equal(jePlatnyCeskyUcet('2000145399/0800'), true)
  assert.equal(jePlatnyCeskyUcet('2000145398/0800'), false)
  assert.equal(jePlatnyCeskyUcet('2000145399'), false)
  assert.equal(jePlatnyIban('CZ65 0800 0000 1920 0014 5399'), true)
  assert.equal(jePlatnyIban('CZ65 0800 0000 1920 0014 5398'), false)
})

test('úplný dotazník projde', () => {
  assert.deepEqual(validujDotaznik(uplny(), { naOdeslani: true }), [])
})

test('rozpracovaný prázdný dotazník: žádné chyby, při odeslání ano', () => {
  const d = prazdnyDotaznik()
  assert.deepEqual(validujDotaznik(d, { naOdeslani: false }), [])
  assert.ok(validujDotaznik(d, { naOdeslani: true }).length > 5)
})

test('RČ: neplatné a nesoulad s datem narození', () => {
  const d = uplny()
  d.identita.rodne_cislo = '855115/0004'
  assert.ok(validujDotaznik(d, { naOdeslani: false }).some((c) => c.pole === 'rodne_cislo'))
  const e = uplny()
  e.identita.datum_narozeni = '1985-01-16'
  assert.ok(validujDotaznik(e, { naOdeslani: false }).some((c) => c.pole === 'datum_narozeni'))
})

test('cizinec: RČ nepovinné, povinné údaje o pobytu', () => {
  const d = uplny()
  d.identita.statni_prislusnost = 'SK'
  d.identita.rodne_cislo = ''
  const chyby = validujDotaznik(d, { naOdeslani: true })
  assert.ok(!chyby.some((c) => c.pole === 'rodne_cislo'))
  assert.ok(chyby.some((c) => c.sekce === 'cizinec'))
})

test('podmíněné detaily prohlášení', () => {
  const d = uplny()
  d.prohlaseni.duchod.ano = true
  assert.ok(validujDotaznik(d, { naOdeslani: true }).some((c) => c.pole === 'duchod'))
})

test('normalizace zahodí cizí klíče a doplní chybějící', () => {
  const n = normalizujDotaznik({ identita: { jmeno: 'A', hack: 'x' }, deti: [{ jmeno: 'B' }], nesmysl: 1 })
  assert.equal(n.identita.jmeno, 'A')
  assert.equal((n.identita as Record<string, unknown>).hack, undefined)
  assert.equal(n.deti[0].datum_narozeni, '')
  assert.equal((n as Record<string, unknown>).nesmysl, undefined)
  assert.equal(n.prohlaseni.duchod.ano, null)
})

test('předvyplnění z RČ a mapování na jádro', () => {
  const d = prazdnyDotaznik()
  d.identita.rodne_cislo = '9003140003'
  const p = predvyplnZRc(d)
  assert.equal(p.identita.datum_narozeni, '1990-03-14')
  assert.equal(p.identita.pohlavi, 'M')
  const j = mapujNaJadro(uplny())
  assert.equal(j.birth_number, '855115/0003')
  assert.equal(j.cislo_uctu, '19-2000145399/0800')
  assert.equal(j.misto_narozeni, 'Teplice')
})

test('slozDotaznik vrátí dotazník z karty (round-trip)', async () => {
  const { slozDotaznik, mapujNaJadro, zbytekDotazniku, prazdnyDotaznik, popisZmen } = await import('./dotaznik')
  const d = prazdnyDotaznik('Jana', 'Testová')
  d.identita = { ...d.identita, titul_pred: 'Mgr.', rodne_cislo: '855115/0003', datum_narozeni: '1985-01-15', pohlavi: 'Z',
    rodne_prijmeni: 'Vzorová', misto_narozeni_obec: 'Drážďany', misto_narozeni_stat: 'DE', rodinny_stav: 'svobodny' }
  d.kontakt.telefon = '+420777000000'
  d.deti = [{ jmeno: 'Petr', datum_narozeni: '2015-03-02' }]
  d.mzdove = { ...d.mzdove, zdravotni_pojistovna: '111', ucet: '19-2000145399/0800' }
  d.potvrzeni = { pravdivost: true, gdpr: true }
  const radek = { ...mapujNaJadro(d), dotaznik: JSON.parse(JSON.stringify(zbytekDotazniku(d))) }
  assert.deepEqual(slozDotaznik(radek, 'Jana', 'Testová'), d)

  // zahraniční účet: cislo_uctu = IBAN → zpět do pole IBAN, ne do čísla účtu
  const e = { ...d, mzdove: { ...d.mzdove, ucet: '', iban: 'DE89370400440532013000', bic: 'COBADEFFXXX' } }
  const r2 = { ...mapujNaJadro(e), dotaznik: JSON.parse(JSON.stringify(zbytekDotazniku(e))) }
  assert.deepEqual(slozDotaznik(r2, 'Jana', 'Testová').mzdove, e.mzdove)

  assert.equal(slozDotaznik(null, 'Jan', 'Nový').identita.prijmeni, 'Nový')
  assert.equal(popisZmen(['telefon', 'titul_pred', 'titul_za', 'dotaznik.deti']), 'telefon, titul, děti')
})
