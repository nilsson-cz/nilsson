/**
 * lib/pravidla/stazeni.ts — společná část rout, které vydávají razítkovanou kopii.
 * PDF neteče přes funkci (Vercel 4,5 MB): 302 na krátkodobou signed URL.
 */

import 'server-only'
import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { formatVerze } from './cislovani'
import { dnesPraha } from '@/lib/role'
import { pripojZaznam, type ZaznamData, type ZaznamRadek, type ZaznamRodic } from './pdf'
import { detiRodicu } from './rodice'
import { otazkyRady } from './kviz-data'
import { BUCKET, VEREJNA_ADRESA, ensureRazitkovana, nazevSouboru, signedUrl, stahni } from './storage'
import { ROLE_LABEL } from './vstup'

type Admin = ReturnType<typeof createSupabaseAdmin>

export async function presmerujNaRazitkovanou(admin: Admin, verzeId: string): Promise<NextResponse> {
  const { data: v } = await admin
    .from('pravidla_verze')
    .select('id, dokument_id, major, minor, platnost_od, kod, storage_path, razitko_path')
    .eq('id', verzeId)
    .maybeSingle()
  if (!v) return NextResponse.json({ error: 'Verze neexistuje.' }, { status: 404 })
  const { data: d } = await admin.from('pravidla_dokument').select('nazev').eq('id', v.dokument_id).maybeSingle()

  try {
    const cesta = await ensureRazitkovana(admin, v, VEREJNA_ADRESA)
    const url = await signedUrl(admin, cesta, nazevSouboru(d?.nazev ?? 'dokument', formatVerze(v)))
    return NextResponse.redirect(url, { status: 302, headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[pravidla] stažení:', e)
    return NextResponse.json({ error: 'PDF se nepodařilo připravit.' }, { status: 500 })
  }
}

/** Data Záznamu o seznámení: potvrzení hlavní verze, ke které verze patří (D5, D12). */
export async function dataZaznamu(admin: Admin, verzeId: string): Promise<ZaznamData | null> {
  const { data: v } = await admin
    .from('pravidla_verze')
    .select('id, dokument_id, major, minor, platnost_od, cj')
    .eq('id', verzeId)
    .maybeSingle()
  if (!v) return null
  const [{ data: d }, { data: rada }] = await Promise.all([
    admin.from('pravidla_dokument').select('nazev, pro_rodice').eq('id', v.dokument_id).maybeSingle(),
    admin.from('pravidla_verze').select('id, major, minor').eq('dokument_id', v.dokument_id).eq('major', v.major),
  ])
  const verzePodleId = new Map((rada ?? []).map((x) => [x.id, formatVerze(x)]))
  const { data: pot } = await admin
    .from('pravidla_potvrzeni')
    .select('verze_id, staff_id, jmeno_rucne, funkce_rucne, potvrzeno_at, zpusob, cyklus_od, kviz')
    .in('verze_id', [...verzePodleId.keys()])
  const staffIds = [...new Set((pot ?? []).map((p) => p.staff_id).filter((x): x is string => !!x))]
  const { data: lide } = staffIds.length
    ? await admin.from('staff').select('id, first_name, last_name, role, employment_end').in('id', staffIds)
    : { data: [] }
  const podleId = new Map((lide ?? []).map((l) => [l.id, l]))
  const dnes = dnesPraha()
  const otazky = await otazkyRady(admin, v.dokument_id, v.major)

  const radky: ZaznamRadek[] = (pot ?? []).map((p) => {
    const l = p.staff_id ? podleId.get(p.staff_id) : undefined
    return {
      jmeno: l ? `${l.last_name} ${l.first_name}` : (p.jmeno_rucne ?? '—'),
      funkce: l ? (ROLE_LABEL[l.role] ?? l.role) : (p.funkce_rucne ?? ''),
      potvrzeno_at: p.potvrzeno_at,
      verze: verzePodleId.get(p.verze_id) ?? '',
      zpusob: p.zpusob === 'papirove' ? 'papirove' : 'aplikace',
      odesel: !!l?.employment_end && l.employment_end < dnes,
      cyklus_od: p.cyklus_od,
      kviz: Array.isArray(p.kviz) ? p.kviz.length : null,
    }
  })
  // Všechna seznámení s hlavní verzí včetně přeškolení (D18): jméno, pak čas.
  radky.sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs') || a.potvrzeno_at.localeCompare(b.potvrzeno_at))

  const rodice = await rodiceZaznamu(admin, [...verzePodleId.keys()], verzePodleId, d?.pro_rodice ?? false)

  return {
    dokument: d?.nazev ?? 'Dokument',
    verze: formatVerze(v),
    platnostOd: v.platnost_od,
    cj: v.cj,
    stavK: new Date().toISOString(),
    radky,
    otazky: otazky.map((o) => ({ text: o.text, moznosti: o.moznosti, spravna: o.spravna })),
    rodice,
  }
}

/**
 * R-2: oddíl Zákonní zástupci (TRD rodiče §4.3). U dokumentu, který už není
 * pro rodiče, ale potvrzení má, se oddíl také vypíše (potvrzení zůstávají).
 */
async function rodiceZaznamu(
  admin: Admin,
  verzeIds: string[],
  verzePodleId: Map<string, string>,
  proRodice: boolean,
): Promise<ZaznamRodic[] | null> {
  const { data: pot } = await admin
    .from('pravidla_potvrzeni_zz')
    .select('verze_id, guardian_id, jmeno_rucne, deti, potvrzeno_at, zpusob')
    .in('verze_id', verzeIds)
  if (!proRodice && !pot?.length) return null
  const gIds = [...new Set((pot ?? []).map((p) => p.guardian_id).filter((x): x is string => !!x))]
  const [{ data: lide }, aktualniDeti] = await Promise.all([
    gIds.length ? admin.from('guardians').select('id, first_name, last_name').in('id', gIds) : Promise.resolve({ data: [] }),
    detiRodicu(admin, gIds),
  ])
  const jmena = new Map((lide ?? []).map((g) => [g.id, `${g.last_name} ${g.first_name}`]))
  const rodice: ZaznamRodic[] = (pot ?? []).map((p) => {
    const deti = Array.isArray(p.deti) ? (p.deti as { jmeno?: string; trida?: string }[]) : []
    return {
      jmeno: p.guardian_id ? (jmena.get(p.guardian_id) ?? '—') : (p.jmeno_rucne ?? '—'),
      deti: deti.map((x) => `${x.jmeno ?? ''}${x.trida ? ` (${x.trida})` : ''}`).join(', '),
      potvrzeno_at: p.potvrzeno_at,
      verze: verzePodleId.get(p.verze_id) ?? '',
      zpusob: p.zpusob === 'papirove' ? 'papirove' : 'aplikace',
      odesel: !!p.guardian_id && !aktualniDeti.has(p.guardian_id),
      rucne: !p.guardian_id,
    }
  })
  rodice.sort((a, b) => a.jmeno.localeCompare(b.jmeno, 'cs') || a.potvrzeno_at.localeCompare(b.potvrzeno_at))
  return rodice
}

/** Razítkovaná kopie + Záznam o seznámení → Storage → 302 (jen ředitel, řeší volající). */
export async function presmerujNaZaznam(admin: Admin, verzeId: string): Promise<NextResponse> {
  const { data: v } = await admin
    .from('pravidla_verze')
    .select('id, dokument_id, major, minor, platnost_od, kod, storage_path, razitko_path')
    .eq('id', verzeId)
    .maybeSingle()
  if (!v) return NextResponse.json({ error: 'Verze neexistuje.' }, { status: 404 })
  try {
    const [cestaRazitko, data] = await Promise.all([ensureRazitkovana(admin, v, VEREJNA_ADRESA), dataZaznamu(admin, verzeId)])
    if (!data) return NextResponse.json({ error: 'Verze neexistuje.' }, { status: 404 })
    const pdf = await pripojZaznam(await stahni(admin, cestaRazitko), data)
    const cesta = `zaznamy/${v.id}.pdf`
    const { error } = await admin.storage
      .from(BUCKET)
      .upload(cesta, pdf, { contentType: 'application/pdf', upsert: true, cacheControl: '0' })
    if (error) throw new Error(error.message)
    const nazev = nazevSouboru(data.dokument, data.verze).replace(/\.pdf$/, '_zaznam-o-seznameni.pdf')
    const url = await signedUrl(admin, cesta, nazev)
    return NextResponse.redirect(url, { status: 302, headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[pravidla] záznam o seznámení:', e)
    return NextResponse.json({ error: 'Záznam o seznámení se nepodařilo připravit.' }, { status: 500 })
  }
}
