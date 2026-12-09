import 'server-only'

/**
 * lib/pravidla/kviz-data.ts — načtení kontrolních otázek service rolí (F3/K2).
 * pravidla_otazka čte přes RLS jen ředitel; zaměstnanci je server načte sám
 * a do prohlížeče pošle jen bezOdpovedi(). Správná odpověď zůstává na serveru.
 */

import type { createSupabaseAdmin } from '@/lib/supabase-server'
import type { Otazka, ZdrojOtazky } from './kviz'

type Admin = ReturnType<typeof createSupabaseAdmin>

/** Otázky hlavní verze (X.0) dané řady dokumentu; prázdné pole = bez kvízu. */
export async function otazkyRady(admin: Admin, dokumentId: string, major: number): Promise<Otazka[]> {
  const { data: hlavni, error: e1 } = await admin
    .from('pravidla_verze')
    .select('id')
    .eq('dokument_id', dokumentId)
    .eq('major', major)
    .eq('minor', 0)
    .maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!hlavni) return []
  const { data, error } = await admin
    .from('pravidla_otazka')
    .select('text, moznosti, spravna, vysvetleni, zdroj')
    .eq('verze_id', hlavni.id)
    .order('poradi')
  if (error) throw new Error(error.message)
  return (data ?? []).map((o) => ({ ...o, zdroj: o.zdroj as ZdrojOtazky }))
}
