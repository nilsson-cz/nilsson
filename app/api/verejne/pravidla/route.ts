// app/api/verejne/pravidla/route.ts
// Veřejný JSON zveřejněných platných dokumentů pro úřední desku webu zsvilekula.cz
// (PRD D24, TRD F2 §5). Bez přihlášení; čte service rolí a vydává jen verze
// se „zveřejnit na webu". PDF vede na /overeni/<kód>/pdf (razítkovaná kopie s QR).

import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { VEREJNA_ADRESA } from '@/lib/pravidla/storage'
import { sestavVerejne } from '@/lib/pravidla/verejne'
import { dnesPraha } from '@/lib/role'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HLAVICKY = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
  'Access-Control-Allow-Origin': '*',
}

export async function GET() {
  try {
    const admin = createSupabaseAdmin()
    const [kat, dok, ver] = await Promise.all([
      admin.from('pravidla_kategorie').select('id, nazev, poradi'),
      admin.from('pravidla_dokument').select('id, kategorie_id, nazev, zruseno_k'),
      // Všechny verze (i interní): účinná verze se musí určit ze všech, jinak by
      // se při interní nejnovější verzi ukázala starší veřejná. Ven jdou jen
      // zveřejněné (filtr v sestavVerejne), kódy interních verzí nikdy.
      admin.from('pravidla_verze').select('id, dokument_id, major, minor, platnost_od, cj, schvalil, kod, zverejnit_web'),
    ])
    for (const r of [kat, dok, ver]) if (r.error) throw new Error(r.error.message)

    const polozky = sestavVerejne({
      dnes: dnesPraha(),
      baseUrl: VEREJNA_ADRESA,
      kategorie: kat.data ?? [],
      dokumenty: dok.data ?? [],
      verze: ver.data ?? [],
    })
    return NextResponse.json({ stav_k: new Date().toISOString(), dokumenty: polozky }, { headers: HLAVICKY })
  } catch (e) {
    console.error('[verejne/pravidla]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Seznam se nepodařilo načíst.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
