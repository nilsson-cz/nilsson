import 'server-only'
import type { Admin, GroupLite, MicroMessage } from './data'

// lib/mikrozpravy/team.ts
// Skupina „Tým" (všichni aktivní zaměstnanci, migrace 204). Není to řádek v
// `groups` (ty jsou třídy — viz nález D6), ale příznak micro_messages.to_team.
// V Discordu má hodnotu TEAM_VALUE ve výběru skupin i v našeptávači.

export const TEAM_VALUE = 'tym'
export const TEAM_LABEL = 'Tým'
export const TEAM_OPTION_LABEL = '👥 Tým (všichni zaměstnanci)'

export interface TeamMember {
  staffId: string
  userId: string | null
  email: string | null
}

/** Aktivní zaměstnanci (bez ukončeného úvazku, bez role readonly). */
export async function resolveTeamMembers(admin: Admin, today: string): Promise<TeamMember[]> {
  const { data, error } = await admin.from('staff').select('id, user_id, email, role, employment_end')
  if (error) throw new Error(`staff: ${error.message}`)
  return (data ?? [])
    .filter(s => s.role !== 'readonly' && (!s.employment_end || s.employment_end >= today))
    .map(s => ({ staffId: s.id, userId: s.user_id, email: s.email || null }))
}

export interface TeamCounts { staff: number; withPush: number; emailOnly: number; noContact: number }

/** Počty pro náhled: kolik zaměstnanců dostane push, kolik jen e-mail. */
export async function teamCounts(admin: Admin, today: string): Promise<TeamCounts> {
  const members = await resolveTeamMembers(admin, today)
  const userIds = members.map(m => m.userId).filter((u): u is string => !!u)
  const { data: subs } = userIds.length
    ? await admin.from('push_subscriptions').select('user_id').in('user_id', userIds).is('revoked_at', null)
    : { data: [] as { user_id: string }[] }
  const withSub = new Set((subs ?? []).map(s => s.user_id))
  let withPush = 0, emailOnly = 0, noContact = 0
  for (const m of members) {
    if (m.userId && withSub.has(m.userId)) withPush++
    else if (m.email) emailOnly++
    else noContact++
  }
  return { staff: members.length, withPush, emailOnly, noContact }
}

/** Popisek adresátů: třídy + „Tým" (bez testovací varianty — tu řeší volající). */
export function targetNames(m: Pick<MicroMessage, 'to_team'>, groups: GroupLite[], groupIds: string[]): string {
  const names = groups.filter(g => groupIds.includes(g.id)).map(g => g.name)
  if (m.to_team) names.push(TEAM_LABEL)
  return names.join(' + ')
}
