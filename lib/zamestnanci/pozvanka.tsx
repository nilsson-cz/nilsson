import 'server-only'

// lib/zamestnanci/pozvanka.tsx
// Odeslání e-mailové pozvánky k nástupu (TRD Zaměstnanci F1 §8).
// Volá server action ředitele po založení nástupu nebo při „Poslat znovu".
// Zápis do zamestnanec_nastup jde klientem ředitele (RLS zamestnanec_nastup_director).
//
// Bezpečný režim: preview i lokál sdílí produkční DB → mimo produkci odchází
// e-mail jen na adresy z NASTUP_TEST_EMAILS (čárkou oddělené), jinak se odkaz
// jen vypíše do logu.

import { Resend } from 'resend'
import * as React from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { StaffInviteEmail } from '@/emails/StaffInviteEmail'
import type { EmailSourceType } from '@/types/bulletin'
import { platnostPozvankyOd } from './nastup'

const ODESILATEL = 'ZŠ Vilekula <nilsson@zsvilekula.cz>'

function zakladniUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://nilsson.zsvilekula.cz').replace(/\/$/, '')
}

function smiOdeslat(email: string): boolean {
  if (process.env.VERCEL_ENV === 'production') return true
  const povolene = (process.env.NASTUP_TEST_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  return povolene.includes(email)
}

export type VysledekPozvanky = { stav: 'odeslano' | 'jen_log' }

let resend: Resend | null = null

/**
 * Nastaví novou platnost pozvánky (+14 dní) a pošle e-mail.
 * Platnost se prodlouží i v bezpečném režimu, aby šel tok vyzkoušet odkazem z logu.
 */
export async function posliPozvanku(
  supabase: SupabaseClient<Database>,
  nastupId: string,
): Promise<VysledekPozvanky> {
  const platiDo = platnostPozvankyOd()

  const { data: nastup, error } = await supabase
    .from('zamestnanec_nastup')
    .select('id, email, jmeno, stav, pozvanka_pocet')
    .eq('id', nastupId)
    .single()
  if (error || !nastup) throw new Error(`Nástup ${nastupId} nenalezen: ${error?.message ?? ''}`)
  if (nastup.stav === 'schvalen' || nastup.stav === 'zrusen') {
    throw new Error('Uzavřenému nástupu nejde poslat pozvánku.')
  }

  const inviteUrl = `${zakladniUrl()}/nastup/pozvanka/${nastup.id}`
  const platiDoText = new Date(platiDo).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' })

  let stav: VysledekPozvanky['stav'] = 'jen_log'
  let resendId: string | null = null

  if (smiOdeslat(nastup.email)) {
    resend ??= new Resend(process.env.RESEND_API_KEY)
    const { data, error: sendErr } = await resend.emails.send({
      from: ODESILATEL,
      to: nastup.email,
      subject: 'Pozvánka k nástupu — ZŠ Vilekula Teplice',
      react: <StaffInviteEmail jmeno={nastup.jmeno} inviteUrl={inviteUrl} platiDo={platiDoText} />,
    })
    if (sendErr) throw new Error(`Odeslání přes Resend selhalo: ${sendErr.message}`)
    resendId = data?.id ?? null
    stav = 'odeslano'
  } else {
    console.log(`[zamestnanci/pozvanka] bezpečný režim, e-mail neodeslán. Odkaz: ${inviteUrl}`)
  }

  const { error: updErr } = await supabase
    .from('zamestnanec_nastup')
    .update({
      pozvanka_plati_do: platiDo,
      pozvanka_odeslana_at: new Date().toISOString(),
      pozvanka_pocet: nastup.pozvanka_pocet + 1,
    })
    .eq('id', nastup.id)
  if (updErr) console.error('[zamestnanci/pozvanka] e-mail odeslán, ale zápis do nástupu selhal:', updErr)

  if (stav === 'odeslano') {
    const { error: evErr } = await supabase.from('email_events').insert({
      source_type: 'nastup' satisfies EmailSourceType,
      source_id: nastup.id,
      email_address: nastup.email,
      event_type: 'sent',
      resend_id: resendId,
      metadata: null,
    })
    if (evErr) console.error('[zamestnanci/pozvanka] zápis do email_events selhal:', evErr)
  }

  return { stav }
}
