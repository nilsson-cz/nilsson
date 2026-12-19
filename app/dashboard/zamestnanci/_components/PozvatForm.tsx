'use client'

import { useActionState, useEffect, useRef } from 'react'
import { pozvatZamestnance, type VysledekAkce } from '@/app/actions/zamestnanci'

const pole = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-400'

export default function PozvatForm() {
  const [vysledek, akce, odesila] = useActionState<VysledekAkce | null, FormData>(pozvatZamestnance, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (vysledek?.ok) formRef.current?.reset()
  }, [vysledek])

  return (
    <form ref={formRef} action={akce} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm text-gray-700 dark:text-gray-300">
        Jméno
        <input name="jmeno" required className={pole} autoComplete="off" />
      </label>
      <label className="text-sm text-gray-700 dark:text-gray-300">
        Příjmení
        <input name="prijmeni" required className={pole} autoComplete="off" />
      </label>
      <label className="text-sm text-gray-700 dark:text-gray-300">
        E-mail (přihlašovací)
        <input name="email" type="email" required className={pole} autoComplete="off" placeholder="jmeno.prijmeni@zsvilekula.cz" />
      </label>
      <label className="text-sm text-gray-700 dark:text-gray-300">
        Pozice
        <input name="pozice" className={pole} placeholder="např. asistent pedagoga" />
      </label>
      <label className="text-sm text-gray-700 dark:text-gray-300">
        Plánovaný nástup
        <input name="planovany_nastup" type="date" className={pole} />
      </label>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={odesila}
          className="rounded-lg bg-gray-900 dark:bg-gray-100 px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90 disabled:opacity-50"
        >
          {odesila ? 'Odesílám…' : 'Poslat pozvánku'}
        </button>
      </div>
      {vysledek && (
        <p className={`sm:col-span-2 text-sm ${vysledek.ok ? 'text-emerald-700' : 'text-red-700'}`}>
          {vysledek.ok ? vysledek.info : vysledek.chyba}
        </p>
      )}
    </form>
  )
}
