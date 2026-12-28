# Do zrobienia

Stan na 28 grudnia 2026. Gra ma dwadzieścia minigier, Wielką wojnę, pokoje i skończony nowy wygląd. Kolejność jest zalecana. Gdy coś skończysz, skreśl to tutaj i popraw stan w `IDEAS.md`.

## 1. Czeka na wrażenia autora

To jest nowe i autor jeszcze o tym nie napisał. Zapytaj, zanim zaczniesz to przerabiać.

- **Wielka wojna:** wojsko, budynki, tajne rozkazy i zadania na mapie. Najważniejsze pytania: czy trzy rozkazy w 45 sekund to w sam raz, czy widać, kto kogo napadł, i czy między minigrami ktoś się kłóci. Opis i pomiary są w `IDEAS.md`.
- Jeden nabój: Dworzec i Magazyn. Czy w Magazynie nie jest za ciasno, a na Dworcu widać, kto gdzie jest.
- Dyktando: czy nowe trudniejsze słowa nie są za trudne.
- Nowa mapa: czy głowy w rankingu są czytelne, czy okienko przy prowincji nie zasłania tego, co trzeba, i czy przejścia nie są za szybkie.
- Desant: gęsi i wiatr. Czy jest już wystarczająco trudny i czy widać klucz, zanim się w niego wpadnie.
- Chowany w graty: czy rundy mają teraz dobrą długość, czy szukający ma szansę, czy gwizdanie kusi i czy kopanie gratów po wpadce wystarcza, żeby się nie nudzić.
- Kapral patrzy: czy da się zdążyć stanąć i czy pchanie nie jest za mocne.
- Przetarg: czy sześć kartek da się przeczytać na czas i czy szepty kogoś nabierają.
- VIP: list gończy, zamiana ubrań pod Q, strzałka do tortu.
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

1. **Kłamca**, potem **Rozbrajanie bomby**, potem **Dwupłatowce**. Autor zatwierdził wszystkie trzy i tę kolejność. Gotowe projekty są w `IDEAS.md`, w „Projekty trzech następnych minigier”. Lista miejsc do zmiany przy nowej minigrze jest w `HANDOFF.md`.
2. **Nowe nagrania**, gdy tylko pojawią się na gałęzi `dzwieki`. Etapy 7, 9 i 8 można włożyć od razu, każdy osobno. Co z czym podmienić, jest w `HANDOFF.md`, w „Podłączanie nowych nagrań”.
3. **Uwagi autora po graniu** mają pierwszeństwo przed punktem 1, jeśli autor napisze, żeby działać.

Nowy układ ekranów jest skończony: mapa, menu, same minigry, pokój, przebieralnia, przejścia, karta, pauza i podium minigier oraz apel w 3D. Plan i to, dlaczego tak, jest w `IDEAS.md`, w „Nowy układ ekranów, przejścia i apel”.

**Czekają na decyzję autora:** Nasłuch i Kuchnia polowa (`IDEAS.md`, „Nowe propozycje z 27 grudnia”) oraz Nocna warta z gałęzi `claude/bold-dirac-2gpsam`. Nocna warta powstała dawno, więc przed włączeniem trzeba ją dopasować do dzisiejszych zasad: pokoju, sklepów, medali i nicków.

**Odpadły, nie wracaj bez pytania:** Wyścig zbrojeń, cała druga piątka, Kret w sztabie (impostor) i easter eggi. Pętla zostaje bez zmian.

## 3. Decyzje autora

- **Nazwa gry.** „Za dużo generałów” jest robocza.
- **Długość wojny w pokoju.** Zrobione. Do wyboru 5, 8, 10, 12 i 16 rund. Gra solo nadal ma 8 rund.
- **Wywiad i artyleria w Wielkiej wojnie.** W projekcie miały dojść po pierwszej wersji. Najpierw niech autor zagra.
- **Kwestie w Rajdzie.** Autor pisał, że „to co gadają trochę wydaje się cringe”, ale wtedy nie było jeszcze wszystkich nagrań. Zapytaj, jak jest teraz.
- **Własna domena.** Dziś pamięć przeglądarki jest wspólna z innymi stronami na `doubbtx.github.io`. To koszt, więc decyduje autor.

## 4. Drobne rzeczy bez pytania

- Nikt nie odsłuchał uchem wszystkich nagrań. Niepewne są `narrator_vip-zmiana_1` i trudne słowa w Dyktandzie. Jeśli któreś brzmi źle, dopisz je do zamówienia.
- Do nagrania są cztery etapy, razem 329 plików: 7 (Desant, Przetarg, „Kapral patrzy”, mapa), 9 (gęsi, Chowany w graty, stół sztabu, podium i apel), 8 (słowa do Dyktanda) i 10 (trzy następne minigry). Do tego czasu grają pożyczone.
- Dyktando czeka na Etap 8, czyli 100 nowych słów (`docs/audio/DICTATION.md`). Po włożeniu nagrań podnieś `RECORDED` w `src/dictation/data/words.ts` ze 120 na 220. Do tego czasu starcza słów na 9 partii bez powtórki.
- `scripts/simulate-gear.ts` nie zna `--seed`, więc nie da się go puścić na kilku ziarnach naraz.
- Render nie ma dostępu do repozytorium, dlatego serwer wdraża się ręcznie. Gdyby autor dał mu dostęp w ustawieniach GitHuba, zniknąłby najczęstszy powód, dla którego nie da się wejść do pokoju.

## 5. Odłożone albo odrzucone

- **Telefony:** autor nie chce, żeby się nimi zajmować.
- **Musztra i Zawleczka:** odrzucone przez autora.
- **Kalambury z rysowaniem:** odłożone, bo boty nie zgadną rysunku.
- **Survivors na dwóch arenach:** odłożone, opis jest w `IDEAS.md`.
- **Dymki z kwestiami:** usunięte na życzenie autora, nie wracają.
