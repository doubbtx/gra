# Nadgenerałowie

Bijatyka superbohaterów w miasteczku, które się rozpada. Wszystko jest w metrach: `x` na wschód, `y` na północ, `z` w górę, a miejsce gracza to środek ciała, więc stopy są `RULES.field.ground` niżej. Fazy: `pick` (wybór mocy) → `ready` (zapowiedź i tytuł) → `play` → `rest` → druga połowa z nowym miastem i innymi mocami → `over`.

- **Miasto** (`data/town.ts`): budynek to klocki 6 × 6 × 5 m, a to, które jeszcze stoją, trzyma jedna liczba, bit na klocek. Dlatego budynek ma najwyżej 27 klocków. Kawałek bez podparcia zdejmuje `crush` w `sim/town.ts`. Powyżej ośmiu osób jest większe miasto z większą liczbą domów (`BIG`, `townNumber`).
- **`how`**: `fly` lata i bije, `flung` leci po ciosie i przebija ściany, `down` leży w kraterze, `gone` jest za horyzontem, a `drop` spada z nieba.
- **Zwykły cios** sam doskakuje do rywala przed celownikiem, a trzeci z serii odrzuca. **Mocny** ładuje się przytrzymaniem: im dłużej, tym dalej się leci. Dwa mocne naraz odrzucają obu. **Zryw** omija cios, a w locie po ciosie hamuje.
- **Oddech** (`mercy`): po wstaniu przez 0,9 s nikt go nie ruszy, chyba że sam zaatakuje. **Odwet** (`foe`): pokonanie tego, kto ostatnio pokonał Ciebie, daje punkt więcej.
- **Czytelność** (`ui/hud.ts` i wspólne `src/ui/duel.ts`): imię ma tylko ten, w kogo poleci cios, z kim się bijesz i na kim masz odwet. Reszta jest przygaszona, a dalej niż 30 m zostaje pasek życia. Cudze dalekie bójki mają mniejsze efekty (`share` w `ui/world.ts`) i ciszej grają.
- **Chwyt** (`sim/grapple.ts`, klawisz F): doskok jak przy ciosie, tylko `blow` ma wartość `GRAB`. Złapany (`held`) wisi najwyżej sekundę tam, gdzie patrzy łapiący, a potem tam leci. Zryw albo Cofnięcie wyrywa, a cios z boku przerywa. Chwyt przegrywa ze zwykłym ciosem i wygrywa z ładowaniem mocnego.
- **Wykończenia** (`data/ends.ts`, jest ich dwadzieścia trzy): tylko z bliska i tylko na kimś, komu zostało najwyżej 25% sił. Które to będzie, zależy od tego, czym się bije i z której strony (`endOf` w `sim/heroes.ts`, reszta w `grapple.ts` i `powers.ts`). Trwa od pół sekundy do sekundy, bo krótsze były „bardzo niewidoczne”. Bijący stoi wtedy w miejscu, a trafiony puszcza, i ofiara jest przez chwilę nietykalna (`finish.spare`). Po udanym bijący ma jeszcze pół sekundy spokoju (`finish.gloat`), żeby się napatrzyć. Punkty jak za zwykłe pokonanie.
- **Każda moc kończy po swojemu.** Laser wypala z bliska oczy i zostaje pusty mundur. Rzut kręci rywalem jak młotem zamiast wyrywać dom (trzeba stać tuż przed nim). Żywa kula zwija go jak dywan, a Prędkość kroi w plastry, i na tym bieg się kończy. Skok w miejscu ląduje w środku rywala, ale tylko z 20 m (`finish.blink`), bo z całego zasięgu był o 19% lepszy od reszty. Magnes wyrywa z tego, kto doleci, guziki i szczękę. Niewidzialny i świeżo cofnięty kończą każdym ciosem, a Odrastanie trzecim z serii.
- **Widok wykończeń** jest w `ui/ends.ts`, a dziewięć należących do mocy w `ui/endsByPower.ts`. Lalka `Doll` i wspólne chwyty są w `ui/doll.ts`: tnie bryłę generała na części, a dorobione rzeczy (rulon, guziki, cudza ręka) trzyma w `extras`. `DURING` i `AFTER` to ruch w trakcie i po, `BEATS` dźwięki, a `ANGLES` kamera ofiary. Kamera bijącego staje z boku, pięć metrów od nich (`isFinishing` i `trophy` w `ui/world.ts`), bo inaczej zasłaniał sobie wszystko plecami, a z daleka nic nie było widać. Z ekranu znika wtedy wszystko oprócz dwóch pasów jak w kinie (`cine`), a żółta klatka błyska na początku, nie w chwili ciosu. Nowe wykończenie to wpis w `data/ends.ts` i w tych tabelach. To, co najśmieszniejsze po punktach, musi zmieścić się w pół sekundy, bo potem kamera wraca do gracza.
- **Moce** są w `data/powers.ts` (tekst na okładkę, haczyk i odnowienie) i `sim/powers.ts`. Jest ich piętnaście, po pięć na gatunek. Losuje się po jednej z każdego, a w drugiej połowie żadna się nie powtarza. Które działają przez jakiś czas, mówi `has`, a ile trwają, `LASTS` w `ui/hud.ts`. Nowa moc potrzebuje: wpisu tam, znaku w `ui/icons.ts`, odgałęzienia w `sim/bots.ts` i testu.
- **Gatunki** (`KINDS` w `data/powers.ts`, liczby w `RULES.kinds`): Osiłek bije mocniej i lata wolniej, Śmigacz odwrotnie, a Kombinator najmocniej bije w plecy. Gatunek wynika z wybranej mocy, więc nie ma osobnego wyboru. Każdy ma swój strój (`kitModels` w `ui/costume.ts`), szerokość peleryny (`CAPES`) i własny trzeci cios: obie pięści z góry, kopniak albo główka.
- **Krew i części** są w `ui/gore.ts`: plamy na jezdni i na ścianach (znikają razem ze ścianą), lecące ręce, buty, kiełbasy i sztuczne szczęki oraz rany w trzech stopniach, zależnie od sił. To tylko widok, zasady o tym nie wiedzą.
- **Jak ktoś kończy** (`End` w `ui/world.ts`): po mocnym ciosie z dziurą na wylot leci za horyzont, po laserze stoi zwęglony i się sypie, wbity w ziemię zostaje naleśnikiem, a od reszty ciosów rozpada się na kawałki.
- **Rozdwojenie:** kopie nie są graczami. Ich miejsce liczy `twinAt` z miejsca generała, a w `p.target` kopia numer `k` gracza `i` ma numer `i + k * liczba graczy`. Moce kopii nie łapią.
- **Gumowe ręce i Magnes** korzystają z tego samego pola `tow`, a o tym, które z nich ciągnie, decyduje moc trzymającego.
- **Rzucone rzeczy** są w `state.thrown`, a do ticku `go` wiszą nad głową rzucającego.
- **Obrys jak w kreskówce** robi `outline` w `ui/costume.ts`: ta sama bryła, trochę większa i wywrócona na lewą stronę. Generał ma szkielet (`src/ui/rig.ts`), więc obrys dostaje ten sam, a lalka z wykończeń bierze punkty przez `getVertexPosition`. Peleryna to łańcuszek punktów, który odpycha się od pleców.
- **Czarna klatka przy mocnym ciosie** (`impact` w `ui/world.ts`) jest najwyżej raz na sekundę, a przy ograniczonym ruchu wcale. Nie przyspieszaj tego, bo mocno miga.

## Co mówi autor

- 28 grudnia: „walka superbohaterów, styl jak najbardziej z serialu invincible, każdy na początku sobie wybiera swoją supermoc, mamy ich z 15 ale do wyboru 3, modele zostają te same ale dostajemy jakąś pelerynę itd żeby to śmiesznie wyglądało”.
- Styl bierzemy, ale postacie, stroje i nazwy są nasze. Z serialu niczego nie kopiujemy.
- 29 grudnia: „fajna, podoba mi się, ale więcej brutalności i troszkę więcej tych animacji”, „chciałbym żeby to było jak w Invincible, bo mieliśmy różnych bohaterów, to może jakieś wybranie genre ich?”. Stąd gatunki, rany i cztery zakończenia.
- 29 grudnia, później: chwyt i krótkie wykończenia: „mocny cios w brzuch przebija na wylot”, „klaśnięcie wystarczająco blisko zgniata głowę”. Zrobione 1 stycznia dla każdego i dla sześciu mocy, a 2 stycznia dla pozostałych dziewięciu.
- 1 stycznia: „frajda jest, chaos trochę potrzebny, ale na razie mam wrażenie, jakby był jeden wielki chaos”, „to nawet nie chodzi o te boty”. Stąd oddech, odwet i porządek w podpisach. Maszyn, wybuchów i walących się domów nie ubyło.
- Bez dymków i bez napisów przy biciu. Zostają punkty, na przykład „+3”, i to, ile i od kogo się dostało.

## Dźwięk

2 stycznia autor: „nie brzmi to naturalnie, co się dzieje, tylko takie wymuszone, jakby były za krótkie”. Powody były trzy. Co czwarte nagranie urywało się w pół świstu (naprawia to `ring` w `scripts/pack-effects.ts`, we wszystkich minigrach). Ciosy trwają po 0,2 s, więc teraz każdy to dwie warstwy zagrane wolniej i z pogłosem (`knock` w `ui/sound.ts`). A cudze zamachy z połowy miasta zlewały się w jeden świst, więc słychać tylko te obok.

## Pomiar

`npm run sim:heroes -- --games 40 --players 8 --first hard`

Ostatnio (1 stycznia, po uporządkowaniu, 44 partie w osiem osób): lepszy gracz wygrywa 58%, każdy pada 4,5 raza na partię i żyje średnio 22 s, a 70% pokonanych kończy się wykończeniem. Po ich wydłużeniu 2 stycznia udaje się trzy czwarte zaczętych (wcześniej 83%), a lepszy gracz wygrywa 53–73%. Odrzuca go co 6,5 s, a po wstaniu obrywa w ciągu sekundy 19% razy (przed oddechem 25%). Trzech naraz celuje w jednego przez 35% czasu, a wcześniej było 56%.

Z dziewięcioma nowymi wykończeniami (2 stycznia, 240 partii): lepszy gracz wygrywa 59% (przed nimi, na tych samych ziarnach, 62%), a wykończeniem kończy się 73% pokonanych zamiast 65%. Moce mają od 88 do 112% średniej.

**Do poprawy:** `jabber`, czyli samo klepanie zwykłym ciosem, wygrywa 39% (tuż przed nowymi wykończeniami 55%, po 70 partii). `charger` wygrywa 38%, a `plain` 25%, wcześniej po 33%. `coward` wygrywał 0%.

Ostatni wiersz porównuje moce. Każda ma być między 80 a 120% średniej, a jedna partia na moc mocno skacze, więc patrz na kilka ziaren. `--power laser` daje pierwszemu graczowi zawsze tę moc. Głupie strategie do `--first`: `still` nic nie robi, `jabber` bije tylko zwykłym ciosem, `charger` tylko mocnym, `coward` ucieka, `plain` nie używa mocy, a `camper` wisi pod chmurami.
