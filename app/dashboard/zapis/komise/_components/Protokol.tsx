'use client'

import { useState } from 'react'
import { otevritProtokol, uzavritProtokol } from '@/app/actions/enrollment-komise'
import { Chyba, pole, tlacitko, tlacitkoHlavni } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'

export default function Protokol({ uzavren, zverejneno, prihlaskyUzavrene, chybi }: {
  uzavren: string | null
  zverejneno: boolean
  prihlaskyUzavrene: boolean
  chybi: string[]
}) {
  const [oprava, setOprava] = useState(false)
  const [duvod, setDuvod] = useState('')
  const { pending, error, spustit } = useAkce()

  if (uzavren) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-gray-700">Protokol uzavřen {uzavren}. Body, vztahy ani vzdálenosti už nejdou měnit.</p>
        <div className="flex flex-wrap gap-2">
          <a download href="/dashboard/zapis/komise/protokol" className={tlacitkoHlavni}>Stáhnout protokol (PDF)</a>
          {!zverejneno && !oprava && <button type="button" className={tlacitko} onClick={() => setOprava(true)}>Opravit protokol…</button>}
        </div>
        <p className="text-gray-500">
          Protokol obsahuje jména všech dětí. Rodičům při nahlížení ukazujte jen výpis bodů z detailu jejich žádosti.
        </p>
        {oprava && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => { e.preventDefault(); spustit(() => otevritProtokol(duvod), () => { setOprava(false); setDuvod('') }) }}
          >
            <input aria-label="Důvod opravy" placeholder="Důvod opravy (uloží se)" value={duvod} onChange={(e) => setDuvod(e.target.value)} className={`${pole} w-72 max-w-full`} />
            <button type="submit" className={tlacitko} disabled={pending || !duvod.trim()}>Otevřít k opravě</button>
            <p className="w-full text-gray-500">Návrhy podle pořadí se smažou, výsledek losování zůstane.</p>
          </form>
        )}
        <Chyba text={error} />
      </div>
    )
  }

  const brani = prihlaskyUzavrene ? chybi : ['Přihlášky ještě nejsou uzavřené.', ...chybi]
  return (
    <div className="space-y-3 text-sm">
      {brani.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-gray-700">{brani.map((b) => <li key={b}>{b}</li>)}</ul>
      ) : (
        <p className="text-gray-700">Všechno je vyplněné. Uzavřením se body zamknou a půjde stáhnout protokol k podpisu.</p>
      )}
      <button type="button" className={tlacitkoHlavni} disabled={pending || brani.length > 0} onClick={() => spustit(uzavritProtokol)}>
        {pending ? 'Uzavírám…' : 'Uzavřít protokol'}
      </button>
      <Chyba text={error} />
    </div>
  )
}
