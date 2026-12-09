'use client'

import { useState } from 'react'
import { obnovDokument, revidovanoBezZmeny, zrusDokument } from '../actions'
import { AkceTlacitko, Chyba, popisek, tlacitkoNebezpecne, useAkce, vstup } from './ui'

export function ZruseniForm({ id, dnes, zrusenoK }: { id: string; dnes: string; zrusenoK: string | null }) {
  const [k, setK] = useState(dnes)
  const [poznamka, setPoznamka] = useState('')
  const { chyba, pracuji, spustit } = useAkce()

  if (zrusenoK) {
    return <AkceTlacitko label="Obnovit dokument" akce={() => obnovDokument(id)} />
  }
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!window.confirm('Zrušit dokument bez náhrady? QR na všech verzích pak ukáže „Zrušeno".')) return
        spustit(() => zrusDokument(id, k, poznamka))
      }}
    >
      <label className={popisek}>
        Zrušit k datu
        <input className={vstup} type="date" value={k} onChange={(e) => setK(e.target.value)} required />
      </label>
      <label className={`${popisek} flex-1 min-w-48`}>
        Poznámka (nepovinné)
        <input className={vstup} value={poznamka} onChange={(e) => setPoznamka(e.target.value)} maxLength={1000} />
      </label>
      <button type="submit" className={tlacitkoNebezpecne} disabled={pracuji}>
        Zrušit bez náhrady
      </button>
      <Chyba text={chyba} />
    </form>
  )
}

export function RevizeTlacitko({ id }: { id: string }) {
  return (
    <AkceTlacitko
      label="Revidováno beze změny"
      dotaz="Potvrdit revizi beze změny? Termín další revize se posune o rok od dneška."
      akce={() => revidovanoBezZmeny(id)}
    />
  )
}
