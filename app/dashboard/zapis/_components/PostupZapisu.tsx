// Vývojový diagram zápisu: na mobilu svisle, na širší obrazovce po pěti v řadě.

import Link from 'next/link'
import type { Krok, KrokStav } from '@/lib/enrollment/postup'

const VZHLED: Record<KrokStav, { karta: string; cislo: string; popisek: string }> = {
  hotovo: { karta: 'border-green-200 bg-green-50/50', cislo: 'bg-green-600 text-white', popisek: 'Hotovo' },
  ted:    { karta: 'border-orange-400 bg-orange-50 ring-1 ring-orange-400', cislo: 'bg-orange-500 text-white', popisek: 'Teď' },
  ceka:   { karta: 'border-gray-200 bg-white', cislo: 'bg-gray-100 text-gray-500', popisek: 'Čeká' },
}

// Čisté datum bez času: skládat z částí, ať ho neposune časová zóna.
function datum(iso: string) {
  const [r, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}. ${r}`
}

export default function PostupZapisu({ kroky }: { kroky: Krok[] }) {
  return (
    <ol className="grid gap-6 lg:grid-cols-5 lg:gap-x-7" aria-label="Postup zápisu">
      {kroky.map((k, i) => {
        const v = VZHLED[k.stav]
        const posledni = i === kroky.length - 1
        return (
          <li
            key={k.klic}
            aria-current={k.stav === 'ted' ? 'step' : undefined}
            className={`relative rounded-xl border p-4 ${v.karta}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${v.cislo}`}>
                {k.stav === 'hotovo' ? '✓' : i + 1}
              </span>
              <span className="text-xs text-gray-500">{k.evidovano || k.stav === 'ted' ? v.popisek : 'Mimo Nilsson'}</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-gray-900">
              {k.odkaz ? <Link href={k.odkaz} className="hover:underline">{k.nazev}</Link> : k.nazev}
            </p>
            {k.termin && <p className="text-xs font-medium text-gray-700">{datum(k.termin)}</p>}
            <p className="mt-1 text-xs text-gray-500">{k.popis}</p>
            {!posledni && (
              <>
                <span aria-hidden className="absolute -bottom-[22px] left-1/2 -translate-x-1/2 text-gray-400 lg:hidden">↓</span>
                {i % 5 !== 4 && (
                  <span aria-hidden className="absolute -right-[22px] top-1/2 hidden -translate-y-1/2 text-gray-400 lg:block">→</span>
                )}
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}
