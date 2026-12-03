import 'server-only'

// lib/duvera/notify.ts
// Upozornění čtenářů schránky důvěry (TRD §8).
//
//   - Jen čtenáři podnětu, NIKDY vyloučení (filtr se dělá znovu i tady).
//   - Bez obsahu: žádný text, třída ani typ pisatele — jen „máš nový podnět".
//   - Discord DM přes bota; kdo nemá Discord nebo DM selže → e-mail.
//   - Mimo produkci (preview/lokál sdílí prod DB) jen DUVERA_TEST_STAFF_IDS.
//   - Volá se v after(); selhání nikdy neshodí uložení podnětu.
//   - Log bez id podnětu a bez jmen.

import { Resend } from 'resend'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { sendDm } from '@/lib/discord-dm'
import { isSafeMode, publicBaseUrl } from '@/lib/mikrozpravy/env'
import { dnesPraha } from './data'
import { prijemciUpozorneni } from './prijemci'

export type DruhUpozorneni = 'novy_podnet' | 'nova_zprava' | 'pripominka' | 'eskalace'

function text(druh: DruhUpozorneni, odkaz: string, dny?: number): string {
  switch (druh) {
    case 'novy_podnet':
      return `📮 **Schránka důvěry:** máš nový podnět. → ${odkaz}`
    case 'nova_zprava':
      return `📮 **Schránka důvěry:** nová zpráva v podnětu. → ${odkaz}`
    case 'pripominka':
      return `⏰ **Schránka důvěry:** podnět čeká na odpověď ${dny ?? ''} školní dny. → ${odkaz}`
    case 'eskalace':
      return `📮 **Schránka důvěry:** byl(a) jsi přizván(a) k podnětu. → ${odkaz}`
  }
}

export async function upozornitCtenare(
  podnetId: string,
  druh: DruhUpozorneni,
  opts: { jenStaffIds?: string[]; dny?: number } = {},
): Promise<void> {
  try {
    const admin = createSupabaseAdmin()
    const { data: ctenari } = await admin.from('duvera_ctenar').select('staff_id, role').eq('podnet_id', podnetId)

    let ids = prijemciUpozorneni(ctenari ?? [], opts.jenStaffIds)
    if (isSafeMode()) {
      const test = (process.env.DUVERA_TEST_STAFF_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      ids = ids.filter((id) => test.includes(id))
    }
    if (ids.length === 0) return

    const dnes = dnesPraha()
    const [{ data: staff }, { data: links }] = await Promise.all([
      admin.from('staff').select('id, email, employment_end').in('id', ids),
      admin.from('staff_discord').select('staff_id, discord_user_id').in('staff_id', ids),
    ])
    const aktivni = (staff ?? []).filter((s) => !s.employment_end || s.employment_end >= dnes)
    const discord = new Map((links ?? []).map((l) => [l.staff_id, l.discord_user_id]))

    const odkaz = `${publicBaseUrl()}/dashboard/duvera`
    const zprava = text(druh, odkaz, opts.dny)

    const naEmail: string[] = []
    let dm = 0
    await Promise.all(
      aktivni.map(async (s) => {
        const discordId = discord.get(s.id)
        if (discordId && process.env.DISCORD_BOT_TOKEN) {
          try {
            await sendDm(discordId, zprava)
            dm++
            return
          } catch {
            // 403 = nesdílí server / zakázané DM → e-mail
          }
        }
        if (s.email) naEmail.push(s.email)
      }),
    )

    let maily = 0
    if (naEmail.length && process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const html = `<p>${zprava.replace(/\*\*/g, '').replace(odkaz, `<a href="${odkaz}">${odkaz}</a>`)}</p>`
      for (const to of naEmail) {
        const { error } = await resend.emails.send({
          from: 'ZŠ Vilekula <nilsson@zsvilekula.cz>',
          to,
          subject: 'Nilsson – schránka důvěry',
          html,
        })
        if (!error) maily++
      }
    }
    console.log(`[duvera-notify] ${druh}: DM ${dm}, e-mail ${maily}, bez kontaktu ${aktivni.length - dm - maily}`)
  } catch {
    console.error('[duvera-notify] selhalo')
  }
}
