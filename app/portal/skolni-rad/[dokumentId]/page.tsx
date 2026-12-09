// app/portal/skolni-rad/[dokumentId]/page.tsx
// Detail dokumentu pro rodiče, když jich škola zveřejnila víc.

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { rodic, stavRodice } from '@/lib/pravidla/rodice'
import { jeUuid } from '@/lib/pravidla/vstup'
import { DokumentRodic } from '../_components/DokumentRodic'

export const metadata = { title: 'Školní řád | Nilsson' }
export const dynamic = 'force-dynamic'

export default async function SkolniRadDokumentPage({ params }: { params: Promise<{ dokumentId: string }> }) {
  const { dokumentId } = await params
  if (!jeUuid(dokumentId)) notFound()
  const r = await rodic()
  if (!r) redirect('/portal/login')
  const stav = (await stavRodice(r)).find((s) => s.dokument_id === dokumentId)
  if (!stav) notFound()

  return (
    <div className="space-y-4">
      <Link href="/portal/skolni-rad" className="text-sm text-(--portal-accent) hover:underline">
        ← Školní řád
      </Link>
      <DokumentRodic stav={stav} />
    </div>
  )
}
