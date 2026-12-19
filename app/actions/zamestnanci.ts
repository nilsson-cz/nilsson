'use server'

// app/actions/zamestnanci.ts
// Server actions ředitele pro nástup nového zaměstnance (TRD Zaměstnanci F1, PR N1–N3).
// Zápis do zamestnanec_nastup jde klientem přihlášeného ředitele — RLS
// zamestnanec_nastup_director to pustí jen řediteli; kontrola role tady je
// obrana do hloubky a hezčí chybová hláška.

import { revalidatePath } from 'next/cache'
import { createSupabaseAdmin, createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniZamestnanec } from '@/lib/role'
import { chybaNastupu, jeEmail, normalizujEmail } from '@/lib/zamestnanci/nastup'
import { posliPozvanku } from '@/lib/zamestnanci/pozvanka'
import { smazSoubory } from '@/lib/zamestnanci/storage'
import { DOTAZNIK_VERZE, mapujNaJadro, normalizujDotaznik, validujDotaznik, zbytekDotazniku } from '@/lib/zamestnanci/dotaznik'
import { jeDiscordId, jeRole, jeTyp, jeUvazek, SEKUNDARNI } from '@/lib/zamestnanci/schvaleni'
import type { Json } from '@/types/database'

export type VysledekAkce = { ok: true; info?: string } | { ok: false; chyba: string }

const RE_DATUM = /^\d{4}-\d{2}-\d{2}$/

async function reditel() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Nepřihlášen')
  const { data: me } = await supabase
    .from('staff')
    .select('id, role, employment_end')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!me || me.role !== 'director' || !jeAktivniZamestnanec(me.employment_end)) {
    throw new Error('Přístup odepřen: pouze ředitel')
  }
  return { supabase, staffId: me.id }
}

function infoPozvanky(stav: 'odeslano' | 'jen_log'): string {
  return stav === 'odeslano'
    ? 'Pozvánka odeslána.'
    : 'Testovací prostředí: e-mail neodešel, odkaz je v logu serveru.'
}

export async function pozvatZamestnance(_prev: VysledekAkce | null, formData: FormData): Promise<VysledekAkce> {
  const { supabase, staffId } = await reditel()

  const jmeno = String(formData.get('jmeno') ?? '').trim()
  const prijmeni = String(formData.get('prijmeni') ?? '').trim()
  const email = normalizujEmail(String(formData.get('email') ?? ''))
  const pozice = String(formData.get('pozice') ?? '').trim()
  const nastup = String(formData.get('planovany_nastup') ?? '').trim()

  if (!jmeno || !prijmeni) return { ok: false, chyba: 'Vyplňte jméno a příjmení.' }
  if (!jeEmail(email)) return { ok: false, chyba: 'Zadejte platný e-mail.' }
  if (nastup && !RE_DATUM.test(nastup)) return { ok: false, chyba: 'Neplatné datum nástupu.' }

  const { data: existujici } = await supabase
    .from('staff')
    .select('id, employment_end')
    .ilike('email', email.replace(/[\\%_]/g, '\\$&')) // staff.email nemusí být malými písmeny
    .limit(1)
    .maybeSingle()
  if (existujici && jeAktivniZamestnanec(existujici.employment_end)) {
    return { ok: false, chyba: 'S tímto e-mailem už je v IS aktivní zaměstnanec.' }
  }

  const { data: novy, error } = await supabase
    .from('zamestnanec_nastup')
    .insert({
      email,
      jmeno,
      prijmeni,
      pozice_popis: pozice || null,
      planovany_nastup: nastup || null,
      created_by: staffId,
    })
    .select('id')
    .single()

  if (error || !novy) {
    if (error?.code === '23505') return { ok: false, chyba: 'Pro tento e-mail už běží jiný nástup.' }
    return { ok: false, chyba: `Nástup se nepodařilo založit: ${error?.message ?? ''}` }
  }

  try {
    const { stav } = await posliPozvanku(supabase, novy.id)
    revalidatePath('/dashboard/zamestnanci')
    return { ok: true, info: infoPozvanky(stav) }
  } catch (e) {
    revalidatePath('/dashboard/zamestnanci')
    return { ok: false, chyba: `Nástup založen, ale pozvánka neodešla: ${(e as Error).message}. Zkuste „Poslat znovu".` }
  }
}

export async function poslatPozvankuZnovu(nastupId: string): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  try {
    const { stav } = await posliPozvanku(supabase, nastupId)
    revalidatePath('/dashboard/zamestnanci')
    return { ok: true, info: infoPozvanky(stav) }
  } catch (e) {
    return { ok: false, chyba: (e as Error).message }
  }
}

export async function zrusitNastup(nastupId: string, duvod: string): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  const { error } = await supabase.rpc('nastup_zrusit', { p_id: nastupId, p_duvod: duvod })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }

  // Přílohy zrušeného nástupu hned pryč (TRD §11 bod 4): pracovní vztah nevznikl.
  const admin = createSupabaseAdmin()
  const { data: prilohy } = await admin.from('zamestnanec_priloha').select('id, cesta').eq('nastup_id', nastupId)
  if (prilohy?.length) {
    try {
      await smazSoubory(admin, prilohy.map((p) => p.cesta))
      await admin.from('zamestnanec_priloha').delete().eq('nastup_id', nastupId)
    } catch (e) {
      revalidatePath('/dashboard/zamestnanci')
      return { ok: false, chyba: `Nástup zrušen, ale přílohy se nepodařilo smazat: ${(e as Error).message}` }
    }
  }
  revalidatePath('/dashboard/zamestnanci')
  revalidatePath(`/dashboard/zamestnanci/nastup/${nastupId}`)
  return { ok: true }
}

export async function ulozitNastaveni(_prev: VysledekAkce | null, formData: FormData): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  const prohlaseni = String(formData.get('prohlaseni_md') ?? '').trim()
  const gdpr = String(formData.get('gdpr_md') ?? '').trim()
  if (prohlaseni.length > 20000 || gdpr.length > 20000) return { ok: false, chyba: 'Text je příliš dlouhý (max. 20 000 znaků).' }
  const { error } = await supabase
    .from('zamestnanci_nastaveni')
    .upsert({ id: true, prohlaseni_md: prohlaseni || null, gdpr_md: gdpr || null })
  if (error) return { ok: false, chyba: `Uložení selhalo: ${error.message}` }
  revalidatePath('/dashboard/zamestnanci')
  revalidatePath('/dashboard/zamestnanci/nastaveni')
  return { ok: true, info: 'Uloženo.' }
}

export async function vratitNastup(nastupId: string, duvod: string): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  const { error } = await supabase.rpc('nastup_vratit', { p_id: nastupId, p_duvod: duvod })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }
  revalidatePath('/dashboard/zamestnanci')
  revalidatePath(`/dashboard/zamestnanci/nastup/${nastupId}`)
  return { ok: true, info: 'Vráceno k opravě.' }
}

export async function schvalitNastup(_prev: VysledekAkce | null, formData: FormData): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  const id = String(formData.get('id') ?? '')
  const role = String(formData.get('role') ?? '')
  const typ = String(formData.get('typ') ?? '')
  const uvazek = String(formData.get('uvazek') ?? '')
  const start = String(formData.get('employment_start') ?? '').trim()
  const discord = String(formData.get('discord') ?? '').trim()
  const sekundarni = formData.getAll('sekundarni').map(String).filter((r) => r in SEKUNDARNI)
  const tridy = formData.getAll('tridy').map(String).filter(Boolean)

  if (!jeRole(role) || !jeTyp(typ) || !jeUvazek(uvazek)) return { ok: false, chyba: 'Vyberte roli, typ zaměstnance a úvazek.' }
  if (!RE_DATUM.test(start)) return { ok: false, chyba: 'Vyplňte datum nástupu.' }
  if (discord && !jeDiscordId(discord)) return { ok: false, chyba: chybaNastupu('NASTUP_NEPLATNY_DISCORD') }

  const { data: n } = await supabase.from('zamestnanec_nastup').select('stav, data').eq('id', id).maybeSingle()
  if (!n) return { ok: false, chyba: chybaNastupu('NASTUP_NENALEZEN') }
  if (n.stav !== 'odeslan') return { ok: false, chyba: chybaNastupu('NASTUP_NELZE_SCHVALIT') }

  const d = normalizujDotaznik(n.data)
  const chyby = validujDotaznik(d, { naOdeslani: true })
  if (chyby.length) {
    return { ok: false, chyba: `Dotazník není úplný (${chyby.map((c) => c.zprava).slice(0, 3).join(' ')}) — vraťte ho k opravě.` }
  }

  const osobni = { ...mapujNaJadro(d), jmeno: d.identita.jmeno.trim(), prijmeni: d.identita.prijmeni.trim(), dotaznik_verze: DOTAZNIK_VERZE }
  const { error } = await supabase.rpc('nastup_schvalit', {
    p_id: id,
    p_osobni: jakoJson(osobni),
    p_dotaznik: jakoJson(zbytekDotazniku(d)),
    p_role: role,
    p_typ: typ,
    p_employment_type: uvazek,
    p_employment_start: start,
    p_sekundarni: sekundarni,
    p_group_ids: tridy,
    p_discord_user_id: discord,
  })
  if (error) return { ok: false, chyba: chybaNastupu(error.message) }
  revalidatePath('/dashboard/zamestnanci')
  revalidatePath(`/dashboard/zamestnanci/nastup/${id}`)
  return { ok: true, info: 'Schváleno. Zaměstnanec se teď přihlásí rovnou do IS.' }
}

export async function ulozitPodpisFormulare(nastupId: string, datum: string | null): Promise<VysledekAkce> {
  const { supabase } = await reditel()
  if (datum !== null && !RE_DATUM.test(datum)) return { ok: false, chyba: 'Neplatné datum.' }
  const { data, error } = await supabase
    .from('zamestnanec_nastup')
    .update({ formular_podepsan_dne: datum })
    .eq('id', nastupId)
    .eq('stav', 'schvalen')
    .select('id')
  if (error) return { ok: false, chyba: `Uložení selhalo: ${error.message}` }
  if (!data?.length) return { ok: false, chyba: 'Datum podpisu jde zapsat jen u schváleného nástupu.' }
  revalidatePath(`/dashboard/zamestnanci/nastup/${nastupId}`)
  return { ok: true, info: 'Uloženo.' }
}

/** JSON round-trip: typovaná data → Json pro RPC (bez as any). */
function jakoJson<T>(v: T): Json {
  return JSON.parse(JSON.stringify(v)) as Json
}
