'use server'

// app/portal/skolni-rad/actions.ts
// Potvrzení seznámení zákonným zástupcem (TRD rodiče §3.3). Zápis jde service
// rolí (žádná INSERT policy) — server ověří okruh a doplní IP a user-agent.

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isIP } from 'node:net'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { detiRodice, rodic, stavRodice } from '@/lib/pravidla/rodice'
import { jeUuid } from '@/lib/pravidla/vstup'

type Vysledek = { ok: true } | { ok: false; error: string }

export async function potvrditRodic(verzeId: string, bezScrollu: boolean): Promise<Vysledek> {
  const r = await rodic()
  if (!r) return { ok: false, error: 'Potvrdit může jen přihlášený rodič.' }
  if (!jeUuid(verzeId)) return { ok: false, error: 'Neplatná verze.' }

  const admin = createSupabaseAdmin()
  const { data: v } = await admin.from('pravidla_verze').select('id, dokument_id, major').eq('id', verzeId).maybeSingle()
  if (!v) return { ok: false, error: 'Verze neexistuje.' }

  let radek
  try {
    radek = (await stavRodice(r)).find((x) => x.dokument_id === v.dokument_id)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Stav se nepodařilo načíst.' }
  }
  if (!radek) return { ok: false, error: 'Tento dokument se vás netýká.' }
  if (radek.major !== v.major) return { ok: false, error: 'Mezitím vyšla novější verze — obnovte stránku.' }
  if (radek.stav === 'potvrzeno') return { ok: true }

  const h = await headers()
  const ipRaw = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || ''
  const { error } = await admin.from('pravidla_potvrzeni_zz').insert({
    verze_id: v.id,
    guardian_id: r.guardianId,
    deti: await detiRodice(admin, r.guardianId),
    zpusob: 'aplikace',
    bez_scrollu: bezScrollu === true,
    ip: isIP(ipRaw) ? ipRaw : null,
    user_agent: (h.get('user-agent') ?? '').slice(0, 500) || null,
  })
  if (error && error.code !== '23505') return { ok: false, error: error.message }

  revalidatePath('/portal', 'layout')
  return { ok: true }
}
