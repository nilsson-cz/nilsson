'use client'

// components/auth/OtpPrihlaseni.tsx
// Sdílené OTP přihlášení/registrace (shouldCreateUser: true) pro veřejné vstupy,
// kam přichází člověk, který ještě nemusí mít účet: Zápis/přestup (/zapis/prihlaseni)
// a nástup nového zaměstnance (/nastup/prihlaseni). Hlavní /login používá
// shouldCreateUser: false a tuhle komponentu nesdílí.
//
// CAPTCHA (Cloudflare Turnstile): tady se zakládají NOVÉ Auth účty, takže hrozí
// automatizované zakládání botem. Token ověřuje Supabase Auth server-side —
// frontend ho jen sesbírá z widgetu a pošle jako `options.captchaToken`.
// Stránka musí načíst skript https://challenges.cloudflare.com/turnstile/v0/api.js.
//
// `next` z URL se pouští jen jako interní cesta (safeNext) — žádný open redirect.

import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useSearchParams } from 'next/navigation'
import type { Database } from '@/types/database'
import { safeNext } from '@/lib/role'

type FormState = 'idle' | 'loading' | 'sent' | 'verifying' | 'error'

declare global {
  interface Window {
    turnstile?: { reset: (widgetId?: string) => void }
    onTurnstileVerify?: (token: string) => void
  }
}

export default function OtpPrihlaseni({
  nadpis,
  popis,
  vychoziNext,
  emailPlaceholder = 'vas@email.cz',
}: {
  nadpis: string
  popis: React.ReactNode
  vychoziNext: string
  emailPlaceholder?: string
}) {
  const searchParams = useSearchParams()
  const next = safeNext(searchParams.get('next')) ?? vychoziNext

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [otp, setOtp] = useState('')
  const [formState, setFormState] = useState<FormState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)

  useEffect(() => {
    window.onTurnstileVerify = (token: string) => setCaptchaToken(token)
    return () => { delete window.onTurnstileVerify }
  }, [])

  const supabase = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  function resetCaptcha() {
    window.turnstile?.reset()
    setCaptchaToken(null)
  }

  async function handleSubmitEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    if (!captchaToken) {
      setErrorMessage('Potvrďte prosím, že nejste robot.')
      return
    }
    setFormState('loading')
    setErrorMessage(null)

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true, captchaToken },
    })

    resetCaptcha() // Turnstile token je jednorázový — po použití vždy resetovat.

    if (error) {
      setFormState('error')
      setErrorMessage('Nepodařilo se odeslat kód. Zkontrolujte e-mail a zkuste to znovu.')
      return
    }
    setFormState('sent')
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    if (!otp.trim()) return
    setFormState('verifying')
    setErrorMessage(null)

    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp.trim(),
      type: 'email',
    })

    if (error) {
      setFormState('sent')
      setErrorMessage('Nesprávný nebo expirovaný kód. Zkuste to znovu nebo si vyžádejte nový.')
      return
    }

    window.location.href = next
  }

  return (
    <div className="max-w-sm mx-auto py-6">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold text-(--portal-text)">{nadpis}</h1>
        <p className="mt-1 text-sm text-(--portal-text-muted)">{popis}</p>
      </div>

      {/* overflow:visible přepisuje .portal-card (overflow:hidden) — Turnstile
          widget může při interaktivní výzvě vykreslit víc obsahu, než na
          kolik karta počítala, a overflow:hidden by tlačítko pod ním uřízlo. */}
      <div className="portal-card p-6" style={{ overflow: 'visible' }}>
        {errorMessage && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {formState !== 'sent' && formState !== 'verifying' ? (
          <form onSubmit={handleSubmitEmail} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-(--portal-text) mb-1">
                E-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                placeholder={emailPlaceholder}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900
                  focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <div className="cf-turnstile" data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} data-callback="onTurnstileVerify" />
            </div>
            <button
              type="submit"
              disabled={formState === 'loading' || !captchaToken}
              className="w-full px-4 py-2.5 rounded-lg bg-(--portal-accent) text-white text-sm
                font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {formState === 'loading' ? 'Odesílám…' : 'Poslat ověřovací kód'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm text-(--portal-text-muted)">
              Na <strong>{email}</strong> jsme poslali ověřovací kód. Zadejte ho níže.
            </p>
            <div>
              <label className="block text-sm font-medium text-(--portal-text) mb-1">
                Ověřovací kód
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900
                  tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={formState === 'verifying'}
              className="w-full px-4 py-2.5 rounded-lg bg-(--portal-accent) text-white text-sm
                font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {formState === 'verifying' ? 'Ověřuji…' : 'Přihlásit se'}
            </button>
            <button
              type="button"
              onClick={() => { setFormState('idle'); setOtp(''); setErrorMessage(null) }}
              className="w-full text-sm text-(--portal-text-subtle) hover:text-(--portal-text-muted)"
            >
              ← Zadat jiný e-mail
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
