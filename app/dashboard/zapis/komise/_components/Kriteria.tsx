'use client'

import { doplnitVzdalenosti, ulozitKriteria } from '@/app/actions/enrollment-komise'
import { VZDALENOST } from '@/lib/enrollment/komise'
import { Chyba, pole, tlacitko } from '../../_components/prvky'
import { useAkce } from '../../_components/useAkce'
import { useState } from 'react'

export default function Kriteria({ deti, zamceno }: {
  deti: { id: string; cislo: string; jmeno: string; vzdalenost: number | null; sourozenec: boolean; rodicVeSkole: boolean }[]
  zamceno: boolean
}) {
  const { pending, error, spustit } = useAkce()
  const [zprava, setZprava] = useState<string | null>(null)

  return (
    <div className="space-y-3">
      {!zamceno && deti.some((d) => d.vzdalenost === null) && (
        <button
          type="button" className={tlacitko} disabled={pending}
          onClick={() => spustit(doplnitVzdalenosti, (d) =>
            setZprava(`Doplněno: ${d?.doplneno ?? 0}.${d?.zbyva ? ` Ručně zbývá: ${d.zbyva} (mimo okres Teplice nebo bez ověřené adresy).` : ''}`))}
        >
          Doplnit vzdálenost podle adresy
        </button>
      )}
      {zprava && <p role="status" className="text-sm text-gray-600">{zprava}</p>}
      <Chyba text={error} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-gray-500">
            <tr><th className="py-2 pr-3 font-medium">Číslo</th><th className="pr-3 font-medium">Dítě</th><th className="pr-3 font-medium">Vzdálenost</th><th className="font-medium">Sourozenec ve škole</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {deti.map((d) => (
              <tr key={d.id}>
                <td className="py-1.5 pr-3 tabular-nums">{d.cislo}</td>
                <td className="pr-3 text-gray-900">{d.jmeno}</td>
                <td className="pr-3">
                  <select
                    aria-label={`Body za vzdálenost, ${d.jmeno}`} className={pole} disabled={zamceno || pending} value={d.vzdalenost ?? ''}
                    onChange={(e) => {
                      const v = e.target.value === '' ? null : Number(e.target.value)
                      spustit(() => ulozitKriteria(d.id, v, d.sourozenec))
                    }}
                  >
                    <option value="">nevyplněno</option>
                    {VZDALENOST.map((v) => <option key={v.body} value={v.body}>{v.body} b. ({v.popis})</option>)}
                  </select>
                </td>
                <td>
                  <label className="flex items-center gap-2 text-gray-600">
                    <input
                      type="checkbox" className="rounded" checked={d.sourozenec} disabled={zamceno || pending}
                      onChange={(e) => { const s = e.target.checked; spustit(() => ulozitKriteria(d.id, d.vzdalenost, s)) }}
                    />
                    {d.rodicVeSkole && !d.sourozenec ? 'rodič už je v matrice, ověřte' : 'ano'}
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
