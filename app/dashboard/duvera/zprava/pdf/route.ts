// app/dashboard/duvera/zprava/pdf/route.ts
// GET ?mesic=RRRR-MM-01 → PDF měsíční zprávy k vyvěšení u schránky. Zveřejněná
// verze, jinak aktuální výpočet. Jen metodik prevence nebo ředitel; zpráva je
// souhrnná a veřejná, proto bez opětovného ověření.

import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { aktualniZamestnanec } from '@/lib/duvera/overeni'
import { jeMetodik, jeReditel } from '@/lib/duvera/data'
import { jeMesic } from '@/lib/duvera/mesicni-zprava'
import { vypocitejZpravu, zverejneneZpravy } from '@/lib/duvera/zprava-data'
import { renderZpravaPdf } from '@/lib/duvera/dokumenty-pdf'

const VEREJNA_ADRESA = (process.env.DUVERA_PUBLIC_URL || 'https://nilsson.zsvilekula.cz').replace(/\/$/, '')

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const ja = await aktualniZamestnanec()
  if (!ja) return NextResponse.json({ error: 'Nejste přihlášeni.' }, { status: 401 })
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId)) && !(await jeReditel(admin, ja.staffId))) {
    return NextResponse.json({ error: 'Zprávu stahuje metodik prevence nebo ředitel.' }, { status: 403 })
  }
  const mesic = req.nextUrl.searchParams.get('mesic')
  if (!jeMesic(mesic)) return NextResponse.json({ error: 'Neplatný měsíc.' }, { status: 400 })

  const ulozena = (await zverejneneZpravy(admin, 36)).find((z) => z.mesic === mesic)
  const data = ulozena?.data ?? (await vypocitejZpravu(admin, mesic))

  let pdf: Buffer
  try {
    pdf = await renderZpravaPdf({
      skola: process.env.SCHOOL_NAME ?? 'Základní škola Vilekula Teplice',
      data,
      komentar: ulozena?.komentar ?? null,
      url: `${VEREJNA_ADRESA}/duvera`,
    })
  } catch (e) {
    console.error('[duvera-zprava] render:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }
  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="schranka-duvery-${mesic.slice(0, 7)}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}
