import 'server-only'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { isPushConfigured, sendPush, type PushPayload, type PushSendResult } from './web-push'

// lib/push/send-to-users.ts
// Odeslání web push na všechny aktivní odběry daných účtů (user_id, migrace 203).
// Pro zaměstnance (PRD-pwa F3): odpověď rodiče (F4), ranní přehled (F5),
// Mikrozprávy skupina Tým. Rozesílání rodičům dál hledá odběry podle guardian_id.

type Admin = ReturnType<typeof createSupabaseAdmin>

export interface SendToUsersResult {
  /** user_id, kterým notifikace dorazila aspoň na jedno zařízení. */
  delivered: Set<string>
  sent: number
  gone: number
  failed: number
}

/**
 * Pošle `payload` na všechny aktivní odběry účtů `userIds`.
 * Zaniklé odběry (404/410) revokuje, úspěšným zapíše last_success_at.
 * Bez VAPID konfigurace nic nepošle (delivered prázdné → volající použije e-mail).
 */
export async function sendPushToUsers(
  admin: Admin,
  userIds: string[],
  payload: PushPayload,
  opts: { urgent?: boolean; ttlSeconds?: number; topic?: string } = {},
): Promise<SendToUsersResult> {
  const out: SendToUsersResult = { delivered: new Set(), sent: 0, gone: 0, failed: 0 }
  const ids = [...new Set(userIds)]
  if (ids.length === 0 || !isPushConfigured()) return out

  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .in('user_id', ids)
    .is('revoked_at', null)
  if (error) {
    console.error('[push/send-to-users]', error.message)
    return out
  }

  const results: { id: string; userId: string; r: PushSendResult }[] = await Promise.all(
    (subs ?? []).map(async (s) => ({ id: s.id, userId: s.user_id, r: await sendPush(s, payload, opts) })),
  )

  const now = new Date().toISOString()
  const okIds = results.filter((x) => x.r.ok).map((x) => x.id)
  const goneIds = results.filter((x) => !x.r.ok && x.r.gone).map((x) => x.id)
  if (okIds.length) {
    await admin.from('push_subscriptions').update({ last_success_at: now }).in('id', okIds)
  }
  if (goneIds.length) {
    await admin.from('push_subscriptions')
      .update({ revoked_at: now, revoke_reason: 'gone', updated_at: now })
      .in('id', goneIds)
  }

  for (const x of results) {
    if (x.r.ok) { out.sent++; out.delivered.add(x.userId) }
    else if (x.r.gone) out.gone++
    else { out.failed++; console.error('[push/send-to-users] send failed', x.r.status, x.r.detail) }
  }
  return out
}
