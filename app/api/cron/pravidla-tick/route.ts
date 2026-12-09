// app/api/cron/pravidla-tick/route.ts
// Denní tick upozornění Pravidel a postupů (TRD F2 §4). Volá pg_cron + pg_net
// (migrace 197) každý den ráno s Authorization: Bearer CRON_SECRET.
// Idempotentní (dedup přes pravidla_notifikace_log) — lze pustit víckrát.
//   ?dry=1 → jen plán (kdo co dostane), nic se neposílá ani nezapisuje.

import { NextRequest, NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/cron-auth'
import { tick } from '@/lib/pravidla/upozorneni-odeslani'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function obsluha(req: NextRequest) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const dry = req.nextUrl.searchParams.get('dry') === '1'
  try {
    const { plan, vysledek } = await tick({ dry })
    return NextResponse.json(
      dry
        ? { dry: true, zprav: plan.length, plan: plan.map((u) => ({ staffId: u.staffId, typ: u.typ, polozky: u.polozky, text: u.text })) }
        : { ok: true, ...vysledek },
    )
  } catch (e) {
    console.error('[pravidla-tick] selhal:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Tick selhal' }, { status: 500 })
  }
}

export const GET = obsluha
export const POST = obsluha
