# Zamach na ministra

Dawny VIP, stąd katalog i klucz `vip`. Minister idzie otworzyć rondo, jedni go pilnują, drudzy próbują go zdjąć. Kto kiedy broni, mówi `guardsIn` w `sim/vip.ts`: dwie rundy, każdy raz po każdej stronie. Do 2 stycznia były cztery i gra trwała 5:12, najdłużej ze wszystkich. Liczby są w `data/rules.ts`, a ulica, okna i dachy w `data/square.ts`.

## Zasady

- **Planowanie** (20 s w obu rundach, bo każdy jest wtedy po nowej stronie): widok z góry i jedno kliknięcie. Zamachowcy widzą dwie trasy (`falseRouteOf` to ta zmyślona), obstawa zna prawdziwą. Obie mają ten sam początek i koniec.
- **Zamachowiec:** okno (`window`, trzy sekundy mierzenia i wtedy błyszczy luneta), tort z niespodzianką (`bomb`, stoi na trasie, a odpala go pilot) albo pistolet pod gazetą (`gun`, z trzech metrów). Na ulicy może w każdej chwili wejść do kamienicy i zostać strzelcem.
- **Obstawa:** dach (`roof`, mieszczą się na nich dwie osoby, a w większej ekipie trzy albo cztery), garnitur (`suit`, zasłania sobą, skacze, kładzie ministra na ziemię) albo tajniak (`plain`, trzyma lewy i sprawdza dokumenty). Z dachu można zejść i wejść na inny. Kto wejdzie do kamienicy z bramy, ten łapie wszystkich strzelców w środku, ale oni słyszą kroki i mogą uciec.
- **Bomba to karton po torcie**, bo taki sam stoi w kilku miejscach na ulicy. Tykanie słychać dopiero z bliska.
- **Sobowtóry** (`lives`) wychodzą ze studzienki tam, gdzie padł poprzedni, a nie z limuzyny: inaczej każdy strzał cofałby spacer na początek. Przez `swapTicks` i `safeTicks` są nietykalni.
- Złapany albo zastrzelony wraca po sześciu sekundach w innym przebraniu i z innej strony.

## Budowa

- **Duża grupa:** powyżej ośmiu osób ulica jest dłuższa: pięć kamienic na stronę, 20 okien, 80 przechodniów zamiast 60 i dłuższy spacer. Obie ulice są w `STREETS`, a `streetOf(state)` poznaje swoją po numerze trasy. `CROWD` to numer, od którego liczą się gracze, a nie liczba ludzi.
- Tłumu nie ma w stanie: `sim/crowd.ts` układa go raz na rundę z ziarna, a `personAt` liczy, gdzie kto jest w danym ticku. Stan pamięta tylko tych, których coś spotkało (`bystanders`). Trasa jest z góry znana (`planned`), więc tłum schodzi ministrowi z drogi.
- Strzały liczy `sim/shots.ts`. Kula leci od razu, a `trace` mówi, w co trafi. **Oko strzelca w oknie jest przed fasadą** (`SILL.out`, `eyeOf`) i w widoku, i w zasadach. Bez tego zasłaniały mu okiennice, a kula szła obok celownika.
- Gracz na ulicy wygląda jak tłum (`look`, `styleOf` w `data/look.ts`), więc interfejs podpisuje tylko swoich. Numer wyglądu to trzy cechy: płaszcz, nakrycie głowy i twarz (`traitsOf`). Dopisuje je po kolei list gończy: `hunt` przy obrońcy mówi, kogo szuka, a `known` przy zamachowcu, ile cech sztab już zna.
- Nowe nakrycie głowy trzeba dopisać w `ui/people.ts` i na rysunku w `ui/poster.ts`. Ministra i sześć jego sobowtórów rysuje `ui/models.ts`.
- Obrona i atak mają zarabiać po równo: po zmianie zasad patrz na wiersz „punkty na osobę i rundę” i na role pod nim.

## Co mówi autor

- „bardziej sobie wyobrażałem faktyczny zamach, rozmieszczenie graczy po dachach jako snajperzy, przy VIPie, gdzieś z boku, a zamachowcy gdzieś tam mają planowanie krótkie”. Stąd cała przeróbka: wcześniej rzucało się tortami i autor uznał, że to nie to.

## Pomiar

`npm run sim:vip -- --games 60 --players 8 --first hard`

`--first runner` w ataku zawsze biega, `lazy` w obronie nic nie robi, `mad` w garniturze skacze na każdego, `peaceful` nie strzela i nie odpala, `hasty` strzela bez mierzenia, a `idle` nie robi nic. `--role roof` (albo inna) zawsze bierze tę rolę.

Ostatni wynik, 2 stycznia, po przejściu na dwie rundy: partia trwa 2:42, a w czternaście osób 3:23. Lepszy bot wygrywa 32% w osiem osób, 37% w pięć i 31% w czternaście (wcześniej, przy czterech rundach, 47%, 56% i 32%): mniej rund to więcej przypadku. Minister dostaje około 3 razy na cztery możliwe. `lazy` nie wygrywa nigdy, a `runner` 8%. Energetyk dawał przy czterech rundach 19% wygranych zamiast 13%.
