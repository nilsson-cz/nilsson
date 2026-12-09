/**
 * lib/pravidla/kviz.ts — kontrolní otázky (F3, TRD §3–§5). Čisté funkce bez I/O.
 *
 * Otázky patří k hlavní verzi (X.0). Správná odpověď nikdy neopouští server:
 * zaměstnanec dostane `bezOdpovedi()`, vyhodnocení dělá `vyhodnot()` na serveru
 * a k potvrzení se ukládá `snimek()` — znění otázek a odpovědí, jak je člověk viděl.
 */

export const MAX_OTAZEK = 5
export const MIN_MOZNOSTI = 2
export const MAX_MOZNOSTI = 4
export const MAX_TEXT = 500
export const MIN_TEXT = 5

export type ZdrojOtazky = 'rucne' | 'ai' | 'ai_upraveno'

export type Otazka = {
  text: string
  moznosti: string[]
  /** Index správné možnosti (0-based). */
  spravna: number
  vysvetleni: string | null
  zdroj?: ZdrojOtazky
}

/** Co dostane zaměstnanec — bez správné odpovědi a vysvětlení. */
export type OtazkaVerejna = { poradi: number; text: string; moznosti: string[] }

export type SnimekPolozka = { poradi: number; text: string; moznosti: string[]; odpoved: number; spravna: number }

const cisty = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '')

/**
 * Normalizuje a ověří sadu otázek z formuláře (nebo z návrhu AI).
 * Vrátí buď sadu připravenou k uložení, nebo seznam chyb pro uživatele.
 */
export function validujSadu(vstup: unknown): { ok: true; otazky: Otazka[] } | { ok: false; chyby: string[] } {
  if (!Array.isArray(vstup)) return { ok: false, chyby: ['Neplatná data otázek.'] }
  if (vstup.length > MAX_OTAZEK) return { ok: false, chyby: [`Nejvýš ${MAX_OTAZEK} otázek.`] }
  const chyby: string[] = []
  const otazky: Otazka[] = vstup.map((raw, i) => {
    const o = (raw ?? {}) as Record<string, unknown>
    const n = i + 1
    const text = cisty(o.text)
    const moznosti = (Array.isArray(o.moznosti) ? o.moznosti : []).map(cisty).filter(Boolean)
    const spravna = Number(o.spravna)
    const vysvetleni = cisty(o.vysvetleni) || null
    const zdroj: ZdrojOtazky = o.zdroj === 'ai' || o.zdroj === 'ai_upraveno' ? o.zdroj : 'rucne'

    if (text.length < MIN_TEXT) chyby.push(`Otázka ${n}: doplňte text otázky.`)
    if (text.length > MAX_TEXT) chyby.push(`Otázka ${n}: text je delší než ${MAX_TEXT} znaků.`)
    if (moznosti.length < MIN_MOZNOSTI || moznosti.length > MAX_MOZNOSTI)
      chyby.push(`Otázka ${n}: potřebuje ${MIN_MOZNOSTI}–${MAX_MOZNOSTI} vyplněné možnosti.`)
    if (moznosti.some((m) => m.length > MAX_TEXT)) chyby.push(`Otázka ${n}: možnost je delší než ${MAX_TEXT} znaků.`)
    if (new Set(moznosti.map((m) => m.toLowerCase())).size !== moznosti.length)
      chyby.push(`Otázka ${n}: dvě možnosti jsou stejné.`)
    if (!Number.isInteger(spravna) || spravna < 0 || spravna >= moznosti.length)
      chyby.push(`Otázka ${n}: označte správnou odpověď.`)
    if (vysvetleni && vysvetleni.length > MAX_TEXT) chyby.push(`Otázka ${n}: vysvětlení je delší než ${MAX_TEXT} znaků.`)

    return { text, moznosti, spravna, vysvetleni, zdroj }
  })
  return chyby.length ? { ok: false, chyby } : { ok: true, otazky }
}

/**
 * Prázdné možnosti z formuláře se vypouštějí — index správné odpovědi je proto
 * třeba přepočítat z indexu ve formuláři (včetně prázdných polí).
 */
export function zFormulare(text: string, moznostiForm: string[], spravnaForm: number, vysvetleni: string, zdroj: ZdrojOtazky): Otazka {
  const moznosti: string[] = []
  let spravna = -1
  moznostiForm.forEach((m, i) => {
    const c = cisty(m)
    if (!c) return
    if (i === spravnaForm) spravna = moznosti.length
    moznosti.push(c)
  })
  return { text: cisty(text), moznosti, spravna, vysvetleni: cisty(vysvetleni) || null, zdroj }
}

export function bezOdpovedi(otazky: Otazka[]): OtazkaVerejna[] {
  return otazky.map((o, i) => ({ poradi: i + 1, text: o.text, moznosti: o.moznosti }))
}

/** Pořadová čísla (1-based) špatně zodpovězených otázek; prázdné pole = vše správně. */
export function vyhodnot(otazky: Otazka[], odpovedi: unknown): number[] {
  const pole = Array.isArray(odpovedi) ? odpovedi : []
  return otazky.flatMap((o, i) => (Number(pole[i]) === o.spravna && Number.isInteger(pole[i]) ? [] : [i + 1]))
}

export function snimek(otazky: Otazka[], odpovedi: number[]): SnimekPolozka[] {
  return otazky.map((o, i) => ({ poradi: i + 1, text: o.text, moznosti: o.moznosti, odpoved: odpovedi[i], spravna: o.spravna }))
}

/**
 * Otisk sady, jak ji viděl zaměstnanec (texty + možnosti). Při potvrzení se
 * porovná s aktuální sadou — když ji ředitel mezitím změnil, je třeba obnovit.
 */
export function otisk(otazky: { text: string; moznosti: string[] }[]): string {
  const s = JSON.stringify(otazky.map((o) => [o.text, o.moznosti]))
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return `${otazky.length}-${h.toString(36)}`
}
