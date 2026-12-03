// app/dashboard/duvera/plakat/route.ts
// GET → PDF plakát A4 se QR kódem na /duvera (F5). Jen metodik prevence nebo
// ředitel. Plakát nenese nic důvěrného, proto bez opětovného ověření.

import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { aktualniZamestnanec } from '@/lib/duvera/overeni'
import { jeMetodik, jeReditel } from '@/lib/duvera/data'
import { renderPlakatPdf } from '@/lib/duvera/plakat-pdf'

// Adresa na plakátu = veřejná doména školy (ne NEXT_PUBLIC_APP_URL, ta míří na
// vercel.app). Plakát se tiskne, takže i z preview má nést produkční adresu.
const VEREJNA_ADRESA = (process.env.DUVERA_PUBLIC_URL || 'https://nilsson.zsvilekula.cz').replace(/\/$/, '')

export const runtime = 'nodejs'

export async function GET() {
  const ja = await aktualniZamestnanec()
  if (!ja) return NextResponse.json({ error: 'Nejste přihlášeni.' }, { status: 401 })
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) {
    return NextResponse.json({ error: 'Plakát stahuje metodik prevence nebo ředitel.' }, { status: 403 })
  }

  const { data: nast } = await admin.from('duvera_nastaveni').select('lhuta_pripominka_dny').maybeSingle()

  let pdf: Buffer
  try {
    pdf = await renderPlakatPdf({
      url: `${VEREJNA_ADRESA}/duvera`,
      lhutaDny: nast?.lhuta_pripominka_dny ?? 2,
      skola: process.env.SCHOOL_NAME ?? 'Základní škola Vilekula Teplice',
    })
  } catch (e) {
    console.error('[duvera-plakat] render:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }

  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="schranka-duvery-plakat.pdf"',
      'Cache-Control': 'no-store',
    },
  })
}
