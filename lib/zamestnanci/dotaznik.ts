// lib/zamestnanci/dotaznik.ts
// Osobní dotazník zaměstnance — schéma v1, normalizace, validace a mapování
// na jádro staff_osobni_udaje (TRD Zaměstnanci F1 §4, T3/T4).
//
// Dotazník žije jako JSON v zamestnanec_nastup.data; po schválení jde jádro
// do sloupců staff_osobni_udaje a zbytek do staff_osobni_udaje.dotaznik.
// Bez server-only: používá formulář v prohlížeči i server actions.
// Pole vychází ze vzoru „Osobní dotazník" od mzdové účetní (varianty CZ,
// CZ+ISPV, cizinec) sloučeného do jednoho dotazníku s podmíněnými sekcemi.

import type { ValidovanaAdresa } from '@/lib/enrollment/types'
import { zkontrolujRodneCislo } from '@/lib/rodne-cislo'

export const DOTAZNIK_VERZE = 1

export type Pohlavi = 'Z' | 'M'

export const RODINNY_STAV: Record<string, string> = {
  svobodny: 'svobodný/á',
  zenaty: 'ženatý / vdaná',
  rozvedeny: 'rozvedený/á',
  ovdoveli: 'ovdovělý/á',
  partnerstvi: 'registrované partnerství',
  neuvedeno: 'neuvádím',
}

export const VZDELANI: Record<string, string> = {
  zakladni: 'základní',
  vyuceni: 'střední s výučním listem',
  maturita: 'střední s maturitou',
  vos: 'vyšší odborné',
  bakalar: 'vysokoškolské bakalářské',
  magistr: 'vysokoškolské magisterské',
  doktor: 'vysokoškolské doktorské',
}

export const ZDRAVOTNI_POJISTOVNY: Record<string, string> = {
  '111': '111 — Všeobecná zdravotní pojišťovna',
  '201': '201 — Vojenská zdravotní pojišťovna',
  '205': '205 — Česká průmyslová zdravotní pojišťovna',
  '207': '207 — Oborová zdravotní pojišťovna',
  '209': '209 — Zaměstnanecká pojišťovna Škoda',
  '211': '211 — Zdravotní pojišťovna ministerstva vnitra',
  '213': '213 — RBP, zdravotní pojišťovna',
  jina: 'jiná / zahraniční',
}

export const DRUH_DUCHODU: Record<string, string> = {
  starobni: 'starobní',
  invalidni_1: 'invalidní 1. stupně',
  invalidni_2: 'invalidní 2. stupně',
  invalidni_3: 'invalidní 3. stupně',
  jiny: 'jiný',
}

export const STUPEN_POSTIZENI: Record<string, string> = {
  ozp: 'osoba zdravotně znevýhodněná (OZZ)',
  invalidita_1: 'invalidita 1. stupně',
  invalidita_2: 'invalidita 2. stupně',
  invalidita_3: 'invalidita 3. stupně',
  ztpp: 'držitel průkazu ZTP/P',
}

export type Dite = { jmeno: string; datum_narozeni: string }
export type PredchoziZamestnani = { zamestnavatel: string; od: string; do: string }

export type DotaznikV1 = {
  identita: {
    jmeno: string
    prijmeni: string
    titul_pred: string
    titul_za: string
    rodne_cislo: string
    datum_narozeni: string
    pohlavi: Pohlavi | ''
    rodne_prijmeni: string
    drivejsi_prijmeni: string
    misto_narozeni_obec: string
    misto_narozeni_stat: string
    statni_prislusnost: string
    rodinny_stav: string
  }
  kontakt: { telefon: string }
  adresy: {
    trvala: ValidovanaAdresa | null
    /** Doručovací, jen když se liší od trvalé. */
    kontaktni: ValidovanaAdresa | null
    /** Bydliště v ČR — jen cizinec s trvalým pobytem v zahraničí. */
    v_cr: ValidovanaAdresa | null
  }
  deti: Dite[]
  vzdelani: {
    nejvyssi: string
    obor: string
    skola: string
    rok_ukonceni: string
    studuje: boolean
    studium_skola: string
    studium_rocnik: string
    studium_forma: string
  }
  mzdove: {
    zdravotni_pojistovna: string
    cislo_pojistence: string
    ucet: string
    iban: string
    bic: string
  }
  prohlaseni: {
    duchod: { ano: boolean | null; druh: string; platce: string; od: string }
    postizeni: { ano: boolean | null; stupen: string; od: string }
    srazky: { ano: boolean | null; popis: string }
    evidence_up: { ano: boolean | null; od: string; do: string }
    jina_vydelecna: { ano: boolean | null; popis: string }
    predchozi_zamestnani: PredchoziZamestnani[]
  }
  cizinec: {
    druh_pobytu: string
    doklad_cislo: string
    doklad_stat: string
    doklad_organ: string
  }
  potvrzeni: { pravdivost: boolean; gdpr: boolean }
}

export function prazdnyDotaznik(jmeno = '', prijmeni = ''): DotaznikV1 {
  return {
    identita: {
      jmeno, prijmeni, titul_pred: '', titul_za: '', rodne_cislo: '', datum_narozeni: '',
      pohlavi: '', rodne_prijmeni: '', drivejsi_prijmeni: '', misto_narozeni_obec: '',
      misto_narozeni_stat: 'CZ', statni_prislusnost: 'CZ', rodinny_stav: '',
    },
    kontakt: { telefon: '' },
    adresy: { trvala: null, kontaktni: null, v_cr: null },
    deti: [],
    vzdelani: {
      nejvyssi: '', obor: '', skola: '', rok_ukonceni: '', studuje: false,
      studium_skola: '', studium_rocnik: '', studium_forma: '',
    },
    mzdove: { zdravotni_pojistovna: '', cislo_pojistence: '', ucet: '', iban: '', bic: '' },
    prohlaseni: {
      duchod: { ano: null, druh: '', platce: '', od: '' },
      postizeni: { ano: null, stupen: '', od: '' },
      srazky: { ano: null, popis: '' },
      evidence_up: { ano: null, od: '', do: '' },
      jina_vydelecna: { ano: null, popis: '' },
      predchozi_zamestnani: [],
    },
    cizinec: { druh_pobytu: '', doklad_cislo: '', doklad_stat: '', doklad_organ: '' },
    potvrzeni: { pravdivost: false, gdpr: false },
  }
}

// ── Normalizace ─────────────────────────────────────────────────────────────
// Z libovolného JSON (DB, klient) udělá úplný DotaznikV1: chybějící pole doplní
// výchozími hodnotami, neznámá zahodí, texty ořízne na rozumnou délku.

type Obj = Record<string, unknown>
const MAX_TEXT = 300

function obj(v: unknown): Obj {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {}
}
function txt(v: unknown, max = MAX_TEXT): string {
  return typeof v === 'string' ? v.slice(0, max) : ''
}
function bool(v: unknown): boolean {
  return v === true
}
function anoNe(v: unknown): boolean | null {
  return v === true ? true : v === false ? false : null
}
function adresa(v: unknown): ValidovanaAdresa | null {
  const a = obj(v)
  const obec = txt(a.obec), cislo = txt(a.cislo), psc = txt(a.psc)
  if (!obec || !cislo || !psc) return null
  const ruian = typeof a.ruian_kod === 'string' && a.ruian_kod ? a.ruian_kod : null
  return {
    obec, cislo, psc,
    ulice: txt(a.ulice) || null,
    ruian_kod: ruian,
    validated_at: ruian ? txt(a.validated_at) || null : null,
    country: txt(a.country, 2).toUpperCase() || 'CZ',
  }
}
function seznam<T>(v: unknown, max: number, f: (o: Obj) => T): T[] {
  return Array.isArray(v) ? v.slice(0, max).map((x) => f(obj(x))) : []
}

export function normalizujDotaznik(vstup: unknown): DotaznikV1 {
  const d = obj(vstup)
  const p = prazdnyDotaznik()
  const i = obj(d.identita), k = obj(d.kontakt), a = obj(d.adresy), v = obj(d.vzdelani)
  const m = obj(d.mzdove), pr = obj(d.prohlaseni), c = obj(d.cizinec), po = obj(d.potvrzeni)
  const pohlavi = i.pohlavi === 'Z' || i.pohlavi === 'M' ? i.pohlavi : ''
  return {
    identita: {
      jmeno: txt(i.jmeno), prijmeni: txt(i.prijmeni), titul_pred: txt(i.titul_pred), titul_za: txt(i.titul_za),
      rodne_cislo: txt(i.rodne_cislo, 20), datum_narozeni: txt(i.datum_narozeni, 10), pohlavi,
      rodne_prijmeni: txt(i.rodne_prijmeni), drivejsi_prijmeni: txt(i.drivejsi_prijmeni),
      misto_narozeni_obec: txt(i.misto_narozeni_obec),
      misto_narozeni_stat: txt(i.misto_narozeni_stat, 2) || p.identita.misto_narozeni_stat,
      statni_prislusnost: txt(i.statni_prislusnost, 2) || p.identita.statni_prislusnost,
      rodinny_stav: txt(i.rodinny_stav, 20),
    },
    kontakt: { telefon: txt(k.telefon, 30) },
    adresy: { trvala: adresa(a.trvala), kontaktni: adresa(a.kontaktni), v_cr: adresa(a.v_cr) },
    deti: seznam(d.deti, 15, (o) => ({ jmeno: txt(o.jmeno), datum_narozeni: txt(o.datum_narozeni, 10) })),
    vzdelani: {
      nejvyssi: txt(v.nejvyssi, 20), obor: txt(v.obor), skola: txt(v.skola), rok_ukonceni: txt(v.rok_ukonceni, 4),
      studuje: bool(v.studuje), studium_skola: txt(v.studium_skola), studium_rocnik: txt(v.studium_rocnik, 20),
      studium_forma: txt(v.studium_forma, 30),
    },
    mzdove: {
      zdravotni_pojistovna: txt(m.zdravotni_pojistovna, 10), cislo_pojistence: txt(m.cislo_pojistence, 30),
      ucet: txt(m.ucet, 40), iban: txt(m.iban, 40), bic: txt(m.bic, 15),
    },
    prohlaseni: {
      duchod: { ano: anoNe(obj(pr.duchod).ano), druh: txt(obj(pr.duchod).druh, 20), platce: txt(obj(pr.duchod).platce), od: txt(obj(pr.duchod).od, 10) },
      postizeni: { ano: anoNe(obj(pr.postizeni).ano), stupen: txt(obj(pr.postizeni).stupen, 20), od: txt(obj(pr.postizeni).od, 10) },
      srazky: { ano: anoNe(obj(pr.srazky).ano), popis: txt(obj(pr.srazky).popis, 1000) },
      evidence_up: { ano: anoNe(obj(pr.evidence_up).ano), od: txt(obj(pr.evidence_up).od, 10), do: txt(obj(pr.evidence_up).do, 10) },
      jina_vydelecna: { ano: anoNe(obj(pr.jina_vydelecna).ano), popis: txt(obj(pr.jina_vydelecna).popis, 1000) },
      predchozi_zamestnani: seznam(pr.predchozi_zamestnani, 20, (o) => ({
        zamestnavatel: txt(o.zamestnavatel), od: txt(o.od, 10), do: txt(o.do, 10),
      })),
    },
    cizinec: {
      druh_pobytu: txt(c.druh_pobytu), doklad_cislo: txt(c.doklad_cislo, 40),
      doklad_stat: txt(c.doklad_stat, 2), doklad_organ: txt(c.doklad_organ),
    },
    potvrzeni: { pravdivost: bool(po.pravdivost), gdpr: bool(po.gdpr) },
  }
}

// ── Pomocné kontroly ────────────────────────────────────────────────────────

export function jeCizinec(d: DotaznikV1): boolean {
  return d.identita.statni_prislusnost !== 'CZ'
}

/** Potřebuje RČ? Občan ČR vždy; cizinec jen pokud ho už má přidělené (vyplní-li ho). */
export function vyzadujeRodneCislo(d: DotaznikV1): boolean {
  return !jeCizinec(d)
}

const RE_DATUM = /^\d{4}-\d{2}-\d{2}$/
const VAHY_PREDCISLI = [10, 5, 8, 4, 2, 1]
const VAHY_CISLA = [6, 3, 7, 9, 10, 5, 8, 4, 2, 1]

function modulo11(cislice: string, vahy: number[]): boolean {
  const s = cislice.padStart(vahy.length, '0')
  let sum = 0
  for (let i = 0; i < vahy.length; i++) sum += Number(s[i]) * vahy[i]
  return sum % 11 === 0
}

/** Český účet „předčíslí-číslo/banka" (předčíslí nepovinné), kontrola modulo 11. */
export function jePlatnyCeskyUcet(ucet: string): boolean {
  const m = ucet.replace(/\s/g, '').match(/^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/)
  if (!m) return false
  const [, predcisli, cislo] = m
  if (predcisli && !modulo11(predcisli, VAHY_PREDCISLI)) return false
  return modulo11(cislo, VAHY_CISLA) && Number(cislo) > 0
}

/** IBAN (mod 97). */
export function jePlatnyIban(iban: string): boolean {
  const s = iban.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false
  const prehozeny = s.slice(4) + s.slice(0, 4)
  let zbytek = 0
  for (const ch of prehozeny) {
    const n = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch
    for (const d of n) zbytek = (zbytek * 10 + Number(d)) % 97
  }
  return zbytek === 1
}

function jeTelefon(t: string): boolean {
  return /^\+?[\d\s]{9,16}$/.test(t.trim())
}

// ── Validace ────────────────────────────────────────────────────────────────

export type Sekce =
  | 'identita' | 'kontakt' | 'adresy' | 'deti' | 'vzdelani' | 'mzdove' | 'prohlaseni' | 'cizinec' | 'potvrzeni'

export const SEKCE_NAZEV: Record<Sekce, string> = {
  identita: 'Osobní údaje',
  kontakt: 'Kontakt',
  adresy: 'Adresy',
  deti: 'Děti',
  vzdelani: 'Vzdělání',
  mzdove: 'Údaje pro mzdy',
  prohlaseni: 'Prohlášení',
  cizinec: 'Údaje cizince',
  potvrzeni: 'Potvrzení',
}

export type ChybaPole = { sekce: Sekce; pole: string; zprava: string }

/**
 * naOdeslani = false → jen formáty vyplněných polí (rozpracované uložení);
 * true → i povinnost. Vrací prázdné pole, když je vše v pořádku.
 */
export function validujDotaznik(d: DotaznikV1, { naOdeslani }: { naOdeslani: boolean }): ChybaPole[] {
  const ch: ChybaPole[] = []
  const chyba = (sekce: Sekce, pole: string, zprava: string) => ch.push({ sekce, pole, zprava })
  const povinne = (sekce: Sekce, pole: string, hodnota: string, nazev: string) => {
    if (naOdeslani && !hodnota.trim()) chyba(sekce, pole, `Vyplňte ${nazev}.`)
  }
  const datum = (sekce: Sekce, pole: string, hodnota: string, nazev: string) => {
    if (hodnota && !RE_DATUM.test(hodnota)) chyba(sekce, pole, `${nazev}: neplatné datum.`)
  }

  const i = d.identita
  povinne('identita', 'jmeno', i.jmeno, 'jméno')
  povinne('identita', 'prijmeni', i.prijmeni, 'příjmení')
  povinne('identita', 'rodne_prijmeni', i.rodne_prijmeni, 'rodné příjmení')
  povinne('identita', 'datum_narozeni', i.datum_narozeni, 'datum narození')
  datum('identita', 'datum_narozeni', i.datum_narozeni, 'Datum narození')
  if (naOdeslani && !i.pohlavi) chyba('identita', 'pohlavi', 'Vyberte pohlaví.')
  povinne('identita', 'misto_narozeni_obec', i.misto_narozeni_obec, 'místo narození')
  povinne('identita', 'statni_prislusnost', i.statni_prislusnost, 'státní příslušnost')
  if (naOdeslani && !i.rodinny_stav) chyba('identita', 'rodinny_stav', 'Vyberte rodinný stav.')

  if (i.rodne_cislo.trim()) {
    const rc = zkontrolujRodneCislo(i.rodne_cislo)
    if (rc.stav === 'neplatne') chyba('identita', 'rodne_cislo', `Rodné číslo: ${rc.duvod}.`)
    else if (rc.datumZRc && i.datum_narozeni && rc.datumZRc !== i.datum_narozeni)
      chyba('identita', 'datum_narozeni', 'Datum narození nesedí s rodným číslem.')
  } else if (vyzadujeRodneCislo(d)) {
    povinne('identita', 'rodne_cislo', '', 'rodné číslo')
  }

  povinne('kontakt', 'telefon', d.kontakt.telefon, 'telefon')
  if (d.kontakt.telefon && !jeTelefon(d.kontakt.telefon)) chyba('kontakt', 'telefon', 'Telefon má neplatný tvar.')

  if (naOdeslani && !d.adresy.trvala) chyba('adresy', 'trvala', 'Vyplňte a ověřte trvalé bydliště.')
  if (naOdeslani && jeCizinec(d) && d.adresy.trvala && d.adresy.trvala.country !== 'CZ' && !d.adresy.v_cr)
    chyba('adresy', 'v_cr', 'Vyplňte adresu bydliště v ČR.')

  d.deti.forEach((x, n) => {
    if (naOdeslani && (!x.jmeno.trim() || !x.datum_narozeni)) chyba('deti', `deti.${n}`, `Dítě ${n + 1}: vyplňte jméno a datum narození.`)
    datum('deti', `deti.${n}`, x.datum_narozeni, `Dítě ${n + 1}`)
  })

  const v = d.vzdelani
  if (naOdeslani && !v.nejvyssi) chyba('vzdelani', 'nejvyssi', 'Vyberte nejvyšší dosažené vzdělání.')
  if (v.rok_ukonceni && !/^(19|20)\d{2}$/.test(v.rok_ukonceni)) chyba('vzdelani', 'rok_ukonceni', 'Rok ukončení: čtyři číslice.')
  if (naOdeslani && v.studuje && !v.studium_skola.trim()) chyba('vzdelani', 'studium_skola', 'Vyplňte školu, kterou studujete.')

  const m = d.mzdove
  if (naOdeslani && !m.zdravotni_pojistovna) chyba('mzdove', 'zdravotni_pojistovna', 'Vyberte zdravotní pojišťovnu.')
  if (naOdeslani && !m.ucet.trim() && !m.iban.trim()) chyba('mzdove', 'ucet', 'Vyplňte číslo účtu (nebo IBAN u zahraničního účtu).')
  if (m.ucet.trim() && !jePlatnyCeskyUcet(m.ucet)) chyba('mzdove', 'ucet', 'Číslo účtu nesedí (tvar předčíslí-číslo/kód banky).')
  if (m.iban.trim() && !jePlatnyIban(m.iban)) chyba('mzdove', 'iban', 'IBAN je neplatný.')
  if (naOdeslani && m.iban.trim() && !m.iban.replace(/\s/g, '').toUpperCase().startsWith('CZ') && !m.bic.trim())
    chyba('mzdove', 'bic', 'U zahraničního účtu vyplňte BIC/SWIFT.')

  const p = d.prohlaseni
  const anoNeOtazky: [keyof typeof p, string][] = [
    ['duchod', 'pobírám důchod'], ['postizeni', 'mám přiznané zdravotní postižení'], ['srazky', 'mám srážky ze mzdy'],
    ['evidence_up', 'evidence na úřadu práce'], ['jina_vydelecna', 'jiná výdělečná činnost'],
  ]
  for (const [klic, nazev] of anoNeOtazky) {
    const o = p[klic] as { ano: boolean | null }
    if (naOdeslani && o.ano === null) chyba('prohlaseni', klic, `Odpovězte ano, nebo ne: ${nazev}.`)
  }
  if (naOdeslani && p.duchod.ano && (!p.duchod.druh || !p.duchod.od)) chyba('prohlaseni', 'duchod', 'Důchod: vyplňte druh a od kdy.')
  datum('prohlaseni', 'duchod', p.duchod.od, 'Důchod od')
  if (naOdeslani && p.postizeni.ano && (!p.postizeni.stupen || !p.postizeni.od)) chyba('prohlaseni', 'postizeni', 'Zdravotní postižení: vyplňte stupeň a od kdy.')
  datum('prohlaseni', 'postizeni', p.postizeni.od, 'Postižení od')
  if (naOdeslani && p.srazky.ano && !p.srazky.popis.trim()) chyba('prohlaseni', 'srazky', 'Srážky: popište druh, oprávněného a platební údaje.')
  if (naOdeslani && p.evidence_up.ano && !p.evidence_up.od) chyba('prohlaseni', 'evidence_up', 'Evidence na ÚP: vyplňte od kdy.')
  datum('prohlaseni', 'evidence_up', p.evidence_up.od, 'Evidence na ÚP od')
  datum('prohlaseni', 'evidence_up', p.evidence_up.do, 'Evidence na ÚP do')
  if (naOdeslani && p.jina_vydelecna.ano && !p.jina_vydelecna.popis.trim()) chyba('prohlaseni', 'jina_vydelecna', 'Jiná výdělečná činnost: popište ji.')
  p.predchozi_zamestnani.forEach((x, n) => {
    if (naOdeslani && (!x.zamestnavatel.trim() || !x.od)) chyba('prohlaseni', `predchozi.${n}`, `Předchozí zaměstnání ${n + 1}: vyplňte zaměstnavatele a od kdy.`)
    datum('prohlaseni', `predchozi.${n}`, x.od, `Předchozí zaměstnání ${n + 1} od`)
    datum('prohlaseni', `predchozi.${n}`, x.do, `Předchozí zaměstnání ${n + 1} do`)
  })

  if (jeCizinec(d)) {
    povinne('cizinec', 'druh_pobytu', d.cizinec.druh_pobytu, 'druh povoleného pobytu')
    povinne('cizinec', 'doklad_cislo', d.cizinec.doklad_cislo, 'číslo cestovního dokladu')
    povinne('cizinec', 'doklad_stat', d.cizinec.doklad_stat, 'stát vydání dokladu')
  }

  if (naOdeslani && !d.potvrzeni.pravdivost) chyba('potvrzeni', 'pravdivost', 'Potvrďte pravdivost údajů.')
  if (naOdeslani && !d.potvrzeni.gdpr) chyba('potvrzeni', 'gdpr', 'Potvrďte, že jste se seznámili s informací o zpracování osobních údajů.')

  return ch
}

// ── Mapování na staff_osobni_udaje (T4) ─────────────────────────────────────

export type OsobniJadro = {
  birth_number: string | null
  titul_pred: string | null
  titul_za: string | null
  datum_narozeni: string | null
  pohlavi: Pohlavi | null
  rodne_prijmeni: string | null
  misto_narozeni: string | null
  statni_prislusnost: string | null
  telefon: string | null
  adresa_trvala: ValidovanaAdresa | null
  adresa_kontaktni: ValidovanaAdresa | null
  zdravotni_pojistovna: string | null
  cislo_uctu: string | null
}

const nebo = (s: string): string | null => (s.trim() ? s.trim() : null)

export function mapujNaJadro(d: DotaznikV1): OsobniJadro {
  const rc = zkontrolujRodneCislo(d.identita.rodne_cislo)
  const misto = [d.identita.misto_narozeni_obec.trim(), d.identita.misto_narozeni_stat !== 'CZ' ? d.identita.misto_narozeni_stat : '']
    .filter(Boolean).join(', ')
  const ucet = d.mzdove.ucet.trim() ? d.mzdove.ucet.replace(/\s/g, '') : d.mzdove.iban.replace(/\s/g, '').toUpperCase()
  return {
    birth_number: rc.stav === 'ok' ? rc.formatovane : null,
    titul_pred: nebo(d.identita.titul_pred),
    titul_za: nebo(d.identita.titul_za),
    datum_narozeni: nebo(d.identita.datum_narozeni),
    pohlavi: d.identita.pohlavi || null,
    rodne_prijmeni: nebo(d.identita.rodne_prijmeni),
    misto_narozeni: misto || null,
    statni_prislusnost: nebo(d.identita.statni_prislusnost),
    telefon: nebo(d.kontakt.telefon),
    adresa_trvala: d.adresy.trvala,
    adresa_kontaktni: d.adresy.kontaktni,
    zdravotni_pojistovna: nebo(d.mzdove.zdravotni_pojistovna),
    cislo_uctu: ucet || null,
  }
}

/** Zbytek dotazníku, který nemá vlastní sloupec (jde do staff_osobni_udaje.dotaznik). */
export function zbytekDotazniku(d: DotaznikV1) {
  return {
    identita: {
      jmeno: d.identita.jmeno, prijmeni: d.identita.prijmeni,
      drivejsi_prijmeni: d.identita.drivejsi_prijmeni, rodinny_stav: d.identita.rodinny_stav,
      misto_narozeni_stat: d.identita.misto_narozeni_stat,
    },
    adresy: { v_cr: d.adresy.v_cr },
    deti: d.deti,
    vzdelani: d.vzdelani,
    mzdove: { cislo_pojistence: d.mzdove.cislo_pojistence, iban: d.mzdove.iban, bic: d.mzdove.bic },
    prohlaseni: d.prohlaseni,
    cizinec: d.cizinec,
  }
}

/** Předvyplnění z rodného čísla (datum narození + pohlaví), když ještě nejsou. */
export function predvyplnZRc(d: DotaznikV1): DotaznikV1 {
  const rc = zkontrolujRodneCislo(d.identita.rodne_cislo)
  if (rc.stav !== 'ok' || !rc.rodc) return d
  const pohlavi: Pohlavi = Number(rc.rodc.slice(2, 4)) > 50 ? 'Z' : 'M'
  return {
    ...d,
    identita: {
      ...d.identita,
      datum_narozeni: d.identita.datum_narozeni || rc.datumZRc || '',
      pohlavi: d.identita.pohlavi || pohlavi,
    },
  }
}

/** Řádek staff_osobni_udaje, ze kterého se skládá dotazník zpět (Můj profil, PDF po schválení). */
export type OsobniUdajeRadek = {
  birth_number: string | null
  titul_pred: string | null
  titul_za: string | null
  datum_narozeni: string | null
  pohlavi: string | null
  rodne_prijmeni: string | null
  misto_narozeni: string | null
  statni_prislusnost: string | null
  telefon: string | null
  adresa_trvala: unknown
  adresa_kontaktni: unknown
  zdravotni_pojistovna: string | null
  cislo_uctu: string | null
  dotaznik: unknown
}

/**
 * Opak mapujNaJadro + zbytekDotazniku: dotazník z karty zaměstnance.
 * Jméno a příjmení vždy ze staff (mění je ředitel). Bez řádku (stávající
 * zaměstnanec před importem) → prázdný dotazník se jménem.
 */
export function slozDotaznik(r: OsobniUdajeRadek | null, jmeno: string, prijmeni: string): DotaznikV1 {
  if (!r) return { ...prazdnyDotaznik(jmeno, prijmeni), potvrzeni: { pravdivost: true, gdpr: true } }
  const z = normalizujDotaznik(r.dotaznik)
  const stat = z.identita.misto_narozeni_stat
  const misto = r.misto_narozeni ?? ''
  const obec = stat !== 'CZ' && misto.endsWith(`, ${stat}`) ? misto.slice(0, -(stat.length + 2)) : misto
  const ucet = r.cislo_uctu ?? ''
  const jeIban = !!z.mzdove.iban && ucet === z.mzdove.iban.replace(/\s/g, '').toUpperCase()
  return normalizujDotaznik({
    ...z,
    identita: {
      ...z.identita,
      jmeno, prijmeni,
      titul_pred: r.titul_pred ?? '', titul_za: r.titul_za ?? '',
      rodne_cislo: r.birth_number ?? '', datum_narozeni: r.datum_narozeni ?? '', pohlavi: r.pohlavi ?? '',
      rodne_prijmeni: r.rodne_prijmeni ?? '', misto_narozeni_obec: obec,
      statni_prislusnost: r.statni_prislusnost ?? z.identita.statni_prislusnost,
    },
    kontakt: { telefon: r.telefon ?? '' },
    adresy: { trvala: r.adresa_trvala, kontaktni: r.adresa_kontaktni, v_cr: z.adresy.v_cr },
    mzdove: { ...z.mzdove, zdravotni_pojistovna: r.zdravotni_pojistovna ?? '', ucet: jeIban ? '' : ucet },
    potvrzeni: { pravdivost: true, gdpr: true },
  })
}

/** Lidské názvy polí z logu změn (staff_osobni_udaje_zmeny / RPC osobni_udaje_uloz). Bez hodnot. */
export const POLE_OSOBNICH_UDAJU: Record<string, string> = {
  nove: 'první vyplnění',
  birth_number: 'rodné číslo',
  titul_pred: 'titul', titul_za: 'titul',
  datum_narozeni: 'datum narození',
  pohlavi: 'pohlaví',
  rodne_prijmeni: 'rodné příjmení',
  misto_narozeni: 'místo narození',
  statni_prislusnost: 'státní příslušnost',
  telefon: 'telefon',
  adresa_trvala: 'trvalé bydliště',
  adresa_kontaktni: 'doručovací adresa',
  zdravotni_pojistovna: 'zdravotní pojišťovna',
  cislo_uctu: 'číslo účtu',
  dotaznik_verze: 'verze dotazníku',
  'dotaznik.identita': 'osobní údaje',
  'dotaznik.adresy': 'bydliště v ČR',
  'dotaznik.deti': 'děti',
  'dotaznik.vzdelani': 'vzdělání',
  'dotaznik.mzdove': 'údaje pro mzdy',
  'dotaznik.prohlaseni': 'prohlášení',
  'dotaznik.cizinec': 'údaje cizince',
}

/** „telefon, číslo účtu" — unikátní názvy změněných polí. */
export function popisZmen(klice: string[]): string {
  return [...new Set(klice.map((k) => POLE_OSOBNICH_UDAJU[k] ?? k))].join(', ')
}
