# Do zrobienia

Stan na 29 grudnia 2026. Gra ma 26 minigier, Wielką wojnę, pokoje i skończony nowy wygląd. Kolejność jest zalecana. Gdy coś skończysz, skreśl to tutaj i popraw stan w `IDEAS.md`.

[Audyt 20 mechanik w 26 minigrach](MECHANIKI.md) zawiera pomiary, miejsca w kodzie i pomysły do sprawdzenia. [Co zachęci do rewanżu](ZAANGAZOWANIE.md) omawia kolejne 20 pomysłów. Kolejność zatwierdzonych prac pozostaje bez zmian.

**Golf armatni wymaga poprawek.** Autor przekazał go drugiemu AI. Przed zmianami sprawdź [wyniki audytu Golfa](MECHANIKI.md#golf-armatni). Do zbadania są m.in. informacja po pudle, ostrzał i szansa na odrobienie straty. Autor nie wskazał jeszcze konkretnej przyczyny niezadowolenia.

[Audyt UI na PC](UI-PC.md) obejmuje 26 minigier i mapę, zrzuty, kontrast i próby do powtórzenia. Zawiera osobną listę uwag, które autor przekazał już drugiemu AI. Pomysły [Przetarg](PRZETARG.md) i [Na pełnej petardzie](PETARDA.md) są zapisane bez zmiany kolejki prac.

[Audyt czasu i decyzji](AUDYT-CZASU.md) zawiera 52 przebiegi, propozycje dla 26 gier i próby od menu do kolejnej rundy. Gotowe są licznik Egzaminu oraz [komunikaty i blokady w pięciu grach](AUDYT-CZASU.md#pięć-poprawionych-gier). Autor przekazał Kłamcę i Golf drugiemu AI. [Podsumowanie wieczoru i reakcje generałów](IDEAS.md#po-rozgrywce-i-podczas-czekania) spodobały się autorowi i czekają na realizację.

## 1. Czeka na wrażenia autora

To jest nowe i autor jeszcze o tym nie napisał. Zapytaj, zanim zaczniesz to przerabiać.

- **Wielka wojna:** wojsko, budynki, tajne rozkazy i zadania na mapie. Najważniejsze pytania: czy trzy rozkazy w 45 sekund to w sam raz, czy widać, kto kogo napadł, i czy między minigrami ktoś się kłóci. Opis i pomiary są w `src/campaign/CLAUDE.md`.
- Jeden nabój: Dworzec i Magazyn. Czy w Magazynie nie jest za ciasno, a na Dworcu widać, kto gdzie jest.
- Dyktando: czy nowe trudniejsze słowa nie są za trudne.
- Nowa mapa: czy głowy w rankingu są czytelne, czy okienko przy prowincji nie zasłania tego, co trzeba, i czy przejścia nie są za szybkie.
- **Nadgenerałowie:** czy walka jest czytelna w ośmiu, czy nie leci się za długo po ciosie, czy brutalności jest w sam raz, czy różnicę między gatunkami się czuje i które z piętnastu mocy są nudne albo za mocne.
- **Ostatni gwóźdź:** czy czasy są sprawiedliwe przez internet, czy zmyłek jest w sam raz i czy kłopoty bawią, a nie wkurzają.
- Dwupłatowce od nowa: czy lot za myszą jest wygodny i czy widać, komu co odpadło.
- Kłamca. Autor zgłosił za mało czasu i automatyczne zagranie bez wyboru. Patrz karta 20 w audycie UI.
- Rozbrajanie bomby od nowa: czy instrukcja nie jest za trudna na 75 sekund i czy psikusy nie denerwują za bardzo.
- Desant: gęsi i wiatr. Czy jest już wystarczająco trudny i czy widać klucz, zanim się w niego wpadnie.
- Kapral patrzy: czy da się zdążyć stanąć i czy pchanie nie jest za mocne.
- Przetarg: czy sześć kartek da się przeczytać na czas i czy szepty kogoś nabierają.
- Apel z medalami w 3D: czy nie trwa za długo (około półtorej minuty w 8 osób, jest „Przyspiesz”) i czy widać, kto kogo przeskoczył.
- Przebieralnia: nowe czapki, wąsy, nosy, buty, wzory munduru i bronie.
- Tor pułapek: co bieg inny tor, skoki w rytmie, naboje i strzał z karabinu do wieży.
- Kto tu jest człowiekiem: Lustro, Inspekcja, Dwa naraz i fałszywa komenda kredą.
- Zamiana: dach koszar.
- Enigma: kolory na własnych próbach.
- Składanie broni: zielony cień, lista części, odkładanie prawym przyciskiem.
- Przemyt po przeróbce na prześwietlenie.
- Zawody snajperskie: co partię inna broń.
- Załoga: dwie dźwignie i ładowanie klawiszami.
- Czołg w Rajdzie po osłabieniu i koniec zaraz za metą.

## 2. Co robić teraz, po kolei

1. **Uwagi autora po graniu**, przede wszystkim w Dwupłatowcach, Kłamcy i Rozbrajaniu bomby. Wszystkie trzy były przerobione od nowa 28 grudnia. Uwagi o Kłamcy są już przekazane.
2. **Dyktando ma osobne [zamówienie na 100 nagrań Halinki](audio/DYKTANDO-14.md)** w etapie 14. Do czasu dostawy w grze pozostaje 220 nagrań. Zamówienia z etapów 11–13 zostają w `audio/`, ale na nie nie czekaj: używaj tego, co jest w `src/ui/effects.json`. Części starych kwestii autor nie chciał, więc ich nie przywracaj.
3. **`BUGS.md`**: błędy, które zgłasza drugie AI. Przejrzyj między większymi zadaniami.

**Zatwierdzone 28 grudnia**, projekty są w `IDEAS.md`:

| Kolejność | Co | Stan |
|---|---|---|
| 1 | Odchudzenie dokumentacji | Zrobione |
| 2 | Nadgenerałowie | Zrobione: piętnaście mocy, trzy gatunki, rany i cztery zakończenia |
| 3 | Ostatni gwóźdź | Zrobione |
| 4 | Chowany w graty: kradzież z magazynu, dwóch szukających | |
| 5 | Wywiad i artyleria w Wielkiej wojnie | |
| 6 | Wojna złomów | |
| 7 | Zamach na ministra zamiast VIP-a z tortami | |
| 8 | Nadgenerałowie: chwyt i krótkie wykończenia | Rozpisane, autor chce to później |

Pociąg pancerny i Okręt podwodny są rozpisane i czekają na „tak”.

Nowy układ ekranów jest skończony: mapa, menu, same minigry, pokój, przebieralnia, przejścia, karta, pauza i podium minigier oraz apel w 3D.

Co autor jeszcze rozważa i co odpadło, jest na końcu `IDEAS.md`.

## 3. Decyzje autora

- **Nazwa gry.** „Za dużo generałów” jest robocza.
- **Długość wojny w pokoju.** Zrobione. Do wyboru 5, 8, 10, 12 i 16 rund. Gra solo nadal ma 8 rund.
- **Kwestie w Rajdzie.** Autor pisał, że „to co gadają trochę wydaje się cringe”, ale wtedy nie było jeszcze wszystkich nagrań. Zapytaj, jak jest teraz.
- **Własna domena.** Dziś pamięć przeglądarki jest wspólna z innymi stronami na `doubbtx.github.io`. To koszt, więc decyduje autor.

## 4. Drobne rzeczy bez pytania

- Nikt nie odsłuchał uchem wszystkich nagrań. Niepewne są `narrator_vip-zmiana_1` i trudne słowa w Dyktandzie. Jeśli któreś brzmi źle, dopisz je do zamówienia.
- `scripts/simulate-gear.ts` nie zna `--seed`, więc nie da się go puścić na kilku ziarnach naraz.
- Render nie ma dostępu do repozytorium, dlatego serwer wdraża się ręcznie. Gdyby autor dał mu dostęp w ustawieniach GitHuba, zniknąłby najczęstszy powód, dla którego nie da się wejść do pokoju.

## 5. Nie robić

- **Telefony:** autor nie chce, żeby się nimi zajmować.
- **Dymki z kwestiami:** usunięte na życzenie autora, nie wracają.
- Odrzucone pomysły na minigry są na końcu `IDEAS.md`.
