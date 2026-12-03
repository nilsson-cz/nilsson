/**
 * lib/duvera/dokumenty-pdf.tsx
 * PDF ke schránce důvěry podle metodiky (migrace 191):
 *   - závazek mlčenlivosti čtenáře k vlastnoručnímu podpisu,
 *   - měsíční zpráva k vyvěšení u schránky.
 */

import 'server-only'
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { ensureFont } from './plakat-pdf'
import { nazevMesice, type DataZpravy } from './mesicni-zprava'

const FIALOVA = '#5b21b6'

const s = StyleSheet.create({
  page: { fontFamily: 'Geist', padding: 56, color: '#1c1917', fontSize: 11.5, lineHeight: 1.45 },
  skola: { fontSize: 10, color: '#78716c' },
  nadpis: { fontSize: 22, color: FIALOVA, marginTop: 6, marginBottom: 14 },
  odst: { marginBottom: 8 },
  bod: { flexDirection: 'row', marginBottom: 6 },
  cislo: { width: 20, color: FIALOVA },
  bodText: { flex: 1 },
  podpisy: { flexDirection: 'row', marginTop: 48, justifyContent: 'space-between' },
  linka: { width: 200, borderTopWidth: 1, borderColor: '#a8a29e', paddingTop: 4, fontSize: 10, color: '#57534e' },
  pata: { position: 'absolute', bottom: 32, left: 56, right: 56, fontSize: 9, color: '#78716c' },
  velke: { fontSize: 40, color: FIALOVA, lineHeight: 1.15, marginBottom: 4 },
  radek: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 0.5, borderColor: '#e7e5e4', paddingVertical: 4 },
  sekce: { fontSize: 13, color: FIALOVA, marginTop: 16, marginBottom: 6 },
  box: { marginTop: 18, borderWidth: 1, borderColor: '#ddd6fe', backgroundColor: '#f5f3ff', borderRadius: 8, padding: 12 },
})

export interface ZavazekPdfData {
  skola: string
  jmeno: string
  body: string[]
  /** Datum elektronického potvrzení (d. m. rrrr), pokud už proběhlo. */
  potvrzeno: string | null
}

export async function renderZavazekPdf(d: ZavazekPdfData): Promise<Buffer> {
  ensureFont()
  return renderToBuffer(
    <Document title="Závazek mlčenlivosti — schránka důvěry">
      <Page size="A4" style={s.page}>
        <Text style={s.skola}>{d.skola}</Text>
        <Text style={s.nadpis}>Závazek mlčenlivosti ke schránce důvěry</Text>
        <Text style={s.odst}>
          Já, {d.jmeno}, jako osoba pověřená čtením a řešením podnětů ze schránky důvěry (elektronické i papírové),
          se zavazuji:
        </Text>
        {d.body.map((b, i) => (
          <View key={i} style={s.bod}>
            <Text style={s.cislo}>{i + 1}.</Text>
            <Text style={s.bodText}>{b}</Text>
          </View>
        ))}
        <Text style={[s.odst, { marginTop: 10 }]}>
          Beru na vědomí, že porušení závazku může mít pracovněprávní důsledky a že se na zpracování osobních údajů
          vztahují pravidla GDPR a vnitřní předpisy školy.
        </Text>
        {d.potvrzeno && <Text style={s.odst}>Elektronicky potvrzeno v IS Nilsson dne {d.potvrzeno}.</Text>}
        <View style={s.podpisy}>
          <Text style={s.linka}>Místo a datum</Text>
          <Text style={s.linka}>Podpis</Text>
        </View>
        <Text style={s.pata}>Podle Metodiky pro zavedení a fungování schránky důvěry ve škole (Nevypusť duši), příloha 3.</Text>
      </Page>
    </Document>,
  )
}

export interface ZpravaPdfData {
  skola: string
  data: DataZpravy
  komentar: string | null
  url: string
}

export async function renderZpravaPdf({ skola, data: z, komentar, url }: ZpravaPdfData): Promise<Buffer> {
  ensureFont()
  const mesic = nazevMesice(z.mesic)
  return renderToBuffer(
    <Document title={`Schránka důvěry — ${mesic}`}>
      <Page size="A4" style={s.page}>
        <Text style={s.skola}>{skola}</Text>
        <Text style={s.nadpis}>Schránka důvěry — {mesic}</Text>
        {z.celkem === 0 ? (
          <>
            <Text style={s.velke}>0</Text>
            <Text style={s.odst}>
              Tento měsíc schránka zůstala prázdná. Je tu ale pořád pro tebe — když tě něco trápí, máš nápad nebo
              chceš něco pochválit, napiš.
            </Text>
          </>
        ) : (
          <>
            <Text style={s.velke}>{z.celkem}</Text>
            <Text style={s.odst}>
              {z.celkem === 1 ? 'zpráva' : z.celkem < 5 ? 'zprávy' : 'zpráv'} (přes web {z.web}, na papíře {z.papir})
            </Text>

            <Text style={s.sekce}>Čeho se týkaly</Text>
            {z.temata.map((t) => (
              <View key={t.nazev} style={s.radek}>
                <Text>{t.nazev}</Text>
                <Text>{t.pocet}</Text>
              </View>
            ))}
            {z.dalsiTemata > 0 && (
              <View style={s.radek}>
                <Text>{z.temata.length ? 'Další témata' : 'Různá témata'}</Text>
                <Text>{z.dalsiTemata}</Text>
              </View>
            )}
            {z.vyrazeno > 0 && (
              <View style={s.radek}>
                <Text>Vyřazeno jako nevhodné</Text>
                <Text>{z.vyrazeno}</Text>
              </View>
            )}

            <Text style={s.sekce}>Jak se řeší</Text>
            <View style={s.radek}>
              <Text>Vyřešeno a uzavřeno</Text>
              <Text>{z.vyreseno}</Text>
            </View>
            <View style={s.radek}>
              <Text>Ještě se řeší</Text>
              <Text>{z.resiSe}</Text>
            </View>
            {z.medianDnuReakce !== null && (
              <Text style={[s.odst, { marginTop: 8 }]}>
                Na zprávy z webu jsme obvykle odpověděli do {String(Math.max(1, Math.ceil(z.medianDnuReakce)))}{' '}
                {Math.ceil(z.medianDnuReakce) <= 1 ? 'dne' : 'dnů'}.
              </Text>
            )}
          </>
        )}
        {z.starsiOtevrene > 0 && (
          <Text style={s.odst}>Z dřívějších měsíců se ještě řeší: {z.starsiOtevrene}.</Text>
        )}
        {komentar && (
          <View style={s.box}>
            <Text>{komentar}</Text>
          </View>
        )}
        <View style={s.box}>
          <Text>
            Napsat můžeš na {url.replace(/^https?:\/\//, '')} nebo lístkem do schránky na chodbě. Jméno psát nemusíš.
            Potřebuješ pomoc hned? Linka bezpečí 116 111 (zdarma, nonstop).
          </Text>
        </View>
        <Text style={s.pata}>
          Zveřejňujeme jen souhrnná čísla. Témata s méně než 3 zprávami jsou sečtená dohromady, aby nikdo nemohl poznat, kdo psal.
        </Text>
      </Page>
    </Document>,
  )
}
