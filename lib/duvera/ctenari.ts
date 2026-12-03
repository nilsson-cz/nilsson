// lib/duvera/ctenari.ts
// Výběr čtenářů podnětu (PRD D2–D5, TRD §6). Čistá funkce, bez DB.
//
//   1. Pisatel si vybral, komu se svěří (nebo „nevím" = null → metodik).
//   2. Princip dvou čtenářů: přidá se metodik, jinak náhradník (D4).
//   3. Pojistka: když vyloučení odstraní výchozí čtenáře, nastoupí náhradník (D5).
//   4. Vyloučení má přednost před vším. Vyloučený nikdy není čtenářem.
//
// Vstupní seznamy už mají obsahovat jen AKTIVNÍ zaměstnance (řeší volající).

export type RoleCtenare = 'vybrany' | 'druhy' | 'nahradnik'

export interface VstupCtenaru {
  /** Koho si pisatel vybral; null = „nevím / je mi to jedno". */
  vybrany: string | null
  /** Koho pisatel vyloučil. */
  vylouceni: readonly string[]
  /** Aktivní metodici prevence ve stabilním pořadí. */
  metodici: readonly string[]
  /** Náhradníci v pořadí z nastavení (duvera_nastaveni.nahradnici). */
  nahradnici: readonly string[]
  /** Max. počet vyloučených (duvera_nastaveni.max_vyloucenych). */
  maxVyloucenych: number
}

export type VysledekCtenaru =
  | {
      ok: true
      ctenari: { staffId: string; role: RoleCtenare }[]
      vylouceni: string[]
    }
  | { ok: false; chyba: 'vybrany_vyloucen' | 'prilis_vyloucenych' | 'zadny_ctenar' }

export function vyberCtenare(v: VstupCtenaru): VysledekCtenaru {
  const vylouceni = [...new Set(v.vylouceni)]
  if (vylouceni.length > v.maxVyloucenych) return { ok: false, chyba: 'prilis_vyloucenych' }
  if (v.vybrany && vylouceni.includes(v.vybrany)) return { ok: false, chyba: 'vybrany_vyloucen' }

  const smi = (id: string) => !vylouceni.includes(id)
  const metodici = v.metodici.filter(smi)
  const nahradnici = v.nahradnici.filter(smi)

  // První čtenář: vybraný → metodik → náhradník.
  let prvni: { staffId: string; role: RoleCtenare } | null = null
  if (v.vybrany) prvni = { staffId: v.vybrany, role: 'vybrany' }
  else if (metodici[0]) prvni = { staffId: metodici[0], role: 'vybrany' }
  else if (nahradnici[0]) prvni = { staffId: nahradnici[0], role: 'nahradnik' }
  if (!prvni) return { ok: false, chyba: 'zadny_ctenar' }

  // Druhý čtenář: metodik ≠ první → náhradník ≠ první. Když není, zůstane jeden.
  const ctenari = [prvni]
  const druhyMetodik = metodici.find(id => id !== prvni.staffId)
  const druhyNahradnik = nahradnici.find(id => id !== prvni.staffId)
  if (druhyMetodik) ctenari.push({ staffId: druhyMetodik, role: 'druhy' })
  else if (druhyNahradnik) ctenari.push({ staffId: druhyNahradnik, role: 'nahradnik' })

  return { ok: true, ctenari, vylouceni }
}

/**
 * Další čtenář pro eskalaci lhůty (TRD §9.3): první metodik, jinak náhradník,
 * který ještě není čtenářem ani vyloučen. null = není koho přidat.
 */
export function dalsiCtenar(o: {
  stavajici: readonly string[]
  vylouceni: readonly string[]
  metodici: readonly string[]
  nahradnici: readonly string[]
}): string | null {
  const obsazeno = new Set([...o.stavajici, ...o.vylouceni])
  return [...o.metodici, ...o.nahradnici].find(id => !obsazeno.has(id)) ?? null
}
