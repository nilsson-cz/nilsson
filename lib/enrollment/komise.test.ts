// Spuštění: npx tsx --test lib/enrollment/komise.test.ts (všechna data smyšlená)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  chybiKProtokolu, jePotrebaLosovat, kontrolaVztahu, nactiTabulku, oduvodneniKapacita,
  prijatiPodlePoradi, vysledky, type Body, type Podklady, type Uchazec,
} from './komise'

const b = (k: number, zbytek = 10): Body =>
  ({ komunikace: k, matematika: zbytek, grafomotorika: zbytek, socialni: zbytek, pozornost: zbytek, samostatnost: zbytek })
const u = (cislo: string, x: Partial<Uchazec> = {}): Uchazec =>
  ({ id: `u${cislo}`, cislo, jmeno: `Dítě ${cislo}`, vzdalenost: 10, sourozenec: false, los: null, ...x })
const clen = (id: string, hodnoti = true) => ({ id, jmeno: `Člen ${id}`, hodnoti })
const z = (clenId: string, cislo: string, body: Body) => ({ clenId, uchazecId: `u${cislo}`, body })
const poradi = (p: Podklady) => vysledky(p).map((r) => r.uchazec.cislo)

const zaklad: Podklady = {
  uchazeci: [u('1'), u('2'), u('3')],
  clenove: [clen('A'), clen('B'), clen('C')],
  vztahy: [],
  body: [
    z('A', '1', b(20)), z('B', '1', b(18)), z('C', '1', b(10)),
    z('A', '2', b(15)), z('B', '2', b(15)), z('C', '2', b(15)),
    z('A', '3', b(5)), z('B', '3', b(6)), z('C', '3', b(20)),
  ],
}

test('průměr, součet se vzdáleností a pořadí', () => {
  const [prvni] = vysledky(zaklad)
  assert.equal(prvni.uchazec.cislo, '1')
  assert.equal(prvni.prumery!.komunikace, 16)
  assert.equal(prvni.predpoklady, 66)
  assert.equal(prvni.celkem, 76)
  assert.deepEqual(poradi(zaklad), ['1', '2', '3'])
})

test('body člena se vztahem se nepočítají, ani kdyby v datech zůstaly', () => {
  const p = { ...zaklad, vztahy: [{ clenId: 'C', uchazecId: 'u3', duvod: 'rodič' }] }
  const r = vysledky(p).find((x) => x.uchazec.cislo === '3')!
  assert.equal(r.hodnotitelu, 2)
  assert.equal(r.prumery!.komunikace, 5.5)
})

test('shoda: sourozenec před ostatními, pak los', () => {
  const p: Podklady = {
    ...zaklad,
    uchazeci: [u('1'), u('2', { sourozenec: true }), u('3')],
    body: ['A', 'B'].flatMap((c) => ['1', '2', '3'].map((x) => z(c, x, b(10)))),
  }
  assert.equal(poradi(p)[0], '2')
  const v = vysledky(p)
  assert.deepEqual(v.map((r) => r.cekaNaLos), [false, true, true])
  assert.equal(jePotrebaLosovat(v, 1), true)
  assert.equal(jePotrebaLosovat(v, 2), true)
  assert.equal(jePotrebaLosovat(v, 3), false)
  const poLosu = { ...p, uchazeci: [u('1', { los: 3 }), u('2', { sourozenec: true, los: 2 }), u('3', { los: 1 })] }
  assert.deepEqual(poradi(poLosu), ['2', '3', '1'])
  assert.equal(vysledky(poLosu).some((r) => r.cekaNaLos), false)
})

test('shoda při různém počtu hodnotitelů nezávisí na zaokrouhlení', () => {
  const p: Podklady = {
    ...zaklad, uchazeci: [u('1'), u('2')],
    vztahy: [{ clenId: 'C', uchazecId: 'u2', duvod: 'rodič' }],
    body: [
      z('A', '1', b(10.1)), z('B', '1', b(10.2)), z('C', '1', b(10.3)),
      z('A', '2', b(10.1)), z('B', '2', b(10.3)),
    ],
  }
  assert.deepEqual(vysledky(p).map((r) => r.cekaNaLos), [true, true])
})

test('co chybí k protokolu', () => {
  assert.deepEqual(chybiKProtokolu(zaklad), [])
  const chyby = chybiKProtokolu({
    ...zaklad,
    uchazeci: [u('1', { vzdalenost: null }), u('2'), u('3')],
    vztahy: [{ clenId: 'A', uchazecId: 'u3', duvod: 'x' }, { clenId: 'B', uchazecId: 'u3', duvod: 'x' }],
    body: zaklad.body.filter((x) => !(x.clenId === 'C' && x.uchazecId === 'u2')),
  })
  assert.equal(chyby.length, 3)
  assert.match(chyby[0], /Člen C: chybí body u 2/)
  assert.match(chyby[1], /^3: bez vztahu/)
  assert.match(chyby[2], /vzdálenost u 1/)
})

test('kontrola vztahů ukáže, koho by se změna týkala', () => {
  // C má vztah ke 2 a stlačil dolů 1; bez něj by byla přijatá 1.
  const p: Podklady = {
    ...zaklad,
    vztahy: [{ clenId: 'C', uchazecId: 'u2', duvod: 'teta' }],
    body: [
      z('A', '1', b(18)), z('B', '1', b(18)), z('C', '1', b(0)),
      z('A', '2', b(15)), z('B', '2', b(15)),
      z('A', '3', b(1)), z('B', '3', b(1)), z('C', '3', b(1)),
    ],
  }
  assert.deepEqual([...prijatiPodlePoradi(vysledky(p), 1)], ['u2'])
  assert.deepEqual(kontrolaVztahu(p, 1), { clenove: ['Člen C'], lzeSrovnat: true, zmeny: ['1', '2'] })
  assert.equal(kontrolaVztahu(p, 3), null)
  assert.equal(kontrolaVztahu({ ...p, clenove: [clen('A'), clen('C')] }, 1)!.lzeSrovnat, false)
  assert.equal(kontrolaVztahu({ ...p, clenove: [clen('A'), clen('B'), clen('C', false)] }, 1), null)
})

const deti = [u('10097'), u('10278'), u('10319')]

test('načtení buněk z Google tabulky i CSV', () => {
  const tsv = 'Číslo\tJméno\tK\tM\tG\tS\tP\tSa\n10097\tA\t20\t19,5\t15\t14\t10\t9\n10278\tB\t\t\t\t\t\t\n'
  const r = nactiTabulku(tsv, deti, new Set())
  assert.deepEqual(r.chyby, [])
  assert.equal(r.zaznamy.length, 1)
  assert.equal(r.zaznamy[0].body.matematika, 19.5)
  assert.deepEqual(r.chybi, ['10278', '10319'])
  const csv = nactiTabulku('\uFEFFČíslo,Jméno,K,M,G,S,P,Sa\r\n10097,"Novák, A",20,"19,5",15,14,10,9\r\n', deti, new Set())
  assert.deepEqual(csv.zaznamy, r.zaznamy)
  assert.deepEqual(nactiTabulku('Č;J;K;M;G;S;P;Sa\n10097;A;20;19,5;15;14;10;9', deti, new Set()).zaznamy, r.zaznamy)
})

test('chybná tabulka se odmítne celá a řekne proč', () => {
  const radek = (c: string, k = '20') => `${c}\tX\t${k}\t1\t1\t1\t1\t1`
  const chyby = (t: string, vyl = new Set<string>()) => nactiTabulku(t, deti, vyl).chyby.join(' ')
  assert.match(chyby(radek('10097', '21')), /„21“ není 0–20/)
  assert.match(chyby(radek('10097', '')), /chybí body/)
  assert.match(chyby(radek('10097', '-1')), /není 0–20/)
  assert.match(chyby(radek('99999')), /mezi hodnocenými dětmi není/)
  assert.match(chyby(`${radek('10097')}\n${radek('10097')}`), /dvakrát/)
  assert.match(chyby(radek('')), /chybí registrační číslo/)
  assert.match(chyby(radek('10097'), new Set(['u10097'])), /musí zůstat prázdné/)
  assert.deepEqual(nactiTabulku(`${radek('10097')}\n${radek('55555')}`, deti, new Set(), new Set(['55555'])).chyby, [])
  assert.match(chyby('nic'), /žádné body/)
})

test('odůvodnění obsahuje body, pořadí a kapacitu', () => {
  const posledni = vysledky(zaklad)[2]
  const t = oduvodneniKapacita(posledni, 3, 2)
  assert.match(t, /nejvýše 2/)
  assert.match(t, /na 3\. místě z 3/)
  assert.match(t, /3 členů komise/)
})
