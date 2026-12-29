# Nadgenerałowie

Bijatyka superbohaterów w miasteczku, które się rozpada. Wszystko jest w metrach: `x` na wschód, `y` na północ, `z` w górę, a miejsce gracza to środek ciała, więc stopy są `RULES.field.ground` niżej. Fazy: `pick` (wybór mocy) → `ready` (zapowiedź i tytuł) → `play` → `rest` → druga połowa z nowym miastem i innymi mocami → `over`.

- **Miasto** (`data/town.ts`): budynek to klocki 6 × 6 × 5 m, a to, które jeszcze stoją, trzyma jedna liczba, bit na klocek. Dlatego budynek ma najwyżej 27 klocków. Kawałek bez podparcia zdejmuje `crush` w `sim/town.ts`.
- **`how`**: `fly` lata i bije, `flung` leci po ciosie i przebija ściany, `down` leży w kraterze, `gone` jest za horyzontem, a `drop` spada z nieba.
- **Zwykły cios** sam doskakuje do rywala przed celownikiem, a trzeci z serii odrzuca. **Mocny** ładuje się przytrzymaniem: im dłużej, tym dalej się leci. Dwa mocne naraz odrzucają obu. **Zryw** omija cios, a w locie po ciosie hamuje.
- **Moce** są w `data/powers.ts` (tekst na okładkę, haczyk i odnowienie) i `sim/powers.ts`. Jest ich piętnaście, po pięć na gatunek. Losuje się po jednej z każdego, a w drugiej połowie żadna się nie powtarza. Które działają przez jakiś czas, mówi `has`, a ile trwają, `LASTS` w `ui/hud.ts`. Nowa moc potrzebuje: wpisu tam, znaku w `ui/icons.ts`, odgałęzienia w `sim/bots.ts` i testu.
- **Gatunki** (`KINDS` w `data/powers.ts`, liczby w `RULES.kinds`): Osiłek bije mocniej i lata wolniej, Śmigacz odwrotnie, a Kombinator najmocniej bije w plecy. Gatunek wynika z wybranej mocy, więc nie ma osobnego wyboru. Każdy ma swój strój (`kitModels` w `ui/costume.ts`), szerokość peleryny (`CAPES`) i własny trzeci cios: obie pięści z góry, kopniak albo główka.
- **Krew i części** są w `ui/gore.ts`: plamy na jezdni i na ścianach (znikają razem ze ścianą), lecące ręce, buty, kiełbasy i sztuczne szczęki oraz rany w trzech stopniach, zależnie od sił. To tylko widok, zasady o tym nie wiedzą.
- **Jak ktoś kończy** (`End` w `ui/world.ts`): po mocnym ciosie z dziurą na wylot leci za horyzont, po laserze stoi zwęglony i się sypie, wbity w ziemię zostaje naleśnikiem, a od reszty ciosów rozpada się na kawałki.
- **Rozdwojenie:** kopie nie są graczami. Ich miejsce liczy `twinAt` z miejsca generała, a w `p.target` kopia numer `k` gracza `i` ma numer `i + k * liczba graczy`. Moce kopii nie łapią.
- **Gumowe ręce i Magnes** korzystają z tego samego pola `tow`, a o tym, które z nich ciągnie, decyduje moc trzymającego.
- **Rzucone rzeczy** są w `state.thrown`, a do ticku `go` wiszą nad głową rzucającego.
- **Obrys jak w kreskówce** robi `outline` w `ui/costume.ts`: ta sama bryła, trochę większa i wywrócona na lewą stronę. Peleryna to łańcuszek punktów, który odpycha się od pleców.
- **Czarna klatka przy mocnym ciosie** (`impact` w `ui/world.ts`) jest najwyżej raz na sekundę, a przy ograniczonym ruchu wcale. Nie przyspieszaj tego, bo mocno miga.

## Co mówi autor

- 28 grudnia: „walka superbohaterów, styl jak najbardziej z serialu invincible, każdy na początku sobie wybiera swoją supermoc, mamy ich z 15 ale do wyboru 3, modele zostają te same ale dostajemy jakąś pelerynę itd żeby to śmiesznie wyglądało”.
- Styl bierzemy, ale postacie, stroje i nazwy są nasze. Z serialu niczego nie kopiujemy.
- 29 grudnia: „fajna, podoba mi się, ale więcej brutalności i troszkę więcej tych animacji”, „chciałbym żeby to było jak w Invincible, bo mieliśmy różnych bohaterów, to może jakieś wybranie genre ich?”. Stąd gatunki, rany i cztery zakończenia.
- 29 grudnia, później: chwyt i krótkie wykończenia, każda moc ma mieć własne. Projekt jest w `docs/IDEAS.md`, robimy później.
- Bez dymków i bez napisów przy biciu. Zostają punkty, na przykład „+3”.

## Pomiar

`npm run sim:heroes -- --games 40 --players 8 --first hard`

Ostatnio (29 grudnia, z gatunkami, 39 partii): lepszy gracz wygrywa około 50%, a w 48 partiach bez gatunków było 67%. Moce mają od 88 do 120% średniej, najsłabsze Rozdwojenie, najmocniejszy Rzut czym popadnie.

Ostatni wiersz porównuje moce. Każda ma być między 80 a 120% średniej, a jedna partia na moc mocno skacze, więc patrz na kilka ziaren. `--power laser` daje pierwszemu graczowi zawsze tę moc. Głupie strategie do `--first`: `still` nic nie robi, `jabber` bije tylko zwykłym ciosem, `charger` tylko mocnym, `coward` ucieka, `plain` nie używa mocy, a `camper` wisi pod chmurami.
