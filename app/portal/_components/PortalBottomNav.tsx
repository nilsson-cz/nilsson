'use client'

import Link from '@/components/nav/HoverPrefetchLink' // prefetch jen při najetí (úspora CPU)
import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'

// app/portal/_components/PortalBottomNav.tsx
// Fixed bottom navigace pro mobilní portál.
// 5 hlavních položek (Přehled / Platby / Zprávy / Omluvenky / Více)
// „Více" otevírá overlay s dalšími sekcemi (Třídnice, Docházka, Tripartity, Souhlasy, Potvrzení…).
// Aktivní barva: teal (--portal-accent) — sjednoceno se sidebarem a dashboardem.
// Nástěnka = Zprávy: /portal/zpravy.

const MAIN_NAV_ITEMS = [
  {
    href: '/portal',
    label: 'Přehled',
    exact: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    href: '/portal/platby',
    label: 'Platby',
    exact: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
      </svg>
    ),
  },
  {
    href: '/portal/zpravy',
    label: 'Zprávy',
    exact: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
      </svg>
    ),
  },
  {
    href: '/portal/omluvenky',
    label: 'Omluvenky',
    exact: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" />
      </svg>
    ),
  },
]

const SKOLNI_RAD = {
  href: '/portal/skolni-rad',
  label: 'Školní řád',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
      </svg>
    ),
}

const MORE_NAV_ITEMS = [
  {
    href: '/portal/ze-zivota-skoly',
    label: 'Ze života školy',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 21" />
      </svg>
    ),
  },
  {
    href: '/portal/obedy',
    label: 'Obědy',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 11h18a9 9 0 0 1-18 0Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 7c0-1 .5-1.5.5-2M12 7c0-1 .5-1.5.5-2M15.5 7c0-1 .5-1.5.5-2" />
      </svg>
    ),
  },
  {
    href: '/portal/tridnice',
    label: 'Třídnice',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
      </svg>
    ),
  },
  {
    href: '/portal/dochazka',
    label: 'Docházka',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
      </svg>
    ),
  },
  {
    href: '/portal/tripartita',
    label: 'Tripartity',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
      </svg>
    ),
  },
  {
    href: '/portal/souhlasy',
    label: 'Souhlasy',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
      </svg>
    ),
  },
  {
    href: '/portal/druzina',
    label: 'Družina',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M12 21c-3.6-2.4-7.2-4.95-7.2-9A4.8 4.8 0 0 1 12 8.4a4.8 4.8 0 0 1 7.2 3.6c0 4.05-3.6 6.6-7.2 9Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8.4V6M9 4.5h6" />
      </svg>
    ),
  },
  {
    href: '/portal/odchody',
    label: 'Odchod ze školy',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
      </svg>
    ),
  },
  {
    href: '/portal/dotaznik',
    label: 'Osobní dotazník',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
      </svg>
    ),
  },
  {
    href: '/portal/potvrzeni',
    label: 'Potvrzení o studiu',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round"
          d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
      </svg>
    ),
  },
]

export function PortalBottomNav({ skolniRad }: { skolniRad?: { zobrazit: boolean; ceka: number } } = {}) {
  const ceka = skolniRad?.ceka ?? 0
  const dalsi = skolniRad?.zobrazit ? [SKOLNI_RAD, ...MORE_NAV_ITEMS] : MORE_NAV_ITEMS
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)

  // Zavři overlay při navigaci
  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  // Zavři overlay kliknutím mimo
  useEffect(() => {
    if (!moreOpen) return
    function handleClick(e: MouseEvent) {
      if (overlayRef.current && !overlayRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [moreOpen])

  function isActive(href: string, exact = false) {
    if (exact) return pathname === href
    return pathname.startsWith(href)
  }

  // Ikona „Více" je aktivní, pokud je aktuální stránka v MORE_NAV_ITEMS
  const moreIsActive = dalsi.some(i => pathname.startsWith(i.href))

  return (
    <>
      {/* Overlay „Více" */}
      {moreOpen && (
        <div className="sm:hidden fixed inset-0 z-30 bg-black/30" aria-hidden="true" />
      )}

      {moreOpen && (
        <div
          ref={overlayRef}
          className="sm:hidden fixed bottom-16 right-0 left-0 z-40 mx-auto max-w-lg px-3 pb-2"
        >
          <div className="rounded-xl bg-(--portal-surface) border border-(--portal-border) shadow-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-(--portal-border)">
              <p className="text-[11px] font-medium text-(--portal-text-subtle) uppercase tracking-wider">
                Další sekce
              </p>
            </div>
            {dalsi.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`
                    flex items-center gap-3 px-4 py-3 transition-colors
                    border-b border-(--portal-border) last:border-b-0
                    ${active
                      ? 'text-(--portal-accent) bg-(--portal-accent-subtle)'
                      : 'text-(--portal-text-muted) hover:bg-(--portal-surface-hover) hover:text-(--portal-text)'
                    }
                  `}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="text-sm font-medium">{item.label}</span>
                  {item.href === SKOLNI_RAD.href && ceka > 0 && (
                    <span className="ml-auto rounded-full bg-orange-500 px-1.5 text-[11px] font-semibold leading-5 text-white">
                      {ceka}
                    </span>
                  )}
                  {active && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-(--portal-accent)" />
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom nav */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-20
          bg-(--portal-surface) border-t border-(--portal-border)"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-stretch h-16 max-w-lg mx-auto">
          {MAIN_NAV_ITEMS.map((item) => {
            const active = isActive(item.href, item.exact)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`
                  flex-1 flex flex-col items-center justify-center gap-0.5 pt-1
                  transition-colors text-[10px] font-medium tracking-wide
                  ${active
                    ? 'text-(--portal-accent)'
                    : 'text-(--portal-text-subtle) hover:text-(--portal-text-muted)'
                  }
                `}
              >
                {item.icon}
                {item.label}
              </Link>
            )
          })}

          {/* Tlačítko Více */}
          <button
            type="button"
            onClick={() => setMoreOpen(prev => !prev)}
            className={`
              flex-1 flex flex-col items-center justify-center gap-0.5 pt-1
              transition-colors text-[10px] font-medium tracking-wide
              ${moreIsActive || moreOpen
                ? 'text-(--portal-accent)'
                : 'text-(--portal-text-subtle) hover:text-(--portal-text-muted)'
              }
            `}
            aria-expanded={moreOpen}
            aria-label="Další sekce"
          >
            <span className="relative">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3.75 9h16.5m-16.5 6.75h16.5" />
              </svg>
              {ceka > 0 && (
                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-orange-500" aria-label="Školní řád čeká na potvrzení" />
              )}
            </span>
            Více
          </button>
        </div>
      </nav>
    </>
  )
}
