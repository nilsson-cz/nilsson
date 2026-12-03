'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type VysledekAkce = { ok: true } | { ok: false; chyba: string }

/** Spuštění server action s hlášením chyby; při vypršelém ověření přesměruje na ověření. */
export function useAkce() {
  const router = useRouter()
  const [chyba, setChyba] = useState<string | null>(null)
  const [pracuji, start] = useTransition()
  function spustit(f: () => Promise<VysledekAkce>, poUspechu?: () => void) {
    setChyba(null)
    start(async () => {
      const r = await f()
      if (r.ok) {
        poUspechu?.()
        router.refresh()
      } else if (r.chyba.startsWith('Ověření vypršelo')) {
        router.replace(`/dashboard/duvera/overeni?zpet=${encodeURIComponent(window.location.pathname)}`)
      } else setChyba(r.chyba)
    })
  }
  return { chyba, pracuji, spustit }
}
