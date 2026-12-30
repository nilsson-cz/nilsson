// lib/enrollment/rok-zapisu.ts
// Rok zápisu = kalendářní rok 1. září, kdy dítě nastupuje do 1. ročníku.
// Jediné místo výpočtu — přihláška rodiče i ředitelský přehled.
//
// Počítá se z data založení žádosti, NE z enrollment_settings.okno_od: okno
// může začínat už na podzim (např. 10. 9. 2026 pro nástup 1. 9. 2027) a jeho
// holý kalendářní rok pak posouval posouzení věku o rok zpět.
// Konvence: září a později = nástup v příštím kalendářním roce.
export function odvodRokZapisuZDatumu(datum: string | Date): number {
  const d = typeof datum === 'string' ? new Date(datum) : datum
  return d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear()
}
