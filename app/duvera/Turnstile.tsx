'use client'

// Widget Cloudflare Turnstile s explicitním vykreslením. Nový token = nový
// mount (rodič změní `key`). Bez site key (lokální vývoj) se nic nevykreslí
// a server bez TURNSTILE_SECRET_KEY propustí s přísnějším limitem.

import { useEffect, useRef } from 'react'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  remove: (id: string) => void
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

function api(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile
}

function nactiSkript(): Promise<void> {
  if (api()) return Promise.resolve()
  let s = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`)
  if (!s) {
    s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    document.head.appendChild(s)
  }
  return new Promise((resolve) => {
    if (api()) return resolve()
    s!.addEventListener('load', () => resolve(), { once: true })
  })
}

export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const cb = useRef(onToken)
  useEffect(() => {
    cb.current = onToken
  }, [onToken])

  useEffect(() => {
    if (!siteKey) return
    let id: string | undefined
    let zruseno = false
    nactiSkript().then(() => {
      const t = api()
      if (zruseno || !t || !ref.current) return
      id = t.render(ref.current, {
        sitekey: siteKey,
        language: 'cs',
        callback: (token: string) => cb.current(token),
        'expired-callback': () => cb.current(null),
        'error-callback': () => cb.current(null),
      })
    })
    return () => {
      zruseno = true
      if (id) api()?.remove(id)
    }
  }, [siteKey])

  if (!siteKey) return null
  return <div ref={ref} />
}

/** Je widget aktivní (jinak se na token nečeká)? */
export function turnstileZapnuty(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
}
