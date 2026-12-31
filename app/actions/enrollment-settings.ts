'use server'

// app/actions/enrollment-settings.ts
// Editace enrollment_settings (singleton id=1) — otevírací okno zápisu.
// RLS: enrollment_settings_director_write (UPDATE, jen director) je
// finální pojistka; explicitní check tady je jen kvůli hezčí chybové hlášce.

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { posliRegistracniCislo } from '@/lib/enrollment/send-registracni-cislo'
import { aktualniRokZapisu, odvodRokZapisuZDatumu } from '@/lib/enrollment/dashboard-queries'
import type { EnrollmentResult } from './enrollment'

export interface UpdateEnrollmentSettingsInput {
  zapisOtevren: boolean
  oknoOd: string | null
  oknoDo: string | null
  terminZapisu: string | null
  terminNahlizeni: string | null
  terminSeznamu: string | null
}

export async function updateEnrollmentSettings(
  input: UpdateEnrollmentSettingsInput
): Promise<EnrollmentResult<void>> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const { data: staffRaw } = await supabase
    .from('staff')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()
  if ((staffRaw as any)?.role !== 'director') {
    return { success: false, error: 'Okno zápisu smí měnit jen ředitel.' }
  }

  if (
    input.zapisOtevren &&
    input.oknoOd &&
    input.oknoDo &&
    new Date(input.oknoDo) <= new Date(input.oknoOd)
  ) {
    return { success: false, error: 'Datum konce musí být po datu začátku.' }
  }

  const { error } = await supabase
    .from('enrollment_settings')
    .update({
      zapis_otevren: input.zapisOtevren,
      okno_od: input.oknoOd,
      okno_do: input.oknoDo,
      termin_zapisu: input.terminZapisu,
      termin_nahlizeni: input.terminNahlizeni,
      termin_seznamu: input.terminSeznamu,
    })
    .eq('id', 1)

  if (error) {
    if (error.message?.includes('ZAPIS_UZAVREN')) {
      return { success: false, error: 'Přihlášky jsou nevratně uzavřené, zápis už nejde znovu otevřít.' }
    }
    return { success: false, error: `Uložení selhalo: ${error.message ?? 'neznámá chyba'}` }
  }

  revalidatePath('/dashboard/zapis')
  revalidatePath('/zapis')

  return { success: true }
}

/** Nevratně uzavře přihlášky k zápisu daného ročníku. Oprávnění hlídá RPC (migrace 213). */
export async function uzavritZapis(rok: number): Promise<EnrollmentResult> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }

  const { error } = await supabase.rpc('enrollment_uzavrit_zapis', { p_rok: rok })
  if (error) {
    if (error.message.includes('pouze ředitel')) {
      return { success: false, error: 'Přihlášky smí uzavřít jen ředitel.' }
    }
    return { success: false, error: `Uzavření selhalo: ${error.message}` }
  }

  revalidatePath('/dashboard/zapis')
  revalidatePath('/zapis')
  return { success: true }
}

/** Pošle registrační číslo rodičům letošních žádostí o zápis, kterým e-mail ještě neodešel. */
export async function rozeslatRegistracniCisla(): Promise<EnrollmentResult<{ odeslano: number; selhalo: number }>> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Nejste přihlášeni.' }
  const { data: jeReditel } = await supabase.rpc('is_director')
  if (!jeReditel) return { success: false, error: 'Čísla smí rozeslat jen ředitel.' }

  const { data: zadosti, error } = await supabase
    .from('enrollment_applications')
    .select('id, created_at')
    .eq('typ', 'zapis')
    .not('registracni_cislo', 'is', null)
    .is('registracni_cislo_email_at', null)
  if (error) return { success: false, error: `Načtení žádostí selhalo: ${error.message}` }

  const rok = aktualniRokZapisu()
  let odeslano = 0
  let selhalo = 0
  for (const z of zadosti.filter((x) => odvodRokZapisuZDatumu(x.created_at) === rok)) {
    try {
      if ((await posliRegistracniCislo(z.id)) === 'odeslano') odeslano++
    } catch (e) {
      selhalo++
      console.error('[zapis] rozeslání čísla selhalo:', z.id, e)
    }
    // Resend povoluje jen pár požadavků za sekundu.
    await new Promise((r) => setTimeout(r, 600))
  }

  revalidatePath('/dashboard/zapis')
  return { success: true, data: { odeslano, selhalo } }
}
