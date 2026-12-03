import 'server-only'

// lib/discord-dm.ts
// Soukromá zpráva (DM) od bota Nilsson konkrétnímu uživateli Discordu.
// Bez Gateway: REST POST /users/@me/channels → DM kanál → zpráva.
// Podmínka: uživatel sdílí s botem server a nemá zakázané DM (jinak 403).
// Sdílí tripartita (zrušená rezervace) a schránka důvěry.

import { discordFetch } from '@/lib/discord-bot'

export async function sendDm(discordUserId: string, content: string): Promise<void> {
  const channel = (await discordFetch('/users/@me/channels', {
    method: 'POST',
    body: { recipient_id: discordUserId },
  })) as { id: string }
  await discordFetch(`/channels/${channel.id}/messages`, {
    method: 'POST',
    body: { content, allowed_mentions: { parse: [] }, flags: 4 /* SUPPRESS_EMBEDS */ },
  })
}
