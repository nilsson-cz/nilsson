'use client'

import { Suspense } from 'react'
import Script from 'next/script'
import OtpPrihlaseni from '@/components/auth/OtpPrihlaseni'

// app/nastup/prihlaseni/page.tsx
// OTP přihlášení nového zaměstnance z pozvánky (TRD Zaměstnanci F1 T1):
// shouldCreateUser: true + Turnstile, sdílená komponenta se Zápisem.
// Účet se s pozvánkou spáruje až na /nastup/pozvanka/[id] (RPC nastup_napoj_se).

export default function NastupPrihlaseniPage() {
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      <Suspense fallback={<div className="py-6 text-center text-sm text-(--portal-text-subtle)">Načítání…</div>}>
        <OtpPrihlaseni
          nadpis="Přihlášení k nástupu"
          popis="Zadejte e-mail, na který vám přišla pozvánka — pošleme na něj ověřovací kód."
          vychoziNext="/nastup"
        />
      </Suspense>
    </>
  )
}
