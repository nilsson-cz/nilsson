'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ulozDokument } from '../actions'
import { Chyba, popisek, tlacitko, useAkce, vstup } from './ui'

type Kategorie = { id: string; nazev: string }

export type DokumentHodnoty = {
  kategorie_id: string
  nazev: string
  popis: string
  interval_preskoleni_mesice: string
  datum_revize: string
}

export function DokumentForm({
  id,
  kategorie,
  vychozi,
}: {
  id: string | null
  kategorie: Kategorie[]
  vychozi: DokumentHodnoty
}) {
  const router = useRouter()
  const [h, setH] = useState(vychozi)
  const [ulozeno, setUlozeno] = useState(false)
  const { chyba, pracuji, spustit } = useAkce()
  const nastav = (k: keyof DokumentHodnoty) => (e: { target: { value: string } }) => {
    setUlozeno(false)
    setH((x) => ({ ...x, [k]: e.target.value }))
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        spustit(
          () => ulozDokument(id, h),
          (r) => {
            if (!id && r.ok) router.push(`/dashboard/pravidla/sprava/${r.data.id}`)
            else setUlozeno(true)
          },
        )
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={popisek}>
          Název dokumentu
          <input className={vstup} value={h.nazev} onChange={nastav('nazev')} required maxLength={200} />
        </label>
        <label className={popisek}>
          Kategorie
          <select className={vstup} value={h.kategorie_id} onChange={nastav('kategorie_id')} required>
            <option value="">— vyberte —</option>
            {kategorie.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nazev}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={popisek}>
        Krátký popis (nepovinné)
        <textarea className={vstup} rows={2} value={h.popis} onChange={nastav('popis')} maxLength={2000} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={popisek}>
          Periodické přeškolení po (měsících)
          <input
            className={vstup}
            type="number"
            min={1}
            max={120}
            placeholder="nepožaduje se"
            value={h.interval_preskoleni_mesice}
            onChange={nastav('interval_preskoleni_mesice')}
          />
          <span className="font-normal text-gray-400">K výročí platnosti hlavní verze se dokument všem znovu objeví k potvrzení (lhůta 14 dní).</span>
        </label>
        <label className={popisek}>
          Další revize
          <input className={vstup} type="date" value={h.datum_revize} onChange={nastav('datum_revize')} />
          <span className="font-normal text-gray-400">Nahrání nové verze ji posune na rok od účinnosti.</span>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className={tlacitko} disabled={pracuji}>
          {pracuji ? 'Ukládám…' : id ? 'Uložit změny' : 'Založit dokument'}
        </button>
        {ulozeno && <span className="text-sm text-teal-700 dark:text-teal-400">Uloženo.</span>}
      </div>
      <Chyba text={chyba} />
    </form>
  )
}
