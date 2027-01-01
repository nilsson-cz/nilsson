/**
 * app/api/cron/vp-alerts/route.ts
 *
 * Týdenní přepočet lhůtových alertů výchovného poradenství. Volá se v pondělí přes
 * GitHub Actions (.github/workflows/vp-alerts.yml), chráněno CRON_SECRET.
 *
 * Pravidla i zavírání vyřešených alertů jsou v DB (generate_vp_alerts, migrace 217).
 * Opakovaný běh je idempotentní. Vrací jen počet, žádné údaje o žácích — odpověď
 * končí v logu GitHub Actions.
 */

import { NextRequest, NextResponse } from 'next/server'
import { isCronAuthorized } from '@/lib/cron-auth'
import { createSupabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data, error } = await createSupabaseAdmin().rpc('generate_vp_alerts')
  if (error) {
    console.error('[vp-alerts] generate_vp_alerts:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, inserted: data?.[0]?.inserted_count ?? 0 })
}
