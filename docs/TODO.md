# Do zrobienia

Stan na 2 stycznia 2027. Gra ma 31 minigry, Wielką wojnę, pokoje i skończony nowy wygląd. Kolejność jest zalecana. Gdy coś skończysz, skreśl to tutaj i popraw stan w `IDEAS.md`.

Materiały drugiego AI, po które sięgaj tylko przy danej grze: [20 mechanik w 26 minigrach](MECHANIKI.md), [UI na PC](UI-PC.md), [czas i decyzje](AUDYT-CZASU.md), [rewanż](ZAANGAZOWANIE.md). To propozycje, a nie ustalenia. Ustalone jest to, co niżej.

## Czeka na „działaj” (2 stycznia, wieczór)

Autor napisał i poprosił, żeby to **tylko uporządkować**, więc w grze nic się jeszcze nie zmieniło.

| Kolejność | Co | Słowa autora | Propozycja |
|---|---|---|---|
| 1 | Wyrzucić Drezynę i Kaprala | „drezyny wypierdalamy i kapral też” | **Postanowione.** Zostanie 29 minigier. Uwaga na zależności: Artyleria bierze horyzont z `handcar/ui/scenery.ts`, a `test/supporting-cast.test.ts` wartownika z `corporal/ui/models.ts`. Znikają też dwie rzeczy ze sklepu i kwestie Halinki. Numer commita z kodem wpisać do `IDEAS.md` |
| 2 | Zawody snajperskie: krowy i dym | „znerfić te krowy i dym jeszcze bardziej, bo to wkurwia tylko” | Pomiar w 8 osób: krowy idą 5 razy po 14,5 s, czyli ponad połowę z 132 sekund strzelania, a w dymie każdy siedzi dodatkowe 32 s. Ma być: dym 2,5 s dla każdego, dwie szybkie krowy przez 5–6 s, bez karnych punktów, a beczka i dzwon stoją tylko raz na każdą broń. Razem około 20 s zamiast 100 |
| 3 | Przetarg: kupowanie ma się opłacać | „w przetargu nie ma sensu kupować” | Pomiar w 8 osób: skrzynia kosztuje średnio 614 zł, a jest warta 521, na 58% zakupów się traci, a kto nic nie kupuje, kończy z kasą powyżej średniej (1677 zł przy 1575). Powód: skrzynia jest dla wszystkich warta tyle samo, więc bierze ją ten, kto się najbardziej pomyli. Ma być: **każdy ma tajnego klienta**, który za jeden rodzaj rzeczy (broń, żarcie, złom, błyskotki) płaci podwójnie, więc ta sama skrzynia jest dla każdego warta co innego. Do tego dwa kłopoty w zapasie zamiast trzech, a boty przestają przepłacać. Cel: zarobek na około 60% zakupów, a `seller` (nic nie kupuje) poniżej średniej |
| 4 | Nowe minigry | „podaj więcej pomysłów na minigry” | Wybrane: **Komisja lekarska** i **Cyrk garnizonowy** (opis w [`IDEAS.md`](IDEAS.md#komisja-lekarska-i-cyrk-garnizonowy)). Potem „podaj więcej”, więc jest [drugie osiem](IDEAS.md#drugie-osiem-pomysłów-z-2-stycznia-wieczór). Autor wybiera |

## Uwagi autora z 2 stycznia, po graniu

Autor się zgodził i poszedł spać: „pracuj dalej, dopóki nie zrobisz wszystkiego, co trzeba”. Odpadły: Curling, otwieranie skrzyń łomem u Kaprala, wiadro, korona i powtórki śmierci.

| Kolejność | Co | Słowa autora | Propozycja |
|---|---|---|---|
| 1 | Krzyki | „za dużo krzyków, ewidentnie w armatach” | **Zrobione.** Nigdy dwa jęki naraz, własny najwyżej co 3,5 s, a cudzy co 7 s i tylko z bliska |
| 1 | Ostatni gwóźdź | „jakaś lepsza informacja, co właśnie będzie, albo dłuższe przerwy, bo nie wiadomo, co się dzieje” | **Zrobione.** Cztery serie po trzy gwoździe, a przed każdą duża karta z ruchomym pokazem |
| 1 | Nadgenerałowie: wykończenia | „są bardzo niewidoczne” | **Zrobione.** Kamera z boku i dużo bliżej, pasy jak w kinie, dłużej i z chwilą na trupa. Doszło dziewięć nowych, więc każda z piętnastu mocy ma własne |
| 1 | Nadgenerałowie: dźwięki | „nie brzmi to naturalnie, takie wymuszone, jakby były za krótkie” | **Zrobione**, ale tylko autor oceni to na słuch. Urwane nagrania dostały wybrzmienie, a ciosy mają dwie warstwy |
| 1 | Wojna złomów | „dużo hp, ale jak się dobrze zagra, to i tak idzie kogoś szybko rozjebać” | **Zrobione.** Gdy odpadnie tył, widać bak, a trafienie w niego boli cztery razy mocniej |
| 1 | Na pełnej petardzie | „nie pasują mi te wózki, nie było frajdy, ani nie było to trudne, bez celu” | **Zrobione**, wyrzucone z gry. Kod jest w commicie `3f932f6` |
| 1 | Golf armatni | „nie podoba mi się to nadal, jeżeli nic ciekawego nie powiesz, to usuwamy” | **Zrobione**, wyrzucony. Kod jest w commicie `3f932f6` |
| 2 | Za krótkie minigry | „wydłużyć możesz” | **Zrobione.** Kapral: druga noc na innym placu. Snajperzy: trzecia broń. Kto tu jest człowiekiem: trzy różne defilady, ostatnia za podwójne punkty. Po około 2:15 zamiast 1:20–1:35 |
| 2 | Rytm jak przy pompie z Okrętu | „podoba mi się to pompowanie komuś, zobacz, gdzie możemy coś podobnego dodać” | **Zrobione.** Warsztat: koło się pompuje, a cudze można przepompować, aż pęknie. Złomy: po mocnym trafieniu gaśnie silnik i odpala się go korbą |
| 3 | Nagranie przy zgłaszaniu gotowości | „może nie takie coś, ale fajnie by było może jakieś nagranie, czy coś, co pokaże się, jak się zgłasza gotowość” | **Zrobione.** Siedem sekund prawdziwej gry na karcie z zasadami, w pętli, bez dźwięku. Ściąga się tylko ten z wylosowanej minigry |
| 4 | Przetarg „Wciśnij mi złom” | zgoda | **Zrobione.** Każdy pakuje skrzynię, pisze na niej prawdę albo kłamstwo i licytuje trzy cudze naraz. Opis w `src/auction/CLAUDE.md` |
| 5 | Drezyna | zgoda | **Zrobione.** Nowa minigra `handcar`. Opis w `src/handcar/CLAUDE.md` |
| 6 | Artyleria na ślepo | zgoda | **Zrobione.** Nowa minigra `fog`. Opis w `src/fog/CLAUDE.md` |
| 9 | Większe mapy na 16 osób | „potrzebujemy większych map minigier na 16 osób” | **Zrobione.** Od dziewięciu osób większe są: Nadgenerałowie, Wojna złomów, Jeden nabój, Chowany w graty, Kapral patrzy, Dwupłatowce, Zamiana, Drift, Zamach i Załoga. Pętla, Drezyna, Okręt, Warsztat, Snajperzy, Artyleria i Kto tu jest człowiekiem rosły już wcześniej. Do ośmiu osób nic się nie zmieniło |
| 10 | Zręcznościówki jak w Pummel Party | „podobają mi się takie zręcznościówki”, „możesz dodać wszystkie” | **Zrobione.** Palant, Szlaban, Poczta wojskowa i Łopatą w łeb. Opis każdej jest w jej `CLAUDE.md` |
| 11 | Audyt minigier | „zrób audyt całej gry, które będą najgorsze według ciebie, potem ja je zagram i postanowimy, co zrobić” | [Ranking najsłabszych](AUDYT-MINIGIER.md) jest gotowy. **Nic nie usuwać ani nie przerabiać, zanim autor zagra i powie** |
| 12 | Dźwięki i animacje do czterech zręcznościówek | „fajne, podobają mi się, zrób zamówienie na dźwięki i animacje” | **Dźwięki zrobione**: [etap 22](audio/ZRECZNOSC-22.md) gra w Palancie, Szlabanie, Poczcie i Łopacie, razem z Halinką. **Animacje zrobione** ([zamówienie](ANIMACJE-ZRECZNOSC.md), [opis ruchów](animacje/zrecznosc/README.md)). Dwa ruchy na zapas też są w grze: rozpacz po złym zakupie w Przetargu i zatykanie uszu w Artylerii |
| 13 | Po graniu: Desant, Łopata, Poczta, Zamach i Kłamca | „desant wyjebać”, „w łopacie nie opłaca się bić łopatą”, „w poczcie trochę za długo trwa” | **Zrobione.** Desantu nie ma. W Łopacie uciekający z dużą pulą gubi połowę, a bijący ją zbiera. Poczta trwa 75 sekund, przyspiesza i mocniej karze. Zamach ma dwie rundy. W Kłamcy od siedmiu osób są osobne stoły i przesiadka co minutę |
| 15 | Przetarg od nowa | „przetarg jedna skrzynia ale dużo w niej przedmiotów?” | **Zrobione.** Jedna skrzynia na środku, z wierzchu wychodzi rzecz po rzeczy, a na dnie może siedzieć koza albo mina. Opis w `src/auction/CLAUDE.md` |
| 16 | Artyleria od nowa | „stoimy przy artylerii… nie wiemy, czy trafiliśmy” | **Zrobione.** Widok zza własnego działa, celowanie z liczenia sekund od błysku do huku, a na końcu odtajnione akta. Po graniu autor: „za dużo podpowiedzi”, więc znikły liczniki, strzałki i linie na mapie. Opis w `src/fog/CLAUDE.md` |
| 17 | Dźwięki Artylerii | „zrób zamówienie od razu na dźwięki” | [Etap 23](audio/ARTYLERIA-23.md), 86 plików. **Zrobione**, wszystkie grają w Artylerii |
| 14 | Przegląd interfejsu | „komunikaty, które zaczynają się od wykrzyknika”, „żeby nic na siebie nie nachodziło” | Zlecenie dla drugiego AI: [PRZEGLAD-UI.md](PRZEGLAD-UI.md) |
| 7 | Dziwna runda i zakłady | zgoda | **Zrobione.** Co trzecia runda ma jedno z siedmiu utrudnień, a na karcie minigry można postawić 1 zł na to, kto będzie ostatni. Opis w `src/campaign/CLAUDE.md` i `src/net/CLAUDE.md` |

## Uwagi autora z 1 stycznia, po kolei

Robi je Claude, który prowadzi minigry. Najpierw to, co było ustalone wcześniej.

| Kolejność | Co | Jak | Stan |
|---|---|---|---|
| 1 | Chowany w graty | Kradzież z magazynu, dwóch szukających, cztery miejsca, partia 4:40 zamiast 6:44 | **Zrobione** |
| 2 | Ostatni gwóźdź | Otwarta dłoń znaczy tylko „bij”, bez łokcia i bez zmyłki z odrywaniem palców | **Zrobione** |
| 2 | Kłamca | 14 sekund na ruch, a po czasie gra nic nie kładzie, tylko przepada kolejka i 2 punkty. Sprawdza tylko następna osoba, a reszta może zgłosić „Ściema!”. Partia 3 minuty | **Zrobione** |
| 2 | Portret pamięciowy | Bez podmieniania cudzych portretów, a szpiega widać trochę dłużej | **Zrobione** |
| 2 | Jeden nabój | Trafienie to punkt na stałe, prowadzący (gwiazda nad głową) to trzy, czapka na głowie po gwizdku to jeden. Mecz 2:30 | **Zrobione** |
| 4 | Wywiad i artyleria, a z nimi nowy widok mapy | Rozkazy wydaje się zza pleców własnego generała, dalekie kraje są pod mgłą, doszła bateria, ostrzał i szpieg | **Zrobione** |
| 5 | Wojna złomów | Widok zza kierownicy, z lusterkiem. Cztery place z maszynami na czerwony przycisk. Sześć miejsc na części: doszły silnik i boki, trzy podwozia i dziewięć broni | **Zrobione** |
| 6 | Więcej osób w pokoju | Autor: „to zróbmy lobby takie bez limitu, jak się da”. Do 16 osób. Kto przyjdzie w trakcie, przejmuje bota, a dla kogo nie ma miejsca, ten ogląda i wchodzi, gdy się zwolni. Doszło ośmiu generałów i dwie większe mapy | **Zrobione** |
| 7 | Zamach na ministra | Zamiast VIP-a z tortami: strzelcy w oknach, snajperzy na dachach, bomba w kartonie po torcie, pistolet pod gazetą i sobowtóry ze studzienki | **Zrobione** |
| 8 | Nadgenerałowie: chwyt i wykończenia | Klawisz F łapie i rzuca, a kto ma ćwierć sił, tego wykańcza się na dwadzieścia trzy sposoby | **Zrobione** |
| 9 | Wojna złomów i Nadgenerałowie: mniej chaosu | Złomy: auta wytrzymują prawie cztery razy dłużej, dwie bitwy po około dwie minuty zamiast trzech po pół. Obie: imiona tylko przy tych, z kim się bijesz, kto i ile Ci zabrał, odwet za punkt, „ile brakuje”, boty nie zjeżdżają się w jedno miejsce. Nadgenerałowie: chwila oddechu po wstaniu | **Zrobione** |
| 10 | Koniec czasu w każdej minigrze | Autor: „jeżeli zaczyna kończyć się czas, trzeba jakąś informację, fajnie jakby też było odliczanie”. Na 20 sekund przed końcem czerwony pasek i Halinka, potem duże cyfry i tykanie. Wspólne dla wszystkich, `src/ui/ending.ts` | **Zrobione** |
| 11 | Podsumowanie wieczoru | Po apelu kartka z całej wojny: wykres miejsc, wygrane minigry, pieniądze i ulubiony rywal każdego | **Zrobione** |
| 12 | Granie bez botów | Autor: „chcę, żeby się dało grać bez botów”. Po założeniu pokoju od razu są ustawienia, a boty są domyślnie wyłączone. Od trzech osób, z osobnymi, mniejszymi mapami dla trzech i czterech | **Zrobione** |
| 13 | Okręt podwodny | Nowa minigra: każdy ma swój przedział, łata dziury i pompuje wodę sąsiadowi, a po utonięciu wierci dziury reszcie. Opis w `src/submarine/CLAUDE.md` | **Zrobione** |
| 15 | Nowe nagrania | Odgłosy, muzyka, głosy ośmiu nowych generałów, nowe kwestie Halinki, jęki i śmiechy oraz 100 nowych słów do Dyktanda. Jak to działa, jest w `HANDOFF.md`, „Dźwięki” | **Zrobione** |

[Pięć reakcji generałów](../src/campaign/CLAUDE.md#reakcje-generałów) jest w poczekalni i na podium. Wspólne gesty wymagają serwera z obsługą reakcji. Na starszym serwerze z tym samym numerem zasad widzi je tylko nadawca.

W Egzaminie są już pytania z `QUESTIONS.md`: 59 z 90, bo reszta powtarzała stare albo była niepewna, i 21 nowych zmyśleń.

**Animacje generałów** · [Wszystkie siedem punktów](ANIMACJE.md) jest gotowych do oceny. Na stronie są już [bieg](animacje/README.md), [skok, upadek i wstawanie](animacje/skok/README.md) oraz [reakcje na cios i ogłuszenie](animacje/cios/README.md). Punkty 4 i 5 obejmują [ruch głowy](animacje/glowa/README.md) i [czynności rąk](animacje/rece/README.md). **Punkt 6** · [czapki, pióra, ordery i kurz](animacje/detale/README.md). **Punkt 7** · [kapral, szeregowy, krowy i gęsi](animacje/obsada/README.md).

**Czas minigier.** 90 sekund było tylko punktem odniesienia. Autor: „nie mamy problemu mieć długiej rozgrywki”. Celuj w 2–4 minuty. Trzy za krótkie minigry są już wydłużone, a za długi Chowany skrócony.

## 1. Czeka na wrażenia autora

To jest nowe i autor jeszcze o tym nie napisał. Zapytaj, zanim zaczniesz to przerabiać.

- **Bez botów w trzy i cztery osoby:** czy na mapie jest dość miejsca do kłótni i które minigry są w tylu osobach za puste.
- **Palant, Szlaban, Poczta wojskowa i Łopatą w łeb:** autor: „fajne, podobają mi się”. Zostaje zapytać w kilka osób, czy tempo jest w sam raz, czy widać, kiedy kliknąć, i czy odpadnięci się nie nudzą.
- **Drezyna:** nikt z ludzi jeszcze w nią nie grał. Czy pompowanie do taktu bawi i czy pociąg nie zjada za szybko.
- **Nowa Artyleria na ślepo:** liczniki, strzałki i linie na mapie już znikły. Czy teraz nie za trudno na początku, czy żar na horyzoncie wystarcza, żeby zapamiętać kierunek, i czy akta na końcu śmieszą.
- **Nowy Przetarg:** czy blef z kolejnością w skrzyni bawi ludzi i czy jedna skrzynia wystarcza na osiem osób.
- **Dźwięki ciosów w Nadgenerałach:** czy po zmianie brzmią naturalnie. Tego nie da się zmierzyć.
- **Dziwna runda:** czy co trzecia to w sam raz, które utrudnienie denerwuje, a nie śmieszy, i czy w ciemności coś widać.
- **Zakłady:** czy ktoś stawia i czy reszta się czepia tego, na kogo postawiono najwięcej.
- **Podsumowanie wieczoru:** czy ktoś je w ogóle otwiera i czego w nim brakuje.
- **Dziewięć i więcej osób:** nikt jeszcze tak nie grał. Mapy są teraz większe i na botach tłok na osobę jest podobny jak w ósemkę. Czy na dużych mapach ludzie się nie szukają za długo, czy kolejki w Kłamcy i Przemycie nie są za długie i czy słabsze komputery to ciągną.
- **Ośmiu nowych generałów** (Szpachla, Oscypek, Smalec, Szept, Wiatrak, Kajak, Żurek, Cekin): czy nazwiska, opisy i głosy są śmieszne.
- **Wojna złomów:** czy z kabiny widać, co się dzieje, czy 28 sekund na sześć miejsc wystarcza, czy dwie bitwy po około dwie minuty są w sam raz i które części są za mocne. Czy po uporządkowaniu podpisów nadal jest chaos.
- **Mapa zza stołu:** czy czuć, że wydaje się rozkazy, czy mgła nie zabiera za dużo, czy ktoś w ogóle wysyła szpiegów i czy prowincji nie jest za mało. Następny krok, gdyby było za ciasno: 40 prowincji i cztery rozkazy, razem.
- **Wielka wojna:** wojsko, budynki, tajne rozkazy i zadania na mapie. Najważniejsze pytania: czy trzy rozkazy w 45 sekund to w sam raz, czy widać, kto kogo napadł, i czy między minigrami ktoś się kłóci. Opis i pomiary są w `src/campaign/CLAUDE.md`.
- Jeden nabój: Dworzec i Magazyn. Czy w Magazynie nie jest za ciasno, a na Dworcu widać, kto gdzie jest.
- Dyktando: czy nowe trudniejsze słowa nie są za trudne.
- Nowa mapa: czy głowy w rankingu są czytelne, czy okienko przy prowincji nie zasłania tego, co trzeba, i czy przejścia nie są za szybkie.
- **Nadgenerałowie:** czy po uporządkowaniu (podpisy, oddech po wstaniu, ostrzeżenie zza pleców) walka jest czytelna w ośmiu, czy nie leci się za długo po ciosie, czy brutalności jest w sam raz, czy różnicę między gatunkami się czuje i które z piętnastu mocy są nudne albo za mocne. Czy chwyt łatwo trafić, czy da się z niego wyrwać i czy wykończenia nie nudzą po paru partiach. W pomiarach samo klepanie zwykłym ciosem jest za dobre, zob. `src/heroes/CLAUDE.md`.
- **Ostatni gwóźdź:** czy czasy są sprawiedliwe przez internet.
- **Chowany w graty od nowa:** czy wynoszenie łupu wciąga dłużej niż trzy rundy, czy dwóch szukających to nie za dużo i czy w magazynie bez prądu cokolwiek widać.
- Dwupłatowce od nowa: czy lot za myszą jest wygodny i czy widać, komu co odpadło.
- Rozbrajanie bomby od nowa: czy instrukcja nie jest za trudna na 75 sekund i czy psikusy nie denerwują za bardzo.
- Desant: gęsi i wiatr. Czy jest już wystarczająco trudny i czy widać klucz, zanim się w niego wpadnie.
- Kapral patrzy: czy da się zdążyć stanąć i czy pchanie nie jest za mocne.
- **Przetarg od nowa:** czy na pakowanie jest dość czasu (28 sekund za pierwszym razem), czy tempo dziesięciu sekund na skrzynię jest dobre i czy chce się zagrać jeszcze raz.
- Apel z medalami w 3D: czy nie trwa za długo (około półtorej minuty w 8 osób, jest „Przyspiesz”) i czy widać, kto kogo przeskoczył.
- Przebieralnia: nowe czapki, wąsy, nosy, buty, wzory munduru i bronie.
- **Zamach na ministra:** czy snajper na dachu się nie nudzi, czy okno nie jest za łatwe i czy z planowania wiadomo, co kliknąć. Od projektu różnią się dwie rzeczy: bomba jest w kartonie po torcie, a sobowtór wychodzi ze studzienki.
- Kto tu jest człowiekiem: Lustro, Inspekcja, Dwa naraz i fałszywa komenda kredą.
- Zamiana: dach koszar.
- Enigma: kolory na własnych próbach.
- Składanie broni: zielony cień, lista części, odkładanie prawym przyciskiem.
- Przemyt po przeróbce na prześwietlenie.
- Zawody snajperskie: co partię inna broń.
- Załoga: dwie dźwignie i ładowanie klawiszami.
- Czołg w Drifcie na rozkaz (dawny Rajd) po osłabieniu i koniec zaraz za metą.

## 2. Poza kolejką

- **Nagrania są w komplecie** (etapy 1–23). Używaj tylko tego, co jest w `src/ui/effects.json` i `src/data/clips.json`, a czego brakuje, dopisz do zamówienia w `docs/audio/`. Części starych kwestii autor nie chciał (`retired`), więc ich nie przywracaj.
- **`BUGS.md`**: błędy, które zgłasza drugie AI. Przejrzyj między większymi zadaniami.
- Pięć minigier jest rozpisanych w `IDEAS.md` i czeka na „tak” autora.
- Co autor jeszcze rozważa i co odpadło, jest na końcu `IDEAS.md`.

## 3. Decyzje autora

- **Nazwa gry.** „Za dużo generałów” jest robocza.
- **Długość wojny w pokoju.** Zrobione. Do wyboru 5, 8, 10, 12 i 16 rund. Gra solo nadal ma 8 rund.
- **Kwestie w Drifcie na rozkaz (dawny Rajd).** Autor pisał, że „to co gadają trochę wydaje się cringe”, ale wtedy nie było jeszcze wszystkich nagrań. Zapytaj, jak jest teraz.
- **Własna domena.** Dziś pamięć przeglądarki jest wspólna z innymi stronami na `doubbtx.github.io`. To koszt, więc decyduje autor.

## 4. Drobne rzeczy bez pytania

- Nikt nie odsłuchał uchem wszystkich nagrań. Niepewne są trudne słowa w Dyktandzie. Jeśli któreś brzmi źle, dopisz je do zamówienia.
- `scripts/simulate-gear.ts` nie zna `--seed`, więc nie da się go puścić na kilku ziarnach naraz.
- Render nie ma dostępu do repozytorium, dlatego serwer wdraża się ręcznie. Gdyby autor dał mu dostęp w ustawieniach GitHuba, zniknąłby najczęstszy powód, dla którego nie da się wejść do pokoju.

## 5. Nie robić

- **Telefony:** autor nie chce, żeby się nimi zajmować.
- **Dymki z kwestiami:** usunięte na życzenie autora, nie wracają.
- Odrzucone pomysły na minigry są na końcu `IDEAS.md`.
