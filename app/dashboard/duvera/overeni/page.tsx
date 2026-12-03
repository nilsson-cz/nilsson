import { redirect } from 'next/navigation'
import { aktualniZamestnanec } from '@/lib/duvera/overeni'
import { OvereniForm } from './OvereniForm'

// Opětovné ověření před vstupem do schránky důvěry (TRD §7.1).

export const metadata = { title: 'Ověření | Nilsson' }
export const dynamic = 'force-dynamic'

export default async function OvereniPage({ searchParams }: { searchParams: Promise<{ zpet?: string }> }) {
  const ja = await aktualniZamestnanec()
  if (!ja) redirect('/login')
  const { zpet } = await searchParams
  const cil = zpet && zpet.startsWith('/dashboard/duvera') && !zpet.startsWith('//') ? zpet : '/dashboard/duvera'

  return (
    <div className="mx-auto max-w-md space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Schránka důvěry</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-stone-400">
          Obsah schránky je citlivý. Před vstupem vám pošleme ověřovací kód na e-mail. Ověření platí 15 minut
          (při práci se prodlužuje, nejvýš na hodinu).
        </p>
      </div>
      <OvereniForm cil={cil} />
    </div>
  )
}
