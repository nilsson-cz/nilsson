'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { pripomenout, prepniZverejneni, smazVerzi } from '../actions'
import { AkceTlacitko, tlacitkoNebezpecne } from './ui'

export function ZverejneniTlacitko({ verzeId, zverejneno }: { verzeId: string; zverejneno: boolean }) {
  return (
    <AkceTlacitko
      label={zverejneno ? 'Nezveřejňovat na webu' : 'Zveřejnit na webu'}
      dotaz={zverejneno ? undefined : 'Zveřejnit? PDF této verze si pak z QR stáhne kdokoli.'}
      akce={() => prepniZverejneni(verzeId, !zverejneno)}
    />
  )
}

export function SmazatVerziTlacitko({ verzeId, dokumentId }: { verzeId: string; dokumentId: string }) {
  const router = useRouter()
  return (
    <AkceTlacitko
      label="Smazat verzi"
      styl={tlacitkoNebezpecne}
      dotaz="Smazat tuto verzi i s PDF? Jde to jen proto, že ji zatím nikdo nepotvrdil."
      akce={async () => {
        const r = await smazVerzi(verzeId)
        return r.ok ? { ok: true } : r
      }}
      poUspechu={() => router.push(`/dashboard/pravidla/sprava/${dokumentId}`)}
    />
  )
}

export function PripomenoutTlacitko({ dokumentId, pocet }: { dokumentId: string; pocet: number }) {
  const [hlaseni, setHlaseni] = useState<string | null>(null)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <AkceTlacitko
        label={`Připomenout nepotvrzeným (${pocet})`}
        dotaz={`Poslat připomínku ${pocet} lidem, kteří ještě nepotvrdili? (Discord, kdo ho nemá, dostane e-mail.)`}
        akce={async () => {
          const r = await pripomenout(dokumentId)
          if (r.ok) setHlaseni(r.data ? `Odesláno ${r.data.zprav}${r.data.zadny ? `, z toho ${r.data.zadny} bez kontaktu` : ''}. Dnes už připomenuté se přeskočí.` : null)
          return r.ok ? { ok: true } : r
        }}
      />
      {hlaseni && <span className="text-xs text-teal-700 dark:text-teal-400">{hlaseni}</span>}
    </span>
  )
}
