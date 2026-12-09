'use server'

// app/dashboard/pravidla/actions.ts
// Potvrzení seznámení zaměstnancem (PRD D15, TRD §4.3). Zápis jde service rolí
// (žádná INSERT policy pro authenticated) — server doplní IP a user-agent.

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isIP } from 'node:net'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { zamestnanec } from '@/lib/pravidla/auth'
import { jeUuid } from '@/lib/pravidla/vstup'
import { otisk, snimek, vyhodnot } from '@/lib/pravidla/kviz'
import { otazkyRady } from '@/lib/pravidla/kviz-data'

type Vysledek = { ok: true } | { ok: false; error: string }

const KVIZ_ZMENEN = 'Kontrolní otázky se mezitím změnily — obnovte stránku.'

/** Kvíz k potvrzení (F3): odpovědi zaměstnance + otisk sady, kterou viděl, + počet pokusů. */
export type KvizOdpovedi = { odpovedi: number[]; otisk: string; pokusu: number }

/**
 * F3/K2: vyhodnotí odpovědi, nic nezapisuje. Prozradí jen, KTERÉ otázky jsou
 * špatně; vysvětlení „Proč" vrátí, až když je vše správně.
 */
export async function zkontrolujKviz(
  verzeId: string,
  odpovedi: number[],
  otiskSady: string,
): Promise<{ ok: true; spatne: number[]; vysvetleni: (string | null)[] } | { ok: false; error: string }> {
  const ja = await zamestnanec()
  if (!ja) return { ok: false, error: 'Jen pro přihlášené zaměstnance.' }
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }
  const { data: v } = await ja.supabase.from('pravidla_verze').select('dokument_id, major').eq('id', verzeId).maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }
  const otazky = await otazkyRady(createSupabaseAdmin(), v.dokument_id, v.major)
  if (!otazky.length || otisk(otazky) !== otiskSady) return { ok: false, error: KVIZ_ZMENEN }
  const spatne = vyhodnot(otazky, odpovedi)
  return { ok: true, spatne, vysvetleni: spatne.length ? [] : otazky.map((o) => o.vysvetleni) }
}

export async function potvrdit(verzeId: string, bezScrollu: boolean, kviz?: KvizOdpovedi): Promise<Vysledek> {
  const ja = await zamestnanec()
  if (!ja) return { ok: false, error: 'Potvrdit může jen přihlášený zaměstnanec.' }
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }

  const { data: v } = await ja.supabase
    .from('pravidla_verze')
    .select('id, dokument_id, major')
    .eq('id', verzeId)
    .maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }

  const { data: stav, error: stavErr } = await ja.supabase.rpc('pravidla_stav', { p_staff_id: ja.staffId })
  if (stavErr) return { ok: false, error: stavErr.message }
  const radek = (stav ?? []).find((r) => r.dokument_id === v.dokument_id)
  if (!radek || radek.stav === 'netyka') return { ok: false, error: 'Tento dokument se vás netýká.' }
  if (radek.major !== v.major) return { ok: false, error: 'Mezitím vyšla novější verze — obnovte stránku.' }
  if (radek.stav === 'potvrzeno') return { ok: true }

  // Kontrolní otázky (F3): klientskému odemčení se nevěří, kontrola znovu tady.
  const admin = createSupabaseAdmin()
  const otazky = await otazkyRady(admin, v.dokument_id, v.major)
  let kvizSnimek: ReturnType<typeof snimek> | null = null
  let kvizPokusu: number | null = null
  if (otazky.length) {
    if (!kviz) return { ok: false, error: 'Nejdřív správně odpovězte na kontrolní otázky.' }
    if (otisk(otazky) !== kviz.otisk) return { ok: false, error: KVIZ_ZMENEN }
    if (vyhodnot(otazky, kviz.odpovedi).length) return { ok: false, error: 'Nejdřív správně odpovězte na kontrolní otázky.' }
    kvizSnimek = snimek(otazky, kviz.odpovedi)
    kvizPokusu = Math.min(50, Math.max(1, Math.floor(Number(kviz.pokusu)) || 1))
  }

  const h = await headers()
  const ipRaw = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || ''
  const ip = isIP(ipRaw) ? ipRaw : null
  const userAgent = (h.get('user-agent') ?? '').slice(0, 500) || null

  const { error } = await admin.from('pravidla_potvrzeni').insert({
    verze_id: v.id,
    staff_id: ja.staffId,
    zpusob: 'aplikace',
    bez_scrollu: bezScrollu === true,
    cyklus_od: radek.cyklus_od ?? null, // periodické přeškolení (D18): potvrzení patří do aktuálního cyklu
    kviz: kvizSnimek,
    kviz_pokusu: kvizPokusu,
    ip,
    user_agent: userAgent,
  })
  if (error && error.code !== '23505') return { ok: false, error: error.message }

  revalidatePath('/dashboard/pravidla')
  revalidatePath(`/dashboard/pravidla/${v.dokument_id}`)
  return { ok: true }
}
