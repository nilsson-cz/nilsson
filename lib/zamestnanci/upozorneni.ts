import 'server-only'

// lib/zamestnanci/upozorneni.ts
// Upozornění řediteli k nástupu — jen Discord DM (PRD D10, TRD T8).
// Obsah BEZ osobních údajů: jméno a odkaz do IS. Kdo nemá propojený Discord,
// nedostane nic (ředitel vidí stav i v seznamu nástupů).
// Bezpečný režim: preview i lokál sdílí prod DB → mimo produkci jen log.

import { createSupabaseAdmin } from '@/lib/supabase-server'
import { sendDm } from '@/lib/discord-dm'
import { jeAktivniZamestnanec } from '@/lib/role'

function zakladniUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://nilsson.zsvilekula.cz').replace(/\/$/, '')
}

/** Odkaz do IS pro ředitele: detail nástupu, bez id seznam. */
export function odkazNaNastupy(nastupId?: string): string {
  return `${zakladniUrl()}/dashboard/zamestnanci${nastupId ? `/nastup/${nastupId}` : ''}`
}

/** Odkaz na přehled osobních údajů zaměstnanců (seznam v modulu Zaměstnanci). */
export function odkazNaZamestnance(): string {
  return `${zakladniUrl()}/dashboard/zamestnanci#osobni-udaje`
}

export async function upozornitReditele(text: string): Promise<void> {
  if (process.env.VERCEL_ENV !== 'production') {
    console.log(`[zamestnanci/upozorneni] bezpečný režim, DM neodesláno: ${text}`)
    return
  }
  if (!process.env.DISCORD_BOT_TOKEN) return

  const admin = createSupabaseAdmin()
  const { data: reditele } = await admin.from('staff').select('id, employment_end').eq('role', 'director')
  const ids = (reditele ?? []).filter((r) => jeAktivniZamestnanec(r.employment_end)).map((r) => r.id)
  if (!ids.length) return

  const { data: discord } = await admin.from('staff_discord').select('discord_user_id').in('staff_id', ids)
  await Promise.all(
    (discord ?? []).map(async (d) => {
      try {
        await sendDm(d.discord_user_id, text)
      } catch (e) {
        console.error('[zamestnanci/upozorneni] DM selhalo:', e)
      }
    }),
  )
}
