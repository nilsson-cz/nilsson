/**
 * lib/pravidla/vstup.ts — číselníky a validace vstupů (čisté, použitelné i v klientu).
 */

/** Role pro cílení (staff.role ∪ staff_roles.role, migrace 186b). */
export const ROLE_VOLBY = [
  { kod: 'director', label: 'Ředitel/ka' },
  { kod: 'vp', label: 'Zástupce/kyně' },
  { kod: 'guide', label: 'Průvodce/kyně' },
  { kod: 'assistant', label: 'Asistent/ka' },
  { kod: 'vychovatel', label: 'Vychovatel/ka' },
  { kod: 'metodik_prevence', label: 'Metodik/čka prevence' },
  { kod: 'readonly', label: 'Jen čtení' },
] as const

export const ROLE_LABEL: Record<string, string> = Object.fromEntries(ROLE_VOLBY.map((r) => [r.kod, r.label]))

export const LHUTA_MAX_DNI = 15 // ZP § 305 odst. 4 (PRD D25)
export const LHUTA_VYCHOZI_DNI = 14

export type VerzeMeta = {
  vyzaduje_potvrzeni: boolean
  oznaceni: string | null
  cj: string | null
  platnost_od: string
  schvalil: string | null
  popis_zmen: string
  lhuta_dni: number
  cilove_role: string[] | null
  priorita: boolean
  zverejnit_web: boolean
}

export type DokumentMeta = {
  kategorie_id: string
  nazev: string
  popis: string | null
  interval_preskoleni_mesice: number | null
  datum_revize: string | null
  /** Zákonní zástupci potvrzují v portálu (záložka Školní řád). */
  pro_rodice: boolean
}

type Vysledek<T> = { ok: true; data: T } | { ok: false; error: string }

const DATUM_RE = /^\d{4}-\d{2}-\d{2}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function jeUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v)
}

export function jeDatum(v: unknown): v is string {
  if (typeof v !== 'string' || !DATUM_RE.test(v)) return false
  const d = new Date(`${v}T12:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().slice(0, max)
  return t || null
}

export function parseVerzeMeta(raw: Record<string, unknown>): Vysledek<VerzeMeta> {
  if (!jeDatum(raw.platnost_od)) return { ok: false, error: 'Vyplňte datum „platnost od".' }
  const popis = text(raw.popis_zmen, 4000)
  if (!popis) return { ok: false, error: 'Vyplňte popis změn.' }
  const lhuta = Number(raw.lhuta_dni)
  if (!Number.isInteger(lhuta) || lhuta < 1 || lhuta > LHUTA_MAX_DNI) {
    return { ok: false, error: `Lhůta k potvrzení musí být 1–${LHUTA_MAX_DNI} dní (zákoník práce § 305).` }
  }
  let role: string[] | null = null
  if (Array.isArray(raw.cilove_role) && raw.cilove_role.length) {
    const povolene = new Set<string>(ROLE_VOLBY.map((r) => r.kod))
    if (!raw.cilove_role.every((r) => typeof r === 'string' && povolene.has(r))) {
      return { ok: false, error: 'Neznámá role v cílení.' }
    }
    role = [...new Set(raw.cilove_role as string[])]
  }
  return {
    ok: true,
    data: {
      vyzaduje_potvrzeni: raw.vyzaduje_potvrzeni !== false,
      oznaceni: text(raw.oznaceni, 60),
      cj: text(raw.cj, 60),
      platnost_od: raw.platnost_od,
      schvalil: text(raw.schvalil, 200),
      popis_zmen: popis,
      lhuta_dni: lhuta,
      cilove_role: role,
      priorita: raw.priorita === true,
      zverejnit_web: raw.zverejnit_web === true,
    },
  }
}

export function parseDokumentMeta(raw: Record<string, unknown>): Vysledek<DokumentMeta> {
  if (!jeUuid(raw.kategorie_id)) return { ok: false, error: 'Vyberte kategorii.' }
  const nazev = text(raw.nazev, 200)
  if (!nazev) return { ok: false, error: 'Vyplňte název dokumentu.' }
  let interval: number | null = null
  if (raw.interval_preskoleni_mesice !== null && raw.interval_preskoleni_mesice !== undefined && raw.interval_preskoleni_mesice !== '') {
    interval = Number(raw.interval_preskoleni_mesice)
    if (!Number.isInteger(interval) || interval < 1 || interval > 120) {
      return { ok: false, error: 'Interval přeškolení musí být 1–120 měsíců (nebo prázdný).' }
    }
  }
  let revize: string | null = null
  if (raw.datum_revize) {
    if (!jeDatum(raw.datum_revize)) return { ok: false, error: 'Neplatné datum revize.' }
    revize = raw.datum_revize
  }
  return {
    ok: true,
    data: {
      kategorie_id: raw.kategorie_id,
      nazev,
      popis: text(raw.popis, 2000),
      interval_preskoleni_mesice: interval,
      datum_revize: revize,
      pro_rodice: raw.pro_rodice === true || raw.pro_rodice === 'on' || raw.pro_rodice === 'true',
    },
  }
}

/** YYYY-MM-DD + n měsíců (poslední den měsíce se ořízne). */
export function plusMesice(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const cil = new Date(Date.UTC(y, m - 1 + n, 1))
  const posledni = new Date(Date.UTC(cil.getUTCFullYear(), cil.getUTCMonth() + 1, 0)).getUTCDate()
  cil.setUTCDate(Math.min(d, posledni))
  return cil.toISOString().slice(0, 10)
}

export function datumCz(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)}. ${Number(m)}. ${y}`
}
