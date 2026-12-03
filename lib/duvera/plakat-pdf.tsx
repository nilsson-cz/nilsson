/**
 * lib/duvera/plakat-pdf.tsx
 * Plakát A4 ke schránce důvěry (F5): QR kód na /duvera, jak to funguje,
 * krizové linky. Font Geist (čeština) sdílený s ostatními PDF.
 */

import 'server-only'
import path from 'node:path'
import QRCode from 'qrcode'
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'

let fontRegistered = false
export function ensureFont() {
  if (fontRegistered) return
  Font.register({
    family: 'Geist',
    src: path.join(process.cwd(), 'lib', 'katalogovy-list', 'fonts', 'Geist-Regular.ttf'),
  })
  Font.registerHyphenationCallback((word) => [word])
  fontRegistered = true
}

const FIALOVA = '#5b21b6'

const s = StyleSheet.create({
  page: { fontFamily: 'Geist', padding: 48, color: '#1c1917', alignItems: 'center' },
  nadpis: { fontSize: 44, color: FIALOVA, marginTop: 8 },
  podnadpis: { fontSize: 20, marginTop: 10, textAlign: 'center' },
  qr: { width: 250, height: 250, marginTop: 28 },
  url: { fontSize: 15, marginTop: 10, color: FIALOVA },
  body: { marginTop: 26, width: '100%', paddingHorizontal: 24 },
  bod: { flexDirection: 'row', marginBottom: 9 },
  cislo: { width: 26, fontSize: 14, color: FIALOVA },
  text: { flex: 1, fontSize: 14, lineHeight: 1.35 },
  krize: {
    marginTop: 'auto', width: '100%', borderWidth: 1, borderColor: '#fca5a5', backgroundColor: '#fef2f2',
    borderRadius: 8, padding: 12,
  },
  krizeNadpis: { fontSize: 13, color: '#991b1b' },
  krizeText: { fontSize: 12, marginTop: 4, lineHeight: 1.35 },
  pata: { fontSize: 10, color: '#78716c', marginTop: 12 },
})

export interface PlakatData {
  url: string
  lhutaDny: number
  skola: string
}

export async function renderPlakatPdf(d: PlakatData): Promise<Buffer> {
  ensureFont()
  const qr = await QRCode.toDataURL(d.url, { margin: 1, width: 600, errorCorrectionLevel: 'M' })
  const urlText = d.url.replace(/^https?:\/\//, '')
  const body = [
    'Naskenuj QR kód nebo napiš adresu do prohlížeče. Jméno psát nemusíš.',
    'Vyber si, komu se chceš svěřit. Můžeš napsat i to, kdo zprávu číst nemá.',
    'Dostaneš kód (třeba zelená-liška-482). Zapiš si ho — s ním si přečteš odpověď.',
    `Odpovíme ti obvykle do ${d.lhutaDny} školních dnů.`,
    'Raději na papír? Vhoď lístek do schránky důvěry na chodbě.',
  ]
  return renderToBuffer(
    <Document title="Schránka důvěry" author={d.skola}>
      <Page size="A4" style={s.page}>
        <Text style={s.nadpis}>Schránka důvěry</Text>
        <Text style={s.podnadpis}>Trápí tě něco, nebo máš nápad? Napiš nám.</Text>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image nemá alt */}
        <Image src={qr} style={s.qr} />
        <Text style={s.url}>{urlText}</Text>
        <View style={s.body}>
          {body.map((t, i) => (
            <View key={i} style={s.bod}>
              <Text style={s.cislo}>{i + 1}.</Text>
              <Text style={s.text}>{t}</Text>
            </View>
          ))}
        </View>
        <View style={s.krize}>
          <Text style={s.krizeNadpis}>Potřebuješ pomoc hned?</Text>
          <Text style={s.krizeText}>
            Linka bezpečí 116 111 (zdarma, nonstop) · V ohrožení volej 155 nebo 158.
          </Text>
        </View>
        <Text style={s.pata}>{d.skola} · Kdo tvou zprávu čte, vždycky uvidíš.</Text>
      </Page>
    </Document>,
  )
}
