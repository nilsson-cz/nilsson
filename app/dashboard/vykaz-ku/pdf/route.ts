// app/dashboard/vykaz-ku/pdf/route.ts
// GET → PDF „Hlášení stavu výkonů k poslednímu dni v měsíci" (formulář KÚ
// Ústeckého kraje) za poslední uzavřený reportovatelný měsíc — stejný měsíc
// a stejné hodnoty, jaké ukazuje stránka /dashboard/vykaz-ku.
// Guard: jen ředitel.

import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { lastClosedReportMonth, loadVykazValues, periodKey } from '@/lib/vykaz-ku'
import { renderVykazKuPdf } from '@/lib/vykaz-ku-pdf'

// react-pdf potřebuje Node runtime (ne edge).
export const runtime = 'nodejs'

/** Dnešní datum v Praze jako YYYY-MM-DD (Vercel běží v UTC). */
function pragueToday(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(new Date())
}

export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Nejste přihlášeni.' }, { status: 401 })
  }

  const { data: staff } = await supabase
    .from('staff').select('role, first_name, last_name').eq('user_id', user.id).maybeSingle()
  if (staff?.role !== 'director') {
    return NextResponse.json({ error: 'Export je dostupný jen řediteli.' }, { status: 403 })
  }

  const month = lastClosedReportMonth(new Date())

  let pdf: Buffer
  try {
    const { values } = await loadVykazValues(supabase, month)
    pdf = await renderVykazKuPdf({
      month,
      values,
      zpracoval: `${staff.first_name} ${staff.last_name}`,
      datum: pragueToday(),
    })
  } catch (e) {
    console.error('[vykaz-ku] render PDF:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }

  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="hlaseni-zmen-vykonu_${periodKey(month).replace('-', '')}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}
