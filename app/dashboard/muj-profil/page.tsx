/**
 * app/dashboard/muj-profil/page.tsx
 * Server Component — osobní stránka zaměstnance.
 * Osobní údaje (Zaměstnanci F1 N4: stejný formulář jako dotazník při nástupu,
 * uložení loguje změny a posílá řediteli DM) + vlastní GDPR souhlasy.
 *
 * Dostupné všem rolím (v AppNav role = všechny). Gray paleta, vzor VP.
 */

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getMyStaffConsents } from '@/lib/staff-consents'
import { countryOptions } from '@/lib/countries'
import { slozDotaznik } from '@/lib/zamestnanci/dotaznik'
import Dotaznik from '@/app/nastup/_components/Dotaznik'
import StaffConsentToggleList from './_components/StaffConsentToggleList'

export const metadata = { title: 'Můj profil — IS Nilsson' }
export const dynamic = 'force-dynamic'

export default async function MujProfilPage() {
  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: staff } = await supabase
    .from('staff')
    .select('id, first_name, last_name')
    .eq('user_id', user.id)
    .maybeSingle()

  const [consents, { data: osobni }] = await Promise.all([
    getMyStaffConsents(),
    staff
      ? supabase.from('staff_osobni_udaje')
          .select('birth_number, titul_pred, titul_za, datum_narozeni, pohlavi, rodne_prijmeni, misto_narozeni, statni_prislusnost, telefon, adresa_trvala, adresa_kontaktni, zdravotni_pojistovna, cislo_uctu, dotaznik')
          .eq('staff_id', staff.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Můj profil</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {staff ? `${staff.first_name} ${staff.last_name}` : 'Zaměstnanec'}
        </p>
      </div>

      {staff && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Osobní údaje</h2>
          <p className="text-sm text-gray-500">
            Údaje pro mzdovou účetní a pracovní dokumenty. Když se něco změní (adresa, účet, příjmení,
            děti, zdravotní pojišťovna…), opravte to tady, ať je má škola aktuální.
            {!osobni && ' Zatím je tu nemáte vyplněné.'}
          </p>
          <div className="portal-layout">
            <Dotaznik
              rezim="profil"
              email={user.email ?? ''}
              vychozi={slozDotaznik(osobni, staff.first_name, staff.last_name)}
              prohlaseniHtml={null}
              gdprHtml={null}
              zeme={countryOptions()}
            />
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
          Souhlasy se zpracováním osobních údajů
        </h2>
        <p className="text-sm text-gray-500">
          <Link href="/dashboard/souhlasy/plne-zneni#zamestnanci" className="underline underline-offset-2 hover:text-gray-700">
            Plné znění souhlasu
          </Link>
        </p>
        <StaffConsentToggleList rows={consents} />
      </section>
    </div>
  )
}
