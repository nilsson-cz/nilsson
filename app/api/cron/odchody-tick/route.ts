// app/api/cron/odchody-tick/route.ts
// Minutový tick modulu Odchody ze školy (F2, migrace 193). Volá pg_cron + pg_net
// (migrace 194) v pracovní dny ve školní době s Authorization: Bearer CRON_SECRET.
//
// Kroky (každý idempotentní — souběžné běhy si „zamykají" podmíněným UPDATE):
//   1) dohnat zprávy do #odchody, které po zadání výjimky neodešly,
//   2) eskalace nepřevzaté dnešní výjimky (@here v kanálu + e-mail/push rodiči),
//   3) ranní souhrn (jednou denně po souhrn_cas, jen školní den),
//   4) úklid zpráv bota starších 14 dnů.
// Logika je v lib/odchody-notify.ts (odchodyTick).

import { NextRequest, NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/cron-auth'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { odchodyTick } from '@/lib/odchody-notify'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const out = await odchodyTick(createSupabaseAdmin())
    if (out.dohnano || out.eskalace || out.souhrn || out.smazano) console.log(`[odchody-tick] ${JSON.stringify(out)}`)
    return NextResponse.json({ ok: true, ...out })
  } catch (e) {
    console.error('[odchody-tick] selhalo', e)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
