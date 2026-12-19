// lib/zamestnanci/schvaleni.ts
// Schválení nástupu (TRD Zaměstnanci F1 §5 nastup_schvalit, §11 bod 3):
// číselníky pro formulář ředitele a odhad role z popisu pozice podle
// skillu zalozeni-zamestnance. Bez server-only: čte i klient.

import type { Database } from '@/types/database'

export type StaffRole = Database['public']['Enums']['staff_role']
export type TypZamestnance = Database['public']['Enums']['typ_zamestnance']
export type EmploymentType = Database['public']['Enums']['employment_type']

export const ROLE: Record<StaffRole, string> = {
  guide: 'Průvodce / učitel',
  assistant: 'Asistent pedagoga',
  vp: 'Výchovný poradce',
  director: 'Ředitel / zástupce',
  readonly: 'Jen čtení (THP)',
}

export const TYP_ZAMESTNANCE: Record<TypZamestnance, string> = {
  pedagogicky: 'Pedagogický',
  THP: 'Nepedagogický (THP)',
}

export const UVAZEK: Record<EmploymentType, string> = {
  full_time: 'Plný úvazek',
  part_time: 'Částečný úvazek',
  dpp: 'DPP',
  dpc: 'DPČ',
}

/** Sekundární role (staff_roles, CHECK staff_roles_role_check). */
export const SEKUNDARNI: Record<string, string> = {
  vychovatel: 'Vychovatel/ka (družina)',
  metodik_prevence: 'Metodik prevence',
}

export function jeRole(v: string): v is StaffRole { return v in ROLE }
export function jeTyp(v: string): v is TypZamestnance { return v in TYP_ZAMESTNANCE }
export function jeUvazek(v: string): v is EmploymentType { return v in UVAZEK }

export type OdhadRole = { role: StaffRole; typ: TypZamestnance; sekundarni: string[] }

/** Odhad role z volného popisu pozice. Ředitel ho jen potvrdí nebo opraví. */
export function odhadZPozice(pozice: string | null | undefined): OdhadRole {
  const p = (pozice ?? '').toLocaleLowerCase('cs')
  const ma = (...slova: string[]) => slova.some((s) => p.includes(s))
  if (ma('asist')) return { role: 'assistant', typ: 'pedagogicky', sekundarni: [] }
  if (ma('vychovat')) return { role: 'guide', typ: 'pedagogicky', sekundarni: ['vychovatel'] }
  if (ma('výchovn', 'vychovny poradce', 'poradce')) return { role: 'vp', typ: 'pedagogicky', sekundarni: [] }
  if (ma('ředitel', 'reditel', 'zástupce', 'zastupce')) return { role: 'director', typ: 'pedagogicky', sekundarni: [] }
  if (ma('průvod', 'pruvod', 'učitel', 'ucitel', 'pedagog', 'lektor')) {
    return { role: 'guide', typ: 'pedagogicky', sekundarni: ma('metodik') ? ['metodik_prevence'] : [] }
  }
  if (ma('metodik')) return { role: 'guide', typ: 'pedagogicky', sekundarni: ['metodik_prevence'] }
  if (p.trim()) return { role: 'readonly', typ: 'THP', sekundarni: [] }
  return { role: 'guide', typ: 'pedagogicky', sekundarni: [] }
}

/** Školní rok (září–srpen) pro datum YYYY-MM-DD, např. „2026/2027". */
export function skolniRokZData(iso: string): string {
  const [r, m] = iso.split('-').map(Number)
  const od = m >= 9 ? r : r - 1
  return `${od}/${od + 1}`
}

/** Discord snowflake ID (číslo uživatele, ne jméno). */
export function jeDiscordId(v: string): boolean {
  return /^\d{15,22}$/.test(v)
}
