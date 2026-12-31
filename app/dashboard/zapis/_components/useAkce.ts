'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { EnrollmentResult } from '@/app/actions/enrollment'

/** Spuštění serverové akce s hláškou a obnovením stránky. */
export function useAkce() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function spustit<T>(akce: () => Promise<EnrollmentResult<T>>, poUspechu?: (data: T | undefined) => void) {
    setError(null)
    startTransition(async () => {
      try {
        const r = await akce()
        if (!r.success) setError(r.error)
        else poUspechu?.((r as { data?: T }).data)
      } catch {
        setError('Uložení selhalo, zkuste to znovu.')
      }
      router.refresh()
    })
  }
  return { pending, error, setError, spustit }
}
