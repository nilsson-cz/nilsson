import { KonverzacePisatele } from './KonverzacePisatele'

// Návrat pisatele s kódem (PRD §5.1). Kód drží jen stránka v paměti —
// po obnovení stránky se zadává znovu (TRD T3).

export default function OdpovedPage() {
  return (
    <>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Přečíst odpověď</h1>
        <p className="text-(--portal-text-muted)">Zadej kód, který jsi dostal(a) po odeslání zprávy.</p>
      </header>
      <KonverzacePisatele />
    </>
  )
}
