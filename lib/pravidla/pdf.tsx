/**
 * lib/pravidla/pdf.tsx — PDF výstupy modulu Pravidla a postupy (@react-pdf/renderer):
 *   • Záznam o seznámení (PRD D12, TRD §7) — strany připojené za razítkovanou kopii
 *   • Přehled seznámení (matice zaměstnanci × dokumenty, PRD D21)
 * Font Geist kvůli české diakritice (jen Regular řez, zvýraznění velikostí/barvou).
 */

import 'server-only'
import path from 'node:path'
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { PDFDocument } from 'pdf-lib'

let fontRegistered = false
function ensureFont() {
  if (fontRegistered) return
  Font.register({ family: 'Geist', src: path.join(process.cwd(), 'lib', 'katalogovy-list', 'fonts', 'Geist-Regular.ttf') })
  Font.registerHyphenationCallback((w) => [w])
  fontRegistered = true
}

const SKOLA = process.env.SCHOOL_NAME ?? 'Základní škola Vilekula Teplice'
const TEAL = '#0f766e'
const SEDA = '#78716c'

const s = StyleSheet.create({
  page: { fontFamily: 'Geist', fontSize: 9, paddingTop: 40, paddingBottom: 48, paddingHorizontal: 40, color: '#1c1917', lineHeight: 1.35 },
  skola: { fontSize: 8.5, color: SEDA },
  nadpis: { fontSize: 16, color: TEAL, marginTop: 4, marginBottom: 6, lineHeight: 1.2 },
  podnadpis: { fontSize: 10, marginTop: 2 },
  meta: { fontSize: 8.5, color: SEDA, marginTop: 6, marginBottom: 12 },
  tab: { borderTopWidth: 0.6, borderColor: '#a8a29e' },
  radek: { flexDirection: 'row', borderBottomWidth: 0.4, borderColor: '#d6d3d1', paddingVertical: 3.5 },
  hlavicka: { flexDirection: 'row', borderBottomWidth: 0.8, borderColor: '#57534e', paddingVertical: 4, color: SEDA, fontSize: 8 },
  paticka: { position: 'absolute', bottom: 22, left: 40, right: 40, fontSize: 7.5, color: SEDA, flexDirection: 'row', justifyContent: 'space-between' },
  pozn: { fontSize: 8, color: SEDA, marginTop: 10 },
})

function casCz(iso: string, jenDatum = false): string {
  const d = new Date(iso)
  return d.toLocaleString('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    ...(jenDatum ? {} : { hour: '2-digit', minute: '2-digit' }),
  })
}

function datumCz(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)}. ${Number(m)}. ${y}`
}

// ── Záznam o seznámení ───────────────────────────────────────────────────────

export type ZaznamRadek = {
  jmeno: string
  funkce: string
  potvrzeno_at: string
  verze: string
  zpusob: 'aplikace' | 'papirove'
  odesel: boolean
  /** Začátek cyklu přeškolení (D18), null = první seznámení. */
  cyklus_od: string | null
  /** F3: počet kontrolních otázek, na které správně odpověděl; null = bez kvízu. */
  kviz: number | null
}

export type ZaznamData = {
  dokument: string
  verze: string
  platnostOd: string
  cj: string | null
  stavK: string // ISO čas vygenerování
  radky: ZaznamRadek[]
  /** F3: aktuální znění kontrolních otázek hlavní verze (příloha Záznamu); prázdné = bez kvízu. */
  otazky: { text: string; moznosti: string[]; spravna: number }[]
  /** R-2: potvrzení zákonných zástupců; null = dokument není pro rodiče. */
  rodice: ZaznamRodic[] | null
}

export type ZaznamRodic = {
  jmeno: string
  /** Snímek dětí v době potvrzení: „Příjmení Jméno (třída)“. */
  deti: string
  potvrzeno_at: string
  verze: string
  zpusob: 'aplikace' | 'papirove'
  /** Rodič už nemá dítě, které by školu navštěvovalo. */
  odesel: boolean
  /** Ručně zapsaná osoba mimo Nilsson. */
  rucne: boolean
}

const sloupceZz = { jmeno: '25%', deti: '35%', kdy: '17%', verze: '8%', zpusob: '15%' }

const sloupce = { jmeno: '27%', funkce: '17%', kdy: '17%', verze: '8%', cyklus: '14%', zpusob: '17%' }

function ZaznamDoc({ d }: { d: ZaznamData }) {
  return (
    <Document title={`Záznam o seznámení — ${d.dokument}`} author={SKOLA}>
      <Page size="A4" style={s.page}>
        <Text style={s.skola}>{SKOLA}</Text>
        <Text style={s.nadpis}>{d.rodice ? 'Záznam o seznámení zaměstnanců a zákonných zástupců' : 'Záznam o seznámení zaměstnanců'}</Text>
        <Text style={s.podnadpis}>
          {d.dokument} — verze {d.verze}, platná od {datumCz(d.platnostOd)}
          {d.cj ? `, č. j. ${d.cj}` : ''}
        </Text>
        <Text style={s.meta}>
          Stav k {casCz(d.stavK)} · počet záznamů: {d.radky.length} · potvrzení v Nilssonu proběhlo po přihlášení zaměstnance
          a přečtení dokumentu; papírová potvrzení zapsal ředitel podle podepsaných listin.
        </Text>
        <View style={s.tab}>
          <View style={s.hlavicka} fixed>
            <Text style={{ width: sloupce.jmeno }}>Jméno</Text>
            <Text style={{ width: sloupce.funkce }}>Funkce</Text>
            <Text style={{ width: sloupce.kdy }}>Seznámen(a)</Text>
            <Text style={{ width: sloupce.verze }}>Verze</Text>
            <Text style={{ width: sloupce.cyklus }}>Přeškolení</Text>
            <Text style={{ width: sloupce.zpusob }}>Způsob</Text>
          </View>
          {d.radky.map((r, i) => (
            <View key={i} style={s.radek} wrap={false}>
              <Text style={{ width: sloupce.jmeno }}>
                {r.jmeno}
                {r.odesel ? <Text style={{ color: SEDA, fontSize: 7.5 }}> (pracovní poměr ukončen)</Text> : null}
              </Text>
              <Text style={{ width: sloupce.funkce }}>{r.funkce}</Text>
              <Text style={{ width: sloupce.kdy }}>{casCz(r.potvrzeno_at, r.zpusob === 'papirove')}</Text>
              <Text style={{ width: sloupce.verze }}>{r.verze}</Text>
              <Text style={{ width: sloupce.cyklus }}>{r.cyklus_od ? `výročí ${datumCz(r.cyklus_od)}` : 'první'}</Text>
              <Text style={{ width: sloupce.zpusob }}>
                {r.zpusob === 'papirove' ? 'papírově' : 'elektronicky'}
                {r.kviz ? ` · kvíz ${r.kviz}/${r.kviz}` : ''}
              </Text>
            </View>
          ))}
          {d.radky.length === 0 && (
            <View style={s.radek}>
              <Text style={{ color: SEDA }}>Zatím se nikdo neseznámil.</Text>
            </View>
          )}
        </View>
        <Text style={s.pozn}>
          Drobná oprava verze (např. 2.1) nevyžaduje nové potvrzení — platí potvrzení hlavní verze (2.0). Sloupec Přeškolení:
          „první“ = první seznámení s verzí, „výročí D. M. RRRR“ = periodické přeškolení. Elektronicky = potvrzeno v Nilssonu.
          Aktuálnost dokumentu lze ověřit QR kódem na jeho první straně.
          {d.otazky.length
            ? ' Kvíz = před potvrzením správně odpověděl(a) na všechny kontrolní otázky; znění otázek, na které kdo odpovídal, je uloženo u každého potvrzení.'
            : ''}
        </Text>
        {d.rodice && (
          <View style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 11, color: TEAL, marginBottom: 2 }}>Zákonní zástupci</Text>
            <Text style={{ fontSize: 8.5, color: SEDA, marginBottom: 6 }}>
              Počet záznamů: {d.rodice.length} · elektronicky = potvrzeno po přihlášení do rodičovského portálu a přečtení dokumentu;
              děti a třídy jsou uvedeny ke dni potvrzení.
            </Text>
            <View style={s.tab}>
              <View style={s.hlavicka} fixed>
                <Text style={{ width: sloupceZz.jmeno }}>Zákonný zástupce</Text>
                <Text style={{ width: sloupceZz.deti }}>Děti (třída)</Text>
                <Text style={{ width: sloupceZz.kdy }}>Seznámen(a)</Text>
                <Text style={{ width: sloupceZz.verze }}>Verze</Text>
                <Text style={{ width: sloupceZz.zpusob }}>Způsob</Text>
              </View>
              {d.rodice.map((r, i) => (
                <View key={i} style={s.radek} wrap={false}>
                  <Text style={{ width: sloupceZz.jmeno }}>
                    {r.jmeno}
                    {r.odesel ? <Text style={{ color: SEDA, fontSize: 7.5 }}> (dítě již školu nenavštěvuje)</Text> : null}
                    {r.rucne ? <Text style={{ color: SEDA, fontSize: 7.5 }}> (mimo Nilsson)</Text> : null}
                  </Text>
                  <Text style={{ width: sloupceZz.deti }}>{r.deti || '—'}</Text>
                  <Text style={{ width: sloupceZz.kdy }}>{casCz(r.potvrzeno_at, r.zpusob === 'papirove')}</Text>
                  <Text style={{ width: sloupceZz.verze }}>{r.verze}</Text>
                  <Text style={{ width: sloupceZz.zpusob }}>{r.zpusob === 'papirove' ? 'papírově' : 'elektronicky'}</Text>
                </View>
              ))}
              {d.rodice.length === 0 && (
                <View style={s.radek}>
                  <Text style={{ color: SEDA }}>Zatím se žádný zákonný zástupce neseznámil.</Text>
                </View>
              )}
            </View>
          </View>
        )}
        {d.otazky.length > 0 && (
          <View style={{ marginTop: 12 }} wrap={false}>
            <Text style={{ fontSize: 10, marginBottom: 4 }}>Příloha: kontrolní otázky (aktuální znění)</Text>
            {d.otazky.map((o, i) => (
              <View key={i} style={{ marginBottom: 5 }}>
                <Text style={{ fontSize: 8.5 }}>
                  {i + 1}. {o.text}
                </Text>
                {o.moznosti.map((m, j) => (
                  <Text key={j} style={{ fontSize: 8, marginLeft: 10, color: j === o.spravna ? '#0f766e' : SEDA }}>
                    – {m}
                    {j === o.spravna ? '  (správná odpověď)' : ''}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}
        <View style={s.paticka} fixed>
          <Text>Záznam o seznámení — {d.dokument}, verze {d.verze}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

/** Razítkovaná kopie + připojený Záznam o seznámení. */
export async function pripojZaznam(razitkovana: Uint8Array, data: ZaznamData): Promise<Uint8Array> {
  ensureFont()
  const zaznam = await renderToBuffer(<ZaznamDoc d={data} />)
  const cil = await PDFDocument.load(razitkovana, { updateMetadata: false })
  const zdroj = await PDFDocument.load(zaznam)
  const strany = await cil.copyPages(zdroj, zdroj.getPageIndices())
  for (const p of strany) cil.addPage(p)
  return cil.save({ useObjectStreams: true })
}

// ── Přehled seznámení (matice) ───────────────────────────────────────────────

export type MaticeData = {
  stavK: string
  filtr: string | null
  dokumenty: { nazev: string; verze: string }[]
  radky: { jmeno: string; funkce: string; bunky: { stav: string; text: string }[] }[]
}

const ZNACKA: Record<string, { t: string; c: string }> = {
  // Geist nemá ✓/✗ → ● ○ ×
  potvrzeno: { t: '●', c: TEAL },
  ceka: { t: '○', c: '#b45309' },
  po_lhute: { t: '×', c: '#b91c1c' },
  netyka: { t: '–', c: '#a8a29e' },
}

function MaticeDoc({ d }: { d: MaticeData }) {
  const sirkaJmena = 150
  return (
    <Document title="Přehled seznámení s pravidly" author={SKOLA}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <Text style={s.skola}>{SKOLA}</Text>
        <Text style={s.nadpis}>Přehled seznámení s pravidly a postupy</Text>
        <Text style={s.meta}>
          Stav k {casCz(d.stavK)}
          {d.filtr ? ` · ${d.filtr}` : ''} · ● potvrzeno · ○ čeká (v lhůtě) · × po lhůtě · – netýká se
        </Text>
        <View style={s.tab}>
          <View style={s.hlavicka} fixed>
            <Text style={{ width: sirkaJmena }}>Zaměstnanec</Text>
            {d.dokumenty.map((_, i) => (
              <Text key={i} style={{ flex: 1, textAlign: 'center' }}>
                {i + 1}
              </Text>
            ))}
          </View>
          {d.radky.map((r, i) => (
            <View key={i} style={s.radek} wrap={false}>
              <Text style={{ width: sirkaJmena }}>
                {r.jmeno} <Text style={{ color: SEDA, fontSize: 7 }}>{r.funkce}</Text>
              </Text>
              {r.bunky.map((b, j) => (
                <Text key={j} style={{ flex: 1, textAlign: 'center', color: ZNACKA[b.stav]?.c ?? SEDA }}>
                  {ZNACKA[b.stav]?.t ?? '?'}
                </Text>
              ))}
            </View>
          ))}
        </View>
        <View style={{ marginTop: 12 }}>
          {d.dokumenty.map((dok, i) => (
            <Text key={i} style={{ fontSize: 8 }}>
              {i + 1}. {dok.nazev} (verze {dok.verze})
            </Text>
          ))}
        </View>
        <View style={s.paticka} fixed>
          <Text>Přehled seznámení — stav k {casCz(d.stavK)}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export async function renderMatice(data: MaticeData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<MaticeDoc d={data} />)
}
