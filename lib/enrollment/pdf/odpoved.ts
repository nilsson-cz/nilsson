import { NextResponse } from 'next/server'

export function pdfSoubor(pdf: Buffer, nazev: string): NextResponse {
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nazev}"`,
      'Cache-Control': 'no-store',
    },
  })
}
