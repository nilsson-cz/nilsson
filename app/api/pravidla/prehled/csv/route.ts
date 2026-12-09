// app/api/pravidla/prehled/csv/route.ts — přehled seznámení jako CSV (PRD D21), jen ředitel.

import { NextRequest, NextResponse } from 'next/server'
import { reditel } from '@/lib/pravidla/auth'
import { maticeCsv, parseFiltr, sestavMatici } from '@/lib/pravidla/matice'
import { dnesPraha } from '@/lib/role'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const ja = await reditel()
  if (!ja) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })
  const m = await sestavMatici(ja, parseFiltr(Object.fromEntries(request.nextUrl.searchParams)))
  return new NextResponse(maticeCsv(m), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="prehled-seznameni-${dnesPraha()}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
