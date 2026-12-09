import 'server-only'

// lib/staff-notify.ts
// Upozornění jednomu zaměstnanci: Discord DM přes bota, kdo nemá propojený
// Discord nebo DM selže (403 = nesdílí server / zakázané DM) → e-mail přes Resend.
// Vrací použitý kanál, aby volající mohl vést log (Pravidla a postupy F2, TRD §3.3).
// Bezpečný režim (preview/lokál sdílí prod DB) řeší volající — tady se jen posílá.

import { Resend } from 'resend'
import { sendDm } from '@/lib/discord-dm'

export type Kanal = 'discord' | 'email' | 'zadny'

export type Prijemce = { email: string | null; discordUserId: string | null }

export type Zprava = {
  /** Discord markdown (**tučně**, odrážky). Do e-mailu jde jako prostý text s odkazy. */
  text: string
  predmet: string
}

const DISCORD_MAX = 1900 // limit zprávy je 2000 znaků

function zkrat(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Discord markdown → jednoduché HTML (tučné, odrážky, klikací odkazy). */
export function textNaHtml(text: string): string {
  const radky = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .split('\n')
  return `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">${radky.join('<br>')}</div>`
}

let resend: Resend | null = null

export async function posliZamestnanci(prijemce: Prijemce, zprava: Zprava): Promise<Kanal> {
  if (prijemce.discordUserId && process.env.DISCORD_BOT_TOKEN) {
    try {
      await sendDm(prijemce.discordUserId, zkrat(zprava.text, DISCORD_MAX))
      return 'discord'
    } catch {
      // → e-mail
    }
  }
  if (prijemce.email && process.env.RESEND_API_KEY) {
    resend ??= new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({
      from: 'ZŠ Vilekula <nilsson@zsvilekula.cz>',
      to: prijemce.email,
      subject: zprava.predmet,
      html: textNaHtml(zprava.text),
      text: zprava.text.replace(/\*\*/g, ''),
    })
    if (!error) return 'email'
  }
  return 'zadny'
}
