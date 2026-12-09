/**
 * app/portal/odchody/page.tsx
 * Odchod ze školy (migrace 192) — rodič nastaví, kdy a jak dítě odchází
 * (po dnech v týdnu), zadává jednorázové změny (migrace 193) a spravuje osoby
 * pověřené vyzvedáváním (pro celou rodinu).
 * Data přes RPC odchod_portal (guardian vzor 078).
 */

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { parseOdchodPortal } from '@/lib/odchody'
import OdchodDiteKarta from './_components/OdchodDiteKarta'
import PoverneOsoby from './_components/PoverneOsoby'

export default async function PortalOdchodyPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/portal/login')

  const { data: raw, error } = await supabase.rpc('odchod_portal')
  if (error) console.error('[portal/odchody] odchod_portal', error)
  const { deti, osoby, nastaveni } = parseOdchodPortal(raw)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-(--portal-text)">Odchod ze školy</h1>
        <p className="text-sm text-(--portal-text-muted) mt-1">
          Nastavte, kdy a jak dítě v jednotlivé dny odchází ze školy. Platí, dokud nastavení nezměníte;
          škola ho vidí v přehledu odchodů a v docházce družiny. Když se něco změní jen na jeden den,
          použijte jednorázovou změnu — škola ji hned dostane a potvrdí převzetí.
        </p>
      </div>

      {deti.length === 0 && (
        <div className="portal-card px-4 py-6 text-sm text-(--portal-text-subtle) text-center">
          Nemáte přiřazené žádné dítě, které by školu navštěvovalo.
        </div>
      )}

      {deti.map((d) => (
        <OdchodDiteKarta
          key={d.student_id}
          dite={d}
          osoby={osoby.filter((o) => o.deti.includes(d.student_id))}
          nastaveni={nastaveni}
        />
      ))}

      {deti.length > 0 && <PoverneOsoby osoby={osoby} deti={deti} />}
    </div>
  )
}
