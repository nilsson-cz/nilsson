// lib/faktura-parse.ts
// Vytěžení platebních údajů z faktury v PDF (typicky PDF/A-3).
// 1) ISDOC příloha (PDF/A-3 z ABRA, Pohody, Fakturoidu…) → přesná data.
// 2) Text PDF + regexy na české popisky (Číslo účtu, VS, K úhradě…) — fallback,
//    a vedle ISDOC i křížová kontrola (nesoulad = chyba nebo podvrh přílohy).
// Výsledek je NÁVRH — uživatel ho v UI zkontroluje a případně opraví.

import { extractText, getDocumentProxy } from 'unpdf'

export interface FakturaPlatba {
  zdroj: 'isdoc' | 'text'
  cisloFaktury: string | null
  dodavatel: string | null
  ucet: string | null      // "19-2000145399" (bez kódu banky)
  kodBanky: string | null  // "0800"
  iban: string | null
  castka: number | null    // k úhradě, Kč
  mena: string | null
  vs: string | null
  ks: string | null
  ss: string | null
  splatnost: string | null // YYYY-MM-DD
}

// ── ISDOC ───────────────────────────────────────────────────────────────────

/** Obsah prvního výskytu <Tag>…</Tag> (ignoruje namespace prefix). */
function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`).exec(xml)
  return m ? decodeXml(m[1].trim()) || null : null
}

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&')
}

export function parseIsdoc(xml: string): FakturaPlatba {
  const supplier = tag(xml, 'AccountingSupplierParty') ?? ''
  const means = tag(xml, 'PaymentMeans') ?? ''
  const details = tag(means, 'Details') ?? means
  const totals = tag(xml, 'LegalMonetaryTotal') ?? ''
  // Doklad může být částečně uhrazen (zálohy) → přednost má PayableAmount.
  const amountStr = tag(totals, 'PayableAmount') ?? tag(details, 'PaymentAmount') ?? tag(totals, 'TaxInclusiveAmount')
  const castka = amountStr ? Number(amountStr) : null
  return {
    zdroj: 'isdoc',
    cisloFaktury: tag(xml, 'ID'),
    dodavatel: tag(supplier, 'Name'),
    ucet: tag(details, 'ID'),
    kodBanky: tag(details, 'BankCode'),
    iban: tag(details, 'IBAN')?.replace(/\s/g, '') ?? null,
    castka: castka !== null && Number.isFinite(castka) ? castka : null,
    mena: tag(xml, 'LocalCurrencyCode'),
    vs: tag(details, 'VariableSymbol'),
    ks: tag(details, 'ConstantSymbol'),
    ss: tag(details, 'SpecificSymbol'),
    splatnost: tag(details, 'PaymentDueDate'),
  }
}

// ── Text ────────────────────────────────────────────────────────────────────

/** "12 345,60" / "12.345,60" / "12345.60" → 12345.6 */
export function parseCzAmount(s: string): number | null {
  let t = s.replace(/[\s ]/g, '')
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  else t = t.replace(/,/g, '')
  const n = Number(t)
  return Number.isFinite(n) && n > 0 ? n : null
}

function first(text: string, re: RegExp): string | null {
  const m = re.exec(text)
  return m ? m[1].trim() : null
}

function czDate(s: string | null): string | null {
  const m = s && /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(s)
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null
}

const AMOUNT = '([0-9][0-9\\s\\u00a0.,]*[0-9])'

export function parseText(text: string): FakturaPlatba {
  const t = text.replace(/ /g, ' ')
  const acc = /(?:[čc]íslo\s+[úu][čc]tu|bankovní\s+[úu][čc]et|[úu][čc]et)\s*:?\s*((?:\d{1,6}-)?\d{2,10})\s*\/\s*(\d{4})/i.exec(t)
    ?? /\b((?:\d{1,6}-)?\d{2,10})\s*\/\s*(\d{4})\b/.exec(t)
  const ibanRaw = first(t, /IBAN\s*:?\s*(CZ\d{2}(?:\s?\d{4}){5})/i)
  const amountStr =
    first(t, new RegExp(`(?:celkem\\s+k\\s+[úu]hrad[ěe]|k\\s+[úu]hrad[ěe]|zbývá\\s+uhradit|celkem\\s+k\\s+zaplacení)\\s*:?\\s*(?:CZK|Kč)?\\s*${AMOUNT}`, 'i'))
    ?? first(t, new RegExp(`celkem(?:\\s+s\\s+DPH)?\\s*:?\\s*(?:CZK|Kč)?\\s*${AMOUNT}`, 'i'))
  return {
    zdroj: 'text',
    cisloFaktury: first(t, /faktura\s*(?:[-–]\s*da[ňn]ový\s+doklad)?\s*(?:[čc]\.|[čc]íslo)?\s*:?\s*([A-Z0-9/-]{3,20})/i),
    dodavatel: null,
    ucet: acc?.[1] ?? null,
    kodBanky: acc?.[2] ?? null,
    iban: ibanRaw?.replace(/\s/g, '') ?? null,
    castka: amountStr ? parseCzAmount(amountStr) : null,
    mena: /\bEUR\b|€/.test(t) && !/\bKč\b|\bCZK\b/.test(t) ? 'EUR' : 'CZK',
    vs: first(t, /(?:variabilní\s+symbol|var\.\s*symbol|\bVS)\s*:?\s*(\d{1,10})\b/i),
    ks: first(t, /(?:konstantní\s+symbol|\bKS)\s*:?\s*(\d{1,10})\b/i),
    ss: first(t, /(?:specifický\s+symbol|\bSS)\s*:?\s*(\d{1,10})\b/i),
    splatnost: czDate(first(t, /(?:datum\s+splatnosti|splatnost)\s*:?\s*(\d{1,2}\.\s*\d{1,2}\.\s*\d{4})/i)),
  }
}

// ── Vstup ───────────────────────────────────────────────────────────────────

export interface FakturaVytezeni {
  /** Údaje z ISDOC přílohy, pokud ji PDF má (a obsahuje účet). */
  isdoc: FakturaPlatba | null
  /** Údaje odhadnuté z textu PDF — vždy, i vedle ISDOC (křížová kontrola). */
  text: FakturaPlatba
  prilohy: string[]
}

export async function parseFakturaPdf(data: Uint8Array): Promise<FakturaVytezeni> {
  const pdf = await getDocumentProxy(data)
  // pdf.js 5: getAttachments() vrací Map bez obsahu, obsah zvlášť přes
  // getAttachmentContent(klíč). Starší verze: objekt s `content`.
  type Att = { filename: string; content?: Uint8Array }
  type Doc = typeof pdf & { getAttachmentContent?: (k: string) => Promise<Uint8Array | null> }
  const raw = (await pdf.getAttachments()) as Map<string, Att> | Record<string, Att> | null
  const entries: [string, Att][] = raw instanceof Map ? [...raw.entries()] : Object.entries(raw ?? {})
  const prilohy = entries.map(([, a]) => a.filename)
  const priloha = entries.find(([, a]) => /\.(isdoc|xml)$/i.test(a.filename))
  const content = priloha
    ? priloha[1].content ?? (await (pdf as Doc).getAttachmentContent?.(priloha[0])) ?? null
    : null
  let isdoc: FakturaPlatba | null = null
  if (content) {
    const xml = new TextDecoder('utf-8').decode(content)
    if (/<(?:\w+:)?Invoice\b/.test(xml)) {
      const p = parseIsdoc(xml)
      if (p.ucet || p.iban) isdoc = p
    }
  }
  const { text } = await extractText(pdf, { mergePages: true })
  return { isdoc, text: parseText(text), prilohy }
}
