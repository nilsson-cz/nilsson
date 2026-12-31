/**
 * lib/enrollment/pdf/protokol.tsx
 *
 * Výstupy hodnocení u zápisu (migrace 214):
 *  - renderProtokolPdf … souhrnný protokol komise (jména všech dětí, jen pro školu)
 *  - renderVypisPdf    … výpis bodů jednoho dítěte do jeho spisu a k nahlížení
 *  - renderSeznamPdf   … hromadné rozhodnutí se seznamem registračních čísel
 *                        (§ 183 odst. 2 škol. z.), na vývěsku a web; beze jmen
 */

import 'server-only'
import { Document, Page, renderToBuffer, StyleSheet, Text, View } from '@react-pdf/renderer'
import { bodyCz, OBLASTI, type Body, type Podklady, type Vysledek } from '../komise'
import { BrandFooter, C, ensureFont, fmtDate, mistoDatum, ODVOLACI, s, sf, SKOLA } from './layout'

const t = StyleSheet.create({
  sirka: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, fontFamily: 'Geist', fontSize: 9, color: C.text },
  nadpis: { fontSize: 14, marginBottom: 2 },
  pod: { fontSize: 9, color: C.muted, marginBottom: 10 },
  tabNadpis: { fontSize: 11, marginTop: 12, marginBottom: 4 },
  radek: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 },
  hlava: { flexDirection: 'row', backgroundColor: C.bgHead, paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: C.lineStrong },
  text: { marginTop: 3, lineHeight: 1.4 },
  podpis: { width: 200, borderTopWidth: 0.5, borderTopColor: C.lineStrong, paddingTop: 3, marginTop: 34, marginRight: 24 },
  cislo: { width: '25%', fontSize: 13, textAlign: 'center', paddingVertical: 5 },
})

interface Sloupec { nadpis: string; sirka: number; vpravo?: boolean }

function Tabulka({ sloupce, radky }: { sloupce: Sloupec[]; radky: (string | number)[][] }) {
  const bunka = (c: Sloupec) => ({ width: c.sirka, paddingHorizontal: 3, textAlign: c.vpravo ? ('right' as const) : ('left' as const) })
  return (
    <View>
      <View style={t.hlava} wrap={false}>
        {sloupce.map((c) => <Text key={c.nadpis} style={bunka(c)}>{c.nadpis}</Text>)}
      </View>
      {radky.map((r, i) => (
        <View key={i} style={t.radek} wrap={false}>
          {sloupce.map((c, j) => <Text key={c.nadpis} style={bunka(c)}>{String(r[j])}</Text>)}
        </View>
      ))}
    </View>
  )
}

const oblastiSloupce = (sirka: number): Sloupec[] =>
  OBLASTI.map((o) => ({ nadpis: `${o.zkratka} (${o.max})`, sirka, vpravo: true }))
const cislo = (x: number) => x.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })

// ── Souhrnný protokol ────────────────────────────────────────────────────────

export interface ProtokolData {
  rok: number
  podklady: Podklady
  vysledky: Vysledek[]
  kapacita: number
  terminZapisu: string | null
  protokolAt: string
  losovanoAt: string | null
  losPritomni: string | null
  /** děti, které do pořadí nevstoupily */
  mimo: { cislo: string; jmeno: string; duvod: string }[]
}

function ProtokolDocument({ d }: { d: ProtokolData }) {
  const { uchazeci, clenove, vztahy, body } = d.podklady
  const dite = new Map(uchazeci.map((u) => [u.id, u]))
  const deti = [...uchazeci].sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs'))
  const vztahyDeti = vztahy.filter((v) => dite.has(v.uchazecId))
  const titul = `Protokol o hodnocení u zápisu ${d.rok}/${d.rok + 1}`

  return (
    <Document title={titul} author={SKOLA.nazev}>
      <Page size="A4" orientation="landscape" style={t.sirka}>
        <Text style={t.nadpis}>{titul}</Text>
        <Text style={t.pod}>
          {SKOLA.nazev} · zápis {fmtDate(d.terminZapisu)} · protokol uzavřen {fmtDate(d.protokolAt)} · obsahuje osobní údaje, nezveřejňovat
        </Text>

        <Text style={t.tabNadpis}>Souhrn a pořadí</Text>
        <Tabulka
          sloupce={[
            { nadpis: 'Pořadí', sirka: 40 }, { nadpis: 'Číslo', sirka: 42 }, { nadpis: 'Dítě', sirka: 128 },
            ...oblastiSloupce(72),
            { nadpis: 'Součet (90)', sirka: 46, vpravo: true }, { nadpis: 'Vzdál.', sirka: 34, vpravo: true },
            { nadpis: 'Celkem', sirka: 42, vpravo: true },
          ]}
          radky={d.vysledky.map((v) => [
            v.poradi ? `${v.poradi}.` : '—', v.uchazec.cislo, v.uchazec.jmeno,
            ...OBLASTI.map((o) => (v.prumery ? bodyCz(v.prumery[o.klic]) : '—')),
            bodyCz(v.predpoklady), v.uchazec.vzdalenost ?? '—', bodyCz(v.celkem),
          ])}
        />
        <Text style={t.text}>
          Body v oblastech jsou aritmetické průměry členů komise. Při shodě celkového součtu má přednost sourozenec
          žáka školy, dále rozhoduje los. Počet míst: {d.kapacita}.
        </Text>
        {d.vysledky.some((v) => v.uchazec.sourozenec) && (
          <Text style={t.text}>
            Sourozenec žáka školy: {d.vysledky.filter((v) => v.uchazec.sourozenec).map((v) => v.uchazec.cislo).join(', ')}.
          </Text>
        )}
        {d.losovanoAt && (
          <Text style={t.text}>
            Losováno {fmtDate(d.losovanoAt)}, přítomni: {d.losPritomni}. Pořadí losu:{' '}
            {[...uchazeci].filter((u) => u.los !== null).sort((a, b) => a.los! - b.los!).map((u) => u.cislo).join(', ')}.
          </Text>
        )}
        {vztahyDeti.length > 0 && (
          <Text style={t.text}>
            Vyloučení členové (§ 14 správního řádu):{' '}
            {vztahyDeti.map((v) => `${clenove.find((c) => c.id === v.clenId)?.jmeno} nehodnotí ${dite.get(v.uchazecId)!.cislo} (${v.duvod})`).join('; ')}.
          </Text>
        )}
        {clenove.some((c) => !c.hodnoti) && (
          <Text style={t.text}>
            Body se nezapočítávají u nikoho: {clenove.filter((c) => !c.hodnoti).map((c) => c.jmeno).join(', ')}.
          </Text>
        )}
        {d.mimo.length > 0 && (
          <Text style={t.text}>Mimo pořadí: {d.mimo.map((m) => `${m.cislo} ${m.jmeno} (${m.duvod})`).join('; ')}.</Text>
        )}

        <View wrap={false}>
          <Text style={[t.tabNadpis, { marginTop: 18 }]}>Podpisy členů komise</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {clenove.map((c) => <Text key={c.id} style={t.podpis}>{c.jmeno}</Text>)}
          </View>
        </View>

        {clenove.map((c) => {
          const jeho = new Map(body.filter((b) => b.clenId === c.id).map((b) => [b.uchazecId, b.body]))
          const vylouceny = new Set(vztahy.filter((v) => v.clenId === c.id).map((v) => v.uchazecId))
          return (
            <View key={c.id} break>
              <Text style={t.tabNadpis}>Hodnocení: {c.jmeno}{c.hodnoti ? '' : ' (body se nezapočítávají)'}</Text>
              <Tabulka
                sloupce={[
                  { nadpis: 'Číslo', sirka: 50 }, { nadpis: 'Dítě', sirka: 170 },
                  ...oblastiSloupce(80), { nadpis: 'Součet', sirka: 60, vpravo: true },
                ]}
                radky={deti.map((u) => {
                  const b = jeho.get(u.id)
                  return [
                    u.cislo, u.jmeno,
                    ...OBLASTI.map((o) => (b ? cislo(b[o.klic]) : '—')),
                    b ? cislo(OBLASTI.reduce((x, o) => x + b[o.klic], 0)) : vylouceny.has(u.id) ? 'nehodnotí' : '—',
                  ]
                })}
              />
            </View>
          )
        })}
        <BrandFooter />
      </Page>
    </Document>
  )
}

export async function renderProtokolPdf(d: ProtokolData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<ProtokolDocument d={d} />)
}

// ── Výpis pro spis dítěte ────────────────────────────────────────────────────

export interface VypisData {
  rok: number
  vysledek: Vysledek
  /** kolik dětí bylo v pořadí */
  hodnoceno: number
  kapacita: number
  /** body započtených členů, v pořadí komise */
  clenove: { body: Body }[]
  protokolAt: string
}

function VypisDocument({ d }: { d: VypisData }) {
  const { uchazec, prumery, predpoklady, celkem, poradi } = d.vysledek
  const titul = `Výpis hodnocení u zápisu, registrační číslo ${uchazec.cislo}`
  return (
    <Document title={titul} author={SKOLA.nazev}>
      <Page size="A4" style={s.page}>
        <Text style={sf.hlavickaNazev}>{SKOLA.nazev}</Text>
        <Text style={sf.hlavickaRadek}>{SKOLA.adresa}</Text>
        <View style={sf.divider} />
        <Text style={t.nadpis}>Výpis hodnocení u zápisu {d.rok}/{d.rok + 1}</Text>
        <Text style={s.odstavec}>Dítě: {uchazec.jmeno}, registrační číslo {uchazec.cislo}</Text>
        <View style={{ fontSize: 9.5 }}>
          <Tabulka
            sloupce={[
              { nadpis: 'Oblast', sirka: 230 },
              ...d.clenove.map((_, i) => ({ nadpis: `Člen ${i + 1}`, sirka: Math.min(46, 180 / d.clenove.length), vpravo: true })),
              { nadpis: 'Průměr', sirka: 60, vpravo: true },
            ]}
            radky={[
              ...OBLASTI.map((o) => [
                `${o.nazev} (0–${o.max})`, ...d.clenove.map((c) => cislo(c.body[o.klic])), bodyCz(prumery![o.klic]),
              ]),
              ['Předpoklady celkem (0–90)', ...d.clenove.map((c) => cislo(OBLASTI.reduce((x, o) => x + c.body[o.klic], 0))), bodyCz(predpoklady)],
            ]}
          />
        </View>
        <Text style={[s.odstavec, { marginTop: 12 }]}>
          Vzdálenost bydliště od školy: {uchazec.vzdalenost} z 10 bodů. Sourozenec žáka školy: {uchazec.sourozenec ? 'ano' : 'ne'}.
          {'\n'}Celkem: {bodyCz(celkem)} bodů. Pořadí: {poradi}. z {d.hodnoceno}, počet míst: {d.kapacita}.
        </Text>
        <Text style={s.odstavec}>
          Hodnocení je podkladem rozhodnutí. Zákonný zástupce se k němu může před vydáním rozhodnutí vyjádřit
          (§ 36 odst. 3 správního řádu).
        </Text>
        <Text style={[s.odstavec, { color: C.muted }]}>Protokol komise uzavřen {fmtDate(d.protokolAt)}.</Text>
        <BrandFooter />
      </Page>
    </Document>
  )
}

export async function renderVypisPdf(d: VypisData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<VypisDocument d={d} />)
}

// ── Seznam registračních čísel ───────────────────────────────────────────────

export interface SeznamData {
  rok: number
  cisloJednaci: string | null
  zverejnenoAt: string
  prijata: string[]
  /** null = seznam obsahuje jen přijaté */
  neprijata: string[] | null
}

function Cisla({ cisla }: { cisla: string[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginVertical: 8 }}>
      {[...cisla].sort().map((c) => <Text key={c} style={t.cislo}>{c}</Text>)}
    </View>
  )
}

function SeznamDocument({ d }: { d: SeznamData }) {
  const vse = d.neprijata !== null
  const titul = vse ? 'Rozhodnutí ředitele o žádostech o přijetí k základnímu vzdělávání' : 'Rozhodnutí ředitele o přijetí k základnímu vzdělávání'
  return (
    <Document title={titul} author={SKOLA.nazev}>
      <Page size="A4" style={s.page}>
        <Text style={s.docTitle}>{titul}</Text>
        <Text style={s.cjRadek}>Č. j.: {d.cisloJednaci ?? '—'}</Text>
        <Text style={s.odstavec}>
          Ředitel {SKOLA.nazevGenitiv}, {SKOLA.adresa}, rozhodl podle § 46 a § 165 odst. 2 písm. e) zákona
          č. 561/2004 Sb., školský zákon, ve znění pozdějších předpisů, a v souladu se zákonem č. 500/2004 Sb.,
          správní řád, ve znění pozdějších předpisů, takto:
        </Text>
        <Text style={s.odstavec}>
          Od školního roku {d.rok}/{d.rok + 1} se k základnímu vzdělávání přijímají uchazeči s těmito registračními čísly:
        </Text>
        <Cisla cisla={d.prijata} />
        {d.neprijata !== null && d.neprijata.length > 0 && (
          <>
            <Text style={s.odstavec}>Uchazeči s těmito registračními čísly se nepřijímají:</Text>
            <Cisla cisla={d.neprijata} />
          </>
        )}
        <Text style={s.odstavec}>
          Poučení: Proti rozhodnutí lze podat odvolání do 15 dnů ode dne jeho oznámení. Rozhodnutí o přijetí je
          oznámeno zveřejněním tohoto seznamu (§ 183 odst. 2 školského zákona). Odvolání se podává u ředitele
          školy a rozhoduje o něm {ODVOLACI.nazev}, {ODVOLACI.adresa}.
        </Text>
        <Text style={s.odstavec}>
          Písemné rozhodnutí o přijetí je součástí spisu dítěte a přijatým se nedoručuje, na požádání je vydá ředitel
          školy. Rozhodnutí o nepřijetí se doručuje zákonným zástupcům písemně.
        </Text>
        <Text style={s.odstavec}>
          Zveřejněno {fmtDate(d.zverejnenoAt)} na vývěsce a webových stránkách školy, nejméně na dobu 15 dnů.
        </Text>
        <View style={sf.podpisFormal} wrap={false}>
          <Text style={{ marginBottom: 18 }}>{mistoDatum(d.zverejnenoAt)}</Text>
          <Text>{SKOLA.reditel}</Text>
          <Text style={{ color: C.muted }}>ředitel školy</Text>
        </View>
      </Page>
    </Document>
  )
}

export async function renderSeznamPdf(d: SeznamData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<SeznamDocument d={d} />)
}
