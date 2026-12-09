// app/overeni/[kod]/pdf/route.ts
// Stažení verze dokumentu z ověřovací stránky (PRD D9, TRD §6.3):
//   • zveřejněná verze → kdokoli
//   • interní verze → /dashboard/pravidla/stahnout/<kód> (proxy vynutí přihlášení
//     a po něm vrátí uživatele zpět; route ověří, že jde o zaměstnance)
// Záznam o seznámení se tudy nikdy nevydává.

import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { normalizeKod } from '@/lib/overeni-kod'
import { presmerujNaRazitkovanou } from '@/lib/pravidla/stazeni'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ kod: string }> }

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { kod: raw } = await params
  const kod = normalizeKod(decodeURIComponent(raw))
  if (!kod) return NextResponse.json({ error: 'Neplatný kód.' }, { status: 404 })

  const admin = createSupabaseAdmin()
  const { data: v } = await admin.from('pravidla_verze').select('id, zverejnit_web').eq('kod', kod).maybeSingle()
  if (!v) return NextResponse.json({ error: 'Dokument s tímto kódem neexistuje.' }, { status: 404 })

  if (!v.zverejnit_web) {
    return NextResponse.redirect(new URL(`/dashboard/pravidla/stahnout/${kod}`, request.url), {
      status: 302,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  return presmerujNaRazitkovanou(admin, v.id)
}
