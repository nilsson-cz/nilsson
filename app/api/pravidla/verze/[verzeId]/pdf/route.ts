// app/api/pravidla/verze/[verzeId]/pdf/route.ts
// GET → 302 na razítkovanou kopii verze (TRD §7).
//   ?varianta=cista (výchozí)  — kterýkoli aktivní zaměstnanec
//   ?varianta=zaznam           — + Záznam o seznámení, jen ředitel
//   rodič (portál)              — čistá kopie dokumentu pro rodiče, je-li v okruhu (pravidla_stav_zz)

import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { zamestnanec } from '@/lib/pravidla/auth'
import { rodic, stavRodice } from '@/lib/pravidla/rodice'
import { presmerujNaRazitkovanou, presmerujNaZaznam } from '@/lib/pravidla/stazeni'
import { jeUuid } from '@/lib/pravidla/vstup'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteParams = { params: Promise<{ verzeId: string }> }

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { verzeId } = await params
  if (!jeUuid(verzeId)) return NextResponse.json({ error: 'Neplatná verze.' }, { status: 400 })
  const ja = await zamestnanec()
  if (!ja) {
    // Rodič: jen verze dokumentu pro rodiče z jeho okruhu (stejná řada major), bez Záznamu.
    const r = await rodic()
    if (!r) return NextResponse.json({ error: 'Jen pro přihlášené.' }, { status: 403 })
    const admin = createSupabaseAdmin()
    const { data: v } = await admin.from('pravidla_verze').select('dokument_id, major').eq('id', verzeId).maybeSingle()
    const smi = v && (await stavRodice(r)).some((x) => x.dokument_id === v.dokument_id && x.major === v.major)
    if (!smi) return NextResponse.json({ error: 'Dokument není k dispozici.' }, { status: 403 })
    return presmerujNaRazitkovanou(admin, verzeId)
  }
  if (request.nextUrl.searchParams.get('varianta') === 'zaznam') {
    if (!ja.reditel) return NextResponse.json({ error: 'Záznam o seznámení stáhne jen ředitel.' }, { status: 403 })
    return presmerujNaZaznam(createSupabaseAdmin(), verzeId)
  }
  return presmerujNaRazitkovanou(createSupabaseAdmin(), verzeId)
}
