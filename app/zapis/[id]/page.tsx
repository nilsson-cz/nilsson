import { redirect, notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import EnrollmentWizard from './_components/EnrollmentWizard'
import { jeEditovatelne, type EnrollmentStav } from '@/lib/enrollment/types'

// app/zapis/[id]/page.tsx — host dotazníkového wizardu.
// Načte žádost + řádek vlastníka, ověří oprávnění. Pokud už žádost není
// editovatelná (odeslaná/rozhodnutá), přesměruje na stavovou stránku.

export const dynamic = 'force-dynamic'

export default async function ZapisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect(`/zapis/prihlaseni?next=${encodeURIComponent(`/zapis/${id}`)}`)
  }

  // Žádost (RLS: vlastník i spoluzástupce vidí; edituje jen vlastník)
  const { data: app } = await supabase
    .from('enrollment_applications')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (!app) notFound()

  // Řádek vlastníka pro tohoto uživatele
  const { data: owner } = await supabase
    .from('enrollment_guardians')
    .select('id, first_name, last_name, telefon, pribuzensky_vztah, datova_schranka, email, address_obec, address_ulice, address_cislo, address_psc, address_ruian_kod, address_validated_at, address_kontaktni_obec, address_kontaktni_ulice, address_kontaktni_cislo, address_kontaktni_psc, address_kontaktni_ruian_kod, address_kontaktni_country')
    .eq('application_id', id)
    .eq('auth_user_id', user.id)
    .eq('role_v_zadosti', 'vlastnik')
    .maybeSingle()

  // Není vlastník → není co editovat, pošli na stav (spoluzástupce má náhled)
  if (!owner) {
    redirect(`/zapis/${id}/stav`)
  }

  // Už odeslaná / rozhodnutá → stavová stránka
  if (!jeEditovatelne(app.stav as EnrollmentStav)) {
    redirect(`/zapis/${id}/stav`)
  }

  // Ostatní zástupci (pro sekci "druhý zástupce")
  const { data: coGuardians } = await supabase
    .from('enrollment_guardians')
    .select('id, first_name, last_name, email, stav, role_v_zadosti, pozvanka_odeslana_at')
    .eq('application_id', id)
    .neq('role_v_zadosti', 'vlastnik')
    .order('poradi', { ascending: true })

  // Název dříve zvolené spádové školy (v přihlášce je jen IZO)
  const { data: spadova } = app.spadova_skola_izo
    ? await supabase.from('skolsky_rejstrik').select('nazev').eq('izo', app.spadova_skola_izo).maybeSingle()
    : { data: null }

  // Po nevratném uzavření už žádost o zápis nejde odeslat (hlídá i databáze) —
  // říct to hned, ne až na konci dotazníku.
  const { data: uzavreno } = app.typ === 'zapis'
    ? await supabase.rpc('enrollment_zapis_uzavren')
    : { data: false }
  if (uzavreno) {
    return (
      <div className="max-w-lg mx-auto py-6">
        <div className="portal-card p-5 space-y-3">
          <span className="portal-pill portal-pill-warn">Zápis uzavřen</span>
          <p className="text-sm text-(--portal-text-muted)">
            Přihlášky k zápisu jsou uzavřené a tuto rozpracovanou žádost už nejde odeslat.
            Kontaktujte prosím školu.
          </p>
        </div>
      </div>
    )
  }

  return (
    <EnrollmentWizard
      app={app as any}
      owner={owner as any}
      coGuardians={(coGuardians as any) ?? []}
      spadovaNazev={spadova?.nazev ?? null}
    />
  )
}
