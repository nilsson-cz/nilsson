// Pravidla schránky důvěry (PRD §8). Statická stránka; text k doladění s metodikem prevence.

export default function PravidlaPage() {
  return (
    <article className="portal-card space-y-4 px-5 py-6 leading-relaxed">
      <h1 className="text-2xl font-semibold">Jak schránka funguje</h1>

      <section className="space-y-1">
        <h2 className="font-semibold">Kdo zprávu čte</h2>
        <p className="text-(--portal-text-muted)">
          Ten, koho si vybereš, a ještě jeden člověk — obvykle metodik prevence. Před odesláním přesně uvidíš jejich
          jména. Kdo je na seznamu „nesmí číst“, se o tvé zprávě nedozví. Kdyby bylo potřeba přizvat dalšího
          dospělého (třeba vedení školy), napíšeme ti to do konverzace.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Důvěrné, ale ne tajné</h2>
        <p className="text-(--portal-text-muted)">
          Když z tvé zprávy pochopíme, že ti někdo ubližuje nebo že jsi v nebezpečí, škola musí jednat — někdy
          i s dalšími dospělými (například sociálním odborem nebo policií). Tak to ukládá zákon. Vždycky ti řekneme,
          co se děje a proč.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Jméno a kód</h2>
        <p className="text-(--portal-text-muted)">
          Jméno psát nemusíš. Po odeslání dostaneš kód — s ním si přečteš odpověď. Kdo kód zná, přečte si
          konverzaci, proto ho nikomu neukazuj. Ztracený kód nejde obnovit, ale můžeš kdykoli napsat novou zprávu.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Co o tobě víme</h2>
        <p className="text-(--portal-text-muted)">
          Neukládáme tvoje jméno, e-mail ani IP adresu. Text zprávy je uložený šifrovaně. Technický provoz webu
          (hosting) si ale krátce vede vlastní záznamy o připojení, proto neříkáme „100% anonymní“, ale „nemusíš
          uvádět jméno“. Ověření „nejsi robot“ zajišťuje služba Cloudflare. Přístup k databázi má z technických
          důvodů správce informačního systému školy; text zpráv ale bez šifrovacího klíče přečíst nejde.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Jak dlouho zprávy držíme</h2>
        <p className="text-(--portal-text-muted)">
          Uzavřenou konverzaci smažeme po 12 měsících. Zůstane jen anonymní záznam pro statistiku (kolik zpráv
          přišlo a jak rychle jsme odpověděli).
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Co zveřejňujeme</h2>
        <p className="text-(--portal-text-muted)">
          Každý měsíc zveřejníme <a href="/duvera/zpravy" className="underline">krátkou zprávu</a>: kolik zpráv přišlo,
          čeho se týkaly a kolik se jich vyřešilo. Jen čísla — nikdy obsah ani to, kdo psal. Kdo zprávy čte, podepsal
          závazek mlčenlivosti.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Za zprávu ti nic nehrozí</h2>
        <p className="text-(--portal-text-muted)">
          Nikoho za to, co napíše, nepotrestáme. Zprávy, které obsahují jen urážky nebo nemají smysl, ale vyřadíme —
          dáme ti to vědět a můžeš napsat znovu.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="font-semibold">Kdy odpovídáme</h2>
        <p className="text-(--portal-text-muted)">
          Ve školní dny, obvykle do 2 dnů. Schránka není linka pro akutní pomoc. Když potřebuješ pomoc hned, volej
          Linku bezpečí 116 111 (zdarma, nonstop), záchranku 155 nebo policii 158.
        </p>
      </section>
    </article>
  )
}
