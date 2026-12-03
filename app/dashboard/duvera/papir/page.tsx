import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseAdmin } from '@/lib/supabase-server'
import { requireDuveraOvereni } from '@/lib/duvera/overeni'
import { dnesPraha, jeMetodik, nactiLidi, nactiTridy } from '@/lib/duvera/data'
import { KontrolaForm } from '../KontrolaForm'
import { PapirForm } from './PapirForm'

// Zápis papírových podnětů z fyzické schránky + záznam o vybrání (TRD §7.3, F2).
// Jen metodik prevence (ostatním 404).

export const metadata = { title: 'Papírový podnět | Schránka důvěry | Nilsson' }
export const dynamic = 'force-dynamic'

export default async function PapirPage() {
  const ja = await requireDuveraOvereni('/dashboard/duvera/papir')
  const admin = createSupabaseAdmin()
  if (!(await jeMetodik(admin, ja.staffId))) notFound()

  const [lide, tridy] = await Promise.all([nactiLidi(admin), nactiTridy(admin)])
  const ostatni = lide.vsichni.filter((z) => z.id !== ja.staffId).map(({ id, jmeno, popisek }) => ({ id, jmeno, popisek }))
  const dnes = dnesPraha()

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <Link href="/dashboard/duvera" className="text-sm text-gray-500 hover:underline">← Schránka důvěry</Link>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="font-semibold text-gray-900 dark:text-stone-100">Vybrání fyzické schránky</h2>
        <p className="text-sm text-gray-500 dark:text-stone-400">
          Zapište každé vybrání, i když byla schránka prázdná. Ředitel tak vidí, že se schránka pravidelně kontroluje.
        </p>
        <KontrolaForm dnes={dnes} />
      </section>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="font-semibold text-gray-900 dark:text-stone-100">Zapsat papírový podnět</h2>
        <p className="text-sm text-gray-500 dark:text-stone-400">
          Jeden lístek = jeden podnět. Čtenářem budete vy; můžete přidat druhého čtenáře (princip dvou čtenářů).
          Přepis je nepovinný — pokud ho vynecháte, obsah zůstává jen na papíře. Lístek uložte podle pravidel školy.
        </p>
        <PapirForm dnes={dnes} lide={ostatni} tridy={tridy} maxVyloucenych={lide.maxVyloucenych} />
      </section>
    </div>
  )
}
