import 'server-only'
import * as React from 'react'
import { Resend } from 'resend'
import { MicroMessageEmail } from '@/emails/MicroMessageEmail'
import { isPushConfigured, type PushPayload } from '@/lib/push/web-push'
import { sendPushToUsers } from '@/lib/push/send-to-users'
import type { Admin, MicroMessage } from './data'
import { newToken, tokenExpiry, tokenHashHex } from './token'
import { encryptToken } from './token-crypto'
import { replyAddress } from './f3-text'
import { pragueDate } from './quiet-hours'
import { isSafeMode, publicBaseUrl } from './env'
import { resolveTeamMembers, type TeamMember } from './team'

// lib/mikrozpravy/dispatch-team.ts
// Rozeslání mikrozprávy skupině Tým (všichni aktivní zaměstnanci, migrace 204).
// Volá dispatchMessage, když je micro_messages.to_team.
//
//  - push podle účtu (push_subscriptions.user_id, migrace 203), jinak e-mail
//  - bez preferencí kanálu (zaměstnanci je zatím nemají, PRD-pwa F4/F5)
//  - bezpečný režim mimo produkci: z týmu jen autor zprávy
//  - idempotence jako u rodičů: komu už něco odešlo, ten se přeskočí
//  - děti zaměstnanec nemá → SMS eskalace ani počty po dětech se ho netýkají

const EMAIL_FROM = 'ZS Vilekula Teplice <nilsson@zsvilekula.cz>'

export interface TeamDispatchResult {
  recipients: number
  pushOk: number
  emails: number
  noChannel: number
  suppressed: number
}

export async function dispatchTeam(admin: Admin, m: MicroMessage, groupLabel: string): Promise<TeamDispatchResult> {
  let members: TeamMember[] = await resolveTeamMembers(admin, pragueDate())
  let suppressed = 0
  if (isSafeMode()) {
    const before = members.length
    members = members.filter(t => t.staffId === m.author_staff_id)
    suppressed = before - members.length
  }
  const out: TeamDispatchResult = { recipients: members.length, pushOk: 0, emails: 0, noChannel: 0, suppressed }
  if (members.length === 0) return out

  // Idempotence: zaměstnanci, kterým už něco odešlo.
  const { data: existing } = await admin.from('micro_recipients').select('id, staff_id')
    .eq('message_id', m.id).not('staff_id', 'is', null)
  const alreadySent = new Set<string>()
  if (existing?.length) {
    const { data: ev } = await admin.from('micro_events').select('recipient_id')
      .in('recipient_id', existing.map(e => e.id)).in('kind', ['push_sent', 'email_queued'])
    const sentIds = new Set((ev ?? []).map(e => e.recipient_id))
    for (const e of existing) if (sentIds.has(e.id) && e.staff_id) alreadySent.add(e.staff_id)
  }
  const toWrite = members.filter(t => !alreadySent.has(t.staffId))
  if (toWrite.length === 0) return out

  // Plán kanálu: push, má-li účet aktivní odběr; jinak e-mail.
  const pushReady = isPushConfigured()
  const userIds = toWrite.map(t => t.userId).filter((u): u is string => !!u)
  const { data: subs } = pushReady && userIds.length
    ? await admin.from('push_subscriptions').select('user_id').in('user_id', userIds).is('revoked_at', null)
    : { data: [] as { user_id: string }[] }
  const withSub = new Set((subs ?? []).map(s => s.user_id))
  const planPush = (t: TeamMember) => !!t.userId && withSub.has(t.userId)

  const tokens = new Map<string, string>() // staffId → raw token
  const recRows = toWrite.map(t => {
    const token = newToken()
    tokens.set(t.staffId, token)
    return {
      message_id: m.id, staff_id: t.staffId, guardian_id: null,
      token_hash: tokenHashHex(token), token_enc: encryptToken(token), token_expires_at: tokenExpiry(),
      email_at_send: t.email, phone_at_send: null, plan_push: planPush(t), plan_email: !planPush(t) && !!t.email,
    }
  })
  const { data: written, error } = await admin.from('micro_recipients')
    .upsert(recRows, { onConflict: 'message_id,staff_id' })
    .select('id, staff_id')
  if (error) throw new Error(`micro_recipients (tým): ${error.message}`)
  const recId = new Map((written ?? []).map(w => [w.staff_id!, w.id]))

  // ── Push ──────────────────────────────────────────────────────────────────
  const needsAck = m.kind === 'confirm' || m.urgent
  const emailFallback = new Set<string>()
  for (const t of toWrite.filter(planPush)) {
    const token = tokens.get(t.staffId)!
    const payload: PushPayload = {
      v: 1,
      title: `${m.urgent ? '⚡ ' : ''}ZŠ Vilekula · ${groupLabel}`,
      body: needsAck ? `${m.body}\n👍 Potvrďte prosím` : m.body,
      url: `/z/${token}`,
      tag: `mz-${m.id}`,
      token,
      urgent: m.urgent,
      actions: needsAck ? [{ action: 'ack', title: '👍 Beru na vědomí' }] : [],
    }
    const r = await sendPushToUsers(admin, [t.userId!], payload, {
      urgent: m.urgent,
      ttlSeconds: m.urgent ? 2 * 3600 : 24 * 3600,
      topic: `mz${m.id.replace(/-/g, '').slice(0, 30)}`,
    })
    if (r.delivered.size > 0) {
      out.pushOk++
      await admin.rpc('micro_record_event', { p_recipient_id: recId.get(t.staffId)!, p_kind: 'push_sent' })
    } else {
      await admin.rpc('micro_record_event', { p_recipient_id: recId.get(t.staffId)!, p_kind: 'push_failed' })
      if (t.email) emailFallback.add(t.staffId)
    }
  }

  // ── E-mail (bez odběru nebo po neúspěšném push) ─────────────────────────
  const emailTargets = toWrite.filter(t => t.email && (!planPush(t) || emailFallback.has(t.staffId)))
  const emailed = new Set<string>()
  if (emailTargets.length && process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const base = publicBaseUrl()
    const replyDomain = process.env.MICRO_REPLY_DOMAIN?.trim() || null
    const subject = `${m.urgent ? '⚡ ' : ''}${groupLabel}: ${m.body.length > 60 ? m.body.slice(0, 59) + '…' : m.body}`
    for (let i = 0; i < emailTargets.length; i += 100) {
      const chunk = emailTargets.slice(i, i + 100)
      const { data, error: mailErr } = await resend.batch.send(chunk.map(t => ({
        from: EMAIL_FROM,
        to: [t.email!],
        subject,
        ...(replyDomain ? { replyTo: replyAddress(recId.get(t.staffId)!, replyDomain) } : {}),
        react: React.createElement(MicroMessageEmail, {
          body: m.body, groupLabel, url: `${base}/z/${tokens.get(t.staffId)}`,
          needsAck, urgent: m.urgent, linkUrl: m.link_url, schoolPhone: null,
          pollCloseText: null, repliesEnabled: !!replyDomain, audience: 'tym',
        }),
      })), { idempotencyKey: `micro-${m.id}-${m.revision}-tym-${i}` })
      if (mailErr) {
        console.error('[mikrozpravy/tym email]', mailErr)
        continue
      }
      const ids = data?.data ?? []
      await admin.from('email_events').insert(chunk.map((t, k) => ({
        source_type: 'micro_message', source_id: m.id, guardian_id: null,
        email_address: t.email!, event_type: 'sent', resend_id: ids[k]?.id ?? null,
      })))
      for (const t of chunk) {
        await admin.rpc('micro_record_event', { p_recipient_id: recId.get(t.staffId)!, p_kind: 'email_queued' })
        emailed.add(t.staffId)
        out.emails++
      }
    }
  }

  // Kdo nedostal nic → nedoručeno.
  for (const t of toWrite) {
    const reached = (planPush(t) && !emailFallback.has(t.staffId)) || emailed.has(t.staffId)
    if (reached) continue
    out.noChannel++
    await admin.from('micro_recipients').update({ best_state: -1 }).eq('id', recId.get(t.staffId)!).eq('best_state', 0)
  }
  return out
}
