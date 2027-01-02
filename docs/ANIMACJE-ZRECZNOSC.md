# Animacje do czterech zręcznościówek: zlecenie

Palant, Szlaban, Poczta wojskowa i Łopatą w łeb. Autor: „fajne, podobają mi się, zrób zamówienie na dźwięki i animacje”. Gry działają i są wystawione, a ruchy są dziś najprostsze z możliwych. Tu jest, co dorobić i w jakiej kolejności.

To ciąg dalszy [ANIMACJE.md](ANIMACJE.md), gdzie wszystkie siedem punktów jest zrobionych. Ruch robimy w kodzie, bez plików z animacjami i nowych bibliotek.

## Zasada najważniejsza

To gry na wyczucie chwili. **Animacja nigdy nie może spóźnić się za zasadami ani ich wyprzedzić.** Kliknięcie to uderzenie, a nie początek zamachu. Zebranie się do ruchu pokazuj wcześniej, póki granat albo szlaban dopiero nadlatuje. Po ruchu może być długi, śmieszny powrót, ale następny ruch ma go od razu przerwać.

Ruch ma być duży i czytelny z daleka. Generałowie są grubi: biją całym ciałem, z rozpędu, i ledwo się przy tym trzymają na nogach.

## Co już jest

- `src/ui/figure.ts`, metoda `pose()`. Przyjmuje `motion` (skok, lądowanie, upadek, wstawanie, pompki), `act` (`swing`, `throw`, `heave`, `shove`, `reach`, `lift`, `shoot`), `hands` (gdzie są dłonie), `hit`, `mood` i `stunned`. `figure.act('swing', tick)` zaczyna czynność.
- `src/ui/moves.ts`: czyste funkcje, czas na wejściu, kąty na wyjściu. Tu dopisuj nowe ruchy.
- Głowa i oczy same patrzą na to, co ważne (`Glances` z `src/ui/gaze.ts`). Czapki i ordery bujają się same.
- Każda gra ma jeden widok: `src/<gra>/ui/world.ts`, a w nim metodę `paint`, która ustawia generała.

## 1. Łopatą w łeb (`src/lopata`)

Zacznij od niej, bo tu animacja to połowa żartu.

| Co | Dziś | Ma być |
|---|---|---|
| Cios łopatą | Łopata lata nad dziurami sama, a dłonie tylko wiszą przed brzuchem | Generał trzyma ją oburącz za koniec trzonka. Wyciąga ją z dziury, unosi nad głowę, odchyla się do tyłu i wali całym tułowiem. Trzonek wychodzi z dłoni przez cały czas |
| Dostał w łeb | Cała postać robi się płaska | Głowa wbija się w ramiona, czapka zjeżdża na nos, oczy robią zeza, a potem osuwa się na dno z jedną ręką na workach |
| Wystawianie głowy | Wyjeżdża jak winda | Najpierw czapka i oczy, rozgląda się w lewo i w prawo, potem wysuwa się dalej. Im większa pula, tym bardziej się trzęsie i zaciska dłonie na workach. Od 20 punktów wyciąga szyję i się cieszy (`mood`), żeby prosić się o łopatę |
| Chowanie | Zjeżdża w dół | Nurkuje, obiema rękami trzymając czapkę |
| Łopata utknęła | Stoi i się złości | Szarpie trzonek raz, drugi, zapiera się nogą o worki |
| Hełm na kiju | Hełm buja się nad dziurą | Spod worków wystają dwie dłonie z kijem i kawałek czapki. Widać to tylko z bliska, bo inaczej przynęta przestanie działać |
| Ktoś dał się nabrać | Nic | Właściciel hełmu wychyla się i pokazuje palcem. Ten, kto uderzył, patrzy na łopatę |

Czasy: łopata spada po 27 tickach od kliknięcia, wychylenie trwa 7, a schowanie 6. Łopata nad cudzą dziurą musi zawisnąć dokładnie tam, gdzie dziś, bo po niej gracz poznaje, że ma się schować.

## 2. Palant (`src/palant`)

| Co | Dziś | Ma być |
|---|---|---|
| Odbicie | Macha jedna ręka, tułów prawie stoi, a od tyłu kija nie widać | Zamach oburącz jak w baseballu: skręt bioder i ramion, wykrok, kij kończy za drugim barkiem. Dodaj nowy rodzaj `bat` obok `swing` |
| Czekanie na granat | Stoi z uniesioną ręką | Kij nad barkiem, drobne kręcenie końcem. Gdy granat leci do niego, ugina kolana i odchyla się tym bardziej, im jest bliżej |
| W punkt | To samo co zwykłe | Mocniejszy skręt, krótkie zatrzymanie w końcowej pozie i wzrok za granatem |
| Czubkiem | To samo co zwykłe | Kij drży, a generał potrząsa dłońmi |
| Podbicie nad głowę | To samo co zwykłe | Podrzut od dołu oburącz, a potem patrzy do góry |
| Pudło | Macha i nic | Kij ciągnie go dookoła, robi pełny obrót i łapie równowagę. Trwa 26 ticków i wtedy nie może uderzyć |
| Wybuch pod nogami | Salto i upadek | Zostaje. Dodaj machanie rękami i nogami w locie oraz osmaloną twarz przez dwie sekundy |
| Kto odpadł | Stoi za workami | Opiera się o worki, a co jakiś czas podrzuca granat w dłoni. Rzut od dołu, zza worków |
| Szeregowy w dołku | Podnosi jedną rękę z granatem | Wynurza się z granatem, podaje go i nurkuje z rękami na hełmie |

Granat spotyka kij przed brzuchem gracza, z tej strony, z której nadlatuje. Tego punktu nie przesuwaj.

## 3. Szlaban (`src/szlaban`)

| Co | Dziś | Ma być |
|---|---|---|
| Kucnięcie | Cała postać jest spłaszczona do połowy | Prawdziwy przysiad: kolana na boki, głowa między ramiona, obie dłonie na czapce. Ma być tak samo nisko jak dziś i tak samo szybko (3 ticki) |
| Skok | Zwykły skok | Kolana pod brodę, ręce w górę, czapka zostaje sekundę w powietrzu |
| Ściągnięcie w locie | Szybszy upadek | Wygląda, jakby ktoś pociągnął go za nogi, i od razu przechodzi w przysiad |
| Unik na styk | Nic | Zachwianie na jednej nodze i ulga |
| Szlaban go zmiata | Odlatuje z saltem | Najpierw zgina się wpół na szlabanie i jedzie na nim trzy, cztery klatki, a dopiero potem leci |
| Korba | Kręci się jedna dłoń | Kręci całym ciałem, oburącz, z przysiadem na dole każdego obrotu. Gdy nie może kręcić, opiera się o nią łokciem i patrzy, kogo by tu zmieść |
| Przetrwał rundę | Cieszy się i podskakuje | Zostaje. Każdy ma cieszyć się trochę inaczej |

Skok trwa 32 ticki. Nogi muszą być wysoko wtedy, gdy są wysoko w zasadach (`RULES.jump.low`), bo gracz ocenia to wzrokiem.

## 4. Poczta wojskowa (`src/poczta`)

| Co | Dziś | Ma być |
|---|---|---|
| Sięganie po paczkę | Ręka wydłuża się jak kij, a ciało stoi | Generał rzuca się brzuchem na krawędź taśmy, jedna noga idzie w górę, druga dłoń trzyma się burty. Długa ręka zostaje, bo jest śmieszna i czytelna |
| Paczka w rękach | Paczka znika przy brzuchu | Przyciąga ją do siebie, zagląda i reaguje na to, co w środku |
| Kiełbasa, butelka, gotówka | Napis i punkty | Kęs kiełbasy, łyk z butelki, gotówka za pazuchę. Każde najwyżej pół sekundy i nie zatrzymuje następnego sięgnięcia |
| Bomba | Podskakuje i trzyma się za głowę | Czarna twarz, czapka na bakier, dym z rękawów |
| Gęś | Gęś siedzi na głowie i dziobie | Zostaje. Dodaj bieg w miejscu i odganianie rękami |
| Rachunek | Ręce na głowie | Czyta, a papier rozwija się aż na podłogę. Ramiona opadają |
| Wieko po palcach | Macha dłonią | Dłoń puchnie i robi się czerwona, a on na nią dmucha |
| Serduszko „od mamy” | Ręka klepie paczkę | Liże serduszko, klepie i udaje, że patrzy w drugą stronę. To ostatnie ma być widać tylko u siebie, bo inaczej zdradzi, kto je przykleił |

Łapa leci 9 ticków, a wraca 15.

## Jak pracować

- **Każda gra to osobny commit ze zrzutami.** Po Łopacie zatrzymaj się i pokaż autorowi. Reszta dopiero po jego „tak”.
- Ruszasz tylko `src/ui/moves.ts`, `src/ui/figure.ts`, `src/ui/rig.ts` oraz `ui/world.ts` i `ui/models.ts` tych czterech gier. Niczego w `sim`, `data`, `net` i `server`. Jeśli w stanie gry czegoś brakuje, pomiń ten ruch i napisz o tym.
- Nowe ruchy dopisz tak, żeby stare wywołania działały bez zmian. Z `pose()` korzysta prawie cała gra.
- Nie zmieniaj kamery, napisów, kolorów, proporcji postaci ani dźwięków. Żadnych dymków.
- Przy włączonym „mniej ruchu” (`calm`) nie ma podskoków, obrotów ani drżenia, a zasady nadal widać.
- Jeśli z kamery danej gry czegoś nie widać, nie rób tego.

## Jak sprawdzić

- Strona do prób `ruchy/index.html`: dodaj nowe ruchy do przycisków, z boku i w zwolnionym tempie. Do każdego dołącz pasek ośmiu klatek w `docs/animacje/zrecznosc/`.
- Gra w ruchu: `node scripts/shots.cjs http://localhost:5173/lopata/ <katalog> "<kroki>"`. Opis kroków jest w pliku.
- Ręce nie przechodzą przez brzuch, buty nie wchodzą w ziemię, a łopata i kij nie wypadają z dłoni. Sprawdź najgrubszego (Kartofel), najchudszego (Kapeć) i strój z peleryną.
- `renderer.info.render.calls` przy ośmiu generałach: najwyżej o jedną piątą więcej niż dziś. W szesnastu też ma działać płynnie (`?players=16`).
- `bash scripts/check-all.sh`, a przed commitem skill `verify`.
- Na koniec nagraj od nowa filmy i zdjęcia na karty: `bash scripts/films.sh <pusty katalog> lopata palant szlaban poczta` i tak samo `photos.sh`.
