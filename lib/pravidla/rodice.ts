import 'server-only'

/**
 * lib/pravidla/rodice.ts — seznámení zákonných zástupců (TRD rodiče, R-1).
 *
 * Rodič NEmá RLS přístup k pravidla_dokument/pravidla_verze: okruh a stav určí
 * pravidla_stav_zz (SECURITY DEFINER, jen sám za sebe), metadata a PDF pak
 * server čte service rolí jen pro dokumenty z výsledku RPC.
 */

import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { isAttending } from '@/lib/portal-children'
import { getActiveSchoolYear } from '@/lib/school-year'
import { dnesPraha } from '@/lib/role'

/** O-R-1: pevná lhůta pro rodiče (stejná konstanta je v SQL pravidla_stav_zz). */
export const LHUTA_RODICE_DNI = 30

type Admin = ReturnType<typeof createSupabaseAdmin>

export type Rodic = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
  guardianId: string
}

export type StavRodice = {
  dokument_id: string
  verze_id: string
  major: number
  minor: number
  stav: 'potvrzeno' | 'ceka' | 'po_lhute'
  lhuta_do: string
  potvrzeni_id: string | null
  potvrzeno_at: string | null
  potvrzeno_verze: string | null
}

/** Přihlášený zákonný zástupce (portál), nebo null. */
export async function rodic(): Promise<Rodic | null> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('guardians').select('id').eq('user_id', user.id).maybeSingle()
  return data ? { supabase, guardianId: data.id } : null
}

/** Stav rodiče × dokumenty pro rodiče. Vždy s explicitním p_guardian_id (ředitel-rodič jinak dostane všechny). */
export async function stavRodice(r: Rodic): Promise<StavRodice[]> {
  const { data, error } = await r.supabase.rpc('pravidla_stav_zz', { p_guardian_id: r.guardianId })
  if (error) throw new Error(error.message)
  return (data ?? []) as StavRodice[]
}

/** Kolik dokumentů na rodiče čeká (odznak v portálu). Chyba = 0, portál kvůli odznaku nespadne. */
export async function pocetKPotvrzeniRodic(r: Rodic): Promise<number> {
  try {
    return (await stavRodice(r)).filter((x) => x.stav !== 'potvrzeno').length
  } catch {
    return 0
  }
}

export type DiteSnimek = { jmeno: string; trida: string }

/**
 * O-R-2: děti, za které rodič potvrzuje (platná vazba zákonného zástupce,
 * dítě do školy chodí), se třídou aktivního školního roku.
 */
export async function detiRodice(admin: Admin, guardianId: string): Promise<DiteSnimek[]> {
  return (await detiRodicu(admin, [guardianId])).get(guardianId) ?? []
}

/** Totéž pro více rodičů najednou: guardian_id → děti (rodič bez docházejícího dítěte v mapě chybí). */
export async function detiRodicu(admin: Admin, guardianIds: string[]): Promise<Map<string, DiteSnimek[]>> {
  const dnes = dnesPraha()
  const vysledek = new Map<string, DiteSnimek[]>()
  const vazby: { guardian_id: string; student_id: string }[] = []
  for (let i = 0; i < guardianIds.length; i += 200) {
    const { data } = await admin
      .from('student_guardian_links')
      .select('guardian_id, student_id, platnost_do')
      .eq('je_zakonny_zastupce', true)
      .in('guardian_id', guardianIds.slice(i, i + 200))
    for (const v of data ?? []) if (!v.platnost_do || v.platnost_do >= dnes) vazby.push(v)
  }
  const ids = [...new Set(vazby.map((v) => v.student_id))]
  if (!ids.length) return vysledek
  const zaci: { id: string; first_name: string; last_name: string; status: string; withdrawal_date: string | null }[] = []
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from('students').select('id, first_name, last_name, status, withdrawal_date').in('id', ids.slice(i, i + 200))
    zaci.push(...(data ?? []))
  }
  const tridy = await tridyZaku(admin, ids)
  const dite = new Map(
    zaci.filter((z) => isAttending(z, dnes)).map((z) => [z.id, { jmeno: `${z.last_name} ${z.first_name}`, trida: tridy.get(z.id) ?? '' }]),
  )
  for (const v of vazby) {
    const d = dite.get(v.student_id)
    if (!d) continue
    const seznam = vysledek.get(v.guardian_id) ?? []
    if (!seznam.some((x) => x.jmeno === d.jmeno && x.trida === d.trida)) seznam.push(d)
    vysledek.set(v.guardian_id, seznam)
  }
  for (const s of vysledek.values()) s.sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs'))
  return vysledek
}

export type RodicPrehled = StavRodice & {
  guardian_id: string
  ma_portal: boolean
  jmeno: string
  email: string | null
  deti: DiteSnimek[]
}

/**
 * R-2: stav všech zákonných zástupců × dokumenty pro rodiče (jen ředitel —
 * RPC volá klient ředitele, is_director() vrátí všechny).
 */
export async function prehledRodicu(
  supabase: Rodic['supabase'],
  admin: Admin,
  dokumentId?: string,
): Promise<RodicPrehled[]> {
  const { data, error } = await supabase.rpc('pravidla_stav_zz', {})
  if (error) throw new Error(error.message)
  const radky = ((data ?? []) as (StavRodice & { guardian_id: string; ma_portal: boolean })[]).filter(
    (r) => !dokumentId || r.dokument_id === dokumentId,
  )
  const gIds = [...new Set(radky.map((r) => r.guardian_id))]
  const lide = new Map<string, { first_name: string; last_name: string; email: string | null }>()
  for (let i = 0; i < gIds.length; i += 200) {
    const { data: g } = await admin.from('guardians').select('id, first_name, last_name, email').in('id', gIds.slice(i, i + 200))
    for (const x of g ?? []) lide.set(x.id, x)
  }
  const deti = await detiRodicu(admin, gIds)
  return radky
    .map((r) => {
      const g = lide.get(r.guardian_id)
      return {
        ...r,
        jmeno: g ? `${g.last_name} ${g.first_name}` : '—',
        email: g?.email ?? null,
        deti: deti.get(r.guardian_id) ?? [],
      }
    })
    .sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs'))
}

/** student_id → třída (název skupiny) v aktivním školním roce. */
export async function tridyZaku(admin: Admin, studentIds: string[]): Promise<Map<string, string>> {
  const vysledek = new Map<string, string>()
  if (!studentIds.length) return vysledek
  const rok = await getActiveSchoolYear()
  const { data: skupiny } = await admin.from('groups').select('id, name').eq('school_year', rok)
  const nazev = new Map((skupiny ?? []).map((g) => [g.id, g.name]))
  if (!nazev.size) return vysledek
  for (let i = 0; i < studentIds.length; i += 200) {
    const { data } = await admin
      .from('group_memberships')
      .select('student_id, group_id')
      .is('valid_to', null)
      .in('group_id', [...nazev.keys()])
      .in('student_id', studentIds.slice(i, i + 200))
    for (const m of data ?? []) {
      const n = nazev.get(m.group_id)
      if (n) vysledek.set(m.student_id, vysledek.has(m.student_id) ? `${vysledek.get(m.student_id)}, ${n}` : n)
    }
  }
  return vysledek
}
