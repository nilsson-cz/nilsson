import 'server-only'

/**
 * lib/pravidla/kviz-ai.ts — návrh kontrolních otázek z PDF dokumentu (F3/K3, TRD §4.2).
 *
 * Posílá ORIGINÁL PDF (bez QR pruhu) + popis změn do Claude API a vrací 3–5
 * otázek ve strukturovaném výstupu (output_config.format = JSON schema).
 * Nic neukládá — návrh se jen předvyplní do editoru, ředitel ho projde a uloží.
 * Výstup se ještě tvrdě validuje (validujSadu).
 *
 * Klíč: ANTHROPIC_API_KEY (stejný jako párování ŠVP).
 */

import Anthropic from '@anthropic-ai/sdk'
import { validujSadu, type Otazka } from './kviz'

/** O-F3-1: nejlepší čeština a úsudek „co je podstatné"; levnější alternativa claude-sonnet-5-5. */
export const KVIZ_AI_MODEL = 'claude-opus-5-5'
/** Limit API pro PDF dokument. */
export const KVIZ_AI_MAX_STRAN = 600

const SYSTEM = [
  'Jsi metodik české základní školy (ZŠ Vilekula). Připravuješ kontrolní otázky,',
  'kterými zaměstnanec po přečtení vnitřního předpisu školy ověří, že mu porozuměl.',
  '',
  'Pravidla:',
  '- Piš česky, srozumitelně, bez právnického žargonu. Otázka nejvýš 2 věty.',
  '- Ptej se na podstatné povinnosti, postupy a zákazy, které zaměstnanec v praxi',
  '  musí znát — ne na čísla článků, data účinnosti, názvy kapitol ani formality.',
  '- Každá otázka má 3–4 možnosti, právě jedna je jednoznačně správná podle textu',
  '  dokumentu. Špatné možnosti jsou věrohodné, ale dokument je jasně vyvrací.',
  '  Nepoužívej „všechny uvedené" ani „žádná z uvedených".',
  '- Správná odpověď nesmí být vždy na stejné pozici.',
  '- K otázce připoj krátké vysvětlení (1 věta), proč je odpověď správná,',
  '  s odkazem na část dokumentu (např. „Provozní řád, část Příchody a odchody").',
  '- Když je zadán popis změn nové verze, zaměř aspoň polovinu otázek na tyto změny.',
  '- Vrať 3 až 5 otázek podle rozsahu dokumentu.',
].join('\n')

const SCHEMA = {
  type: 'object',
  properties: {
    otazky: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Znění otázky.' },
          moznosti: { type: 'array', items: { type: 'string' }, description: '3–4 možnosti odpovědi.' },
          spravna: { type: 'integer', description: 'Index správné možnosti (od 0).' },
          vysvetleni: { type: 'string', description: 'Proč je odpověď správná, s odkazem na část dokumentu.' },
        },
        required: ['text', 'moznosti', 'spravna', 'vysvetleni'],
        additionalProperties: false,
      },
    },
  },
  required: ['otazky'],
  additionalProperties: false,
} as const

export class KvizAiChyba extends Error {}

export async function navrhniOtazky(o: {
  pdf: Uint8Array
  nazev: string
  kategorie: string
  verze: string
  popisZmen: string
}): Promise<Otazka[]> {
  const client = new Anthropic()
  const pokyn = [
    `Dokument: ${o.nazev} (kategorie ${o.kategorie || '—'}), verze ${o.verze}.`,
    o.popisZmen.trim() ? `Popis změn této verze:\n${o.popisZmen.trim()}` : 'Jde o první verzi dokumentu (bez popisu změn).',
    '',
    'Připrav kontrolní otázky podle pravidel.',
  ].join('\n')

  let resp: Anthropic.Message
  try {
    resp = await client.messages.create({
      model: KVIZ_AI_MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(o.pdf).toString('base64') } },
            { type: 'text', text: pokyn },
          ],
        },
      ],
    })
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new KvizAiChyba('Služba AI je přetížená, zkuste to za chvíli.')
    if (e instanceof Anthropic.BadRequestError) {
      console.error('[pravidla] návrh AI: 400', e.message)
      throw new KvizAiChyba('Dokument se nepodařilo zpracovat (je moc velký nebo poškozený).')
    }
    if (e instanceof Anthropic.APIError) throw new KvizAiChyba('Služba AI neodpověděla, zkuste to znovu.')
    throw e
  }

  if (resp.stop_reason === 'refusal') throw new KvizAiChyba('AI návrh odmítla vytvořit. Napište otázky ručně.')
  if (resp.stop_reason === 'max_tokens') throw new KvizAiChyba('Návrh se nevešel do limitu, zkuste to znovu.')

  const text = resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new KvizAiChyba('Návrh nemá očekávaný tvar, zkuste to znovu.')
  }
  const surove = (data as { otazky?: unknown }).otazky
  const sada = validujSadu(Array.isArray(surove) ? surove.slice(0, 5).map((x) => ({ ...(x as object), zdroj: 'ai' })) : null)
  if (!sada.ok || sada.otazky.length === 0) throw new KvizAiChyba('Návrh nemá očekávaný tvar, zkuste to znovu.')
  return sada.otazky
}
