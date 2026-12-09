/**
 * lib/pravidla/overeni.ts — veřejné ověření verze dokumentu podle kódu (TRD §6).
 * Service role: anon k tabulkám přístup nemá, hledá se jen podle neuhodnutelného kódu.
 */

import 'server-only'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { dnesPraha } from '@/lib/role'
import { formatKod } from '@/lib/overeni-kod'
import { formatVerze } from './cislovani'
import { stavVerze, type StavVerze, type VerzeProStav } from './stav-verze'

export type OvereniPravidla = {
  dokument: string
  verze: string
  platnost_od: string
  kod: string
  stav: StavVerze
  /** Kód verze, kterou nabídnout ke stažení (účinná / tato), nebo null. */
  aktualniKod: string | null
  aktualniVerejna: boolean
}

export async function najdiVerzi(kod: string): Promise<OvereniPravidla | null> {
  const admin = createSupabaseAdmin()
  const { data: v } = await admin
    .from('pravidla_verze')
    .select('id, dokument_id, major, minor, platnost_od, kod')
    .eq('kod', kod)
    .maybeSingle()
  if (!v) return null

  const [{ data: dok }, { data: vsechny }] = await Promise.all([
    admin.from('pravidla_dokument').select('nazev, zruseno_k').eq('id', v.dokument_id).maybeSingle(),
    admin.from('pravidla_verze').select('id, major, minor, platnost_od, kod, zverejnit_web').eq('dokument_id', v.dokument_id),
  ])
  if (!dok) return null

  const seznam: (VerzeProStav & { kod: string; zverejnit_web: boolean })[] = vsechny ?? []
  const stav = stavVerze(v, seznam, dok.zruseno_k, dnesPraha())

  let aktualni: { kod: string; zverejnit_web: boolean } | null = null
  if (stav.stav === 'aktualni') aktualni = seznam.find((x) => x.id === v.id) ?? null
  else if (stav.stav === 'nahrazena' && stav.ucinna) {
    const ucinnaId = stav.ucinna.id
    aktualni = seznam.find((x) => x.id === ucinnaId) ?? null
  }

  return {
    dokument: dok.nazev,
    verze: formatVerze(v),
    platnost_od: v.platnost_od,
    kod: formatKod(v.kod),
    stav,
    aktualniKod: aktualni ? formatKod(aktualni.kod) : null,
    aktualniVerejna: aktualni?.zverejnit_web ?? false,
  }
}

/** Existuje kód v kterékoli tabulce ověření? (O3 — unikátnost napříč doklady) */
export async function kodObsazen(kod: string): Promise<boolean> {
  const admin = createSupabaseAdmin()
  const [a, b] = await Promise.all([
    admin.from('pravidla_verze').select('id').eq('kod', kod).maybeSingle(),
    admin.from('potvrzeni_o_studiu').select('id').eq('kod', kod).maybeSingle(),
  ])
  return !!a.data || !!b.data
}
