// app/dashboard/duvera/zavazek/pdf/route.ts
// GET → PDF závazku mlčenlivosti se jménem přihlášeného zaměstnance, k podpisu.
// Text není důvěrný, proto stačí přihlášení (bez opětovného ověření).

import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { aktualniZamestnanec } from '@/lib/duvera/overeni'
import { ZAVAZEK_BODY, potvrzeniZavazku } from '@/lib/duvera/zavazek'
import { datumPraha } from '@/lib/duvera/lhuty'
import { renderZavazekPdf } from '@/lib/duvera/dokumenty-pdf'

export const runtime = 'nodejs'

export async function GET() {
  const ja = await aktualniZamestnanec()
  if (!ja) return NextResponse.json({ error: 'Nejste přihlášeni.' }, { status: 401 })
  const potvrzeno = (await potvrzeniZavazku(createSupabaseAdmin(), [ja.staffId])).get(ja.staffId)
  const den = potvrzeno ? datumPraha(potvrzeno).split('-') : null

  let pdf: Buffer
  try {
    pdf = await renderZavazekPdf({
      skola: process.env.SCHOOL_NAME ?? 'Základní škola Vilekula Teplice',
      jmeno: ja.jmeno,
      body: ZAVAZEK_BODY,
      potvrzeno: den ? `${Number(den[2])}. ${Number(den[1])}. ${den[0]}` : null,
    })
  } catch (e) {
    console.error('[duvera-zavazek] render:', e)
    return NextResponse.json({ error: 'Generování PDF selhalo.' }, { status: 500 })
  }
  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="zavazek-mlcenlivosti.pdf"',
      'Cache-Control': 'no-store',
    },
  })
}
