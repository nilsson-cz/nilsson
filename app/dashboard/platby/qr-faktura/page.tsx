// app/dashboard/platby/qr-faktura/page.tsx
// Testovací stránka: QR platba z nahrané faktury (PDF/A).

import FakturaQr from './FakturaQr'

export default function QrFakturaPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">QR platba z faktury</h1>
      <p className="text-sm text-stone-500">
        Nahraj fakturu v PDF. Pokud obsahuje ISDOC přílohu (PDF/A-3), údaje se převezmou přesně;
        jinak se odhadnou z textu. QR se zobrazí až po tvém potvrzení, že údaje odpovídají faktuře. PDF se nikam neukládá.
      </p>
      <FakturaQr />
    </div>
  )
}
