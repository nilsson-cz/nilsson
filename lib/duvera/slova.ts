// lib/duvera/slova.ts
// Slova pro kód pisatele schránky důvěry: <přídavné jméno>-<zvíře>-<číslo>.
//
// Pravidla výběru (TRD §3):
//   - jen slova, která zná a umí napsat dítě od 3. třídy,
//   - přídavná jména neutrální nebo vlídná (žádné smutný, zlý, hloupý, tlustý…),
//     a žádná, která by s některým zvířetem zněla dvojsmyslně (horký, sladký, mokrý…),
//   - žádná zvířata, která se v češtině používají jako nadávka (prase, kráva,
//     husa, opice, osel, krysa…) nebo jsou slangově dvojsmyslná (pták, bobr…),
//   - jednoslovná, po odstranění diakritiky navzájem různá (hlídá kod.test.ts).
//
// Přídavná jména jsou v mužském rodě: tvrdá (-ý) se skloňují na -á / -é,
// měkká (-í) jsou ve všech rodech stejná.

export type Rod = 'm' | 'f' | 'n'

export const PRIDAVNA_JMENA: readonly string[] = [
  // barvy a odstíny
  'modrý', 'zelený', 'žlutý', 'červený', 'oranžový', 'fialový', 'růžový', 'hnědý',
  'šedý', 'stříbrný', 'zlatý', 'bronzový', 'tyrkysový', 'blankytný', 'smaragdový',
  'rubínový', 'jantarový', 'perleťový', 'duhový', 'pestrý', 'zlatavý', 'korálový',
  'krystalový', 'diamantový',
  // vzory a materiály
  'pruhovaný', 'puntíkatý', 'kostkovaný', 'dřevěný', 'papírový', 'skleněný',
  'hedvábný', 'sametový', 'vlněný', 'plyšový', 'bambusový',
  // chutě a vůně
  'mátový', 'citronový', 'malinový', 'borůvkový', 'jahodový', 'medový',
  'čokoládový', 'karamelový', 'vanilkový', 'skořicový', 'perníkový', 'ořechový',
  'kokosový', 'banánový', 'jablečný', 'hruškový', 'švestkový', 'třešňový',
  'meruňkový', 'broskvový', 'kaštanový', 'makový', 'bylinkový', 'cukrový',
  // příroda, místa, čas
  'hvězdný', 'měsíční', 'sluneční', 'jarní', 'letní', 'podzimní', 'zimní',
  'ranní', 'večerní', 'polední', 'lesní', 'luční', 'horský', 'říční', 'mořský',
  'polní', 'zahradní', 'ostrovní', 'skalní', 'písečný', 'sněžný', 'sněhový',
  'mlžný', 'větrný', 'ledový', 'oblačný', 'nebeský', 'vesmírný', 'polární',
  'tropický', 'jižní', 'severní', 'východní', 'západní', 'květinový',
  // povaha a nálada
  'veselý', 'statečný', 'moudrý', 'chytrý', 'rychlý', 'hbitý', 'mrštný',
  'pozorný', 'tichý', 'klidný', 'laskavý', 'vlídný', 'přátelský', 'hravý',
  'zvídavý', 'odvážný', 'šikovný', 'bystrý', 'něžný', 'jemný', 'usměvavý',
  'spokojený', 'milý', 'slavný', 'vzácný', 'tajemný', 'kouzelný', 'pohádkový',
  'šťastný', 'radostný', 'zpěvavý', 'čilý', 'svižný', 'pilný', 'poctivý',
  'věrný', 'ochotný', 'pečlivý', 'trpělivý', 'vtipný', 'rozverný', 'hrdý',
  'šibalský', 'dobrodružný', 'zasněný', 'snivý', 'ospalý', 'mlsný',
  // vzhled a pohyb
  'hebký', 'chlupatý', 'načechraný', 'kudrnatý', 'huňatý', 'malý', 'drobný',
  'maličký', 'velký', 'kulatý', 'lehký', 'třpytivý', 'zářivý', 'svítivý',
  'jiskrný', 'tančící', 'plovoucí', 'létající', 'běžící', 'skákající',
]

export const ZVIRATA: readonly { slovo: string; rod: Rod }[] = [
  // savci — les a pole
  { slovo: 'ježek', rod: 'm' }, { slovo: 'zajíc', rod: 'm' }, { slovo: 'králík', rod: 'm' },
  { slovo: 'jezevec', rod: 'm' }, { slovo: 'liška', rod: 'f' }, { slovo: 'vlk', rod: 'm' },
  { slovo: 'medvěd', rod: 'm' }, { slovo: 'rys', rod: 'm' }, { slovo: 'jelen', rod: 'm' },
  { slovo: 'srnec', rod: 'm' }, { slovo: 'daněk', rod: 'm' }, { slovo: 'los', rod: 'm' },
  { slovo: 'veverka', rod: 'f' }, { slovo: 'plch', rod: 'm' }, { slovo: 'sysel', rod: 'm' },
  { slovo: 'svišť', rod: 'm' }, { slovo: 'kuna', rod: 'f' }, { slovo: 'lasička', rod: 'f' },
  { slovo: 'hranostaj', rod: 'm' }, { slovo: 'netopýr', rod: 'm' }, { slovo: 'krtek', rod: 'm' },
  { slovo: 'rejsek', rod: 'm' }, { slovo: 'myška', rod: 'f' }, { slovo: 'hraboš', rod: 'm' },
  { slovo: 'vydra', rod: 'f' }, { slovo: 'muflon', rod: 'm' }, { slovo: 'kamzík', rod: 'm' },
  { slovo: 'kozorožec', rod: 'm' }, { slovo: 'zajíček', rod: 'm' },
  // savci — svět
  { slovo: 'sob', rod: 'm' }, { slovo: 'bizon', rod: 'm' }, { slovo: 'buvol', rod: 'm' },
  { slovo: 'velbloud', rod: 'm' }, { slovo: 'lev', rod: 'm' }, { slovo: 'tygr', rod: 'm' },
  { slovo: 'leopard', rod: 'm' }, { slovo: 'gepard', rod: 'm' }, { slovo: 'jaguár', rod: 'm' },
  { slovo: 'puma', rod: 'f' }, { slovo: 'panter', rod: 'm' }, { slovo: 'zebra', rod: 'f' },
  { slovo: 'žirafa', rod: 'f' }, { slovo: 'slon', rod: 'm' }, { slovo: 'nosorožec', rod: 'm' },
  { slovo: 'klokan', rod: 'm' }, { slovo: 'koala', rod: 'f' }, { slovo: 'panda', rod: 'f' },
  { slovo: 'lemur', rod: 'm' }, { slovo: 'surikata', rod: 'f' }, { slovo: 'mýval', rod: 'm' },
  { slovo: 'lama', rod: 'f' }, { slovo: 'alpaka', rod: 'f' }, { slovo: 'pásovec', rod: 'm' },
  { slovo: 'mravenečník', rod: 'm' }, { slovo: 'vombat', rod: 'm' }, { slovo: 'tapír', rod: 'm' },
  { slovo: 'antilopa', rod: 'f' }, { slovo: 'gazela', rod: 'f' }, { slovo: 'impala', rod: 'f' },
  { slovo: 'pakůň', rod: 'm' }, { slovo: 'kojot', rod: 'm' }, { slovo: 'fenek', rod: 'm' },
  { slovo: 'tučňák', rod: 'm' }, { slovo: 'tuleň', rod: 'm' }, { slovo: 'lachtan', rod: 'm' },
  { slovo: 'mrož', rod: 'm' }, { slovo: 'delfín', rod: 'm' },
  // domácí a mláďata
  { slovo: 'křeček', rod: 'm' }, { slovo: 'morče', rod: 'n' }, { slovo: 'činčila', rod: 'f' },
  { slovo: 'fretka', rod: 'f' }, { slovo: 'pes', rod: 'm' }, { slovo: 'kocour', rod: 'm' },
  { slovo: 'kočka', rod: 'f' }, { slovo: 'kůň', rod: 'm' }, { slovo: 'poník', rod: 'm' },
  { slovo: 'koník', rod: 'm' }, { slovo: 'jehně', rod: 'n' }, { slovo: 'kůzle', rod: 'n' },
  { slovo: 'hříbě', rod: 'n' }, { slovo: 'kotě', rod: 'n' }, { slovo: 'štěně', rod: 'n' },
  { slovo: 'kuře', rod: 'n' }, { slovo: 'káče', rod: 'n' }, { slovo: 'lvíče', rod: 'n' },
  { slovo: 'medvídě', rod: 'n' }, { slovo: 'vlče', rod: 'n' }, { slovo: 'slůně', rod: 'n' },
  // ptáci
  { slovo: 'orel', rod: 'm' }, { slovo: 'sokol', rod: 'm' }, { slovo: 'jestřáb', rod: 'm' },
  { slovo: 'káně', rod: 'n' }, { slovo: 'sova', rod: 'f' }, { slovo: 'výr', rod: 'm' },
  { slovo: 'puštík', rod: 'm' }, { slovo: 'kalous', rod: 'm' }, { slovo: 'čáp', rod: 'm' },
  { slovo: 'volavka', rod: 'f' }, { slovo: 'labuť', rod: 'f' }, { slovo: 'plameňák', rod: 'm' },
  { slovo: 'pelikán', rod: 'm' }, { slovo: 'papoušek', rod: 'm' }, { slovo: 'tukan', rod: 'm' },
  { slovo: 'kolibřík', rod: 'm' }, { slovo: 'páv', rod: 'm' }, { slovo: 'bažant', rod: 'm' },
  { slovo: 'koroptev', rod: 'f' }, { slovo: 'holub', rod: 'm' }, { slovo: 'hrdlička', rod: 'f' },
  { slovo: 'kos', rod: 'm' }, { slovo: 'drozd', rod: 'm' }, { slovo: 'slavík', rod: 'm' },
  { slovo: 'skřivan', rod: 'm' }, { slovo: 'sýkorka', rod: 'f' }, { slovo: 'vrabec', rod: 'm' },
  { slovo: 'stehlík', rod: 'm' }, { slovo: 'čížek', rod: 'm' }, { slovo: 'pěnkava', rod: 'f' },
  { slovo: 'strnad', rod: 'm' }, { slovo: 'brhlík', rod: 'm' }, { slovo: 'ledňáček', rod: 'm' },
  { slovo: 'dudek', rod: 'm' }, { slovo: 'vlaštovka', rod: 'f' }, { slovo: 'jiřička', rod: 'f' },
  { slovo: 'rorýs', rod: 'm' }, { slovo: 'čejka', rod: 'f' }, { slovo: 'racek', rod: 'm' },
  { slovo: 'albatros', rod: 'm' }, { slovo: 'sýček', rod: 'm' }, { slovo: 'králíček', rod: 'm' },
  // plazi a obojživelníci
  { slovo: 'ještěrka', rod: 'f' }, { slovo: 'želva', rod: 'f' }, { slovo: 'chameleon', rod: 'm' },
  { slovo: 'gekon', rod: 'm' }, { slovo: 'leguán', rod: 'm' }, { slovo: 'krokodýl', rod: 'm' },
  { slovo: 'žabka', rod: 'f' }, { slovo: 'mlok', rod: 'm' }, { slovo: 'čolek', rod: 'm' },
  { slovo: 'axolotl', rod: 'm' },
  // voda a moře
  { slovo: 'kapr', rod: 'm' }, { slovo: 'pstruh', rod: 'm' }, { slovo: 'štika', rod: 'f' },
  { slovo: 'losos', rod: 'm' }, { slovo: 'sumec', rod: 'm' }, { slovo: 'okoun', rod: 'm' },
  { slovo: 'candát', rod: 'm' }, { slovo: 'chobotnice', rod: 'f' }, { slovo: 'medúza', rod: 'f' },
  { slovo: 'krab', rod: 'm' }, { slovo: 'humr', rod: 'm' }, { slovo: 'krevetka', rod: 'f' },
  { slovo: 'hvězdice', rod: 'f' }, { slovo: 'žralok', rod: 'm' }, { slovo: 'rejnok', rod: 'm' },
  { slovo: 'tuňák', rod: 'm' }, { slovo: 'sardinka', rod: 'f' }, { slovo: 'mečoun', rod: 'm' },
  { slovo: 'narval', rod: 'm' }, { slovo: 'kosatka', rod: 'f' },
  // hmyz
  { slovo: 'motýl', rod: 'm' }, { slovo: 'beruška', rod: 'f' }, { slovo: 'včelka', rod: 'f' },
  { slovo: 'čmelák', rod: 'm' }, { slovo: 'vážka', rod: 'f' }, { slovo: 'kobylka', rod: 'f' },
  { slovo: 'cvrček', rod: 'm' }, { slovo: 'světluška', rod: 'f' }, { slovo: 'mravenec', rod: 'm' },
  { slovo: 'brouk', rod: 'm' }, { slovo: 'chroust', rod: 'm' }, { slovo: 'roháč', rod: 'm' },
  { slovo: 'babočka', rod: 'f' }, { slovo: 'otakárek', rod: 'm' }, { slovo: 'modrásek', rod: 'm' },
  { slovo: 'žluťásek', rod: 'm' }, { slovo: 'kudlanka', rod: 'f' },
  // pohádková
  { slovo: 'drak', rod: 'm' }, { slovo: 'jednorožec', rod: 'm' }, { slovo: 'fénix', rod: 'm' },
  { slovo: 'pegas', rod: 'm' }, { slovo: 'dráček', rod: 'm' },
]

/** Tvar přídavného jména pro daný rod (tvrdé -ý → -á/-é, měkké -í beze změny). */
export function tvarPridavnehoJmena(muzsky: string, rod: Rod): string {
  if (rod === 'm' || !muzsky.endsWith('ý')) return muzsky
  return muzsky.slice(0, -1) + (rod === 'f' ? 'á' : 'é')
}
