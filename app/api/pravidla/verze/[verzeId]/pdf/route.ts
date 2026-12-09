// app/api/pravidla/verze/[verzeId]/pdf/route.ts
// GET → 302 na razítkovanou kopii verze (TRD §7).
//   ?varianta=cista (výchozí)  — kterýkoli aktivní zaměstnanec
//   ?varianta=zaznam           — + Záznam o seznámení, jen ředitel

import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { zamestnanec } from '@/lib/pravidla/auth'
import { presmerujNaRazitkovanou, presmerujNaZaznam } from '@/lib/pravidla/stazeni'
import { jeUuid } from '@/lib/pravidla/vstup'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ verzeId: string }> }

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { verzeId } = await params
  if (!jeUuid(verzeId)) return NextResponse.json({ error: 'Neplatná verze.' }, { status: 400 })
  const ja = await zamestnanec()
  if (!ja) return NextResponse.json({ error: 'Jen pro zaměstnance.' }, { status: 403 })
  if (request.nextUrl.searchParams.get('varianta') === 'zaznam') {
    if (!ja.reditel) return NextResponse.json({ error: 'Záznam o seznámení stáhne jen ředitel.' }, { status: 403 })
    return presmerujNaZaznam(createSupabaseAdmin(), verzeId)
  }
  return presmerujNaRazitkovanou(createSupabaseAdmin(), verzeId)
}
