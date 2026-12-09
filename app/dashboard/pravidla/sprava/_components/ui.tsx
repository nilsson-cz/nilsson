'use client'

// Sdílené drobnosti klientských formulářů správy Pravidel a postupů.

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type AkceVysledek = { ok: true } | { ok: false; error: string }

export const vstup =
  'rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100'
export const popisek = 'flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-stone-400'
export const tlacitko =
  'rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50'
export const tlacitkoSekundarni =
  'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200'
export const tlacitkoNebezpecne =
  'rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:bg-stone-800 dark:text-red-400'

export function useAkce() {
  const router = useRouter()
  const [chyba, setChyba] = useState<string | null>(null)
  const [pracuji, start] = useTransition()
  function spustit<T extends AkceVysledek>(f: () => Promise<T>, poUspechu?: (r: T) => void) {
    setChyba(null)
    start(async () => {
      try {
        const r = await f()
        if (r.ok) {
          poUspechu?.(r)
          router.refresh()
        } else setChyba(r.error)
      } catch (e) {
        setChyba(e instanceof Error ? e.message : 'Akce selhala.')
      }
    })
  }
  return { chyba, setChyba, pracuji, spustit }
}

export function Chyba({ text }: { text: string | null }) {
  if (!text) return null
  return <p className="text-sm text-red-600 dark:text-red-400">{text}</p>
}

/** Tlačítko s potvrzovacím dotazem, které spustí akci. */
export function AkceTlacitko({
  label,
  dotaz,
  akce,
  styl = tlacitkoSekundarni,
  poUspechu,
}: {
  label: string
  dotaz?: string
  akce: () => Promise<AkceVysledek>
  styl?: string
  poUspechu?: () => void
}) {
  const { chyba, pracuji, spustit } = useAkce()
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className={styl}
        disabled={pracuji}
        onClick={() => {
          if (dotaz && !window.confirm(dotaz)) return
          spustit(akce, poUspechu)
        }}
      >
        {pracuji ? 'Pracuji…' : label}
      </button>
      <Chyba text={chyba} />
    </span>
  )
}
