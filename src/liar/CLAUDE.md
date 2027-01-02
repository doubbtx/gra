# Kłamca

Kłamca, karty w kantynie. Karta to numer: 0–2 to stopnie, a `COOK` (3) to kucharz, który pasuje zawsze. Pasuje się do `rank` z tego rozdania, a pyta się o to `fits`. Talię układa `deckOf`: każdego stopnia jest tyle samo, więc z własnych kart da się policzyć, ile prawdziwych mają inni.

**Od siedmiu żywych osób stoły są osobne** (`tablesFor`, najwyżej po pięć osób), a do sześciu jeden. Autor: zgoda na stoły, a bez wspólnego finału, bo przy nim znowu wszyscy czekają. Każdy stół (`Table`) ma własne fazy, talię i tempo, a wspólne są gracze, punkty i zegar. Boty, obraz i napisy nie czytają całej partii, tylko `seenBy(state, id)`, czyli to, co widać od stołu tej osoby. Zdarzenie mówi, przy którym stole się stało (`table`, -1 to wszystkie).

**Dzwonek** co minutę (`shiftTicks`, `bellAt`): nikt już nie kładzie, ale ostatnie karty można jeszcze przez chwilę sprawdzić, więc nie opłaca się kłamać na sam koniec. Kto skończył wcześniej, ogląda odkryte karty (faza `done`). Potem `seat` sadza wszystkich od nowa i wybiera układ, w którym najwięcej osób jeszcze ze sobą nie grało. Tak samo jest, gdy przy którymś stole zostanie jedna żywa osoba. W projekcie była przesiadka po każdym rozdaniu, ale rozdania trwają różnie długo i jeden stół czekałby na drugi.

Fazy stołu to `deal`, `turn`, `check` i `done`, a przebieg sceny z rewolwerem to ticki w `RULES.check`: z tych samych czyta je widok, światło i dźwięk. Karta wyłożona ma miejsce w ręce puste (-1), więc numery kart się nie przesuwają. `touch` przy graczu to karty, których właśnie dotyka: widzą to wszyscy, a kopniak wybija właśnie tę.

Odkryte karty to `bare`, a kto gra w tym rozdaniu, mówi `isHere` (nie leży pod stołem i nie siedzi po grochówce w latrynie). Punkty za karty liczy `settle` dopiero po rozdaniu, razem z odkryciem wszystkich, bo wcześniej zdradzałyby kłamstwo. Dlatego interfejs w trakcie rozdania nie pokazuje niczego, co wynika z zakrytych kart.

Sprawdza jedna osoba, `judgeOf`: ta, na którą przyszła kolej, a gdy nikt nie ma już kart, sąsiad ostatniego. Reszta stołu, także ci pod nim, może w tym czasie zgłosić „Ściema!” (`doubt`, ten sam klawisz). Nic to nie zatrzymuje, tylko przy wyroku daje punkt albo zabiera dwa. Nowe karty na stole kasują zgłoszenia. Kopniak jest jeden na rozdanie, także dla tych pod stołem.

Boty mają dwie części: co kładą (`BOT_SKILLS`), i jak wyceniają podejrzenie (`HABITS`, przez `doubt`). Po zmianie punktów sprawdź `--first honest`, `liar` i `paranoid`: żaden z nich nie może wygrywać wyraźnie częściej niż `hard`.

## Co mówi autor

- **Gra nie kładzie kart za nikogo.** Autor: „gra idzie, jak nie wybierzesz karty, mało czasu na to jest”. Ruch trwa 14 sekund (pierwszy w rozdaniu 17), a po czasie przepada kolejka i 2 punkty (`nap`). Partia trwa 3 minuty zamiast dwóch.
- **Sprawdza tylko następna osoba.** Autor, 1 stycznia: o tym, czy ktoś kłamie, ma decydować jedna osoba przy stole, a nie każdy. Zgłaszanie ściemy dodaliśmy sami, żeby reszta nie siedziała bezczynnie przez siedem cudzych ruchów.
- Druga wersja, z 28 grudnia. Pierwsza „odstawała”, a jej napisy nie pasowały do reszty.

## Pomiar

`npm run sim:liar -- --games 300 --players 8 --first hard`

Pokazuje też to, jak często się kłamie i sprawdza. `--first honest` kłamie tylko, gdy musi, `liar` kłamie, kiedy się da, `paranoid` sprawdza prawie każdego, `trusting` prawie nikogo, `blind` sprawdza na oślep, `one` kładzie po jednej karcie, a `idle` nic nie robi.

Ostatni wynik dla 8 osób, 2 stycznia (po równo wypada 13%): lepszy bot wygrywa 22%, kto kłamie, kiedy się da, 23%, kto kłamie tylko z musu, 22%, na oślep 6%, kto sprawdza prawie każdego, 4%, kto prawie nigdy nie sprawdza albo kładzie po jednej, 3%, a kto śpi, jest zawsze ostatni. W 4 osoby lepszy wygrywa 37%, a w 16 osób 11% (po równo 6%). Ruchów na osobę jest 7,2 zamiast 3,6 przy jednym stole. Na resztę stołów czeka się razem 5 sekund, a w 16 osób 8.
