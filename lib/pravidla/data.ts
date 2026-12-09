/**
 * lib/pravidla/data.ts — společné dotazy a odvozené údaje pro stránky.
 */

import 'server-only'
import { porovnejVerze, formatVerze } from './cislovani'

export type VerzeRadek = {
  id: string
  dokument_id: string
  major: number
  minor: number
  platnost_od: string
  zverejnit_web: boolean
  zamceno_at: string | null
  nahrano_at: string
  kod: string
}

export type StavRadek = {
  staff_id: string
  dokument_id: string
  verze_id: string
  major: number
  minor: number
  stav: string
  lhuta_do: string | null
  potvrzeni_id: string | null
  potvrzeno_at: string | null
  potvrzeno_verze: string | null
  /** Začátek aktuálního cyklu přeškolení (D18), null = první seznámení. */
  cyklus_od: string | null
}

/** Účinná a nejbližší budoucí verze dokumentu. */
export function ucinnaABudouci<T extends VerzeRadek>(verze: T[], dnes: string): { ucinna: T | null; budouci: T | null } {
  const serazene = [...verze].sort(porovnejVerze)
  const ucinna = serazene.find((v) => v.platnost_od <= dnes) ?? null
  const budouci = serazene.find((v) => v.platnost_od > dnes && (!ucinna || porovnejVerze(v, ucinna) < 0)) ?? null
  return { ucinna, budouci }
}

export type Souhrn = { tyka: number; potvrzeno: number; poLhute: number }

export function souhrnPodleDokumentu(stav: StavRadek[]): Map<string, Souhrn> {
  const m = new Map<string, Souhrn>()
  for (const r of stav) {
    if (r.stav === 'netyka') continue
    const s = m.get(r.dokument_id) ?? { tyka: 0, potvrzeno: 0, poLhute: 0 }
    s.tyka++
    if (r.stav === 'potvrzeno') s.potvrzeno++
    if (r.stav === 'po_lhute') s.poLhute++
    m.set(r.dokument_id, s)
  }
  return m
}

export const verzeTxt = formatVerze

export function jmeno(s: { first_name: string; last_name: string } | undefined | null): string {
  return s ? `${s.last_name} ${s.first_name}` : '—'
}
