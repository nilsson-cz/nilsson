// Karta žáka — Odchod ze školy (migrace 192 + 193).
// Aktivní trvalé pověření (týden po dnech, jen čtení — mění rodič v portálu),
// jednorázové změny od dneška (převzetí, zrušení, zápis za rodiče — D8)
// a osoby pověřené vyzvedáváním. Personál čte přes RLS can_read_student_ext.

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { DNY, ZPUSOB_LABEL, dnesPraha, isoDenVTydnu, type OdchodZpusob, type VyjimkaZpusob } from '@/lib/odchody'
import OdchodVyjimkyStaff, { type StaffVyjimka } from './OdchodVyjimkyStaff'

function casPraha(iso: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(iso))
}

function formatDatum(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${parseInt(d, 10)}. ${parseInt(m, 10)}. ${y}`
}

const ZDROJ_LABEL: Record<string, string> = {
  portal: 'zadal(a) zákonný zástupce v portálu',
  staff: 'zadala škola',
  prihlaska_druzina: 'převzato z přihlášky do družiny',
  migrace: 'převzato z přihlášky do družiny',
}

export default async function OdchodSekce({ studentId }: { studentId: string }) {
  const supabase = await createSupabaseServerClient()
  const dnes = dnesPraha()

  const [{ data: povereni }, { data: vazby }, { data: vyjRaw }, { data: zak }] = await Promise.all([
    supabase
      .from('odchod_povereni')
      .select('id, platne_od, zdroj, potvrdil_guardian_id, created_at')
      .eq('student_id', studentId)
      .is('nahrazeno_at', null)
      .maybeSingle(),
    supabase.from('poverena_osoba_zak').select('osoba_id').eq('student_id', studentId),
    supabase
      .from('odchod_vyjimka')
      .select('id, datum, cas, zpusob, osoba_id, jina_jmeno, jina_telefon, jina_vztah, poznamka, zdroj, prevzal_staff_id, prevzato_at, druzina_puvodni')
      .eq('student_id', studentId)
      .is('zruseno_at', null)
      .gte('datum', dnes)
      .order('datum')
      .order('cas'),
    supabase.from('students').select('first_name').eq('id', studentId).maybeSingle(),
  ])

  const osobaIds = (vazby ?? []).map((v) => v.osoba_id)
  const [{ data: pravidla }, { data: osoby }, { data: potvrdil }] = await Promise.all([
    povereni
      ? supabase.from('odchod_pravidlo').select('den_v_tydnu, cas, zpusob, osoba_id').eq('povereni_id', povereni.id)
      : Promise.resolve({ data: [] as { den_v_tydnu: number; cas: string; zpusob: string; osoba_id: string | null }[] }),
    osobaIds.length > 0
      ? supabase.from('poverena_osoba').select('id, jmeno, telefon, vztah').in('id', osobaIds).is('zruseno_at', null).order('jmeno')
      : Promise.resolve({ data: [] as { id: string; jmeno: string; telefon: string; vztah: string | null }[] }),
    povereni?.potvrdil_guardian_id
      ? supabase.from('guardians').select('first_name, last_name').eq('id', povereni.potvrdil_guardian_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const osobaJmeno = (id: string | null) => (id ? osoby?.find((o) => o.id === id)?.jmeno ?? null : null)

  const prevzaliIds = [...new Set((vyjRaw ?? []).map((v) => v.prevzal_staff_id).filter((x): x is string => !!x))]
  const { data: prevzali } = prevzaliIds.length
    ? await supabase.from('staff').select('id, first_name, last_name').in('id', prevzaliIds)
    : { data: [] as { id: string; first_name: string; last_name: string }[] }
  const vyjimky: StaffVyjimka[] = (vyjRaw ?? []).map((v) => {
    const st = (prevzali ?? []).find((x) => x.id === v.prevzal_staff_id)
    return {
      id: v.id,
      datum: v.datum,
      cas: v.cas.slice(0, 5),
      zpusob: v.zpusob as VyjimkaZpusob,
      osoba_jmeno: osobaJmeno(v.osoba_id),
      jina_jmeno: v.jina_jmeno,
      jina_telefon: v.jina_telefon,
      jina_vztah: v.jina_vztah,
      poznamka: v.poznamka,
      zdroj: v.zdroj,
      prevzal: v.prevzato_at ? (st ? `${st.first_name} ${st.last_name.slice(0, 1)}.` : 'personál') : null,
      prevzato_cas: v.prevzato_at ? casPraha(v.prevzato_at) : null,
      druzina_odhlaseno: v.druzina_puvodni !== null,
    }
  })
  const dnesDen = isoDenVTydnu(dnes)
  const casDnes = (pravidla ?? []).find((p) => p.den_v_tydnu === dnesDen)?.cas.slice(0, 5)

  return (
    <div className="space-y-4">
      {!povereni ? (
        <p className="text-sm text-amber-700">Zákonný zástupce zatím nevyplnil, jak dítě odchází ze školy.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-gray-400">
            Platí od {formatDatum(povereni.platne_od)} · {ZDROJ_LABEL[povereni.zdroj] ?? povereni.zdroj}
            {potvrdil ? ` (${potvrdil.first_name} ${potvrdil.last_name})` : ''}
          </p>
          <ul className="divide-y divide-gray-100">
            {DNY.map(({ den, nazev }) => {
              const r = (pravidla ?? []).find((p) => p.den_v_tydnu === den)
              const jmeno = r ? osobaJmeno(r.osoba_id) : null
              return (
                <li key={den} className="flex items-baseline gap-3 py-1.5 text-sm">
                  <span className="w-16 shrink-0 text-gray-400 capitalize">{nazev}</span>
                  {r ? (
                    <span className="text-gray-800">
                      <span className="font-medium tabular-nums">{r.cas.slice(0, 5)}</span>
                      {' · '}
                      {jmeno ? `vyzvedne ${jmeno}` : ZPUSOB_LABEL[r.zpusob as OdchodZpusob] ?? r.zpusob}
                    </span>
                  ) : (
                    <span className="text-gray-400 italic">nezadáno</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <OdchodVyjimkyStaff
        studentId={studentId}
        krestni={zak?.first_name ?? 'dítě'}
        vyjimky={vyjimky}
        osoby={(osoby ?? []).map((o) => ({ id: o.id, jmeno: o.jmeno }))}
        dnes={dnes}
        ted={casPraha(new Date().toISOString())}
        vychoziCas={casDnes ?? '15:30'}
      />

      <div>
        <p className="text-xs font-medium text-gray-500 mb-1">Kdo může vyzvedávat (kromě ZZ)</p>
        {!osoby || osoby.length === 0 ? (
          <p className="text-sm text-gray-400 italic">Nikdo další</p>
        ) : (
          <ul className="space-y-0.5 text-sm">
            {osoby.map((o) => (
              <li key={o.id} className="text-gray-700">
                {o.jmeno}
                {o.vztah && <span className="text-gray-400"> · {o.vztah}</span>}
                {' · '}
                <a href={`tel:${o.telefon}`} className="text-gray-600 hover:text-gray-900">{o.telefon}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
