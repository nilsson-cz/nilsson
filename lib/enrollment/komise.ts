// lib/enrollment/komise.ts
// Hodnocení komise u zápisu: načtení bodů z tabulky, průměry, pořadí, návrh
// podle kapacity. Čisté funkce bez DB (test: lib/enrollment/komise.test.ts).
// Pravidla: zveřejněná kritéria školy; PRD-zapis-komise-a-rozhodnuti-2026-12-30.

export const OBLASTI = [
  { klic: 'komunikace', nazev: 'Komunikační dovednosti a jazykové schopnosti', zkratka: 'Komunikace', max: 20 },
  { klic: 'matematika', nazev: 'Matematické představy a logické myšlení', zkratka: 'Matematika', max: 20 },
  { klic: 'grafomotorika', nazev: 'Grafomotorické dovednosti', zkratka: 'Grafomotorika', max: 15 },
  { klic: 'socialni', nazev: 'Sociální dovednosti a schopnost spolupráce', zkratka: 'Sociální', max: 15 },
  { klic: 'pozornost', nazev: 'Pozornost a soustředění', zkratka: 'Pozornost', max: 10 },
  { klic: 'samostatnost', nazev: 'Samostatnost a schopnost dokončit zadaný úkol', zkratka: 'Samostatnost', max: 10 },
] as const

export type OblastKlic = (typeof OBLASTI)[number]['klic']
export type Body = Record<OblastKlic, number>

/** Body za vzdálenost podle zveřejněných kritérií. */
export const VZDALENOST: { body: number; popis: string }[] = [
  { body: 10, popis: 'ORP Teplice' },
  { body: 9, popis: 'okres Teplice mimo ORP' },
  { body: 7, popis: 'do 15 km' },
  { body: 5, popis: '15–30 km' },
  { body: 3, popis: '30–45 km' },
  { body: 1, popis: '45–60 km' },
  { body: 0, popis: 'nad 60 km' },
]

export const MIN_HODNOTITELU = 2

export interface Uchazec {
  id: string
  cislo: string
  jmeno: string
  vzdalenost: number | null
  sourozenec: boolean
  los: number | null
}
export interface Clen { id: string; jmeno: string; hodnoti: boolean }
export interface Vztah { clenId: string; uchazecId: string; duvod: string }
export interface BodyZaznam { clenId: string; uchazecId: string; body: Body }

export interface Podklady {
  uchazeci: Uchazec[]
  clenove: Clen[]
  vztahy: Vztah[]
  body: BodyZaznam[]
}

export interface Vysledek {
  uchazec: Uchazec
  /** kolik členů se do průměru započítalo */
  hodnotitelu: number
  prumery: Body | null
  predpoklady: number | null
  celkem: number | null
  /** null = chybí podklady */
  poradi: number | null
  /** shoda bodů i sourozence s jiným dítětem a ještě se nelosovalo */
  cekaNaLos: boolean
}

const klic = (clenId: string, uchazecId: string) => `${clenId}|${uchazecId}`
// Průměry z různého počtu členů: bez zaokrouhlení by shodu rozbila plovoucí čárka.
const presne = (x: number) => Math.round(x * 1e6) / 1e6

export function vysledky(p: Podklady): Vysledek[] {
  const vyloucen = new Set(p.vztahy.map((v) => klic(v.clenId, v.uchazecId)))
  const hodnoti = new Set(p.clenove.filter((c) => c.hodnoti).map((c) => c.id))

  const radky: Vysledek[] = p.uchazeci.map((uchazec) => {
    const sady = p.body.filter((b) =>
      b.uchazecId === uchazec.id && hodnoti.has(b.clenId) && !vyloucen.has(klic(b.clenId, b.uchazecId)))
    const zaklad = { uchazec, hodnotitelu: sady.length, poradi: null, cekaNaLos: false }
    if (sady.length === 0) return { ...zaklad, prumery: null, predpoklady: null, celkem: null }

    const prumery = Object.fromEntries(
      OBLASTI.map((o) => [o.klic, sady.reduce((s, b) => s + b.body[o.klic], 0) / sady.length]),
    ) as Body
    const predpoklady = presne(OBLASTI.reduce((s, o) => s + prumery[o.klic], 0))
    const celkem = uchazec.vzdalenost === null ? null : presne(predpoklady + uchazec.vzdalenost)
    return { ...zaklad, prumery, predpoklady, celkem }
  })

  const shodne = (a: Vysledek, b: Vysledek) =>
    a.celkem === b.celkem && a.uchazec.sourozenec === b.uchazec.sourozenec
  const serazene = radky.filter((r) => r.celkem !== null).sort((a, b) =>
    b.celkem! - a.celkem!
    || Number(b.uchazec.sourozenec) - Number(a.uchazec.sourozenec)
    || (a.uchazec.los ?? 0) - (b.uchazec.los ?? 0)
    || a.uchazec.cislo.localeCompare(b.uchazec.cislo))
  serazene.forEach((r, i) => {
    r.poradi = i + 1
    r.cekaNaLos = serazene.some((s) =>
      s !== r && shodne(s, r) && (r.uchazec.los === null || s.uchazec.los === null))
  })
  return [...serazene, ...radky.filter((r) => r.celkem === null)]
}

/** Co brání uzavření protokolu. */
export function chybiKProtokolu(p: Podklady): string[] {
  const chyby: string[] = []
  const hodnotici = p.clenove.filter((c) => c.hodnoti)
  if (p.uchazeci.length === 0) chyby.push('Není koho hodnotit.')
  if (hodnotici.length < MIN_HODNOTITELU) chyby.push(`Komise musí mít aspoň ${MIN_HODNOTITELU} hodnotící členy.`)

  const vyloucen = new Set(p.vztahy.map((v) => klic(v.clenId, v.uchazecId)))
  const obodovano = new Set(p.body.map((b) => klic(b.clenId, b.uchazecId)))
  for (const c of hodnotici) {
    const bez = p.uchazeci.filter((u) => !vyloucen.has(klic(c.id, u.id)) && !obodovano.has(klic(c.id, u.id)))
    if (bez.length) chyby.push(`${c.jmeno}: chybí body u ${bez.map((u) => u.cislo).join(', ')}.`)
  }
  for (const u of p.uchazeci) {
    const muze = hodnotici.filter((c) => !vyloucen.has(klic(c.id, u.id))).length
    if (hodnotici.length >= MIN_HODNOTITELU && muze < MIN_HODNOTITELU) {
      chyby.push(`${u.cislo}: bez vztahu k dítěti jsou méně než ${MIN_HODNOTITELU} členové.`)
    }
  }
  const bezVzdalenosti = p.uchazeci.filter((u) => u.vzdalenost === null)
  if (bezVzdalenosti.length) chyby.push(`Chybí body za vzdálenost u ${bezVzdalenosti.map((u) => u.cislo).join(', ')}.`)
  return chyby
}

/** Shoda, která rozhoduje o přijetí nebo pořadí náhradníků, a proto je potřeba losovat. */
export function jePotrebaLosovat(v: Vysledek[], kapacita: number): boolean {
  if (v.length <= kapacita) return false
  const skupiny = new Map<string, number>()
  for (const r of v) {
    if (r.cekaNaLos) {
      const k = `${r.celkem}|${r.uchazec.sourozenec}`
      skupiny.set(k, Math.max(skupiny.get(k) ?? 0, r.poradi!))
    }
  }
  return [...skupiny.values()].some((posledni) => posledni > kapacita)
}

export function prijatiPodlePoradi(v: Vysledek[], kapacita: number): Set<string> {
  return new Set(v.filter((r) => r.poradi !== null && r.poradi <= kapacita).map((r) => r.uchazec.id))
}

export interface KontrolaVztahu {
  /** členové, kteří mají vztah aspoň k jednomu uchazeči a přitom hodnotí ostatní */
  clenove: string[]
  /** false = bez nich by zbylo málo hodnotitelů, srovnat nejde */
  lzeSrovnat: boolean
  /** čísla dětí, u kterých by se bez těchto členů změnilo přijetí */
  zmeny: string[]
}

/** Změnilo by se, kdo je přijat, kdyby členové se vztahem nehodnotili nikoho? */
export function kontrolaVztahu(p: Podklady, kapacita: number): KontrolaVztahu | null {
  const uchazeci = new Set(p.uchazeci.map((u) => u.id))
  const seVztahem = new Set(p.vztahy.filter((v) => uchazeci.has(v.uchazecId)).map((v) => v.clenId))
  const dotceni = p.clenove.filter((c) => c.hodnoti && seVztahem.has(c.id))
  if (p.uchazeci.length <= kapacita || dotceni.length === 0) return null

  const clenove = dotceni.map((c) => c.jmeno)
  const bez = p.clenove.map((c) => (seVztahem.has(c.id) ? { ...c, hodnoti: false } : c))
  if (bez.filter((c) => c.hodnoti).length < MIN_HODNOTITELU) return { clenove, lzeSrovnat: false, zmeny: [] }

  const ted = prijatiPodlePoradi(vysledky(p), kapacita)
  const pak = prijatiPodlePoradi(vysledky({ ...p, clenove: bez }), kapacita)
  return {
    clenove, lzeSrovnat: true,
    zmeny: p.uchazeci.filter((u) => ted.has(u.id) !== pak.has(u.id)).map((u) => u.cislo).sort(),
  }
}

// ── Načtení tabulky člena ────────────────────────────────────────────────────

/** Rozdělí vložený text (buňky z Google tabulky = tabulátory, nebo CSV) na buňky. */
export function rozdelTabulku(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const prvni = t.slice(0, (t.indexOf('\n') + 1 || t.length + 1) - 1)
  const oddelovac = t.includes('\t') ? '\t' : prvni.includes(';') ? ';' : ','
  const radky: string[][] = [['']]
  let vUvozovkach = false
  for (let i = 0; i < t.length; i++) {
    const z = t[i]
    const radek = radky[radky.length - 1]
    if (vUvozovkach) {
      if (z !== '"') radek[radek.length - 1] += z
      else if (t[i + 1] === '"') { radek[radek.length - 1] += '"'; i++ }
      else vUvozovkach = false
    } else if (z === '"' && radek[radek.length - 1] === '') vUvozovkach = true
    else if (z === oddelovac) radek.push('')
    else if (z === '\n') radky.push([''])
    else radek[radek.length - 1] += z
  }
  return radky.map((r) => r.map((b) => b.trim())).filter((r) => r.some((b) => b !== ''))
}

export interface NacteneBody {
  zaznamy: { uchazecId: string; body: Body }[]
  /** když není prázdné, nic se neukládá */
  chyby: string[]
  /** čísla dětí bez bodů (mimo děti, u kterých je člen vyloučen) */
  chybi: string[]
}

/** Sloupce: registrační číslo, jméno (nečte se), šest oblastí v pořadí OBLASTI. */
export function nactiTabulku(
  text: string, uchazeci: Uchazec[], vylouceni: Set<string>,
  /** čísla dětí mimo pořadí (odklad, nedostavily se): jejich řádky se přeskočí */
  mimoPoradi: Set<string> = new Set(),
): NacteneBody {
  const podleCisla = new Map(uchazeci.map((u) => [u.cislo, u]))
  const zaznamy: NacteneBody['zaznamy'] = []
  const chyby: string[] = []
  const videno = new Set<string>()

  rozdelTabulku(text).forEach((bunky, i) => {
    const cislo = bunky[0].replace(/\s/g, '')
    const hodnoty = OBLASTI.map((_, j) => bunky[j + 2] ?? '')
    if (!/^\d+$/.test(cislo)) {
      // Záhlaví přeskočit; řádek s body bez čísla by se ale tiše ztratil.
      if (hodnoty.some((h) => /^\d+([.,]\d+)?$/.test(h))) chyby.push(`Řádek ${i + 1}: chybí registrační číslo.`)
      return
    }
    if (mimoPoradi.has(cislo)) return
    const u = podleCisla.get(cislo)
    if (!u) { chyby.push(`Řádek ${i + 1}: číslo ${cislo} mezi hodnocenými dětmi není.`); return }
    if (videno.has(cislo)) { chyby.push(`Číslo ${cislo} je v tabulce dvakrát.`); return }
    videno.add(cislo)

    if (hodnoty.every((h) => h === '')) return
    if (vylouceni.has(u.id)) { chyby.push(`Číslo ${cislo}: člen má k dítěti vztah, body musí zůstat prázdné.`); return }

    const body = {} as Body
    let vPoradku = true
    OBLASTI.forEach((o, j) => {
      const h = hodnoty[j]
      const n = /^\d+([.,]\d{1,2})?$/.test(h) ? Number(h.replace(',', '.')) : NaN
      if (Number.isNaN(n) || n > o.max) {
        chyby.push(`Číslo ${cislo}, ${o.zkratka}: ${h === '' ? 'chybí body' : `„${h}“ není 0–${o.max}`}.`)
        vPoradku = false
      } else body[o.klic] = n
    })
    if (vPoradku) zaznamy.push({ uchazecId: u.id, body })
  })

  const maBody = new Set(zaznamy.map((z) => z.uchazecId))
  if (zaznamy.length === 0 && chyby.length === 0) chyby.push('V tabulce nejsou žádné body.')
  return {
    zaznamy, chyby,
    chybi: uchazeci.filter((u) => !maBody.has(u.id) && !vylouceni.has(u.id)).map((u) => u.cislo),
  }
}

export function bodyCz(x: number | null): string {
  return x === null ? '—' : x.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Předvyplněné odůvodnění nepřijetí z důvodu kapacity; ředitel ho v dokumentu upraví. */
export function oduvodneniKapacita(r: Vysledek, hodnoceno: number, kapacita: number): string {
  if (r.poradi === null) return ''
  const o = OBLASTI.map((x) => `${x.nazev.toLowerCase()} ${bodyCz(r.prumery![x.klic])} z ${x.max}`).join(', ')
  return [
    `O přijetí k základnímu vzdělávání se ucházelo ${hodnoceno} hodnocených dětí, škola přijímá nejvýše ${kapacita}. Protože žádostí bylo více než míst, rozhodovalo pořadí podle předem zveřejněných kritérií.`,
    `Posouzení předpokladů dítěte (průměr hodnocení ${r.hodnotitelu} členů komise): ${o}; celkem ${bodyCz(r.predpoklady)} z 90 bodů. Vzdálenost bydliště od školy: ${r.uchazec.vzdalenost} z 10 bodů. Součet: ${bodyCz(r.celkem)} bodů.`,
    `Dítě se umístilo na ${r.poradi}. místě z ${hodnoceno}, tedy mimo kapacitu. Podklady rozhodnutí byly zákonným zástupcům přístupné při nahlížení do spisu.`,
  ].join('\n\n')
}
