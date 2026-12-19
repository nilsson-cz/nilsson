/**
 * app/dashboard/zamestnanci/nastaveni/page.tsx
 * Director-only — texty k osobnímu dotazníku (TRD F1 §7.2, T9): prohlášení
 * a informace o zpracování osobních údajů. Školně specifické → v DB, ne v repu.
 * Dokud nejsou vyplněné, nový zaměstnanec nemůže dotazník odeslat.
 */

import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import NastaveniForm from './NastaveniForm'

export const metadata = { title: 'Nastavení nástupu — IS Nilsson' }
export const dynamic = 'force-dynamic'

export default async function NastaveniPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: me } = await supabase.from('staff').select('role').eq('user_id', user!.id).maybeSingle()
  if (me?.role !== 'director') {
    return <div className="p-6 text-sm text-gray-500">Tato sekce je dostupná pouze pro ředitele.</div>
  }

  const { data } = await supabase.from('zamestnanci_nastaveni').select('prohlaseni_md, gdpr_md').maybeSingle()

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <div>
        <Link href="/dashboard/zamestnanci" className="text-sm text-gray-500 hover:underline">← Zaměstnanci</Link>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-gray-100">Texty k osobnímu dotazníku</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Zobrazí se novému zaměstnanci na konci dotazníku a vytisknou se na formulář pro mzdovou účetní.
          Formát markdown (odstavce, **tučně**, seznamy). Vložte doslovné znění ze vzoru dotazníku.
        </p>
      </div>
      <NastaveniForm prohlaseni={data?.prohlaseni_md ?? ''} gdpr={data?.gdpr_md ?? ''} />
    </div>
  )
}
