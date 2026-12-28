# Do zrobienia

Stan na 28 grudnia 2026. Gra ma 23 minigry, Wielką wojnę, pokoje i skończony nowy wygląd. Kolejność jest zalecana. Gdy coś skończysz, skreśl to tutaj i popraw stan w `IDEAS.md`.

## 1. Czeka na wrażenia autora

To jest nowe i autor jeszcze o tym nie napisał. Zapytaj, zanim zaczniesz to przerabiać.

- **Wielka wojna:** wojsko, budynki, tajne rozkazy i zadania na mapie. Najważniejsze pytania: czy trzy rozkazy w 45 sekund to w sam raz, czy widać, kto kogo napadł, i czy między minigrami ktoś się kłóci. Opis i pomiary są w `IDEAS.md`.
- Jeden nabój: Dworzec i Magazyn. Czy w Magazynie nie jest za ciasno, a na Dworcu widać, kto gdzie jest.
- Dyktando: czy nowe trudniejsze słowa nie są za trudne.
- Nowa mapa: czy głowy w rankingu są czytelne, czy okienko przy prowincji nie zasłania tego, co trzeba, i czy przejścia nie są za szybkie.
- Dwupłatowce od nowa: czy lot za myszą jest wygodny i czy widać, komu co odpadło.
- Kłamca od nowa: czy kolejki są wystarczająco szybkie i czy „Sprawdzam!” nie gryzie się z cudzym.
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

1. **Uwagi autora po graniu**, przede wszystkim w Dwupłatowcach, Kłamcy i Rozbrajaniu bomby. Wszystkie trzy były przerobione od nowa 28 grudnia, razem z wyglądem napisów, i autor jeszcze o nich nie napisał.
2. Nagrania z etapów 1–10 są w grze, w tym 220 słów do Dyktanda.

**Czeka na „tak” autora** (projekty w `IDEAS.md`, w „Uwagach i pomysłach autora z 28 grudnia”). Proponowana kolejność:

| Kolejność | Co | Ile pracy |
|---|---|---|
| 1 | Odchudzenie dokumentacji, bo potem wszystko jest tańsze | mało |
| 2 | Ostatni gwóźdź | mało |
| 3 | Chowany w graty: kradzież z magazynu, dwóch szukających | średnio |
| 4 | Wywiad i artyleria w Wielkiej wojnie | średnio |
| 5 | Wojna złomów | dużo |
| 6 | Zamach na ministra zamiast VIP-a z tortami | dużo |
| 7 | Nadgenerałowie | najwięcej |
| 8 | Z nowych: Pociąg pancerny, Okręt podwodny, Golf armatni | według wyboru |

Nowy układ ekranów jest skończony: mapa, menu, same minigry, pokój, przebieralnia, przejścia, karta, pauza i podium minigier oraz apel w 3D. Plan i to, dlaczego tak, jest w `IDEAS.md`, w „Nowy układ ekranów, przejścia i apel”.

**Czekają na decyzję autora:** Nasłuch i Kuchnia polowa (`IDEAS.md`, „Nowe propozycje z 27 grudnia”) oraz Nocna warta z gałęzi `claude/bold-dirac-2gpsam`. Nocna warta powstała dawno, więc przed włączeniem trzeba ją dopasować do dzisiejszych zasad: pokoju, sklepów, medali i nicków.

**Odpadły, nie wracaj bez pytania:** Wyścig zbrojeń, cała druga piątka, Kret w sztabie (impostor) i easter eggi. Pętla zostaje bez zmian.

## 3. Decyzje autora

- **Nazwa gry.** „Za dużo generałów” jest robocza.
- **Długość wojny w pokoju.** Zrobione. Do wyboru 5, 8, 10, 12 i 16 rund. Gra solo nadal ma 8 rund.
- **Kwestie w Rajdzie.** Autor pisał, że „to co gadają trochę wydaje się cringe”, ale wtedy nie było jeszcze wszystkich nagrań. Zapytaj, jak jest teraz.
- **Własna domena.** Dziś pamięć przeglądarki jest wspólna z innymi stronami na `doubbtx.github.io`. To koszt, więc decyduje autor.

## 4. Drobne rzeczy bez pytania

- Nikt nie odsłuchał uchem wszystkich nagrań. Niepewne są `narrator_vip-zmiana_1` i trudne słowa w Dyktandzie. Jeśli któreś brzmi źle, dopisz je do zamówienia.
- `scripts/simulate-gear.ts` nie zna `--seed`, więc nie da się go puścić na kilku ziarnach naraz.
- Render nie ma dostępu do repozytorium, dlatego serwer wdraża się ręcznie. Gdyby autor dał mu dostęp w ustawieniach GitHuba, zniknąłby najczęstszy powód, dla którego nie da się wejść do pokoju.

## 5. Odłożone albo odrzucone

- **Telefony:** autor nie chce, żeby się nimi zajmować.
- **Musztra i Zawleczka:** odrzucone przez autora.
- **Kalambury z rysowaniem:** odłożone, bo boty nie zgadną rysunku.
- **Survivors na dwóch arenach:** odłożone, opis jest w `IDEAS.md`.
- **Dymki z kwestiami:** usunięte na życzenie autora, nie wracają.
