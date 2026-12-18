// app/dashboard/upozorneni/page.tsx
// Upozornění zaměstnance (PRD-pwa-zamestnanci F3): zapnutí web push na tomto
// zařízení, testovací notifikace a seznam zařízení s odběrem. Odběr se váže na
// účet (user_id, migrace 203) — u zaměstnance, který je i rodič, platí pro obě role.
// Preference jednotlivých typů upozornění přijdou s F4/F5.

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { PushOnboarding } from '@/components/push/PushOnboarding'

export const metadata = { title: 'Upozornění | Nilsson' }
export const dynamic = 'force-dynamic'

const PLATFORM: Record<string, string> = {
  'ios-pwa': 'iPhone (aplikace na ploše)',
  android: 'Android',
  desktop: 'počítač',
  other: 'jiné zařízení',
}

export default async function UpozorneniZamestnanecPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Jen vlastní odběry (ředitel by přes RLS viděl všechny).
  const { data: subs } = user
    ? await supabase
        .from('push_subscriptions')
        .select('platform, last_success_at')
        .eq('user_id', user.id)
        .is('revoked_at', null)
    : { data: [] as { platform: string | null; last_success_at: string | null }[] }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-stone-100">Upozornění</h1>
        <p className="text-sm text-gray-500 dark:text-stone-400 mt-0.5">
          Upozornění z Nilssonu přímo do telefonu. Nejlépe funguje v aplikaci Nilsson přidané na plochu.
        </p>
      </div>

      <PushOnboarding variant="dashboard" />

      {(subs ?? []).length > 0 && (
        <section className="rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-stone-700 dark:bg-stone-900">
          <p className="text-sm font-medium text-gray-900 dark:text-stone-100">Zařízení s upozorněním</p>
          <ul className="mt-1 space-y-0.5 text-sm text-gray-500 dark:text-stone-400">
            {(subs ?? []).map((s, k) => (
              <li key={k}>
                📱 {PLATFORM[s.platform ?? 'other'] ?? 'zařízení'}
                {s.last_success_at ? '' : ' · zatím bez doručené zprávy'}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
