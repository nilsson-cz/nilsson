// app/api/pravidla/prehled/csv-rodice/route.ts — CSV seznámení zákonných zástupců
// (TRD rodiče §4.4), jeden řádek na zákonného zástupce × dokument pro rodiče. Jen ředitel.

import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { reditel } from '@/lib/pravidla/auth'
import { csvBunka } from '@/lib/pravidla/matice'
import { prehledRodicu } from '@/lib/pravidla/rodice'
import { dnesPraha } from '@/lib/role'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const STAV = { potvrzeno: 'potvrzeno', ceka: 'čeká', po_lhute: 'po lhůtě' } as const

export async function GET() {
  const ja = await reditel()
  if (!ja) return NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 })
  const admin = createSupabaseAdmin()
  const radky = await prehledRodicu(ja.supabase, admin)
  const dokIds = [...new Set(radky.map((r) => r.dokument_id))]
  const { data: dok } = dokIds.length ? await admin.from('pravidla_dokument').select('id, nazev').in('id', dokIds) : { data: [] }
  const nazev = new Map((dok ?? []).map((d) => [d.id, d.nazev]))

  const vystup: string[][] = [['trida', 'dite', 'zakonny_zastupce', 'email', 'dokument', 'verze', 'stav', 'potvrzeno', 'lhuta_do', 'portal']]
  const serazene = radky
    .map((r) => ({ r, trida: [...new Set(r.deti.map((d) => d.trida).filter(Boolean))].join(', ') }))
    .sort((a, b) => a.trida.localeCompare(b.trida, 'cs', { numeric: true }) || a.r.jmeno.localeCompare(b.r.jmeno, 'cs'))
  for (const { r, trida } of serazene)
    vystup.push([
      trida,
      r.deti.map((d) => d.jmeno).join(', '),
      r.jmeno,
      r.email ?? '',
      nazev.get(r.dokument_id) ?? '',
      `${r.major}.${r.minor}`,
      STAV[r.stav],
      r.potvrzeno_at ? new Date(r.potvrzeno_at).toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' }) : '',
      r.lhuta_do,
      r.ma_portal ? 'ano' : 'ne',
    ])
  const csv = '﻿' + vystup.map((r) => r.map(csvBunka).join(';')).join('\r\n') + '\r\n'
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="seznameni-rodicu-${dnesPraha()}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
