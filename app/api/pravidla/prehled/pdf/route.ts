// app/api/pravidla/prehled/pdf/route.ts — přehled seznámení jako PDF (PRD D21), jen ředitel.
// Malé PDF (pár stran) → přímá odpověď, bez Storage.

import { NextRequest, NextResponse } from 'next/server'
import { reditel } from '@/lib/pravidla/auth'
import { parseFiltr, popisFiltru, sestavMatici } from '@/lib/pravidla/matice'
import { renderMatice } from '@/lib/pravidla/pdf'
import { dnesPraha } from '@/lib/role'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const ja = await reditel()
  if (!ja) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })
  try {
    const m = await sestavMatici(ja, parseFiltr(Object.fromEntries(request.nextUrl.searchParams)))
    const pdf = await renderMatice({
      stavK: new Date().toISOString(),
      filtr: popisFiltru(m),
      dokumenty: m.dokumenty.map((d) => ({ nazev: d.nazev, verze: d.verze })),
      radky: m.radky.map((r) => ({ jmeno: r.jmeno, funkce: r.funkce, bunky: r.bunky })),
    })
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="prehled-seznameni-${dnesPraha()}.pdf"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[pravidla] přehled PDF:', e)
    return NextResponse.json({ error: 'PDF se nepodařilo vytvořit.' }, { status: 500 })
  }
}
