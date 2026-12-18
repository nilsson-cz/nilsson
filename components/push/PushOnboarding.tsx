'use client'

// components/push/PushOnboarding.tsx
// Zapnutí web push upozornění — rodičovský portál (Mikrozprávy, TRD §4.3 / PRD §12)
// i dashboard zaměstnanců (PRD-pwa F3, /dashboard/upozorneni). Odběr se váže na účet
// (user_id, migrace 203), varianta mění jen vzhled, texty a cíl testovací notifikace.
//
// Stavy:
//   ios-install  — iPhone v Safari: push jde jen z PWA na ploše → návod „Přidat na plochu"
//   unsupported  — prohlížeč push neumí
//   denied       — uživatel upozornění zablokoval v systému/prohlížeči
//   off          — lze zapnout (žádost o povolení AŽ po kliknutí)
//   on           — odběr existuje a je uložen na serveru
//
// Spike F1-0: součástí je i diagnostika (platforma, standalone, povolení) a tlačítko
// testovacího upozornění — slouží k ověření na reálném iPhonu/Androidu.

import { useCallback, useEffect, useState } from 'react'
import { isIos, isStandalone } from '@/lib/pwa-detect'

type State = 'loading' | 'ios-install' | 'unsupported' | 'denied' | 'off' | 'on'

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/')
  if (existing) return existing
  await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  return navigator.serviceWorker.ready
}

type Variant = 'portal' | 'dashboard'

const CLS: Record<Variant, {
  card: string; icon: string; title: string; muted: string; text: string; subtle: string; primary: string; secondary: string
}> = {
  portal: {
    card: 'portal-card px-4 py-4 space-y-3',
    icon: 'bg-(--portal-accent-subtle) text-(--portal-accent)',
    title: 'text-(--portal-text)',
    muted: 'text-(--portal-text-muted)',
    text: 'text-(--portal-text)',
    subtle: 'text-(--portal-text-subtle)',
    primary: 'bg-(--portal-accent) text-white',
    secondary: 'border border-(--portal-border) text-(--portal-text-muted)',
  },
  dashboard: {
    card: 'rounded-xl border border-gray-200 bg-white px-4 py-4 space-y-3 dark:border-stone-700 dark:bg-stone-900',
    icon: 'bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400',
    title: 'text-gray-900 dark:text-stone-100',
    muted: 'text-gray-500 dark:text-stone-400',
    text: 'text-gray-800 dark:text-stone-200',
    subtle: 'text-gray-400 dark:text-stone-500',
    primary: 'bg-gray-900 text-white hover:bg-gray-700 dark:bg-stone-100 dark:text-stone-900',
    secondary: 'border border-gray-300 text-gray-700 dark:border-stone-700 dark:text-stone-200',
  },
}

const TEXT: Record<Variant, { title: string; off: string }> = {
  portal: {
    title: 'Upozornění ze školy',
    off: 'Rychlé zprávy z výletů a ze školy (zpoždění, změny, ankety) vám přijdou rovnou do telefonu.',
  },
  dashboard: {
    title: 'Upozornění do telefonu',
    off: 'Zprávy pro tým a upozornění z Nilssonu vám přijdou rovnou do telefonu.',
  },
}

async function saveSubscription(sub: PushSubscription): Promise<void> {
  const json = sub.toJSON()
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, standalone: isStandalone() }),
  })
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error ?? 'Odběr se nepodařilo uložit.')
  }
}

export function PushOnboarding({ variant = 'portal' }: { variant?: Variant } = {}) {
  const c = CLS[variant]
  const t = TEXT[variant]
  const [state, setState] = useState<State>('loading')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [diag, setDiag] = useState('')

  const refresh = useCallback(async () => {
    const ios = isIos()
    const standalone = isStandalone()
    const supported = pushSupported()
    const perm = 'Notification' in window ? Notification.permission : 'n/a'
    setDiag(`${ios ? 'iOS' : 'jiné'} · ${standalone ? 'na ploše' : 'v prohlížeči'} · push ${supported ? 'ano' : 'ne'} · povolení ${perm}`)

    if (ios && !standalone) return setState('ios-install')
    if (!supported || !VAPID_PUBLIC_KEY) return setState('unsupported')
    if (Notification.permission === 'denied') return setState('denied')

    const reg = await getRegistration()
    const sub = await reg.pushManager.getSubscription()
    if (sub && Notification.permission === 'granted') {
      // Srovnat se serverem (odběr mohl být revokován nebo patří jinému ZZ).
      await saveSubscription(sub).catch(() => {})
      return setState('on')
    }
    setState('off')
  }, [])

  useEffect(() => {
    // Detekce běží až v prohlížeči (navigator/window) — odložit mimo render effectu.
    const t = setTimeout(() => {
      refresh().catch(() => setState('unsupported'))
    }, 0)
    return () => clearTimeout(t)
  }, [refresh])

  async function enable() {
    setBusy(true)
    setMessage(null)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = await getRegistration()
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        }))
      await saveSubscription(sub)
      setState('on')
      setMessage('Upozornění jsou zapnutá. Zkuste si poslat testovací.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Zapnutí se nepodařilo.')
    } finally {
      setBusy(false)
      refresh().catch(() => {})
    }
  }

  async function disable() {
    setBusy(true)
    setMessage(null)
    try {
      const reg = await getRegistration()
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        await sub.unsubscribe()
      }
      setState('off')
      setMessage('Upozornění na tomto zařízení jsou vypnutá.')
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kde: variant }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string; sent?: number; total?: number; gone?: number
      }
      if (!res.ok && data.error) setMessage(data.error)
      else setMessage(`Odesláno na ${data.sent ?? 0} z ${data.total ?? 0} zařízení${data.gone ? ` (${data.gone} zaniklé odebráno)` : ''}. Notifikace by měla dorazit do pár sekund.`)
    } catch {
      setMessage('Test se nepodařilo odeslat.')
    } finally {
      setBusy(false)
    }
  }

  if (state === 'loading') return null

  return (
    <section className={c.card} aria-live="polite">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.icon}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="w-5 h-5" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${c.title}`}>{t.title}</p>

          {state === 'ios-install' && (
            <div className={`text-sm mt-1 space-y-1 ${c.muted}`}>
              <p>Na iPhonu chodí upozornění jen z aplikace na ploše:</p>
              <ol className="list-decimal pl-5 space-y-0.5">
                <li>Klepněte na <strong>Sdílet</strong> (čtvereček se šipkou) dole v Safari.</li>
                <li>Zvolte <strong>Přidat na plochu</strong>.</li>
                <li>Otevřete <strong>Nilsson</strong> z plochy, přihlaste se a zapněte upozornění.</li>
              </ol>
            </div>
          )}

          {state === 'unsupported' && (
            <p className={`text-sm mt-1 ${c.muted}`}>
              Tento prohlížeč upozornění neumí. Zprávy vám budou chodit e-mailem.
            </p>
          )}

          {state === 'denied' && (
            <p className={`text-sm mt-1 ${c.muted}`}>
              Upozornění jsou v nastavení zablokovaná. Povolte je v nastavení telefonu
              (u iPhonu: Nastavení → Oznámení → Nilsson) a stránku obnovte.
            </p>
          )}

          {state === 'off' && (
            <p className={`text-sm mt-1 ${c.muted}`}>
              {t.off}
            </p>
          )}

          {state === 'on' && (
            <p className={`text-sm mt-1 ${c.muted}`}>
              Na tomto zařízení jsou upozornění zapnutá.
            </p>
          )}
        </div>
      </div>

      {(state === 'off' || state === 'on') && (
        <div className="flex flex-wrap gap-2">
          {state === 'off' && (
            <button
              type="button"
              onClick={enable}
              disabled={busy}
              className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60 ${c.primary}`}
            >
              Zapnout upozornění
            </button>
          )}
          {state === 'on' && (
            <>
              <button
                type="button"
                onClick={test}
                disabled={busy}
                className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60 ${c.primary}`}
              >
                Poslat testovací upozornění
              </button>
              <button
                type="button"
                onClick={disable}
                disabled={busy}
                className={`rounded-lg px-4 py-2 text-sm disabled:opacity-60 ${c.secondary}`}
              >
                Vypnout
              </button>
            </>
          )}
        </div>
      )}

      {message && <p className={`text-sm ${c.text}`}>{message}</p>}

      <p className={`text-[11px] ${c.subtle}`}>{diag}</p>
    </section>
  )
}
