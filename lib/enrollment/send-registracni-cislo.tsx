// lib/enrollment/send-registracni-cislo.tsx
// E-mail s registračním číslem vlastníkovi žádosti o zápis. Volá se po odeslání
// žádosti a ručně z /dashboard/zapis pro žádosti, kterým ještě neodešel.
// Odeslání si značí registracni_cislo_email_at, opakované volání ho přeskočí.

import 'server-only'
import { Resend } from 'resend'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { RegistracniCisloEmail } from '@/emails/RegistracniCisloEmail'

const FROM = process.env.RESEND_FROM_ENROLLMENT ?? 'zapis@zsvilekula.cz'
const APP_BASE_URL = process.env.APP_BASE_URL ?? 'https://nilsson.zsvilekula.cz'

export async function posliRegistracniCislo(applicationId: string): Promise<'odeslano' | 'preskoceno'> {
  const supabase = await createSupabaseServerClient()

  const [{ data: app }, { data: vlastnik }] = await Promise.all([
    supabase
      .from('enrollment_applications')
      .select('dite_jmeno, dite_prijmeni, registracni_cislo, registracni_cislo_email_at')
      .eq('id', applicationId)
      .maybeSingle(),
    supabase
      .from('enrollment_guardians')
      .select('email')
      .eq('application_id', applicationId)
      .eq('role_v_zadosti', 'vlastnik')
      .maybeSingle(),
  ])
  if (!app?.registracni_cislo || app.registracni_cislo_email_at || !vlastnik?.email) return 'preskoceno'

  const resend = new Resend(process.env.RESEND_API_KEY)
  const { error } = await resend.emails.send(
    {
      from: FROM,
      to: vlastnik.email,
      subject: 'Registrační číslo k zápisu',
      react: (
        <RegistracniCisloEmail
          childName={`${app.dite_jmeno} ${app.dite_prijmeni}`}
          registracniCislo={app.registracni_cislo}
          stavUrl={`${APP_BASE_URL}/zapis/${applicationId}/stav`}
        />
      ),
    },
    // Souběh (dvojklik, opakování po chybě zápisu níže) nepošle e-mail dvakrát.
    { idempotencyKey: `registracni-cislo/${applicationId}` },
  )
  if (error) throw new Error(`Resend: ${error.message}`)

  const { error: zapisErr } = await supabase
    .from('enrollment_applications')
    .update({ registracni_cislo_email_at: new Date().toISOString() })
    .eq('id', applicationId)
  if (zapisErr) console.error('[zapis] číslo odesláno, ale datum odeslání se neuložilo:', zapisErr.message)

  return 'odeslano'
}
