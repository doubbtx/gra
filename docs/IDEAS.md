# Projekty i pomysły

Tu jest to, co przed nami. Gdy coś trafi do gry, usuń stąd projekt, a opis budowy i słowa autora wpisz do `src/<minigra>/CLAUDE.md`. Opisy rzeczy zrobionych przed 29 grudnia 2026 są w historii tego pliku (`git log -- docs/IDEAS.md`).

| Projekt | Stan |
|---|---|
| Wykończenia dziewięciu pozostałych mocy w Nadgenerałach | Zatwierdzone 29 grudnia, po pograniu |
| Przetarg „Wciśnij mi złom” (zamiast Przetargu), Artyleria na ślepo | Autor się zgodził 2 stycznia |
| Kara dla ostatniego, dziwna runda, zakłady, powtórka śmierci | Autor się zgodził 2 stycznia |
| Drezyna (zamiast Petardy), Curling (zamiast Golfa) | Zaproponowane 2 stycznia, czekają na „tak” |
| Wielka ucieczka, Złoty interes, Poczta wojskowa | Autorowi się podobają. Rozpisane niżej, na później |
| Nasłuch, Kuchnia polowa, Nocna warta, Survivors na dwóch arenach | Autor nie zdecydował |

Liczby w projektach to pierwszy strzał i wyjdą z pomiarów.

# Zatwierdzone

## Nadgenerałowie: wykończenia pozostałych mocy

Chwyt i czternaście wykończeń już są, opis w `src/heroes/CLAUDE.md`. Te dziewięć robimy po pograniu, jeśli tamte się spodobają.

| Moc | Co się dzieje |
|---|---|
| Laser z oczu | Świeci mu z bliska w oczy, światło wychodzi uszami, a potem stoi pusty mundur |
| Rzut czym popadnie | Bierze go za nogi, kręci jak młotem i puszcza. W ścianie zostaje dziura w jego kształcie |
| Żywa kula | Przejeżdża po nim i zwija go za sobą jak dywan |
| Prędkość | Przebiega na wylot. Przez sekundę nic, a potem rywal rozjeżdża się w plastry |
| Skok w miejscu | Pojawia się w środku rywala, więc rywal pęka jak balon |
| Magnes | Wyrywa z niego wszystko z metalu: medale, guziki i sztuczną szczękę, a potem to wszystko wraca prosto w niego |
| Niewidzialność | Rywal unosi się za gardło, widać tylko pelerynę. Głowa robi dwa pełne obroty |
| Cofnięcie | Ten sam cios trzy razy, za każdym razem odpada co innego |
| Odrastanie | Wbija mu własną urwaną rękę na wylot, a ona z drugiej strony macha na pożegnanie |

# Czekają na „tak” autora

## Dodatki do tego, co jest (2 stycznia)

Wieczór to 8 rund, a minigier jest 28, więc więcej dają rzeczy działające we wszystkich naraz niż kolejne minigry. Kolejność jest zalecana.

| Pomysł | Jak działa | Praca i ryzyko |
|---|---|---|
| Kara dla ostatniego | Kto był ostatni, gra następną minigrę z wiadrem na głowie, a zwycięzca w koronie. Tylko wygląd, bez wpływu na grę | Mało. Nakładka na model generała, wspólna dla wszystkich minigier |
| Dziwna runda | Co trzecia minigra ma losowe utrudnienie: noc, śliska podłoga, mała grawitacja, wielkie głowy albo podwójne pieniądze | Średnio. Każda minigra dostaje dwa, trzy pasujące, a każde trzeba zmierzyć |
| Zakłady | Przy karcie z zasadami każdy po cichu stawia parę złotych na to, kto będzie ostatni. Na siebie nie można | Mało. Nie może wydłużać czekania i nie może dawać zarobku za specjalne przegrywanie |
| Powtórka najgłupszej śmierci | Po minigrze pięć sekund w zwolnionym tempie, a na koniec wieczoru trzy najlepsze | Najwięcej. W pokoju trzeba zapisywać ostatnie sekundy tego, co przysłał serwer |

## Drezyna (rytm i ucieczka), zamiast Na pełnej petardzie

Petarda nie miała celu i nie była trudna, a pompowanie w Okręcie autorowi się spodobało. Tu jest cel: uciec przed pociągiem.

1. Wszyscy pompują drezyny po równoległych torach, a z tyłu goni ich pancerny pociąg. **Co 20 sekund zgarnia ostatniego.** Zostaje jeden.
2. Jedzie się rytmem, tym samym co pompa w Okręcie: równo znaczy szybciej, a im szybciej, tym trudniejszy takt.
3. Przed zakrętem trzeba odpuścić, bo drezyna wypada z szyn.
4. Łopatą przestawia się zwrotnicę sąsiadowi: trafia na tor z krową albo na bocznicę. Widać to wcześniej i może zdążyć ją odbić.
5. Kogo zgarnie pociąg, ten siada na lokomotywie, rzuca węglem i zwrotnicami uprzykrza życie reszcie.

**Praca:** średnio. Rytm jest z Okrętu, a okolica i krowy z Petardy. **Ryzyko:** nie może się skończyć na samym klikaniu do taktu, więc zakręty i zwrotnice muszą coś zmieniać co kilka sekund.

## Curling generałami, zamiast Golfa

W Golfie każdy strzela sam do flagi i mało kogo obchodzi reszta. Tu jest jedna tarcza dla wszystkich.

1. Armata wystrzeliwuje generała po lodzie do namalowanej tarczy. **Punkty są dopiero na koniec rundy**, za to, gdzie kto leży, więc każdego można wybić.
2. Reszta w tym czasie szoruje lód w rytmie: można komuś wygładzić drogę, żeby przeleciał za tarczę, albo ją popsuć.
3. Strzela się od ostatniego w tabeli, a prowadzący pierwszy, więc ostatni strzał może wszystko odwrócić. Trzy rundy.

**Praca:** średnio. **Ryzyko:** przy szesnastu osobach trzeba strzelać po dwie naraz, bo czekanie byłoby za długie.

## Ocena propozycji drugiego AI (1 stycznia)

| Propozycja | Ocena |
|---|---|
| Przetarg „Wciśnij mi złom” | **Brać.** Oszukujesz konkretną osobę, a ona to pamięta w następnej rundzie. Zamiast obecnego Przetargu, który znudził się po dwóch partiach. Uprościć: jedna inspekcja, jedna sztuczka, bez zapasów na całą partię |
| Artyleria na ślepo | Najlepszy z czterech polubionych: chowanie się, podsłuch i strzał w jednym |
| Wielka ucieczka | Dobry, ale najwięcej pracy |
| Złoty interes | Dobry. Ryzyko widać na linie dźwigu |
| Poczta wojskowa | Najsłabszy z czterech: każdy pilnuje taśm, a nie ludzi |
| Wielki przekręt | Warty rozwinięcia: oszukujesz, gdy sędzia nie patrzy |
| Napad na bank | Po przeróbce Chowanego i przy Kapralu byłoby to trzecie wynoszenie łupu |
| Katapulta, Minister finansów, Ryby głosu nie mają, Ostatnia promocja | Nie. Katapulta to Golf, reszta to granie obok siebie |

## [Przetarg · Wciśnij mi złom](PRZETARG.md)

Każdy pakuje i sprzedaje własną skrzynię oraz licytuje cudze. Trzy rundy, wygra największy majątek. Do prototypu po decyzji autora.

## Artyleria na ślepo (strzelanie i nasłuch)

**Cel jednym zdaniem:** rozwal cudze działo, zanim ktoś usłyszy Twoje.

**Widok i sterowanie:** poligon z góry, cały we mgle. Widać tylko własne działo i kawałek trawy wokół. WASD pcha działo, myszą wskazuje się miejsce na mapie, lewy przycisk strzela, prawy rzuca petardę.

1. Trzy rundy po około 70 sekund. Nikt nikogo nie widzi, ale każdy strzał zdradza strzelca: wszyscy widzą błysk we mgle i słyszą, z której strony huknęło.
2. Pocisk leci około dwóch sekund i na chwilę rozwiewa mgłę tam, gdzie spadł. Kto tam stoi, tego widać.
3. **Pchanie działa skrzypi.** Słyszą to najbliżsi, więc albo się strzela, albo ucieka, ale ucieczkę też słychać.
4. **Petarda** udaje Twój wystrzał w innym miejscu. Po mgle chodzą też krowy, które skrzypią tak samo jak działo.
5. Trafiony siada do balonu. Widzi kawałek pola z góry i może raz na kilka sekund zapalić racę nad wybranym miejscem. Może pokazać prawdę albo skłamać.
6. Na ostatnie 20 sekund mgła się podnosi i wszyscy strzelają do wszystkich.

**Punkty:** 3 za rozwalone działo, 1 za trafienie tuż obok, 2 za przeżycie rundy, 1 dla balonu za racę, po której ktoś trafił.

**Na co uważać:** strzelanie w ciemno nie może być loterią, więc pole jest małe, a każdy strzał coś mówi. Kto tylko siedzi cicho, ma przegrywać.

**Praca:** średnio mało. Jeden widok, mało modeli, proste boty. Pierwsza minigra na słuch, a takiej nie mamy.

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

## Poczta wojskowa (zręczność i podrzucanie)

Najsłabsza z tej czwórki: w pierwotnej wersji każdy klika zwrotnice i patrzy na taśmy, a nie na ludzi. Żeby się z nią kłócić, trzeba ją odwrócić.

**Cel jednym zdaniem:** dobre paczki do siebie, tykające do kolegi.

**Widok i sterowanie:** sortownia z góry, pełna ruchomych taśm. WASD biega, spacja podnosi i rzuca, E przestawia zwrotnicę, przy której się stoi.

1. Dwie rundy po 80 sekund. Każdy ma swoje okienko, a paczki jadą wspólnymi taśmami.
2. Paczka z Twoim kolorem daje punkty, a cudza tylko właścicielowi. Chyba że ją podbijesz pieczątką, wtedy jest Twoja.
3. Tykająca wybucha w okienku, do którego wjedzie, i zamyka je na chwilę. Zwrotnicą wysyła się ją komu trzeba.
4. Kilka dobrych paczek z rzędu podnosi mnożnik, a wybuch go zeruje.
5. Pod koniec taśmy przyspieszają i połowa zmienia kierunek.

**Praca:** średnio. Blisko jej do Pętli (noszenie skrzyń), więc brałbym ją na końcu.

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
| Skakanie | Na pełnej petardzie |
| Bijatyka | Zamiana, Nadgenerałowie |
| Oko i pamięć | Portret pamięciowy, Kto tu jest człowiekiem |
| Planowanie | Pętla |
| Pisanie, czytanie i wiedza | Dyktando, Rozbrajanie bomby, Egzamin na generała |
| Blef i znajomość kolegów | Przemyt, Kłamca |
| Granie w parze albo w drużynie | Załoga, Zamach na ministra |
| Majsterkowanie i sprawne ręce | Warsztat, Składanie broni |
| Łamigłówka i liczenie | Enigma, Przetarg |
| Mocne nerwy i skradanie | Desant, Kapral patrzy, Chowany w graty |
| Czysty refleks | Ostatni gwóźdź |
| Słuch | nic |
