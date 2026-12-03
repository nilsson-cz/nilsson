// Spuštění: npx tsx --test lib/duvera/kod.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generujKod, kodHmac, maTvarKodu, normalizujKod, pocetKombinaci, stejnyHmac } from './kod'
import { PRIDAVNA_JMENA, ZVIRATA, tvarPridavnehoJmena } from './slova'

process.env.DUVERA_CODE_PEPPER = 'test-pepper'

test('slova: přídavná jména končí na -ý nebo -í a jsou jednoslovná', () => {
  for (const p of PRIDAVNA_JMENA) assert.match(p, /^[a-záčďéěíňóřšťúůýž]+[ýí]$/, p)
})

test('slova: zvířata jsou jednoslovná', () => {
  for (const z of ZVIRATA) assert.match(z.slovo, /^[a-záčďéěíňóřšťúůýž]+$/, z.slovo)
})

test('slova: po odstranění diakritiky jsou navzájem různá', () => {
  const jmena = PRIDAVNA_JMENA.map(normalizujKod)
  assert.equal(new Set(jmena).size, jmena.length, 'duplicitní přídavné jméno')
  const zvirata = ZVIRATA.map(z => normalizujKod(z.slovo))
  assert.equal(new Set(zvirata).size, zvirata.length, 'duplicitní zvíře')
})

test('slova: žádné nevhodné zvíře ani přídavné jméno', () => {
  const zakazane = ['prase', 'krava', 'husa', 'opice', 'osel', 'krysa', 'ptak', 'bobr',
    'slepice', 'koza', 'vul', 'hlupy', 'zly', 'smutny', 'tlusty', 'horky', 'sladky', 'mokry']
  const vse = new Set([...PRIDAVNA_JMENA, ...ZVIRATA.map(z => z.slovo)].map(normalizujKod))
  for (const z of zakazane) assert.ok(!vse.has(z), z)
})

test('slova: dost kombinací (≥ 10 mil.)', () => {
  assert.ok(pocetKombinaci() >= 10_000_000, String(pocetKombinaci()))
})

test('tvar přídavného jména podle rodu', () => {
  assert.equal(tvarPridavnehoJmena('zelený', 'f'), 'zelená')
  assert.equal(tvarPridavnehoJmena('zelený', 'n'), 'zelené')
  assert.equal(tvarPridavnehoJmena('zelený', 'm'), 'zelený')
  assert.equal(tvarPridavnehoJmena('jarní', 'f'), 'jarní')
})

test('generujKod: tvar a shoda rodu', () => {
  // rnd vrací vždy 0 → první přídavné jméno, první zvíře, číslo 100
  const kod = generujKod(() => 0)
  assert.equal(kod, `${tvarPridavnehoJmena(PRIDAVNA_JMENA[0], ZVIRATA[0].rod)}-${ZVIRATA[0].slovo}-100`)
  const liska = ZVIRATA.findIndex(z => z.slovo === 'liška')
  const seq = [liska, 0, 382]
  assert.equal(generujKod(() => seq.shift()!), 'modrá-liška-482')
})

test('generujKod: náhodné kódy projdou normalizací a tvarem', () => {
  for (let i = 0; i < 500; i++) {
    const n = normalizujKod(generujKod())
    assert.ok(maTvarKodu(n), n)
  }
})

test('normalizujKod: diakritika, velikost, oddělovače', () => {
  assert.equal(normalizujKod('Zelená-Liška-482'), 'zelena-liska-482')
  assert.equal(normalizujKod('  zelena liska 482 '), 'zelena-liska-482')
  assert.equal(normalizujKod('ZELENA_LISKA__482'), 'zelena-liska-482')
  assert.equal(normalizujKod('zelená–liška—482'), 'zelena-liska-482')
})

test('maTvarKodu odmítne nesmysly', () => {
  assert.ok(!maTvarKodu(''))
  assert.ok(!maTvarKodu('zelena-liska'))
  assert.ok(!maTvarKodu('zelena-liska-48'))
  assert.ok(!maTvarKodu("x' or 1=1"))
})

test('kodHmac: stejný pro různé zápisy, jiný pro jiný kód, závisí na pepperu', () => {
  const a = kodHmac('Zelená liška 482')
  assert.equal(a, kodHmac('zelena-liska-482'))
  assert.notEqual(a, kodHmac('zelena-liska-483'))
  assert.ok(stejnyHmac(a, kodHmac('ZELENA LISKA 482')))
  assert.ok(!stejnyHmac(a, kodHmac('zelena-liska-483')))
  process.env.DUVERA_CODE_PEPPER = 'jiny-pepper'
  assert.notEqual(a, kodHmac('zelena-liska-482'))
  process.env.DUVERA_CODE_PEPPER = 'test-pepper'
})

test('kodHmac bez pepperu selže (fail-closed)', () => {
  delete process.env.DUVERA_CODE_PEPPER
  assert.throws(() => kodHmac('zelena-liska-482'))
  process.env.DUVERA_CODE_PEPPER = 'test-pepper'
})
