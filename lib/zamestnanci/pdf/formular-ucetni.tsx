/**
 * lib/zamestnanci/pdf/formular-ucetni.tsx
 *
 * Formulář pro mzdovou účetní (TRD Zaměstnanci F1 §9, D7): osobní dotazník
 * nového zaměstnance po sekcích, prohlášení a informace o zpracování osobních
 * údajů z nastavení, podpisový řádek. Zaměstnanec ho podepíše fyzicky,
 * ředitel v IS zapíše datum podpisu. Neukládá se do Storage (F4). Server-only.
 */

import 'server-only'
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from '@react-pdf/renderer'
import { BrandFooter, C, ensureFont, fmtDate, s, SkolniHlavicka } from '@/lib/enrollment/pdf/layout'
import type { DotaznikV1 } from '@/lib/zamestnanci/dotaznik'
import { prehledDotazniku } from '@/lib/zamestnanci/prehled'
import { mdNaOdstavce } from './md'

export type FormularUcetniData = {
  d: DotaznikV1
  email: string
  pozice: string | null
  planovanyNastup: string | null
  odeslano: string | null
  prohlaseniMd: string | null
  gdprMd: string | null
  vytvoreno: string
}

const f = StyleSheet.create({
  title: { fontSize: 15, marginBottom: 2 },
  meta: { fontSize: 9, color: C.muted, marginBottom: 14 },
  sekce: { marginBottom: 10 },
  sekceNadpis: { fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, borderBottomWidth: 0.5, borderBottomColor: C.line, paddingBottom: 2, marginBottom: 4 },
  radek: { flexDirection: 'row', fontSize: 9.5, marginBottom: 1.5 },
  klic: { width: 150, color: C.muted },
  hodnota: { flex: 1 },
  text: { fontSize: 9, marginBottom: 5, textAlign: 'justify' },
  podpis: { marginTop: 36, flexDirection: 'row', justifyContent: 'space-between', fontSize: 9.5 },
  podpisLinka: { width: 200, borderTopWidth: 0.5, borderTopColor: C.lineStrong, paddingTop: 3, textAlign: 'center' },
})

function Formular({ data }: { data: FormularUcetniData }) {
  const { d } = data
  const jmeno = [d.identita.titul_pred, d.identita.jmeno, d.identita.prijmeni].filter(Boolean).join(' ')
    + (d.identita.titul_za ? `, ${d.identita.titul_za}` : '')
  const prohlaseni = mdNaOdstavce(data.prohlaseniMd)
  const gdpr = mdNaOdstavce(data.gdprMd)
  return (
    <Document title={`Osobní dotazník — ${jmeno}`} author="IS Nilsson">
      <Page size="A4" style={s.page}>
        <SkolniHlavicka />
        <Text style={f.title}>Osobní dotazník zaměstnance</Text>
        <Text style={f.meta}>
          {jmeno}
          {data.pozice ? ` · ${data.pozice}` : ''}
          {data.planovanyNastup ? ` · nástup ${fmtDate(data.planovanyNastup)}` : ''}
          {data.odeslano ? ` · údaje k ${fmtDate(data.odeslano)}` : ''}
          {` · vytištěno ${fmtDate(data.vytvoreno)}`}
        </Text>

        {prehledDotazniku(d, data.email).map((sekce) => (
          <View key={sekce.sekce} style={f.sekce} wrap={false}>
            <Text style={f.sekceNadpis}>{sekce.nazev}</Text>
            {sekce.radky.map(([k, v]) => (
              <View key={k} style={f.radek}>
                <Text style={f.klic}>{k}</Text>
                <Text style={f.hodnota}>{v}</Text>
              </View>
            ))}
          </View>
        ))}

        {prohlaseni.length > 0 && (
          <View style={f.sekce}>
            <Text style={f.sekceNadpis}>Prohlášení zaměstnance</Text>
            {prohlaseni.map((p, i) => <Text key={i} style={f.text}>{p}</Text>)}
          </View>
        )}
        {gdpr.length > 0 && (
          <View style={f.sekce}>
            <Text style={f.sekceNadpis}>Informace o zpracování osobních údajů</Text>
            {gdpr.map((p, i) => <Text key={i} style={f.text}>{p}</Text>)}
          </View>
        )}

        <View style={f.podpis} wrap={false}>
          <Text style={f.podpisLinka}>Datum</Text>
          <Text style={f.podpisLinka}>Podpis zaměstnance</Text>
        </View>
        <BrandFooter />
      </Page>
    </Document>
  )
}

export async function renderFormularUcetniPdf(data: FormularUcetniData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(<Formular data={data} />)
}
