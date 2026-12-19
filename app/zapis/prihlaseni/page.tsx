'use client'

import { Suspense } from 'react'
import Script from 'next/script'
import OtpPrihlaseni from '@/components/auth/OtpPrihlaseni'

// app/zapis/prihlaseni/page.tsx
// OTP přihlášení/registrace pro zápis. NA ROZDÍL od /portal/login se tu
// používá shouldCreateUser: true — noví rodiče se rovnou registrují.
// Po ověření se přesměruje na `next` (default /zapis). Formulář i Turnstile
// sdílí s nástupem zaměstnance: components/auth/OtpPrihlaseni.tsx.

export default function ZapisPrihlaseniPage() {
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      <Suspense fallback={<div className="py-6 text-center text-sm text-(--portal-text-subtle)">Načítání…</div>}>
        <OtpPrihlaseni
          nadpis="Přihlášení k zápisu"
          popis="Zadejte e-mail — pošleme vám ověřovací kód. Účet se v případě potřeby vytvoří automaticky."
          vychoziNext="/zapis"
        />
      </Suspense>
    </>
  )
}
