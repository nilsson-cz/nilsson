'use client'

import { useState } from 'react'
import { DRUHY_ZASTUPCE_DUVODY, type DruhyZastupceDuvod } from '@/lib/enrollment/druhy-zastupce'

// Prohlášení žadatele, proč druhého zákonného zástupce nelze pozvat.
// Ukládá se až tlačítkem „Uložit a pokračovat".

export default function DruhyZastupceDuvodPicker({
  value, onChange,
}: {
  value: DruhyZastupceDuvod | null
  onChange: (v: DruhyZastupceDuvod | null) => void
}) {
  const [otevreno, setOtevreno] = useState(!!value)

  return (
    <div className="pt-4 border-t border-(--portal-border) space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium text-(--portal-text)">
        <input
          type="checkbox"
          checked={otevreno}
          onChange={(e) => { setOtevreno(e.target.checked); if (!e.target.checked) onChange(null) }}
          className="rounded border-gray-300"
        />
        Druhého zákonného zástupce nelze pozvat
      </label>

      {otevreno && (
        <fieldset className="space-y-2 pl-6">
          <legend className="text-sm text-(--portal-text-muted) mb-2">Prohlašuji, že:</legend>
          {DRUHY_ZASTUPCE_DUVODY.map((d) => (
            <div key={d.value}>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input
                  type="radio" name="druhy-zastupce-duvod" className="mt-1"
                  checked={value === d.value} onChange={() => onChange(d.value)}
                />
                {d.label}
              </label>
              {value === d.value && 'poznamka' in d && (
                <p className="mt-1 ml-6 text-xs text-gray-500">{d.poznamka}</p>
              )}
            </div>
          ))}
        </fieldset>
      )}
    </div>
  )
}
