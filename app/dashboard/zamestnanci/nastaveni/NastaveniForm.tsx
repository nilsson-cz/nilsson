'use client'

import { useActionState } from 'react'
import { ulozitNastaveni, type VysledekAkce } from '@/app/actions/zamestnanci'

const pole = 'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 font-mono focus:outline-none focus:ring-2 focus:ring-gray-400'

export default function NastaveniForm({ prohlaseni, gdpr }: { prohlaseni: string; gdpr: string }) {
  const [vysledek, akce, uklada] = useActionState<VysledekAkce | null, FormData>(ulozitNastaveni, null)
  return (
    <form action={akce} className="space-y-4">
      <label className="block text-sm text-gray-700 dark:text-gray-300">
        <span className="font-medium">Prohlášení zaměstnance</span>
        <span className="block text-xs text-gray-500 mb-1">Např. „Prohlašuji, že jsem uvedl(a) pravdivé údaje …“</span>
        <textarea name="prohlaseni_md" rows={8} defaultValue={prohlaseni} className={pole} />
      </label>
      <label className="block text-sm text-gray-700 dark:text-gray-300">
        <span className="font-medium">Informace o zpracování osobních údajů (GDPR)</span>
        <textarea name="gdpr_md" rows={14} defaultValue={gdpr} className={pole} />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={uklada}
          className="rounded-lg bg-gray-900 dark:bg-gray-100 px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:opacity-90 disabled:opacity-50">
          {uklada ? 'Ukládám…' : 'Uložit'}
        </button>
        {vysledek && (
          <span className={`text-sm ${vysledek.ok ? 'text-emerald-700' : 'text-red-700'}`}>
            {vysledek.ok ? vysledek.info : vysledek.chyba}
          </span>
        )}
      </div>
    </form>
  )
}
