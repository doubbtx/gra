# Projekty i pomysły

Tu jest to, co przed nami. Gdy coś trafi do gry, usuń stąd projekt, a opis budowy i słowa autora wpisz do `src/<minigra>/CLAUDE.md`. Opisy rzeczy zrobionych przed 29 grudnia 2026 są w historii tego pliku (`git log -- docs/IDEAS.md`).

| Projekt | Stan |
|---|---|
| Po graniu 2 stycznia: siedem zmian | Rozpisane niżej, czeka na „działaj” |
| Wielka ucieczka, Złoty interes | Autorowi się podobają. Rozpisane niżej, na później |
| Nasłuch, Kuchnia polowa, Nocna warta, Survivors na dwóch arenach | Autor nie zdecydował |

Liczby w projektach to pierwszy strzał i wyjdą z pomiarów.

# Czekają na „tak” autora

## Po graniu 2 stycznia

Kolejność od najszybszych. Pierwsze cztery mogą iść jednym wypuszczeniem, a Przetarg i Artyleria osobno, każde po próbie autora.

### 1. Desant: usunąć

Zostaje 31 minigier. Razem z katalogiem `airdrop` znikają: rzecz w sklepie, dziwna runda, medale, kwestia Halinki, film, zdjęcie, testy i skrypt. Dwupłatowce biorą z `airdrop/ui` ziemię i chmury, a Nadgenerałowie chmury, więc najpierw przenieś te funkcje do `src/ui`.

### 2. Łopatą w łeb: bicie ma się opłacać

Autor: „w łopacie nie opłaca się bić łopatą”. Pomiar to potwierdza: wśród ośmiu uważnych graczy ten, kto nigdy nie bije, wygrywa 100% partii. Uważny zawsze zdąży się schować, a bijący po pudle stoi 0,8 sekundy na widoku i nic z tego nie ma.

**Propozycja: kto ucieka przed łopatą, gubi połowę puli, a zbiera ją bijący.** Trafienie dalej daje całą pulę i 4 punkty. Karą za pudło jest wtedy tylko cios w dziurę, w której nikogo nie było.

Próba na botach, 130 partii na wiersz, osiem osób, po równo wypada 13%:

| Zasada | Nigdy nie bije | Bije dużo | Tylko bije |
|---|---|---|---|
| Dziś | 100% | 0% | 0% |
| Nagroda 8 zamiast 4 | 99% | 0% | 0% |
| Dwa razy krótsza kara za pudło | 98% | 0% | 0% |
| Uciekający gubi jedną trzecią puli | 55% | 3% | 2% |
| **Uciekający gubi połowę puli** | **5%** | **21%** | **21%** |
| Połowa puli, krótsza kara i nagroda 8 | 0% | 98% | 63% |

Sama większa nagroda nic nie daje. Po zmianie boty trzeba nauczyć nowej gry i zmierzyć od nowa, także przeciw lepszym.

### 3. Poczta wojskowa: krócej, szybciej, boleśniej

Autor: „trochę za długo trwa i może potem szybciej leci taśma, bo tak się klika i klika, i większe straty”.

- **75 sekund zamiast 105**, w trzech zmianach po 25: spokojna, szybka i powrotna za podwójne punkty. Każdą zapowiada dzwonek.
- **Taśma na koniec jedzie 2,4 raza szybciej** niż na początku. Dziś 1,55 raza, więc prawie tego nie widać.
- **Straty dwa razy większe:** bomba 10, rachunek 6, gęś 4. Bomba dodatkowo zabiera jedną dziesiątą punktów, więc prowadzący ma się czego bać.

Próba bez tej dziesiątej części: lepszy wygrywa 32% zamiast 60%, a kto łapie wszystko jak leci, kończy średnio na minusie. Lepszy bot nie umie jeszcze grać w szybszą taśmę, więc trzeba go poprawić i zmierzyć od nowa.

### 4. Zamach na ministra: dwie rundy

Zgoda autora. Każdy raz broni i raz atakuje, więc z 5:12 robi się około 2:40. Drugie planowanie też ma trwać 20 sekund, bo dla każdego to pierwszy raz po tej stronie.

### 5. Kłamca: osobne stoły

Zgoda autora. W audycie było „dwa stoły, a na koniec wspólny”. **Lepiej bez wspólnego finału**, bo przy nim znowu wszyscy czekają. Od siedmiu osób stoły po cztery albo pięć, a po każdym rozdaniu połowa się przesiada, więc każdy z każdym zagra. Punkty są wspólne. Przy czterech osobach wypada 8,2 ruchu na osobę zamiast 3,6 przy ośmiu.

### 6. Przetarg: jedna skrzynia, dużo w środku

Autor: „jedna skrzynia, ale dużo w niej przedmiotów?” Tak, i to rozwiązuje oba kłopoty: wszyscy patrzą w to samo miejsce, a czytania prawie nie ma.

1. **Pakowanie, raz, 20 sekund.** Każdy dostaje dziesięć rzeczy i wkłada sześć. **Liczy się kolejność**: co na wierzchu, a co na dnie. To cały blef i nie trzeba nic pisać.
2. **Licytacja.** Skrzynia stoi na środku, a obok niej sprzedawca. Co trzy sekundy z wierzchu wychodzi następna rzecz. W każdej chwili można podbić. Kto kupi wcześnie, płaci mało, ale nie wie, co jest niżej. Kto czeka, ten wie więcej i płaci więcej.
3. **Młotek** pada, gdy przez trzy sekundy nikt nie podbije. Reszta wysypuje się na stół: skarb, cegły albo koza.
4. Każdy sprzedaje raz. W osiem osób to osiem skrzyń po około 15 sekund, razem 2:20. Od dziewięciu osób pakuje się w parach.
5. But zostaje, jeden na partię.

Wygrywa największy majątek, tak jak dziś. Znika trzech kupców, etykiety, sprawdzanie i łapówki.

### 7. Artyleria na ślepo: przy dziale, a nie z góry

Autor: „stoimy przy artylerii i jest duża mapa, każdy rozłożony, no i strzelamy, ale nie wiemy, czy trafiliśmy. Wiemy, że ktoś umiera, ale nie wiemy, czy od nas, a pod koniec się dowiadujemy, zamiast widoku z góry. Możesz podważyć”.

**Ocena: lepsze niż to, co jest,** bo ma puentę. Jedno trzeba dołożyć: gdy nie wiadomo nic, nie da się poprawić strzału i wychodzi loteria. Dlatego cudzy wystrzał widać i słychać.

1. Każdy stoi przy własnym dziale, w nocy, gdzie indziej na dużej mapie. Nikt nikogo nie widzi. Obok na skrzyni leży mapa w kratkę.
2. **Celowanie dwiema korbami:** kierunek i odległość. Potem strzał. Pocisk leci kilka sekund.
3. **Błysk i huk.** Gdy ktoś strzela, na horyzoncie błyska, a huk przychodzi później. Każda sekunda to jedna kratka. Kto liczy, ten trafia, i to jest cała umiejętność.
4. **Własny strzał zdradza.** Działo można przepchnąć na inne stanowisko, ale przez ten czas się nie strzela. Petarda robi fałszywy błysk. Kto za długo siedzi cicho, temu kicha szeregowy.
5. **Telefon.** Gdy ktoś oberwie, Halinka mówi: „Kapeć nie odbiera”. Nie mówi, przez kogo. Trafiony po pięciu sekundach wraca przy nowym dziale w innym miejscu, więc nikt nie odpada. Na górze zamiast punktów są znaki zapytania.
6. **Odtajnienie akt, 20 sekund.** Mapa z góry, wszystkie pociski partii lecą jeszcze raz w przyspieszeniu, widać, kto kogo zdjął, i dopiero teraz biją punkty.

Z obecnej zostają zasady błysku, petardy i kichania, ciche pchanie oraz dźwięki. Odpada widok z góry, balon, skrzynie i krowy. To w praktyce nowa minigra i najwięcej pracy z całej siódemki. Jedna runda, około 2:30 z odtajnieniem.

## Ocena propozycji drugiego AI (1 stycznia)

| Propozycja | Ocena |
|---|---|
| Artyleria na ślepo | Zrobiona |
| Wielka ucieczka | Dobry, ale najwięcej pracy |
| Złoty interes | Dobry. Ryzyko widać na linie dźwigu |
| Poczta wojskowa | Zrobiona, ale jako jedna wspólna taśma, a nie zwrotnice |
| Wielki przekręt | Warty rozwinięcia: oszukujesz, gdy sędzia nie patrzy |
| Napad na bank | Po przeróbce Chowanego i przy Kapralu byłoby to trzecie wynoszenie łupu |
| Katapulta, Minister finansów, Ryby głosu nie mają, Ostatnia promocja | Nie. Katapulta to Golf, reszta to granie obok siebie |

## Wielka ucieczka (kopanie i kradzież)

**Cel jednym zdaniem:** wykop się za płot z łupem, zanim ktoś przyjdzie Twoim tunelem na gotowe.

**Widok i sterowanie:** przekrój ziemi pod obozem, jeden wspólny dla wszystkich. WASD kopie i chodzi, E podnosi i zasypuje, spacja daje łopatą po głowie.

1. Na początku jedno narzędzie z trzech: duża łopata kopie szybko, dynamit robi wielką dziurę i hałas, a taczka zasypuje tunel za plecami.
2. Kopie się półtorej minuty. W ziemi są skrytki z łupem, kamienie, rura z wodą i latryna.
3. **Tunele się łączą.** Można wejść w cudzy, zabrać łup z drogi, zasypać komuś wyjście albo puścić na niego wodę.
4. Kapral chodzi po górze i nasłuchuje. Kto hałasuje tuż pod nim, temu wrzuca świecę dymną.
5. Na końcu wychodzi się za płotem i przebiega między reflektorami. Złapany zostawia połowę łupu na trawie.

**Punkty:** za wyniesiony łup i za kolejność za płotem.

**Na co uważać:** boty muszą umieć znaleźć drogę w ziemi, którą wszyscy ciągle zmieniają, a całą ziemię trzeba przesyłać przez internet.

**Praca:** najwięcej z całej listy.

## Złoty interes (ryzyko i zręczność)

**Cel jednym zdaniem:** nabierz na hak jak najwięcej i odłóż, zanim zerwie się lina albo ktoś Cię trąci.

**Widok i sterowanie:** jeden plac widziany z góry pod kątem, a dookoła niego dźwigi. Mysz prowadzi hak, lewy przycisk łapie i puszcza, prawy szarpie liną.

1. Trzy rundy po minucie. Środkiem jedzie pociąg ze złomem, sztabkami, fortepianem i krową. Lepsze rzeczy są cięższe.
2. **Każda kolejna rzecz na haku podnosi mnożnik:** dwie liczą się podwójnie, trzy potrójnie. Lina coraz głośniej trzeszczy i coraz mocniej się buja.
3. Punkty są pewne dopiero na własnej wadze. Zerwana lina rozsypuje wszystko po placu i każdy może to zebrać.
4. Bujającym się ładunkiem można trącić cudzy hak i strącić z niego ostatnią rzecz, a nawet złapać ją w powietrzu.
5. Bombę z pociągu opłaca się odłożyć na cudzą wagę.
6. Ostatni wagon wiezie złoto i jedzie dwa razy szybciej.

**Punkty:** wartość tego, co leży na wadze.

**Na co uważać:** bujanie liny musi być proste, żeby przez internet nie skakało. W szesnaście osób potrzebne są dwa tory.

**Praca:** średnio. Jeden widok i proste boty, ale trzeba długo stroić bujanie.

# Autor nie zdecydował

## Sześć propozycji do rozważenia

- **8. Napad na bank.** Wszyscy plądrują jeden skarbiec. Im więcej niesiesz, tym wolniej biegniesz. Możesz odłożyć łup w aucie albo zaryzykować kolejny kurs. Rywale mogą zatrzasnąć ci drzwi przed nosem, uruchomić alarm i ukraść łup. Wygrywa ten, kto wywiezie najwięcej przed końcem ewakuacji.
- **9. Katapulta.** Wystrzel generała jak najdalej. W locie oszczędzaj dopalacz, odbijaj się od dachów, ciężarówek, trampolin i rywali. Po drodze wybieraj między skrzydłami, sprężynami i rakietami. Przed realizacją warto porównać sterowanie z Golfem armatnim i Desantem.
- **10. Minister finansów.** Handluj ziemniakami, paliwem, czołgami i konserwami. Transakcje graczy zmieniają ceny. Każdy dostaje poufną wskazówkę, a w wiadomościach pojawiają się też fałszywe doniesienia. Wygrywa gracz z największym majątkiem na zamknięciu giełdy.
- **12. Wielki przekręt.** W sprincie, skoku w dal i pchnięciu kulą można oszukiwać, gdy sędzia nie patrzy. Użyj butów ze sprężynami, ukrytego silnika albo podmień sprzęt. Możesz zgłosić oszustwo rywala, ale za fałszywy alarm tracisz punkty.
- **14. Ryby głosu nie mają.** Kontroluj napięcie żyłki na wojskowym stawie. Oprócz rzadkich ryb możesz wyciągnąć sejf, motocykl albo starego generała. Plącz żyłki rywalom, przechwytuj ich zdobycz i wymieniaj połów na ulepszenia wędki.
- **15. Ostatnia promocja.** W wojskowym supermarkecie z lat 90. każdy ma tajną listę zakupów. Ciężkim wózkiem możesz taranować rywali i podbierać im towary. Komplety dają premię, ale punkty dostajesz dopiero po przejechaniu przez kasę.

## Pozostałe pomysły

- **Nasłuch (słuch).** W szumie radia szuka się pani Halinki i zapisuje trzy słowa, które padają. Stacja ucieka, a innych można zagłuszyć disco polo. Ryzyko: znajomi grają z rozmową w tle i mało słyszą.
- **Kuchnia polowa (granie w drużynie).** Dwie kuchnie, w każdej połowa graczy, i kolejka głodnych. Drużynie obok można podkraść ziemniaki albo dosypać soli. Dużo pracy, bo boty muszą umieć dzielić się robotą.
- **Nocna warta (w stylu Vampire Survivors).** Pierwsza wersja jest na gałęzi `claude/bold-dirac-2gpsam`. Autor jej nie obejrzał. Powstała dawno, więc trzeba by ją dopasować do pokoju, sklepów, medali i nicków.
- **Survivors na dwóch arenach.** Dwóch graczy, te same fale wrogów i ta sama pula ulepszeń. Przy awansie wzmacnia się siebie albo stawia fabrykę, która wysyła wrogów do rywala. Główne ryzyko: dwie osobne gry obok siebie.
- **Kalambury z rysowaniem.** Bot nie zgadnie rysunku, więc tylko dla pełnego pokoju.

# Odpadło, nie proponuj drugi raz

| Pomysł | Dlaczego |
|---|---|
| Curling generałami, kara dla ostatniego (wiadro i korona), powtórki śmierci, skrzynia otwierana łomem w takt chrapania | Autor odrzucił 2 stycznia |
| Desant, także w wersji „za mało spadochronów” | „desant wyjebać” |
| Na pełnej petardzie (wózki) | Była w grze jeden dzień: „nie było frajdy, ani nie było to trudne, bez celu” |
| Golf armatni | Dwie wersje i dalej „nie podoba mi się to” |
| Pociąg pancerny | Zastąpiła go Petarda. Byłoby to drugie bieganie z przeszkodami |
| Król pontonu | Autor odrzucił. Wypychanie z areny przypomina Zamianę, a powrót z powietrza Nadgenerałów. |
| Krzywa wieża, Zdjęcie do gazety, Helikopter ratunkowy, Wojna na farbę | Autor odrzucił wszystkie cztery. |
| Wyścig zbrojeń (Gun Game) | Autor nie chce |
| Kret w sztabie (impostor ze słowem) | Autorowi się nie podoba |
| Musztra (powtarzanie ruchów) | Pamięć sprawdza już Portret |
| Zawleczka (berek z granatem) | Mało oryginalna |
| Bomba na boisku, Pole minowe, Pogrzeb z honorami, Latryna, Powrót z przepustki | Autor odrzucił całą piątkę |
| Easter eggi | Autor zrezygnował |
| Sojusze i przelewy na mapie | Dyplomacja jest na Discordzie |
| Zwykła strategia i zwykły survivors | Od nich się zaczęło, a wygrała gra imprezowa |

# W czym można być dobrym

Autor chce tylu minigier, żeby każdy zawsze miał w czym wygrać. Losowanie najpierw daje po jednej z każdego rodzaju (`kind`).

| Umiejętność | Mamy |
|---|---|
| Strzelanie | Jeden nabój, Zawody snajperskie |
| Jazda i latanie | Drift na rozkaz, Dwupłatowce, Wojna złomów |
| Skakanie | Szlaban |
| Bijatyka | Zamiana, Nadgenerałowie |
| Oko i pamięć | Portret pamięciowy, Kto tu jest człowiekiem |
| Planowanie | Pętla |
| Pisanie, czytanie i wiedza | Dyktando, Rozbrajanie bomby, Egzamin na generała |
| Blef i znajomość kolegów | Przemyt, Kłamca |
| Granie w parze albo w drużynie | Załoga, Zamach na ministra |
| Majsterkowanie i sprawne ręce | Warsztat, Składanie broni |
| Łamigłówka i liczenie | Enigma, Przetarg |
| Mocne nerwy i skradanie | Desant, Kapral patrzy, Chowany w graty, Łopatą w łeb |
| Czysty refleks | Ostatni gwóźdź, Palant, Poczta wojskowa |
| Słuch | nic |
