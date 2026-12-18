// app/api/faktura-qr/route.ts
// POST multipart (pole "file" = PDF faktury) → vytěžené platební údaje (JSON).
// QR se generuje až na klientu, aby šly údaje před vytvořením opravit.
// PDF se nikam neukládá.

import { NextResponse } from 'next/server'
import { requireStaff } from '@/lib/api-auth'
import { parseFakturaPdf } from '@/lib/faktura-parse'

export const runtime = 'nodejs'

const MAX_BYTES = 10 * 1024 * 1024

export async function POST(req: Request) {
  const guard = await requireStaff()
  if (guard instanceof NextResponse) return guard

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Chybí soubor.' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Soubor je větší než 10 MB.' }, { status: 413 })

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
    return NextResponse.json({ error: 'Soubor není PDF.' }, { status: 400 })
  }

  try {
    return NextResponse.json(await parseFakturaPdf(bytes))
  } catch (e) {
    console.error('[faktura-qr] parse', e)
    return NextResponse.json({ error: 'PDF se nepodařilo přečíst.' }, { status: 422 })
  }
}
