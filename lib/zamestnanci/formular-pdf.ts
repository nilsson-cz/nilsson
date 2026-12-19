// lib/zamestnanci/formular-pdf.ts
// Sdílené části route handlerů PDF formuláře pro účetní: guard ředitele,
// název souboru a odpověď. Server-only (volá Supabase s cookies).

import 'server-only'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { jeAktivniZamestnanec } from '@/lib/role'

export async function reditelProPdf() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { chyba: NextResponse.json({ error: 'Nepřihlášen.' }, { status: 401 }) } as const
  const { data: me } = await supabase.from('staff').select('role, employment_end').eq('user_id', user.id).maybeSingle()
  if (me?.role !== 'director' || !jeAktivniZamestnanec(me.employment_end)) {
    return { chyba: NextResponse.json({ error: 'Jen pro ředitele.' }, { status: 403 }) } as const
  }
  return { supabase } as const
}

function asciiSlug(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'zamestnanec'
}

export function pdfOdpoved(pdf: Buffer, prijmeni: string, jmeno: string): NextResponse {
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="osobni_dotaznik_${asciiSlug(`${prijmeni}_${jmeno}`)}.pdf"`,
      'Cache-Control': 'no-store',
    },
  })
}
