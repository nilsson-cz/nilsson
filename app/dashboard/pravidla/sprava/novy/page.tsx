import Link from 'next/link'
import { notFound } from 'next/navigation'
import { reditel } from '@/lib/pravidla/auth'
import { DokumentForm } from '../_components/DokumentForm'

export const metadata = { title: 'Nový dokument — Pravidla a postupy | Nilsson' }
export const dynamic = 'force-dynamic'

export default async function NovyDokumentPage() {
  const ja = await reditel()
  if (!ja) notFound()
  const { data: kategorie } = await ja.supabase.from('pravidla_kategorie').select('id, nazev').order('poradi').order('nazev')

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <Link href="/dashboard/pravidla/sprava" className="text-sm text-gray-500 hover:underline">
          ← Pravidla a postupy
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-stone-100">Nový dokument</h1>
        <p className="text-sm text-gray-500">Po založení nahrajete první verzi (PDF).</p>
      </div>
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
        <DokumentForm
          id={null}
          kategorie={kategorie ?? []}
          vychozi={{ kategorie_id: '', nazev: '', popis: '', interval_preskoleni_mesice: '', datum_revize: '', pro_rodice: false }}
        />
      </div>
    </div>
  )
}
