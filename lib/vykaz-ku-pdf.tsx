/**
 * lib/vykaz-ku-pdf.tsx
 *
 * PDF „Hlášení stavu výkonů k poslednímu dni v měsíci" (soukromé školství,
 * Krajský úřad Ústeckého kraje). Kopíruje strukturu krajského formuláře
 * (vzor: hlášení za říjen 2026), aby šel rovnou podepsat a odeslat.
 *
 * Měsíčně se mění jen: měsíc v hlavičce, datum dole a vyplněná čísla:
 *   Základní škola        ← § 36 (std_36)
 *   Základní škola § 38   ← jiny_38
 *   Základní škola § 41   ← indiv_41
 *   ŠD                    ← druzina_pocet
 *   Školní jídelna SŠ veřejná (HŠ, OA a SPŠ Teplice, kategorie ZŠ) ← obed_pocet
 * Nula se nevypisuje (krajský formulář nechává prázdné buňky), null (obědy
 * nešlo spočítat) také prázdné. Ostatní řádky formuláře zůstávají prázdné.
 *
 * Podpis: elektronický podpis doplní ředitel v PDF prohlížeči — vpravo dole
 * je pro něj volné místo.
 */

import 'server-only'
import { Document, Page, View, Text, StyleSheet, renderToBuffer } from '@react-pdf/renderer'
import { ensureFont, SKOLA } from '@/lib/enrollment/pdf/layout'
import type { VykazMonth, VykazMonthValues } from '@/lib/vykaz-ku'

/** Externí jídelna, odkud se dovážejí obědy (strávníci kategorie ZŠ). */
const JIDELNA = {
  nazev:
    process.env.SCHOOL_LUNCH_PROVIDER ??
    'Hotelová škola, Obchodní akademie a Střední průmyslová škola, Teplice, p.o.',
  kategorie: 'ZŠ',
}

const CZ_MONTHS_NOM = [
  'leden', 'únor', 'březen', 'duben', 'květen', 'červen',
  'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec',
]
const CZ_MONTHS_GEN = [
  'ledna', 'února', 'března', 'dubna', 'května', 'června',
  'července', 'srpna', 'září', 'října', 'listopadu', 'prosince',
]

/** „říjen 26" — jako v krajském formuláři. */
export function formMonthLabel(m: VykazMonth): string {
  return `${CZ_MONTHS_NOM[m.month - 1]} ${String(m.year).slice(-2)}`
}

/** „2. prosince 2026" z ISO data (YYYY-MM-DD). */
function longDate(iso: string): string {
  const [y, mo, d] = iso.split('-').map(Number)
  return `${d}. ${CZ_MONTHS_GEN[mo - 1]} ${y}`
}

// --- barvy podle krajského formuláře ---
const BG = {
  ms: '#e2efda', // mateřská škola – zelená
  zs: '#ddebf7', // základní škola – modrá
  ss: '#fce4d6', // SŠ/VOŠ – oranžová
  dm: '#d9d9d9', // domov mládeže / zablokované – šedá
  note: '#ffff00',
  id: '#f2f2f2',
}
const UA_BLUE = '#0070c0'
const LINE = '#000000'
const ROW_H = 10.5

const s = StyleSheet.create({
  page: { fontFamily: 'Geist', fontSize: 7, paddingTop: 20, paddingBottom: 24, paddingHorizontal: 30, color: '#000' },
  topLeft: { fontSize: 5.5, marginBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { flex: 1, fontSize: 11, textAlign: 'center', letterSpacing: 0.3 },
  monthBox: { width: 95, borderWidth: 0.75, borderColor: LINE, paddingVertical: 4, textAlign: 'center', fontSize: 8.5 },
  idRow: { flexDirection: 'row', height: ROW_H + 1, alignItems: 'center' },
  idLabel: { width: 140, textAlign: 'right', paddingRight: 4, fontSize: 7.5 },
  idValue: { width: 320, backgroundColor: BG.id, height: '100%', justifyContent: 'center', paddingHorizontal: 4, fontSize: 7.5 },
  table: { borderTopWidth: 0.75, borderLeftWidth: 0.75, borderColor: LINE, marginTop: 7, alignSelf: 'flex-start' },
  row: { flexDirection: 'row' },
  cell: {
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: LINE,
    minHeight: ROW_H,
    paddingHorizontal: 2.5,
    justifyContent: 'center',
  },
  bottomNote: { fontSize: 6.5, backgroundColor: BG.note, alignSelf: 'flex-start', paddingHorizontal: 2, marginTop: 2 },
  footer: { position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center', fontSize: 5.5 },
})

// --- generická buňka/řádek ---
type CellSpec = {
  text?: string
  w: number // šířka v pt
  align?: 'left' | 'center' | 'right'
  bg?: string
  color?: string
  size?: number
  h?: number
  /** buňka bez rámečku (mezera mezi dvěma polovinami tabulky) */
  blank?: boolean
}

function Cell({ c }: { c: CellSpec }) {
  return (
    <View
      style={[
        s.cell,
        { width: c.w, backgroundColor: c.bg, alignItems: c.align === 'center' ? 'center' : c.align === 'right' ? 'flex-end' : 'flex-start' },
        c.h ? { minHeight: c.h } : {},
      ]}
    >
      {c.text ? (
        <Text style={{ fontSize: c.size ?? 7, color: c.color, textAlign: c.align ?? 'left' }}>{c.text}</Text>
      ) : null}
    </View>
  )
}

function Row({ cells }: { cells: CellSpec[] }) {
  return (
    <View style={s.row} wrap={false}>
      {cells.map((c, i) => <Cell key={i} c={c} />)}
    </View>
  )
}

function Table({ rows, width }: { rows: CellSpec[][]; width?: number }) {
  return (
    <View style={[s.table, width ? { width } : {}]}>
      {rows.map((r, i) => <Row key={i} cells={r} />)}
    </View>
  )
}

// šířky sloupců (A4 = 595 pt, okraje 30 → 535 pt)
const W_LABEL = 160
const W_NUM = 51.5
const HALF = W_LABEL + 2 * W_NUM // 263
const W_WIDE = 535 - HALF - W_NUM // název právního subjektu

const num = (v: number | null | undefined): string => (v ? String(v) : '')

const hdr = (text: string, w: number, opts: Partial<CellSpec> = {}): CellSpec => ({
  text, w, align: 'center', size: 6.5, ...opts,
})

export interface VykazKuPdfData {
  month: VykazMonth
  values: VykazMonthValues
  zpracoval: string
  datum: string // ISO YYYY-MM-DD
}

function VykazKuDoc({ month, values, zpracoval, datum }: VykazKuPdfData) {
  const ucet = SKOLA.ucet.split(',')[0].trim()

  // --- Vzdělávací a zájmová činnost ---
  const L = (t: string, bg?: string): CellSpec => ({ text: t, w: W_LABEL, bg })
  const N = (v: number | null | undefined, bg?: string): CellSpec => ({ text: num(v), w: W_NUM, align: 'center', bg })
  const E = (bg?: string): CellSpec => ({ w: W_NUM, bg })

  const vzdHeader: CellSpec[] = [
    hdr('Vzdělávací a zájmová činnost', W_LABEL, { h: 22, size: 7 }),
    hdr('počet žáků', W_NUM, { h: 22 }),
    hdr('z toho UA žáci', W_NUM, { h: 22, color: UA_BLUE }),
    hdr('Vzdělávací a zájmová činnost', W_LABEL, { h: 22, size: 7 }),
    hdr('počet žáků', W_NUM, { h: 22 }),
    hdr('z toho UA žáci', W_NUM, { h: 22, color: UA_BLUE }),
  ]
  const vzd: [CellSpec, CellSpec, CellSpec, CellSpec, CellSpec, CellSpec][] = [
    [L('Mateřská škola', BG.ms), E(), E(), L('SŠ', BG.ss), E(), E()],
    [L('Mateřská škola § 16', BG.ms), E(), E(), L('SŠ § 16', BG.ss), E(), E()],
    [L('Mateřská škola § 34b', BG.ms), E(), E(), L('VOŠ', BG.ss), E(), E()],
    [L('Mateřská škola § 34 odst.10', BG.ms), E(), E(), L('SVČ do 3h/t'), E(), E()],
    [L('Základní škola', BG.zs), N(values.std_36), E(), L('SVČ nad 3h/t'), E(), E()],
    [L('Základní škola §16', BG.zs), E(), E(), L('SVČ táborová č.'), E(), E()],
    [L('Základní škola § 38', BG.zs), N(values.jiny_38), E(), L('SPC'), E(), E()],
    [L('Základní škola § 41', BG.zs), N(values.indiv_41), E(), L('Domov mládeže', BG.dm), E(BG.dm), E(BG.dm)],
    [L('ŠD'), N(values.druzina_pocet), E(), L('ŠK pravidelná'), E(), E()],
    [L('ŠD § 16'), E(), E(), L('ŠK pravidelná denní'), E(), E()],
  ]

  // --- Stravování (vlastní součást) ---
  const stravHeader: CellSpec[] = [
    hdr('STRAVOVÁNÍ\n(vlastní zapsaná součást školy)', W_LABEL, { h: 34, size: 7 }),
    hdr('strávníci soukromé školy (děti, žáci, studenti)\n\npočet strávníků', W_NUM, { h: 34, size: 5.5 }),
    hdr('\n\nz toho UA strávníci', W_NUM, { h: 34, size: 5.5, color: UA_BLUE }),
    hdr('STRAVOVÁNÍ\n(vlastní zapsaná součást školy)', W_LABEL, { h: 34, size: 7 }),
    hdr('strávníci soukromé školy (děti, žáci, studenti)\n\npočet strávníků', W_NUM, { h: 34, size: 5.5 }),
    hdr('\n\nz toho UA strávníci', W_NUM, { h: 34, size: 5.5, color: UA_BLUE }),
  ]
  const noteCell: CellSpec = {
    text: 'Jsou-li jídla dovážena ze ŠJ veřejného zřizovatele – vyplňte též v následující tabulce Vývařovnu ve správné kategorii',
    w: HALF, bg: BG.note, color: '#c00000', size: 6.2, h: ROW_H * 2,
  }
  const strav: CellSpec[][] = [
    [L('Školní jídelna MŠ', BG.ms), E(), E(), L('Školní jídelna SŠ', BG.ss), E(), E()],
    [L('Školní jídelna-vývařovna MŠ', BG.ms), E(), E(), L('Školní jídelna-vývařovna SŠ', BG.ss), E(), E()],
    [L('Školní jídelna-výdejna MŠ', BG.ms), E(), E(), L('Školní jídelna-výdejna SŠ', BG.ss), E(), E()],
    [L('Školní jídelna ZŠ', BG.zs), E(), E(), L('Školní jídelna Domov mládeže', BG.dm), E(BG.dm), E(BG.dm)],
  ]

  // --- Stravování (ŠJ zřizovatel obec/kraj) ---
  const verHeader: CellSpec[] = [
    hdr('STRAVOVÁNÍ\n(školní jídelna zřizovatel obec/kraj)', W_LABEL, { h: 34, size: 7 }),
    hdr('strávníci ze soukromé školy (děti, žáci, studenti)\n\npočet strávníků', W_NUM, { h: 34, size: 5.5 }),
    hdr('\n\nz toho UA strávníci', W_NUM, { h: 34, size: 5.5, color: UA_BLUE }),
    hdr('název právního subjektu', W_WIDE, { h: 34, size: 7 }),
    hdr('kategorie stravování\n\nMŠ/ZŠ/SŠ', W_NUM, { h: 34, size: 6 }),
  ]
  const obedy = values.obed_pocet
  const ver = (label: string, filled = false, grey = false): CellSpec[] => [
    L(label),
    filled ? N(obedy) : E(),
    E(),
    { text: filled && obedy ? JIDELNA.nazev : '', w: W_WIDE, size: 5.5, color: UA_BLUE },
    { text: filled && obedy ? JIDELNA.kategorie : '', w: W_NUM, align: 'center', color: UA_BLUE, bg: grey ? BG.id : undefined },
  ]

  // --- SŠ a VOŠ dle oborů ---
  const W_FORMA = W_LABEL + W_NUM
  const ssHeader1: CellSpec[] = [
    { text: 'SŠ a VOŠ dle oborů:', w: W_LABEL, h: 16 }, E(), E(), { w: W_FORMA },
  ]
  const ssHeader2: CellSpec[] = [
    { text: 'kod oboru', w: W_LABEL }, hdr('počet žáků', W_NUM), hdr('z toho UA žáci', W_NUM, { color: UA_BLUE }), hdr('forma vzdělání', W_FORMA),
  ]
  const ssRow: CellSpec[] = [{ w: W_LABEL }, E(), E(), { w: W_FORMA }]

  // --- Příplatek § 16 odst. 9 + parametrizovaný AP ---
  const priplatek: CellSpec[][] = [
    [hdr('Příplatek na jednoho žáka ve škole/třídě zřízené podle § 16 odst. 9 školského zákona, je-li vzděláván ve třídě pro:', W_LABEL + 2 * W_NUM, { h: 30, size: 6.5 })],
    [hdr('druh postižení', W_LABEL), hdr('počet žáků', W_NUM), hdr('z toho UA žáci', W_NUM, { color: UA_BLUE })],
    [L('17 A - více vad'), E(), E()],
    [L('11 S - středně mentální postižení'), E(), E()],
    [L('11 L - lehké mentální postižení'), E(), E()],
    [L(''), E(), E()],
    [L(''), E(), E()],
  ]
  const ap: CellSpec[][] = [
    [hdr('Parametrizovaný asistent pedagoga – třída a počet žáků 1. ročníku', 2 * W_NUM, { h: 30, size: 6 })],
    [hdr('třída', W_NUM), hdr('počet žáků', W_NUM)],
    ...Array.from({ length: 5 }, () => [E(), E()]),
  ]

  // --- ZUŠ ---
  const zus: CellSpec[][] = [
    [hdr('ZUŠ dle oborů:', W_LABEL), hdr('počet žáků', W_NUM), hdr('z toho UA žáci', W_NUM, { color: UA_BLUE }), hdr('obor', W_FORMA)],
    [L('1. st. přípravné'), E(), E(), { text: 'výtvarný', w: W_FORMA, align: 'center' }],
    [L('1. st. základní'), E(), E(), { text: 'výtvarný', w: W_FORMA, align: 'center' }],
  ]

  return (
    <Document
      title={`Hlášení stavu výkonů – ${formMonthLabel(month)}`}
      author={SKOLA.nazev}
      creator="IS Nilsson"
    >
      <Page size="A4" style={s.page}>
        <Text style={s.topLeft}>HLÁŠENÍ VÝKONŮ SOUKROMÉ ŠKOLSTVÍ - KRAJ ÚSTECKÝ</Text>

        <View style={s.titleRow}>
          <View style={{ width: 95 }} />
          <Text style={s.title}>HLÁŠENÍ STAVU VÝKONŮ K POSLEDNÍMU DNI V MĚSÍCI</Text>
          <Text style={s.monthBox}>{formMonthLabel(month)}</Text>
        </View>

        {/* Identifikace */}
        {[
          ['Název organizace:', SKOLA.nazev, true],
          ['Sídlo:', SKOLA.adresa, true],
          ['IČO:', SKOLA.ico, false],
          ['Číslo účtu:', ucet, false],
        ].map(([label, value, center]) => (
          <View key={label as string} style={s.idRow}>
            <Text style={s.idLabel}>{label as string}</Text>
            <View style={s.idValue}>
              <Text style={{ textAlign: center ? 'center' : 'left' }}>{value as string}</Text>
            </View>
          </View>
        ))}

        <Table rows={[vzdHeader, ...vzd]} />

        <Table
          rows={[
            stravHeader,
            ...strav,
          ]}
        />
        {/* poslední dva řádky: vlevo ZŠ vývařovna/výdejna, vpravo žlutá poznámka přes oba */}
        <View style={[s.row, { borderLeftWidth: 0.75, borderColor: LINE }]}>
          <View>
            <Row cells={[L('Školní jídelna-vývařovna ZŠ', BG.zs), E(), E()]} />
            <Row cells={[L('Školní jídelna-výdejna ZŠ', BG.zs), E(), E()]} />
          </View>
          <Cell c={noteCell} />
        </View>

        <Table
          rows={[
            verHeader,
            ver('Školní jídelna MŠ veřejná'),
            ver('Školní jídelna ZŠ veřejná'),
            ver('Školní jídelna SŠ veřejná', true),
            ver('ŠJ-vývařovna veřejná', false, true),
            ver('ŠJ-výdejna veřejná', false, true),
            ver('ŠJ-vývařovna veřejná', false, true),
            ver('ŠJ-výdejna veřejná', false, true),
          ]}
        />

        <Table width={HALF + W_FORMA} rows={[ssHeader1, ssHeader2, ...Array.from({ length: 8 }, () => ssRow)]} />

        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Table rows={priplatek} />
          <Table rows={ap} />
        </View>

        <Table rows={zus} />

        {/* Zpracoval / Datum + místo pro elektronický podpis */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View>
            <Table
              rows={[
                [{ text: 'Zpracoval:', w: W_LABEL }, { text: zpracoval, w: W_LABEL + W_NUM, align: 'center' }],
                [{ text: 'Datum:', w: W_LABEL }, { text: longDate(datum), w: W_LABEL + W_NUM, align: 'center' }],
              ]}
            />
            <Text style={s.bottomNote}>Poznámka: UA žáci, kteří mají status dočasné ochrany</Text>
          </View>
        </View>

        <Text style={s.footer} fixed>HLÁŠENÍ VÝKONŮ SOUKROMÉ ŠKOLSTVÍ - KRAJ ÚSTECKÝ 1/1</Text>
      </Page>
    </Document>
  )
}

export async function renderVykazKuPdf(data: VykazKuPdfData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<VykazKuDoc {...data} />)
}
