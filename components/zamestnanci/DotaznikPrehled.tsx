// components/zamestnanci/DotaznikPrehled.tsx
// Read-only přehled osobního dotazníku — zaměstnanec po odeslání (/nastup),
// ředitel v detailu nástupu. Bez 'use client': renderuje se na serveru.

import type { DotaznikV1 } from '@/lib/zamestnanci/dotaznik'
import { prehledDotazniku } from '@/lib/zamestnanci/prehled'

export default function DotaznikPrehled({ d, email }: { d: DotaznikV1; email?: string | null }) {
  return (
    <div className="space-y-4">
      {prehledDotazniku(d, email).map(({ sekce, nazev, radky }) => (
        <section key={sekce}>
          <h3 className="text-sm font-semibold text-gray-800 mb-1">{nazev}</h3>
          <dl className="grid grid-cols-1 sm:grid-cols-[12rem_1fr] gap-x-4 gap-y-1 text-sm">
            {radky.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-gray-500">{k}</dt>
                <dd className="text-gray-900 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
