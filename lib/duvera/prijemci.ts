// lib/duvera/prijemci.ts
// Kdo smí dostat upozornění ze schránky důvěry: čtenáři mínus vyloučení.
// Čistá funkce (bez server-only), aby šla testovat. Filtr se záměrně dělá
// znovu i tady, i když vyloučený čtenářem být nemůže (defense in depth).

export function prijemciUpozorneni(
  ctenari: readonly { staff_id: string; role: string }[],
  jenTyto?: readonly string[],
): string[] {
  const vylouceni = new Set(ctenari.filter((c) => c.role === 'vyloucen').map((c) => c.staff_id))
  const ids = [...new Set(ctenari.filter((c) => c.role !== 'vyloucen').map((c) => c.staff_id))]
    .filter((id) => !vylouceni.has(id))
  return jenTyto ? ids.filter((id) => jenTyto.includes(id)) : ids
}
