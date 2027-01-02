# Artyleria na ślepo

Poligon z góry, cały we mgle. Każdy pcha własne działo i widzi tylko kawałek trawy wokół siebie. Strzał zdradza strzelca. Trzy rundy po 66 sekund. Fazy: `ready` → `fight` → `rest` (punkty) → następna runda albo `over`.

Pomysł drugiego AI, który autorowi się spodobał. Pierwsza minigra na słuch. Zasada, której trzeba pilnować: **strzelanie w ciemno nie może być loterią, a siedzenie cicho ma przegrywać.**

- **Błysk.** Każdy strzał widać i słychać wszystkim. Strzelaj tam, gdzie błysnęło, a po własnym strzale uciekaj. Pocisk leci 1–2 sekundy, przez ostatnią chwilę widzą go wszyscy.
- **Skrzypienie.** Pchanie działa skrzypi co półtora metra i słychać to z 20 metrów, z błędem do metra. Z Shiftem jedzie się cicho, ale wolno. Krowy skrzypią tak samo.
- **Kichnięcie.** Kto 11 sekund nie strzela, temu kicha szeregowy i wszyscy wiedzą, gdzie stoi. Trzy sekundy wcześniej jest ostrzeżenie.
- **Petarda** (prawy przycisk) błyska jak wystrzał w innym miejscu. Kto strzeli blisko niej, dał się nabrać (`fooled`). To liczy się do arkusza wyników, punktów nie daje.
- **Trafienia.** Działo ma 4 siły: tuż obok zabiera jedną i urywa koło (wolniej i głośniej), celny trzy.
- **Skrzynie** ze spadochronu: salwa z trzech, wielki pocisk albo smar. Widać je nad mgłą, więc wszyscy wiedzą, kto po nie jedzie.
- **Balon.** Rozwalony lata dalej: zapala racę (odsłania kawałek wszystkim) albo zrzuca worek. Za kogoś trafionego w świetle racy jest punkt. Widzi tylko to, co pod nim, więc nie zna całej mapy.
- **Koniec rundy.** Na ostatnie 16 sekund mgła opada. Gdy zostaje dwóch, opada po dwóch sekundach („Pojedynek!”).
- **Punkty:** 3 za rozwalone działo, 1 za trafienie obok, 2 za przeżycie, 1 za racę.

## Budowa

- `sees` w `sim/fog.ts` mówi, co widzi dany gracz. Boty i widok pytają tylko jej. W sieci serwer wysyła całą partię, a mgłę nakłada przeglądarka, tak jak w innych minigrach.
- Bot zgaduje kierunek jazdy z dwóch kolejnych skrzypnięć i bierze poprawkę na lot pocisku.
- Mgła to kule w `ui/bank.ts` (jedna siatka w wielu kopiach). Tam, gdzie widać, maleją do zera. Domy i drzewa wystają, więc jest się czego trzymać.
- Kółka we mgle: czerwone to strzał, niebieskie to skrzypienie. Po kółku nie poznasz petardy ani krowy i tak ma być.
- Nazwiska na balonach widzi tylko ten, kto sam jest w balonie.
- Dźwięki to dawne nagrania Golfa armatniego (`golf_…`).

## Pomiar

`npm run sim:fog -- --games 60 --players 8 --first hard`

Głupie strategie do `--first`: `idle`, `camper` (chowa się i nie strzela), `spammer` (wali na oślep), `blind` (nie patrzy na błyski), `static` (nie ucieka po strzale), `loud` (nie używa Shiftu).

2 stycznia, 8 osób (po równo 13%): lepszy bot 45%, `loud` 17%, a pozostałe głupie 0%. Lepszy bot w cztery osoby 50%, w pięć 67%, w szesnaście 35%, w trzy 73%. Partia trwa 2:36, w pięć osób 2:09. Pierwsze działo pada w 9. sekundzie, a w 60% partii po pierwszej rundzie prowadzi kto inny niż na końcu. Filc ze sklepu (szybsza cicha jazda) daje 18%, a grochówka (krzywe koło od startu) 8%.
