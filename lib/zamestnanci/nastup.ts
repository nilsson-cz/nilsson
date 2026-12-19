// lib/zamestnanci/nastup.ts
// Modul Zaměstnanci F1 — sdílené typy, popisky a překlad chyb RPC nastup_*
// (migrace 207/208, TRD-zamestnanci-F1-2026-12-19). Bez server-only: čte i klient.

export const STAVY_NASTUPU = ['pozvan', 'rozpracovan', 'odeslan', 'vracen', 'schvalen', 'zrusen'] as const
export type StavNastupu = (typeof STAVY_NASTUPU)[number]

export const STAV_NASTUPU_LABEL: Record<StavNastupu, string> = {
  pozvan: 'Pozván',
  rozpracovan: 'Vyplňuje dotazník',
  odeslan: 'Dotazník odeslán',
  vracen: 'Vráceno k opravě',
  schvalen: 'Schváleno',
  zrusen: 'Zrušeno',
}

/** Tailwind třídy štítku stavu (dashboard, gray paleta). */
export const STAV_NASTUPU_BARVA: Record<StavNastupu, string> = {
  pozvan: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  rozpracovan: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  odeslan: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  vracen: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  schvalen: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  zrusen: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
}

export function jeStavNastupu(v: string): v is StavNastupu {
  return (STAVY_NASTUPU as readonly string[]).includes(v)
}

/** Aktivní = ještě nekončí (ani schválením, ani zrušením). */
export function jeAktivniNastup(stav: string): boolean {
  return stav !== 'schvalen' && stav !== 'zrusen'
}

/** Platnost pozvánky ve dnech (TRD T2). Výchozí hodnota sloupce je v migraci 207. */
export const POZVANKA_PLATNOST_DNI = 14

export function platnostPozvankyOd(od: Date = new Date()): string {
  return new Date(od.getTime() + POZVANKA_PLATNOST_DNI * 24 * 3600 * 1000).toISOString()
}

const CHYBY: Record<string, string> = {
  NASTUP_NEPRIHLASEN: 'Nejste přihlášeni.',
  NASTUP_NENALEZEN: 'Pozvánka neexistuje nebo k ní nemáte přístup.',
  NASTUP_JINY_EMAIL: 'Jste přihlášeni jiným e-mailem, než na který přišla pozvánka. Odhlaste se a přihlaste adresou z pozvánky.',
  NASTUP_JINY_UCET: 'Tuto pozvánku už otevřel jiný účet. Obraťte se na ředitele školy.',
  NASTUP_UZAVREN: 'Tento nástup je už uzavřený (schválený nebo zrušený).',
  NASTUP_VYPRSELA: 'Platnost pozvánky vypršela. Požádejte ředitele školy o nové zaslání.',
  NASTUP_NELZE_UPRAVIT: 'Dotazník už je odeslaný a nejde upravit.',
  NASTUP_NELZE_ODESLAT: 'Dotazník teď nejde odeslat.',
  NASTUP_NEPLATNA_DATA: 'Neplatná data dotazníku.',
  NASTUP_DATA_PRILIS_VELKA: 'Dotazník je příliš velký.',
  NASTUP_JEN_REDITEL: 'Tuto akci smí provést jen ředitel.',
  NASTUP_CHYBI_DUVOD: 'Vyplňte důvod.',
  NASTUP_NELZE_VRATIT: 'Vrátit k opravě jde jen odeslaný dotazník.',
  NASTUP_NELZE_ZRUSIT: 'Schválený nebo už zrušený nástup nejde zrušit.',
  NASTUP_NELZE_SCHVALIT: 'Schválit jde jen odeslaný dotazník.',
  NASTUP_CHYBI_DATUM_NASTUPU: 'Vyplňte datum nástupu.',
  NASTUP_NEPLATNY_DISCORD: 'Discord ID musí být číslo (15–22 číslic), ne jméno.',
  NASTUP_UCET_JE_ZAMESTNANEC: 'Účet, kterým se zaměstnanec přihlásil, už patří jinému zaměstnanci.',
  NASTUP_ZAMESTNANEC_EXISTUJE: 'Zaměstnanec s tímto e-mailem už v IS je a pracuje.',
  NASTUP_TRIDA_NENALEZENA: 'Vybraná třída neexistuje.',
  NASTUP_NENI_ZAMESTNANEC: 'Osobní údaje může upravit jen aktivní zaměstnanec.',
}

/** Chyba z RPC nastup_* → česká věta. Kód je na začátku `message`. */
export function chybaNastupu(message: string | null | undefined): string {
  const kod = (message ?? '').match(/NASTUP_[A-Z_]+/)?.[0]
  return (kod && CHYBY[kod]) || 'Něco se nepovedlo. Zkuste to prosím znovu.'
}

export function normalizujEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function jeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
