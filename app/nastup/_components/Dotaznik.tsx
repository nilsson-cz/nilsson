'use client'

// app/nastup/_components/Dotaznik.tsx
// Osobní dotazník zaměstnance (TRD Zaměstnanci F1 §4). Jedna stránka se sekcemi,
// validace sdílená klientem i serverem (lib/zamestnanci/dotaznik.ts). Dva režimy:
//  - nastup: průběžné ukládání (1,5 s po změně) přes RPC nastup_uloz, odeslání řediteli
//  - profil: Můj profil (N4) — bez autosave (každé uložení loguje a posílá DM),
//    jméno jen pro čtení, bez příloh a potvrzení, tlačítko Uložit změny

import { useEffect, useRef, useState, useTransition } from 'react'
import AddressField from '@/app/zapis/[id]/_components/AddressField'
import type { Country } from '@/lib/countries'
import { odeslatDotaznik, ulozDotaznik } from '@/app/actions/nastup'
import { ulozitOsobniUdaje } from '@/app/actions/osobni-udaje'
import {
  DRUH_DUCHODU, jeCizinec, predvyplnZRc, RODINNY_STAV, SEKCE_NAZEV, STUPEN_POSTIZENI,
  validujDotaznik, VZDELANI, ZDRAVOTNI_POJISTOVNY,
  type ChybaPole, type DotaznikV1, type Sekce,
} from '@/lib/zamestnanci/dotaznik'

const inp = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

type Ulozeni = { stav: 'nic' | 'uklada' | 'ulozeno' | 'chyba'; text?: string }

export default function Dotaznik({
  rezim = 'nastup', nastupId = '', email, vychozi, prohlaseniHtml, gdprHtml, prilohy, zeme,
}: {
  rezim?: 'nastup' | 'profil'
  nastupId?: string
  email: string
  vychozi: DotaznikV1
  prohlaseniHtml: string | null
  gdprHtml: string | null
  prilohy?: React.ReactNode
  /** Spočítané na serveru (countryOptions) — kvůli shodě SSR a hydratace. */
  zeme: Country[]
}) {
  const [d, setD] = useState<DotaznikV1>(vychozi)
  const [ulozeni, setUlozeni] = useState<Ulozeni>({ stav: 'nic' })
  const [chyby, setChyby] = useState<ChybaPole[] | null>(null)
  const [chybaOdeslani, setChybaOdeslani] = useState<string | null>(null)
  const [odesila, start] = useTransition()
  const [info, setInfo] = useState<string | null>(null)
  const profil = rezim === 'profil'
  const validuj = (x: DotaznikV1) => validujDotaznik(x, { naOdeslani: true }).filter((c) => !profil || c.sekce !== 'potvrzeni')
  // Naposledy uložená data — ukládá se jen skutečná změna (ne první render ani dvojí effect v dev režimu).
  const ulozenaData = useRef(JSON.stringify(vychozi))

  // Průběžné ukládání
  useEffect(() => {
    if (profil) return
    const json = JSON.stringify(d)
    if (json === ulozenaData.current) return
    const t = setTimeout(async () => {
      setUlozeni({ stav: 'uklada' })
      const r = await ulozDotaznik(nastupId, d)
      if (r.ok) {
        ulozenaData.current = json
        setUlozeni({ stav: 'ulozeno', text: new Date().toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }) })
        if (chyby) setChyby(validuj(d))
      } else {
        setUlozeni({ stav: 'chyba', text: r.chyba })
      }
    }, 1500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ukládá se jen při změně dat
  }, [d, nastupId, profil])

  const cizinec = jeCizinec(d)
  const chybaPole = (pole: string) => chyby?.find((c) => c.pole === pole)?.zprava
  const sekceSChybou = new Set((chyby ?? []).map((c) => c.sekce))

  function zmen<K extends keyof DotaznikV1>(k: K, v: Partial<DotaznikV1[K]>) {
    setD((x) => ({ ...x, [k]: { ...(x[k] as object), ...v } }))
  }
  function prohlaseni<K extends keyof DotaznikV1['prohlaseni']>(k: K, v: Partial<DotaznikV1['prohlaseni'][K]>) {
    setD((x) => ({ ...x, prohlaseni: { ...x.prohlaseni, [k]: { ...(x.prohlaseni[k] as object), ...v } } }))
  }

  function odeslat() {
    setChybaOdeslani(null)
    setInfo(null)
    const lokalni = validuj(d)
    setChyby(lokalni)
    if (lokalni.length) {
      document.getElementById('chyby-dotazniku')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    if (profil) {
      start(async () => {
        const r = await ulozitOsobniUdaje(d)
        if (!r.ok) setChybaOdeslani(r.chyba)
        else if (r.chyby.length) setChyby(r.chyby)
        else { ulozenaData.current = JSON.stringify(d); setInfo(r.info ?? 'Uloženo.') }
      })
      return
    }
    if (!window.confirm('Odeslat dotazník řediteli? Po odeslání ho už nepůjde měnit (dokud ho ředitel nevrátí k opravě).')) return
    start(async () => {
      const r = await odeslatDotaznik(nastupId, d)
      if (!r.ok) setChybaOdeslani(r.chyba)
      else if (r.data.chyby.length) setChyby(r.data.chyby)
      else window.location.reload()
    })
  }

  const i = d.identita
  const p = d.prohlaseni

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-10 -mx-1 px-1 py-2 bg-(--portal-bg) flex items-center justify-between text-xs text-(--portal-text-subtle)">
        <span>{profil
          ? 'Změny uložíte tlačítkem dole. Ředitel dostane upozornění, že má vytisknout nový formulář pro účetní.'
          : 'Vyplněné údaje se ukládají průběžně, můžete se k dotazníku kdykoli vrátit.'}</span>
        <span className={ulozeni.stav === 'chyba' ? 'text-red-600' : ''}>
          {ulozeni.stav === 'uklada' && 'Ukládám…'}
          {ulozeni.stav === 'ulozeno' && `Uloženo ${ulozeni.text}`}
          {ulozeni.stav === 'chyba' && `Neuloženo: ${ulozeni.text}`}
        </span>
      </div>

      {chyby && chyby.length > 0 && (
        <div id="chyby-dotazniku" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p className="font-medium mb-1">{profil ? 'Před uložením doplňte:' : 'Před odesláním doplňte:'}</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {chyby.map((c, n) => (
              <li key={n}><a href={`#sekce-${c.sekce}`} className="underline">{SEKCE_NAZEV[c.sekce]}</a>: {c.zprava}</li>
            ))}
          </ul>
        </div>
      )}

      <Karta sekce="identita" chyba={sekceSChybou.has('identita')}>
        <Mrizka>
          <Pole label="Titul před jménem"><input className={inp} value={i.titul_pred} onChange={(e) => zmen('identita', { titul_pred: e.target.value })} /></Pole>
          <Pole label="Titul za jménem"><input className={inp} value={i.titul_za} onChange={(e) => zmen('identita', { titul_za: e.target.value })} /></Pole>
          <Pole label="Jméno" povinne chyba={chybaPole('jmeno')} napoveda={profil ? 'Změnu jména nahlaste řediteli.' : undefined}><input className={`${inp} disabled:bg-gray-50 disabled:text-gray-500`} disabled={profil} value={i.jmeno} onChange={(e) => zmen('identita', { jmeno: e.target.value })} /></Pole>
          <Pole label="Příjmení" povinne chyba={chybaPole('prijmeni')}><input className={`${inp} disabled:bg-gray-50 disabled:text-gray-500`} disabled={profil} value={i.prijmeni} onChange={(e) => zmen('identita', { prijmeni: e.target.value })} /></Pole>
          <Pole label="Rodné příjmení" povinne chyba={chybaPole('rodne_prijmeni')}><input className={inp} value={i.rodne_prijmeni} onChange={(e) => zmen('identita', { rodne_prijmeni: e.target.value })} /></Pole>
          <Pole label="Všechna dřívější příjmení"><input className={inp} value={i.drivejsi_prijmeni} onChange={(e) => zmen('identita', { drivejsi_prijmeni: e.target.value })} /></Pole>
          <Pole label="Státní příslušnost" povinne chyba={chybaPole('statni_prislusnost')}>
            <select className={inp} value={i.statni_prislusnost} onChange={(e) => zmen('identita', { statni_prislusnost: e.target.value })}>
              {zeme.map((z) => <option key={z.code} value={z.code}>{z.name}</option>)}
            </select>
          </Pole>
          <Pole label="Rodné číslo" povinne={!cizinec} chyba={chybaPole('rodne_cislo')}
            napoveda={cizinec ? 'Vyplňte, pokud vám bylo v ČR přiděleno.' : undefined}>
            <input className={inp} value={i.rodne_cislo} inputMode="numeric" placeholder="000000/0000"
              onChange={(e) => zmen('identita', { rodne_cislo: e.target.value })}
              onBlur={() => setD((x) => predvyplnZRc(x))} />
          </Pole>
          <Pole label="Datum narození" povinne chyba={chybaPole('datum_narozeni')}>
            <input type="date" className={inp} value={i.datum_narozeni} onChange={(e) => zmen('identita', { datum_narozeni: e.target.value })} />
          </Pole>
          <Pole label="Pohlaví" povinne chyba={chybaPole('pohlavi')}>
            <select className={inp} value={i.pohlavi} onChange={(e) => zmen('identita', { pohlavi: e.target.value as 'Z' | 'M' | '' })}>
              <option value="">—</option><option value="Z">žena</option><option value="M">muž</option>
            </select>
          </Pole>
          <Pole label="Místo narození (obec)" povinne chyba={chybaPole('misto_narozeni_obec')}>
            <input className={inp} value={i.misto_narozeni_obec} onChange={(e) => zmen('identita', { misto_narozeni_obec: e.target.value })} />
          </Pole>
          <Pole label="Stát narození">
            <select className={inp} value={i.misto_narozeni_stat} onChange={(e) => zmen('identita', { misto_narozeni_stat: e.target.value })}>
              {zeme.map((z) => <option key={z.code} value={z.code}>{z.name}</option>)}
            </select>
          </Pole>
          <Pole label="Rodinný stav" povinne chyba={chybaPole('rodinny_stav')}>
            <Vyber hodnota={i.rodinny_stav} moznosti={RODINNY_STAV} onChange={(v) => zmen('identita', { rodinny_stav: v })} />
          </Pole>
        </Mrizka>
      </Karta>

      <Karta sekce="kontakt" chyba={sekceSChybou.has('kontakt')}>
        <Mrizka>
          <Pole label="E-mail (přihlašovací)"><input className={`${inp} bg-gray-50 text-gray-500`} value={email} disabled /></Pole>
          <Pole label="Telefon" povinne chyba={chybaPole('telefon')}>
            <input className={inp} type="tel" value={d.kontakt.telefon} placeholder="+420 …" onChange={(e) => zmen('kontakt', { telefon: e.target.value })} />
          </Pole>
        </Mrizka>
      </Karta>

      <Karta sekce="adresy" chyba={sekceSChybou.has('adresy')}>
        <AddressField zeme={zeme} label="Trvalé bydliště" required value={d.adresy.trvala} allowForeign={cizinec}
          hint={cizinec ? 'U cizince adresa trvalého pobytu v domovském státě.' : 'Adresu ověříme v registru adres (RÚIAN).'}
          onChange={(v) => zmen('adresy', { trvala: v })} />
        {chybaPole('trvala') && <p className="text-xs text-red-600">{chybaPole('trvala')}</p>}
        {cizinec && d.adresy.trvala && d.adresy.trvala.country !== 'CZ' && (
          <>
            <AddressField zeme={zeme} label="Bydliště v ČR" required value={d.adresy.v_cr} onChange={(v) => zmen('adresy', { v_cr: v })} />
            {chybaPole('v_cr') && <p className="text-xs text-red-600">{chybaPole('v_cr')}</p>}
          </>
        )}
        <AddressField zeme={zeme} label="Doručovací adresa (jen pokud se liší od trvalé)" value={d.adresy.kontaktni} allowForeign
          onChange={(v) => zmen('adresy', { kontaktni: v })} />
      </Karta>

      <Karta sekce="deti" chyba={sekceSChybou.has('deti')} popis="Kvůli daňovému zvýhodnění na vyživované děti. Nemáte-li, nechte prázdné.">
        {d.deti.map((x, n) => (
          <div key={n} className="flex flex-wrap items-end gap-2">
            <Pole label={`Dítě ${n + 1} — jméno a příjmení`}><input className={inp} value={x.jmeno}
              onChange={(e) => setD((s) => ({ ...s, deti: s.deti.map((y, m) => (m === n ? { ...y, jmeno: e.target.value } : y)) }))} /></Pole>
            <Pole label="Datum narození"><input type="date" className={inp} value={x.datum_narozeni}
              onChange={(e) => setD((s) => ({ ...s, deti: s.deti.map((y, m) => (m === n ? { ...y, datum_narozeni: e.target.value } : y)) }))} /></Pole>
            <Odebrat onClick={() => setD((s) => ({ ...s, deti: s.deti.filter((_, m) => m !== n) }))} />
          </div>
        ))}
        {chybaPole(`deti.${0}`) && <p className="text-xs text-red-600">Doplňte údaje dětí.</p>}
        <Pridat onClick={() => setD((s) => ({ ...s, deti: [...s.deti, { jmeno: '', datum_narozeni: '' }] }))}>Přidat dítě</Pridat>
      </Karta>

      <Karta sekce="vzdelani" chyba={sekceSChybou.has('vzdelani')}>
        <Mrizka>
          <Pole label="Nejvyšší dosažené vzdělání" povinne chyba={chybaPole('nejvyssi')}>
            <Vyber hodnota={d.vzdelani.nejvyssi} moznosti={VZDELANI} onChange={(v) => zmen('vzdelani', { nejvyssi: v })} />
          </Pole>
          <Pole label="Obor"><input className={inp} value={d.vzdelani.obor} onChange={(e) => zmen('vzdelani', { obor: e.target.value })} /></Pole>
          <Pole label="Škola"><input className={inp} value={d.vzdelani.skola} onChange={(e) => zmen('vzdelani', { skola: e.target.value })} /></Pole>
          <Pole label="Rok ukončení" chyba={chybaPole('rok_ukonceni')}>
            <input className={inp} inputMode="numeric" value={d.vzdelani.rok_ukonceni} onChange={(e) => zmen('vzdelani', { rok_ukonceni: e.target.value })} />
          </Pole>
        </Mrizka>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={d.vzdelani.studuje} onChange={(e) => zmen('vzdelani', { studuje: e.target.checked })} />
          Při zaměstnání studuji
        </label>
        {d.vzdelani.studuje && (
          <Mrizka>
            <Pole label="Škola" povinne chyba={chybaPole('studium_skola')}><input className={inp} value={d.vzdelani.studium_skola} onChange={(e) => zmen('vzdelani', { studium_skola: e.target.value })} /></Pole>
            <Pole label="Ročník"><input className={inp} value={d.vzdelani.studium_rocnik} onChange={(e) => zmen('vzdelani', { studium_rocnik: e.target.value })} /></Pole>
            <Pole label="Forma studia"><input className={inp} value={d.vzdelani.studium_forma} placeholder="prezenční / kombinovaná" onChange={(e) => zmen('vzdelani', { studium_forma: e.target.value })} /></Pole>
          </Mrizka>
        )}
      </Karta>

      <Karta sekce="mzdove" chyba={sekceSChybou.has('mzdove')}>
        <Mrizka>
          <Pole label="Zdravotní pojišťovna" povinne chyba={chybaPole('zdravotni_pojistovna')}>
            <Vyber hodnota={d.mzdove.zdravotni_pojistovna} moznosti={ZDRAVOTNI_POJISTOVNY} onChange={(v) => zmen('mzdove', { zdravotni_pojistovna: v })} />
          </Pole>
          {cizinec && (
            <Pole label="Číslo pojištěnce"><input className={inp} value={d.mzdove.cislo_pojistence} onChange={(e) => zmen('mzdove', { cislo_pojistence: e.target.value })} /></Pole>
          )}
          <Pole label="Číslo účtu pro výplatu mzdy" povinne chyba={chybaPole('ucet')} napoveda="Tvar předčíslí-číslo/kód banky, např. 19-123457/0800.">
            <input className={inp} value={d.mzdove.ucet} onChange={(e) => zmen('mzdove', { ucet: e.target.value })} />
          </Pole>
          <Pole label="IBAN (jen zahraniční účet)" chyba={chybaPole('iban')}>
            <input className={inp} value={d.mzdove.iban} onChange={(e) => zmen('mzdove', { iban: e.target.value })} />
          </Pole>
          {d.mzdove.iban.trim() && (
            <Pole label="BIC / SWIFT" chyba={chybaPole('bic')}><input className={inp} value={d.mzdove.bic} onChange={(e) => zmen('mzdove', { bic: e.target.value })} /></Pole>
          )}
        </Mrizka>
      </Karta>

      <Karta sekce="prohlaseni" chyba={sekceSChybou.has('prohlaseni')}>
        <AnoNe otazka="Pobírám důchod" hodnota={p.duchod.ano} chyba={chybaPole('duchod')} onChange={(v) => prohlaseni('duchod', { ano: v })}>
          <Mrizka>
            <Pole label="Druh důchodu"><Vyber hodnota={p.duchod.druh} moznosti={DRUH_DUCHODU} onChange={(v) => prohlaseni('duchod', { druh: v })} /></Pole>
            <Pole label="Od"><input type="date" className={inp} value={p.duchod.od} onChange={(e) => prohlaseni('duchod', { od: e.target.value })} /></Pole>
            <Pole label="Plátce důchodu"><input className={inp} value={p.duchod.platce} placeholder="ČSSZ …" onChange={(e) => prohlaseni('duchod', { platce: e.target.value })} /></Pole>
          </Mrizka>
        </AnoNe>
        <AnoNe otazka="Mám přiznané zdravotní postižení" hodnota={p.postizeni.ano} chyba={chybaPole('postizeni')} onChange={(v) => prohlaseni('postizeni', { ano: v })}>
          <Mrizka>
            <Pole label="Stupeň"><Vyber hodnota={p.postizeni.stupen} moznosti={STUPEN_POSTIZENI} onChange={(v) => prohlaseni('postizeni', { stupen: v })} /></Pole>
            <Pole label="Od"><input type="date" className={inp} value={p.postizeni.od} onChange={(e) => prohlaseni('postizeni', { od: e.target.value })} /></Pole>
          </Mrizka>
        </AnoNe>
        <AnoNe otazka="Mám srážky ze mzdy (exekuce, insolvence, výživné …)" hodnota={p.srazky.ano} chyba={chybaPole('srazky')} onChange={(v) => prohlaseni('srazky', { ano: v })}>
          <Pole label="Druh srážky, oprávněný, číslo účtu a symboly">
            <textarea className={inp} rows={3} value={p.srazky.popis} onChange={(e) => prohlaseni('srazky', { popis: e.target.value })} />
          </Pole>
        </AnoNe>
        <AnoNe otazka="Jsem / byl(a) jsem v evidenci úřadu práce (bezprostředně před nástupem)" hodnota={p.evidence_up.ano} chyba={chybaPole('evidence_up')} onChange={(v) => prohlaseni('evidence_up', { ano: v })}>
          <Mrizka>
            <Pole label="Od"><input type="date" className={inp} value={p.evidence_up.od} onChange={(e) => prohlaseni('evidence_up', { od: e.target.value })} /></Pole>
            <Pole label="Do"><input type="date" className={inp} value={p.evidence_up.do} onChange={(e) => prohlaseni('evidence_up', { do: e.target.value })} /></Pole>
          </Mrizka>
        </AnoNe>
        <AnoNe otazka="Mám jinou výdělečnou činnost (jiný zaměstnavatel, OSVČ)" hodnota={p.jina_vydelecna.ano} chyba={chybaPole('jina_vydelecna')} onChange={(v) => prohlaseni('jina_vydelecna', { ano: v })}>
          <Pole label="Popis (u koho, v jakém rozsahu)">
            <textarea className={inp} rows={2} value={p.jina_vydelecna.popis} onChange={(e) => prohlaseni('jina_vydelecna', { popis: e.target.value })} />
          </Pole>
        </AnoNe>

        <div className="pt-2 space-y-2">
          <p className="text-sm font-medium text-gray-700">Předchozí zaměstnání <span className="font-normal text-gray-500">(stačí poslední)</span></p>
          {p.predchozi_zamestnani.map((x, n) => (
            <div key={n} className="flex flex-wrap items-end gap-2">
              <Pole label="Zaměstnavatel"><input className={inp} value={x.zamestnavatel}
                onChange={(e) => setD((s) => ({ ...s, prohlaseni: { ...s.prohlaseni, predchozi_zamestnani: s.prohlaseni.predchozi_zamestnani.map((y, m) => (m === n ? { ...y, zamestnavatel: e.target.value } : y)) } }))} /></Pole>
              <Pole label="Od"><input type="date" className={inp} value={x.od}
                onChange={(e) => setD((s) => ({ ...s, prohlaseni: { ...s.prohlaseni, predchozi_zamestnani: s.prohlaseni.predchozi_zamestnani.map((y, m) => (m === n ? { ...y, od: e.target.value } : y)) } }))} /></Pole>
              <Pole label="Do"><input type="date" className={inp} value={x.do}
                onChange={(e) => setD((s) => ({ ...s, prohlaseni: { ...s.prohlaseni, predchozi_zamestnani: s.prohlaseni.predchozi_zamestnani.map((y, m) => (m === n ? { ...y, do: e.target.value } : y)) } }))} /></Pole>
              <Odebrat onClick={() => setD((s) => ({ ...s, prohlaseni: { ...s.prohlaseni, predchozi_zamestnani: s.prohlaseni.predchozi_zamestnani.filter((_, m) => m !== n) } }))} />
            </div>
          ))}
          <Pridat onClick={() => setD((s) => ({ ...s, prohlaseni: { ...s.prohlaseni, predchozi_zamestnani: [...s.prohlaseni.predchozi_zamestnani, { zamestnavatel: '', od: '', do: '' }] } }))}>
            Přidat zaměstnání
          </Pridat>
        </div>
      </Karta>

      {cizinec && (
        <Karta sekce="cizinec" chyba={sekceSChybou.has('cizinec')}>
          <Mrizka>
            <Pole label="Druh povoleného pobytu" povinne chyba={chybaPole('druh_pobytu')}>
              <input className={inp} value={d.cizinec.druh_pobytu} placeholder="např. trvalý pobyt, občan EU" onChange={(e) => zmen('cizinec', { druh_pobytu: e.target.value })} />
            </Pole>
            <Pole label="Číslo cestovního dokladu" povinne chyba={chybaPole('doklad_cislo')}>
              <input className={inp} value={d.cizinec.doklad_cislo} onChange={(e) => zmen('cizinec', { doklad_cislo: e.target.value })} />
            </Pole>
            <Pole label="Stát vydání dokladu" povinne chyba={chybaPole('doklad_stat')}>
              <select className={inp} value={d.cizinec.doklad_stat} onChange={(e) => zmen('cizinec', { doklad_stat: e.target.value })}>
                <option value="">—</option>
                {zeme.map((z) => <option key={z.code} value={z.code}>{z.name}</option>)}
              </select>
            </Pole>
            <Pole label="Orgán, který doklad vydal">
              <input className={inp} value={d.cizinec.doklad_organ} onChange={(e) => zmen('cizinec', { doklad_organ: e.target.value })} />
            </Pole>
          </Mrizka>
        </Karta>
      )}

      {prilohy && (
        <section id="sekce-prilohy" className="portal-card p-5 space-y-3">
          <h2 className="text-base font-semibold text-(--portal-text)">Přílohy</h2>
          {prilohy}
        </section>
      )}

      {!profil && (
        <Karta sekce="potvrzeni" chyba={sekceSChybou.has('potvrzeni')}>
          {prohlaseniHtml && <div className="prose prose-sm max-w-none text-gray-700" dangerouslySetInnerHTML={{ __html: prohlaseniHtml }} />}
          <label className="flex items-start gap-2 text-sm text-gray-800">
            <input type="checkbox" className="mt-1" checked={d.potvrzeni.pravdivost} onChange={(e) => zmen('potvrzeni', { pravdivost: e.target.checked })} />
            Prohlašuji, že všechny uvedené údaje jsou pravdivé a úplné, a změny oznámím bez zbytečného odkladu.
          </label>
          {gdprHtml && (
            <details className="text-sm text-gray-700">
              <summary className="cursor-pointer font-medium">Informace o zpracování osobních údajů</summary>
              <div className="prose prose-sm max-w-none mt-2" dangerouslySetInnerHTML={{ __html: gdprHtml }} />
            </details>
          )}
          <label className="flex items-start gap-2 text-sm text-gray-800">
            <input type="checkbox" className="mt-1" checked={d.potvrzeni.gdpr} onChange={(e) => zmen('potvrzeni', { gdpr: e.target.checked })} />
            Seznámil(a) jsem se s informací o zpracování osobních údajů.
          </label>
          <p className="text-xs text-gray-500">
            Po schválení vám škola dá k podpisu vytištěný formulář s těmito údaji.
          </p>
        </Karta>
      )}

      {chybaOdeslani && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{chybaOdeslani}</div>
      )}

      <div className="flex items-center justify-end gap-3">
        {info && <span className="text-sm text-emerald-700">{info}</span>}
        <button type="button" onClick={odeslat} disabled={odesila}
          className="px-5 py-2.5 rounded-lg bg-(--portal-accent) text-white text-sm font-medium hover:opacity-90 disabled:opacity-50">
          {profil ? (odesila ? 'Ukládám…' : 'Uložit změny') : (odesila ? 'Odesílám…' : 'Odeslat dotazník řediteli')}
        </button>
      </div>
    </div>
  )
}

function Karta({ sekce, chyba, popis, children }: { sekce: Sekce; chyba?: boolean; popis?: string; children: React.ReactNode }) {
  return (
    <section id={`sekce-${sekce}`} className={`portal-card p-5 space-y-3 ${chyba ? 'ring-2 ring-red-200' : ''}`} style={{ overflow: 'visible' }}>
      <h2 className="text-base font-semibold text-(--portal-text)">{SEKCE_NAZEV[sekce]}</h2>
      {popis && <p className="text-xs text-(--portal-text-subtle)">{popis}</p>}
      {children}
    </section>
  )
}

function Mrizka({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>
}

function Pole({ label, povinne, chyba, napoveda, children }: {
  label: string; povinne?: boolean; chyba?: string; napoveda?: string; children: React.ReactNode
}) {
  return (
    <label className="block text-sm">
      <span className="block text-xs text-gray-600 mb-1">{label}{povinne && <span className="text-red-500"> *</span>}</span>
      {children}
      {napoveda && !chyba && <span className="block text-xs text-gray-500 mt-0.5">{napoveda}</span>}
      {chyba && <span className="block text-xs text-red-600 mt-0.5">{chyba}</span>}
    </label>
  )
}

function Vyber({ hodnota, moznosti, onChange }: { hodnota: string; moznosti: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <select className={inp} value={hodnota} onChange={(e) => onChange(e.target.value)}>
      <option value="">—</option>
      {Object.entries(moznosti).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  )
}

function AnoNe({ otazka, hodnota, chyba, onChange, children }: {
  otazka: string; hodnota: boolean | null; chyba?: string; onChange: (v: boolean) => void; children: React.ReactNode
}) {
  return (
    <div className="border-t border-gray-100 pt-3 first:border-0 first:pt-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-gray-800">{otazka}</span>
        <span className="flex gap-3 text-sm">
          <label className="flex items-center gap-1"><input type="radio" checked={hodnota === true} onChange={() => onChange(true)} /> ano</label>
          <label className="flex items-center gap-1"><input type="radio" checked={hodnota === false} onChange={() => onChange(false)} /> ne</label>
        </span>
      </div>
      {chyba && <p className="text-xs text-red-600">{chyba}</p>}
      {hodnota === true && <div className="pl-3 border-l-2 border-gray-200">{children}</div>}
    </div>
  )
}

function Pridat({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="text-sm text-(--portal-accent) hover:underline">+ {children}</button>
  )
}

function Odebrat({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mb-1 px-2 py-2 text-xs text-red-600 hover:underline">Odebrat</button>
  )
}
