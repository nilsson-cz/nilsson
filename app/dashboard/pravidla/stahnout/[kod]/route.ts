// app/dashboard/pravidla/stahnout/[kod]/route.ts
// Stažení interní verze dokumentu podle ověřovacího kódu (z QR). Pod /dashboard,
// takže proxy nepřihlášeného pošle na /login a po přihlášení ho vrátí sem.

import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { normalizeKod } from '@/lib/overeni-kod'
import { zamestnanec } from '@/lib/pravidla/auth'
import { presmerujNaRazitkovanou } from '@/lib/pravidla/stazeni'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ kod: string }> }

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { kod: raw } = await params
  const kod = normalizeKod(decodeURIComponent(raw))
  if (!kod) return NextResponse.json({ error: 'Neplatný kód.' }, { status: 404 })
  if (!(await zamestnanec())) return NextResponse.json({ error: 'Jen pro zaměstnance školy.' }, { status: 403 })

  const admin = createSupabaseAdmin()
  const { data: v } = await admin.from('pravidla_verze').select('id').eq('kod', kod).maybeSingle()
  if (!v) return NextResponse.json({ error: 'Dokument s tímto kódem neexistuje.' }, { status: 404 })
  return presmerujNaRazitkovanou(admin, v.id)
}
