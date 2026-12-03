// Schránka bez šifrovacího klíče nebo pepperu nesmí nic přijmout (fail-closed).

export function MimoProvoz() {
  return (
    <div className="portal-card space-y-3 px-5 py-6">
      <h1 className="text-xl font-semibold">Schránka je teď dočasně mimo provoz</h1>
      <p className="text-(--portal-text-muted)">
        Můžeš lístek hodit do schránky důvěry na chodbě, nebo se obrátit na kohokoli z dospělých ve škole.
      </p>
      <p className="text-(--portal-text-muted)">
        Potřebuješ pomoc hned? Zavolej <strong>Linku bezpečí 116 111</strong> (zdarma, nonstop).
      </p>
    </div>
  )
}
