'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { odhlasitSchranku } from './actions'

/** Ukončí ověření schránky (např. před odchodem od sdíleného počítače). */
export function OdhlasitSchranku() {
  const router = useRouter()
  const [pracuji, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pracuji}
      onClick={() => start(async () => { await odhlasitSchranku(); router.replace('/dashboard') })}
      className="text-sm text-gray-500 underline"
    >
      Zamknout schránku
    </button>
  )
}
