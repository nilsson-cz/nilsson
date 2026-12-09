/**
 * lib/pravidla/auth.ts — kdo je přihlášený (zaměstnanec / ředitel).
 */

import 'server-only'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniZamestnanec } from '@/lib/role'

export type Ja = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
  staffId: string
  reditel: boolean
}

/** Aktivní zaměstnanec, nebo null. */
export async function zamestnanec(): Promise<Ja | null> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data: s } = await supabase
    .from('staff')
    .select('id, role, employment_end')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!s || !jeAktivniZamestnanec(s.employment_end)) return null
  const { data: reditel } = await supabase.rpc('is_director')
  return { supabase, staffId: s.id, reditel: reditel === true }
}

export async function reditel(): Promise<Ja | null> {
  const ja = await zamestnanec()
  return ja?.reditel ? ja : null
}
