'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { recordDochazka, type OdchodZpusob } from '@/app/actions/druzina'
import { popisVyjimky, type VyjimkaZpusob as OdchodZpusobPlan } from '@/lib/odchody'

type Status = 'present' | 'absent_excused' | 'absent_unexcused'

type DochazkaRecord = {
  id: string
  cas_prichodu: string | null
  cas_odchodu: string | null
  status: Status
  note: string | null
  odchod_zpusob: OdchodZpusob | null
  vyzvedavajici_id: string | null
} | null

/** aktivni = false → rodič osobu odebral; nabízí se jen u zápisu, který ji už má. */
type Vyzvedavajici = { id: string; jmeno: string; aktivni: boolean }

type Student = {
  id: string
  first_name: string
  last_name: string
  ocekavano: boolean
  omluven: boolean
  vzor_default: boolean
  override: boolean | null
  poznamka_odchod: string | null
  dochazka: DochazkaRecord
  /** Odchod daného dne podle pověření rodiče (192) nebo jednorázové změny (193); null = nezadáno. */
  odchod: {
    cas: string
    zpusob: OdchodZpusobPlan
    osoba_id: string | null
    osoba_jmeno: string | null
    jina_jmeno: string | null
    vyjimka: boolean
  } | null
  /** Pověřené osoby žáka (rodinný seznam) + případně osoba ze zapsaného odchodu. */
  vyzvedavajici: Vyzvedavajici[]
}

// Výchozí čas příchodu do družiny (po vyučování).
const DEFAULT_PRICHOD = '14:00'
// Výchozí čas odchodu u dětí bez pevného času (vyzvedává ZZ/doprovod) = konec okna.
const DEFAULT_ODCHOD = '16:00'

const STATUS_LABELS = {
  present:            { label: 'Přítomen',          bg: 'bg-emerald-50',  text: 'text-emerald-700',  dot: 'bg-emerald-500' },
  absent_excused:     { label: 'Absence omluvená',  bg: 'bg-amber-50',    text: 'text-amber-700',    dot: 'bg-amber-500'   },
  absent_unexcused:   { label: 'Absence neomluvená', bg: 'bg-red-50',     text: 'text-red-700',      dot: 'bg-red-500'     },
}

/** TIME z DB ('HH:MM:SS') → hodnota pro <input type=time> ('HH:MM'). */
function hhmm(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : ''
}

/** Očekávaný stav (bez zápisu reality) — hint pro vychovatele. */
function expectedHint(s: Student): { label: string; bg: string; text: string; dot: string } {
  if (s.omluven)   return { label: 'Omluven',   bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' }
  if (s.ocekavano) return { label: 'Očekáván',  bg: 'bg-stone-100', text: 'text-stone-600', dot: 'bg-stone-400' }
  return { label: 'Odhlášen', bg: 'bg-stone-100', text: 'text-stone-500', dot: 'bg-stone-300' }
}

/** Odchylka od vzoru způsobená rodičem (denní přihlašování). */
function sourceBadge(s: Student): string | null {
  if (s.override === true && !s.vzor_default) return 'přihlásil rodič'
  if (s.override === false && s.vzor_default) return 'odhlásil rodič'
  return null
}

/** Předvyplněný status pro nový zápis: očekáván → přítomen, jinak omluvená absence. */
function prefillStatus(s: Student): Status {
  if (s.omluven) return 'absent_excused'
  return s.ocekavano ? 'present' : 'absent_excused'
}

/** Předvyplněný čas odchodu: z pověření rodiče, jinak konec okna. */
function prefillOdchod(s: Student): string {
  return s.odchod ? hhmm(s.odchod.cas) : DEFAULT_ODCHOD
}

/** Samostatný odchod je pro daný den povolený rodičem (D7). */
function smiSamo(s: Student): boolean {
  return s.odchod?.zpusob === 'samo'
}

/** Plán odchodu dne pro režim čtení, např. „15:30 · odchází samo". */
function planLabel(s: Student): string | null {
  if (!s.odchod) return null
  const popis = popisVyjimky(s.odchod, s.odchod.osoba_jmeno)
  return s.odchod.vyjimka ? `Dnes výjimečně: ${popis}` : popis
}

/**
 * Sériová hodnota výběru způsobu odchodu pro <select>:
 *   'zz' | 'sam' | 'doprovod' | 'doprovod:<vyzvedavajici_id>'
 */
function prefillOdchodSel(s: Student): string {
  const d = s.dochazka
  if (d?.odchod_zpusob) {
    if (d.odchod_zpusob === 'doprovod' && d.vyzvedavajici_id) return `doprovod:${d.vyzvedavajici_id}`
    return d.odchod_zpusob
  }
  // Bez zápisu → odvození z pověření rodiče pro tento den.
  if (s.odchod?.zpusob === 'samo') return 'sam'
  if (s.odchod?.zpusob === 'osoba') {
    const osoba = s.vyzvedavajici.find((v) => v.aktivni && v.id === s.odchod?.osoba_id)
      ?? s.vyzvedavajici.find((v) => v.aktivni)
    if (osoba) return `doprovod:${osoba.id}`
  }
  if (s.odchod?.zpusob === 'jina_osoba') return 'doprovod'
  return 'zz'
}

/** Jednorázová „jiná osoba" z výjimky rodiče → předvyplněná poznámka (splní povinnost poznámky). */
function prefillNote(s: Student): string {
  if (s.odchod?.zpusob === 'jina_osoba' && !s.dochazka) {
    return `Vyzvedl(a) ${s.odchod.jina_jmeno ?? 'jiná osoba'} dle jednorázové změny od rodiče, ověřen doklad.`
  }
  return ''
}

/** Rozklad sériové hodnoty na (zpusob, vyzvedavajiciId) pro server action. */
function parseOdchodSel(sel: string): { odchodZpusob: OdchodZpusob; vyzvedavajiciId?: string } {
  if (sel.startsWith('doprovod:')) return { odchodZpusob: 'doprovod', vyzvedavajiciId: sel.slice('doprovod:'.length) }
  return { odchodZpusob: sel as OdchodZpusob }
}

/** Popisek reálného odchodu pro režim čtení. */
function odchodLabel(s: Student): string | null {
  const d = s.dochazka
  if (!d?.odchod_zpusob) return null
  if (d.odchod_zpusob === 'zz')  return 'Vyzvedl zákonný zástupce'
  if (d.odchod_zpusob === 'sam') return 'Odešlo samo'
  // doprovod
  if (!d.vyzvedavajici_id) return 'Vyzvedla jiná osoba (ověřeno se ZZ)'
  const osoba = s.vyzvedavajici.find((v) => v.id === d.vyzvedavajici_id)
  return osoba ? `Vyzvedla: ${osoba.jmeno}` : 'Vyzvedla pověřená osoba'
}

/**
 * Nabídka způsobů odchodu ve formuláři (D7): ZZ, pověřené osoby, jiná osoba
 * ověřená telefonem (poznámka povinná) a „Odešlo samo" jen s povolením rodiče
 * (nebo když je tak už zapsáno — kvůli historii).
 */
function odchodOptions(s: Student): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [
    { value: 'zz', label: 'Zákonný zástupce (osobně)' },
  ]
  for (const v of s.vyzvedavajici) {
    if (v.aktivni) opts.push({ value: `doprovod:${v.id}`, label: v.jmeno })
    else if (v.id === s.dochazka?.vyzvedavajici_id) opts.push({ value: `doprovod:${v.id}`, label: `${v.jmeno} (už není pověřen/a)` })
  }
  opts.push({ value: 'doprovod', label: 'Jiná osoba (ověřeno telefonem se ZZ)' })
  if (smiSamo(s) || s.dochazka?.odchod_zpusob === 'sam') {
    opts.push({ value: 'sam', label: 'Odešlo samo' })
  }
  return opts
}

export default function DochazkaTable({
  students,
  datum,
  canWrite,
}: {
  students: Student[]
  datum: string
  canWrite: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editData, setEditData] = useState<{
    casPrichodu: string
    casOdchodu: string
    status: Status
    note: string
    odchodSel: string
  }>({ casPrichodu: '', casOdchodu: '', status: 'present', note: '', odchodSel: 'zz' })
  const [error, setError] = useState<string | null>(null)
  const [localDatum, setLocalDatum] = useState(datum)

  function startEdit(student: Student) {
    const d = student.dochazka
    setEditingId(student.id)
    setEditData({
      casPrichodu: hhmm(d?.cas_prichodu) || DEFAULT_PRICHOD,
      casOdchodu:  hhmm(d?.cas_odchodu)  || prefillOdchod(student),
      status:      d?.status             ?? prefillStatus(student),
      note:        d?.note               ?? prefillNote(student),
      odchodSel:   prefillOdchodSel(student),
    })
    setError(null)
  }

  function handleSave(studentId: string) {
    setError(null)
    const { odchodZpusob, vyzvedavajiciId } = parseOdchodSel(editData.odchodSel)
    if (editData.status === 'present' && odchodZpusob === 'doprovod' && !vyzvedavajiciId && !editData.note.trim()) {
      setError('U jiné osoby napište do poznámky, kdo dítě vyzvedl a že jste to ověřili telefonem se zákonným zástupcem.')
      return
    }
    startTransition(async () => {
      const result = await recordDochazka({
        studentId,
        datum:           localDatum,
        casPrichodu:     editData.casPrichodu || undefined,
        casOdchodu:      editData.casOdchodu  || undefined,
        status:          editData.status,
        note:            editData.note || undefined,
        odchodZpusob,
        vyzvedavajiciId,
      })
      if (result.success) {
        setEditingId(null)
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  const expectedCount = students.filter((s) => s.ocekavano).length

  return (
    <div className="space-y-4">
      {/* Datum picker */}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-stone-700">Datum</label>
        <input
          type="date"
          value={localDatum}
          onChange={e => {
            setLocalDatum(e.target.value)
            router.push(`/dashboard/druzina/dochazka?datum=${e.target.value}`)
          }}
          className="border border-stone-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <span className="text-xs text-stone-400">
          {expectedCount} očekáváno z {students.length}
        </span>
      </div>

      {students.length === 0 && (
        <div className="py-8 text-center text-sm text-stone-400">
          K tomuto datu nejsou žádní přihlášení žáci v družině.
        </div>
      )}

      {students.length > 0 && (
        <ul className="divide-y divide-stone-100 -mx-5">
          {students.map(student => {
            const isEditing = editingId === student.id
            const d = student.dochazka
            const statusInfo = d ? STATUS_LABELS[d.status] : null
            const hint = expectedHint(student)
            const badge = sourceBadge(student)
            const odchod = odchodLabel(student)
            const plan = planLabel(student)

            return (
              <li key={student.id} className="px-5 py-3">
                {!isEditing ? (
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-stone-900 flex items-center gap-2">
                        {student.last_name} {student.first_name}
                        {badge && (
                          <span className="inline-flex items-center rounded-full bg-sky-50 text-sky-700 text-[11px] font-medium px-1.5 py-0.5">
                            {badge}
                          </span>
                        )}
                      </div>
                      {d && (
                        <div className="text-xs text-stone-400 mt-0.5 flex gap-2 flex-wrap">
                          {d.cas_prichodu && <span>↓ {hhmm(d.cas_prichodu)}</span>}
                          {d.cas_odchodu  && <span>↑ {hhmm(d.cas_odchodu)}</span>}
                          {odchod && <span className="text-stone-500">· {odchod}</span>}
                          {d.note         && <span className="italic">{d.note}</span>}
                        </div>
                      )}
                      {!d && (
                        <div className="text-xs mt-0.5">
                          {plan
                            ? <span className="text-stone-500"><span className="text-stone-400">Odchod:</span> {plan}</span>
                            : <span className="text-amber-700">Odchod nezadán rodičem</span>}
                        </div>
                      )}
                      {student.poznamka_odchod && (
                        <div className="text-xs text-amber-700 mt-0.5">
                          <span className="text-stone-400">Odchod (od rodiče):</span> {student.poznamka_odchod}
                        </div>
                      )}
                    </div>

                    {d && statusInfo ? (
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                        {statusInfo.label}
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${hint.bg} ${hint.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${hint.dot}`} />
                        {hint.label}
                      </span>
                    )}

                    {canWrite && (
                      <button
                        onClick={() => startEdit(student)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors shrink-0"
                      >
                        {d ? 'Upravit' : 'Zapsat'}
                      </button>
                    )}
                  </div>
                ) : (
                  // Inline editační formulář
                  <div className="space-y-3">
                    <div className="text-sm font-medium text-stone-900">
                      {student.last_name} {student.first_name}
                    </div>

                    <div className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
                      <span className="text-stone-400">Odchod podle rodiče:</span>{' '}
                      {plan ?? <span className="text-amber-700">nezadáno</span>}
                      {!smiSamo(student) && (
                        <span className="block text-stone-400 mt-0.5">
                          Samostatný odchod na dnešek povolený nemá — při pochybnosti zavolejte zákonnému zástupci.
                        </span>
                      )}
                    </div>

                    {student.poznamka_odchod && (
                      <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        <span className="text-amber-600">Poznámka rodiče k odchodu:</span> {student.poznamka_odchod}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Příchod</label>
                        <input
                          type="time"
                          value={editData.casPrichodu}
                          onChange={e => setEditData(d => ({ ...d, casPrichodu: e.target.value }))}
                          className="w-full border border-stone-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-stone-500 mb-1">Odchod</label>
                        <input
                          type="time"
                          value={editData.casOdchodu}
                          onChange={e => setEditData(d => ({ ...d, casOdchodu: e.target.value }))}
                          className="w-full border border-stone-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Odešlo / vyzvedl(a)</label>
                      <select
                        value={editData.odchodSel}
                        onChange={e => setEditData(d => ({ ...d, odchodSel: e.target.value }))}
                        className="w-full border border-stone-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {odchodOptions(student).map(o => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Status</label>
                      <select
                        value={editData.status}
                        onChange={e => setEditData(d => ({ ...d, status: e.target.value as Status }))}
                        className="w-full border border-stone-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="present">Přítomen</option>
                        <option value="absent_excused">Absence omluvená</option>
                        <option value="absent_unexcused">Absence neomluvená</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-stone-500 mb-1">Poznámka</label>
                      <input
                        type="text"
                        value={editData.note}
                        onChange={e => setEditData(d => ({ ...d, note: e.target.value }))}
                        placeholder="Nepovinné"
                        className="w-full border border-stone-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    {error && (
                      <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {error}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => { setEditingId(null); setError(null) }}
                        disabled={isPending}
                        className="flex-1 text-sm py-1.5 border border-stone-200 rounded-lg text-stone-600 hover:bg-stone-50 transition-colors disabled:opacity-50"
                      >
                        Zrušit
                      </button>
                      <button
                        onClick={() => handleSave(student.id)}
                        disabled={isPending}
                        className="flex-1 text-sm py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
                      >
                        {isPending ? 'Ukládám…' : 'Uložit'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
