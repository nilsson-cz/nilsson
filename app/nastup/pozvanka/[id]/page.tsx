import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { chybaNastupu } from '@/lib/zamestnanci/nastup'

// app/nastup/pozvanka/[id]/page.tsx
// Cíl odkazu z e-mailové pozvánky (lib/zamestnanci/pozvanka.tsx).
//   1) Nepřihlášený → /nastup/prihlaseni (OTP), `next` zpět sem.
//   2) Přihlášený → RPC nastup_napoj_se: ověří shodu e-mailu a platnost pozvánky,
//      nastaví user_id (idempotentní) → /nastup.
// ID v odkazu není tajemství — bezpečnost stojí na vlastnictví e-mailu (TRD T2).

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function PozvankaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!UUID_RE.test(id)) return <Chyba text={chybaNastupu('NASTUP_NENALEZEN')} prihlasen={!!user} />

  if (!user) {
    redirect(`/nastup/prihlaseni?next=${encodeURIComponent(`/nastup/pozvanka/${id}`)}`)
  }

  const { error } = await supabase.rpc('nastup_napoj_se', { p_id: id })
  if (error) return <Chyba text={chybaNastupu(error.message)} prihlasen email={user.email ?? null} />

  redirect('/nastup')
}

function Chyba({ text, prihlasen, email }: { text: string; prihlasen: boolean; email?: string | null }) {
  return (
    <div className="max-w-md mx-auto py-8">
      <div className="portal-card p-6 space-y-4">
        <h1 className="text-lg font-semibold text-(--portal-text)">Pozvánku se nepodařilo otevřít</h1>
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{text}</div>
        {prihlasen && (
          <div className="space-y-2 text-sm text-(--portal-text-muted)">
            {email && <p>Jste přihlášeni jako <strong>{email}</strong>.</p>}
            <p>Po odhlášení otevřete odkaz z e-mailu znovu.</p>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg border border-(--portal-border) text-sm text-(--portal-text) hover:bg-(--portal-bg)"
              >
                Odhlásit se
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
