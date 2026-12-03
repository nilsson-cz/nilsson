import 'server-only'

// lib/duvera/zavazek.ts
// Závazek mlčenlivosti čtenáře schránky důvěry (metodika „Nevypusť duši",
// příloha 3; migrace 191). Čtenář ho potvrdí při prvním vstupu do schránky.
// Změna textu = zvýšit ZAVAZEK_VERZE → všichni potvrdí znovu.

import type { Admin } from './data'

export const ZAVAZEK_VERZE = 1

export const ZAVAZEK_BODY = [
  'Obsah zpráv ze schránky důvěry, jména pisatelů (pokud je uvedou) a vše, co se při řešení podnětů dozvím, zachovám v tajnosti. Platí to i po skončení mé role nebo pracovního poměru.',
  'Informace použiju jen k řešení podnětu a předám je jen osobám, které se na řešení podílejí. Přes Discord, e-mail ani jinak mimo schránku obsah zpráv nesdílím.',
  'Nebudu zjišťovat, kdo zprávu napsal, pokud to pisatel sám neuvede.',
  'Mlčenlivost mohu porušit jen tehdy, když jde o bezprostřední ohrožení zdraví nebo života, nebo když to ukládá zákon (např. ohlášení OSPOD či Policii ČR). Pisateli to vždy oznámím.',
  'Respektuji, koho pisatel ze čtení zprávy vyloučil, a takovou osobu do řešení nezapojím ani ji o podnětu neinformuji.',
  'Pisatele za obsah zprávy nesankcionuji a nedopustím, aby byl kvůli ní znevýhodněn.',
]

export async function maZavazek(admin: Admin, staffId: string): Promise<boolean> {
  const { data } = await admin
    .from('duvera_zavazek')
    .select('staff_id')
    .eq('staff_id', staffId)
    .eq('verze', ZAVAZEK_VERZE)
    .maybeSingle()
  return Boolean(data)
}

/** { staff_id: potvrzeno_at } pro aktuální verzi. */
export async function potvrzeniZavazku(admin: Admin, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const { data } = await admin
    .from('duvera_zavazek')
    .select('staff_id, potvrzeno_at')
    .eq('verze', ZAVAZEK_VERZE)
    .in('staff_id', ids)
  return new Map((data ?? []).map((z) => [z.staff_id, z.potvrzeno_at]))
}
