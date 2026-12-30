// lib/enrollment/druhy-zastupce.ts
// Druhý zákonný zástupce v žádosti: buď mu odešla pozvánka, nebo žadatel
// prohlásí, proč ho pozvat nelze. Hodnoty zrcadlí CHECK z migrace 212.
//
// Pozor: zákaz styku (§ 891 OZ) ani svěření do péče rodičovskou odpovědnost
// neodnímá — proto mezi důvody není.

export const DRUHY_ZASTUPCE_DUVODY = [
  { value: 'nezije', label: 'Druhý rodič nežije' },
  { value: 'neznamy', label: 'Druhý rodič není znám (není zapsán v rodném listě)' },
  {
    value: 'soud',
    label: 'Soud druhého rodiče zbavil rodičovské odpovědnosti nebo její výkon pozastavil či omezil',
    poznamka:
      'Zákaz nebo omezení styku s dítětem ani svěření dítěte do vaší péče nestačí — druhý rodič ' +
      'i tak spolurozhoduje o vzdělávání dítěte. Škola vás může požádat o doložení rozhodnutí soudu.',
  },
  {
    value: 'nezpusobily',
    label: 'Druhý rodič je nezletilý nebo má omezenou svéprávnost',
    poznamka: 'Výkon jeho rodičovské odpovědnosti je pozastaven ze zákona. Škola vás může požádat o doložení.',
  },
  {
    value: 'porucnik',
    label: 'Žádost podávám jako poručník nebo jiná osoba určená soudem místo rodičů',
    poznamka: 'Škola vás může požádat o doložení rozhodnutí soudu.',
  },
  {
    value: 'nelze_kontaktovat',
    label: 'Druhého rodiče nemohu kontaktovat (není na něj spojení nebo nemá e-mail)',
    poznamka: 'Žádost můžete odeslat, škola se vám ozve a domluví se s vámi na dalším postupu.',
  },
] as const satisfies readonly { value: string; label: string; poznamka?: string }[]

export type DruhyZastupceDuvod = (typeof DRUHY_ZASTUPCE_DUVODY)[number]['value']

export function jeDruhyZastupceDuvod(v: unknown): v is DruhyZastupceDuvod {
  return DRUHY_ZASTUPCE_DUVODY.some((d) => d.value === v)
}

export function druhyZastupceDuvodLabel(v: string | null | undefined): string | null {
  return DRUHY_ZASTUPCE_DUVODY.find((d) => d.value === v)?.label ?? null
}

/** Pozvánka prokazatelně odešla (nebo se na ni zástupce už přihlásil). */
export function pozvankaOdesla(g: { stav: string; pozvanka_odeslana_at: string | null }): boolean {
  return g.stav !== 'pozvan' || !!g.pozvanka_odeslana_at
}

export const DRUHY_ZASTUPCE_CHYBI =
  'Pošlete pozvánku druhému zákonnému zástupci, nebo uveďte, proč ho pozvat nelze (krok Druhý zástupce).'
