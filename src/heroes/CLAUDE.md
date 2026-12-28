# Nadgenerałowie

Bijatyka superbohaterów w miasteczku, które się rozpada. Wszystko jest w metrach: `x` na wschód, `y` na północ, `z` w górę, a miejsce gracza to środek ciała, więc stopy są `RULES.field.ground` niżej. Fazy: `pick` (wybór mocy) → `ready` (zapowiedź i tytuł) → `play` → `rest` → druga połowa z nowym miastem i innymi mocami → `over`.

- **Miasto** (`data/town.ts`): budynek to klocki 6 × 6 × 5 m, a to, które jeszcze stoją, trzyma jedna liczba, bit na klocek. Dlatego budynek ma najwyżej 27 klocków. Kawałek bez podparcia zdejmuje `crush` w `sim/town.ts`.
- **`how`**: `fly` lata i bije, `flung` leci po ciosie i przebija ściany, `down` leży w kraterze, `gone` jest za horyzontem, a `drop` spada z nieba.
- **Zwykły cios** sam doskakuje do rywala przed celownikiem, a trzeci z serii odrzuca. **Mocny** ładuje się przytrzymaniem: im dłużej, tym dalej się leci. Dwa mocne naraz odrzucają obu. **Zryw** omija cios, a w locie po ciosie hamuje.
- **Moce** są w `data/powers.ts` (tekst na okładkę, haczyk i odnowienie) i `sim/powers.ts`. Losuje się po jednej z każdej grupy, a w drugiej połowie żadna się nie powtarza. Nowa moc potrzebuje: wpisu tam, znaku w `ui/icons.ts`, odgałęzienia w `sim/bots.ts` i testu.
- **Obrys jak w kreskówce** robi `outline` w `ui/costume.ts`: ta sama bryła, trochę większa i wywrócona na lewą stronę. Peleryna to łańcuszek punktów, który odpycha się od pleców.
- **Czarna klatka przy mocnym ciosie** (`impact` w `ui/world.ts`) jest najwyżej raz na sekundę, a przy ograniczonym ruchu wcale. Nie przyspieszaj tego, bo mocno miga.

## Co mówi autor

- 28 grudnia: „walka superbohaterów, styl jak najbardziej z serialu invincible, każdy na początku sobie wybiera swoją supermoc, mamy ich z 15 ale do wyboru 3, modele zostają te same ale dostajemy jakąś pelerynę itd żeby to śmiesznie wyglądało”.
- Styl bierzemy, ale postacie, stroje i nazwy są nasze. Z serialu niczego nie kopiujemy.
- Bez dymków i bez napisów przy biciu. Zostają punkty, na przykład „+3”.

## Pomiar

`npm run sim:heroes -- --games 40 --players 8 --first hard`

Ostatni wiersz porównuje moce. Każda ma być między 80 a 120% średniej, a jedna partia na moc mocno skacze, więc patrz na kilka ziaren. `--power laser` daje pierwszemu graczowi zawsze tę moc. Głupie strategie do `--first`: `still` nic nie robi, `jabber` bije tylko zwykłym ciosem, `charger` tylko mocnym, `coward` ucieka, `plain` nie używa mocy, a `camper` wisi pod chmurami.
