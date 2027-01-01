# Projekty i pomysły

Tu jest to, co przed nami. Gdy coś trafi do gry, usuń stąd projekt, a opis budowy i słowa autora wpisz do `src/<minigra>/CLAUDE.md`. Opisy rzeczy zrobionych przed 29 grudnia 2026 są w historii tego pliku (`git log -- docs/IDEAS.md`).

| Projekt | Stan |
|---|---|
| Wykończenia dziewięciu pozostałych mocy w Nadgenerałach | Zatwierdzone 29 grudnia, po pograniu |
| Pociąg pancerny, Okręt podwodny | Autorowi się podobają. Rozpisane niżej, czekają na „tak” |
| Nasłuch, Kuchnia polowa, Nocna warta, Survivors na dwóch arenach | Autor nie zdecydował |

## Po rozgrywce i podczas czekania

Do realizacji później, bez zmiany ustalonej kolejności.

- **Podsumowanie całego wieczoru.** Po zakończeniu Wielkiej wojny pokaż wspólną tabelę. Dla każdej osoby podaj wygrane minigry, zdobyte ordery, średnie miejsce, zarobione pieniądze, najczęściej pokonywanego rywala i największy awans w klasyfikacji. Wyróżnij najlepsze osiągnięcia i remisy. Bez ocen graczy i wpływu na wynik wojny. Przed pracą ustal, jak liczyć remisy z rywalem i czy łączyć kilka wojen.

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

## Ocena propozycji drugiego AI (1 stycznia)

| Propozycja | Ocena |
|---|---|
| Przetarg „Wciśnij mi złom” | **Brać.** Oszukujesz konkretną osobę, a ona to pamięta w następnej rundzie. Zamiast obecnego Przetargu, który znudził się po dwóch partiach. Uprościć: jedna inspekcja, jedna sztuczka, bez zapasów na całą partię |
| Podsumowanie wieczoru, reakcje generałów | **Brać.** Mało pracy, a działa między wszystkimi grami |
| Na pełnej petardzie | **Dobry następca Toru pułapek**, który autora męczy. Skakania między pojazdami nie ma nigdzie. Wtedy Pociąg pancerny odpada, bo to znowu bieganie z przeszkodami |
| Artyleria na ślepo | Najlepszy z czterech polubionych: chowanie się, podsłuch i strzał w jednym |
| Wielka ucieczka | Dobry, ale najwięcej pracy |
| Złoty interes | Dobry. Ryzyko widać na linie dźwigu |
| Poczta wojskowa | Najsłabszy z czterech: każdy pilnuje taśm, a nie ludzi |
| Wielki przekręt | Warty rozwinięcia: oszukujesz, gdy sędzia nie patrzy |
| Napad na bank | Po przeróbce Chowanego i przy Kapralu byłoby to trzecie wynoszenie łupu |
| Katapulta, Minister finansów, Ryby głosu nie mają, Ostatnia promocja | Nie. Katapulta to Golf, reszta to granie obok siebie |

## [Na pełnej petardzie](PETARDA.md)

Zjazd wojskowymi wózkami bez hamulców. Przeskakujesz między fotelami, po pudle wracasz do wyścigu na hełmie. Wygrywa pierwszy na mecie. Zapisany pomysł, bez decyzji o wymianie Toru pułapek.

## [Przetarg · Wciśnij mi złom](PRZETARG.md)

Każdy pakuje i sprzedaje własną skrzynię oraz licytuje cudze. Trzy rundy, wygra największy majątek. Do prototypu po decyzji autora.

## Pociąg pancerny (akcja)

**Cel jednym zdaniem:** dobiegnij do lokomotywy, zanim ktoś odczepi Twój wagon.

**Widok i sterowanie:** kamera zza pleców. WASD to bieg, spacja skok, Ctrl kładzie się na dachu, lewy przycisk pcha, a E ciągnie dźwignię.

1. Trzy przejazdy po około 70 sekund: o świcie, w burzy i nocą. Wszyscy startują na ostatnim z dziesięciu wagonów. Skład jest co przejazd inny.
2. Każdy wagon to inny kłopot: po cysternie się zjeżdża, w węglarce grzęźnie, z kuchni polowej leci dym, a w wagonie z gęśmi są gęsi.
3. **Tunel** zapowiada gwizd: kto nie leży, tego zmiata na sam koniec. Słup przeskakuje się albo obchodzi.
4. **Dźwignia między wagonami.** Trzyma się ją dwie sekundy, a wtedy wszystko z tyłu odjeżdża razem z ludźmi. Odblokowuje się dopiero, gdy przebiegła za nią połowa graczy. Dzięki temu pierwszy nie odczepi wszystkich na starcie, za to środek stawki ma o czym myśleć.
5. Odczepieni siadają na drezynę. Kto równo pompuje, ten dogania pociąg i wskakuje na koniec. Nikt nie odpada.
6. Kto pierwszy złapie hamulec w lokomotywie, ten hamuje, a wszyscy, którzy jeszcze stoją, lecą na twarz.

**Punkty:** 5, 3, 2 i 1 za kolejność w lokomotywie, 1 za każdego odczepionego i 1 za wepchnięcie kogoś pod tunel.

**Na co uważać:** z daleka przypomina Tor pułapek. Różni się tym, że wszyscy biegną naraz i sami są dla siebie pułapką.

**Praca:** średnio dużo. Ruch i skoki są z Toru pułapek, a pociąg jedzie tylko na niby: rusza się okolica.

## Okręt podwodny (chaos i kombinowanie)

**Cel jednym zdaniem:** wody nie da się wylać, więc przepompuj ją komuś innemu.

**Widok i sterowanie:** przekrój okrętu z boku, jak w domku dla lalek, więc widać wodę u wszystkich. A i D to bieg po swoim przedziale, a E łata dziurę, kręci zaworem albo pompuje, zależnie od tego, przy czym się stoi.

1. Dwie rundy po 75 sekund. Każdy ma swój przedział i dwóch sąsiadów. Okręt jest w kółko, więc ostatni sąsiaduje z pierwszym.
2. Kadłub przecieka. Dziurę zatyka się tym, co jest pod ręką: kapciem, chlebem, orderem. Prowizorka po chwili puszcza.
3. **Dwie pompy, po jednej do każdego sąsiada.** Gdy obaj pompują tą samą rurą, wygrywa ten, kto robi to w lepszym rytmie, a nie szybciej wali w klawisz.
4. **Zawór:** co 20 sekund można na chwilę zakręcić swoją rurę. Dobrze wciśnięty odbija wodę temu, kto pompował.
5. Co 20 sekund spada bomba głębinowa i robi dziurę u tego, kto ma najsuszej.
6. Komu woda sięgnie sufitu, ten wylatuje wyrzutnią torped. Dalej gra w skafandrze: pływa wokół okrętu z wiertarką i wybiera, komu zrobić dziurę.

**Punkty:** za kolejność, w jakiej się toniono, i po 1 za każdego, kto utonął w Twojej wodzie.

**Na co uważać:** dwóch sąsiadów może dogadać się na trzeciego. To ma się dziać, bo o to są kłótnie na Discordzie, ale co rundę każdy siedzi obok kogo innego, a pompa po chwili się przegrzewa.

**Praca:** średnio. Jeden widok, mało ruchu, a boty są proste.

# Do rozwinięcia na życzenie autora

Autorowi podobają się poniższe cztery pomysły. Kolejność realizacji pozostaje otwarta. Cel to około 90 sekund wspólnej gry dla 5–8 osób.

- **Złoty interes.** Każdy steruje dźwigiem nad wspólnym transportem. Można przechwycić cudzy ładunek w powietrzu. Każdy kolejny przedmiot zwiększa mnożnik. Rozładunek zabezpiecza pulę, a przeciążenie zrywa linę i odbiera cały niezapisany łup.
- **Wielka ucieczka.** W przekroju ziemi widać wspólny teren obozu. Kopiesz tunele, łączysz się z cudzymi, zasypujesz przejścia i odkrywasz pomieszczenia. Wybór jednego z trzech narzędzi otwiera różne drogi. Na końcu trzeba ominąć reflektory.
- **Poczta wojskowa.** Wszyscy przełączają zwrotnice wspólnej sieci taśm. Za serię prawidłowych dostaw rośnie mnożnik. Można zatrzymać cudzą taśmę albo skierować na nią uszkodzoną paczkę. W finale taśmy przyspieszają, część zmienia kierunek.
- **Artyleria na ślepo.** Działa ukryte we mgle zdradzają się hukiem, błyskiem i śladem pocisku. Ostrzał, ruch i rozpoznanie zużywają wspólny zapas energii gracza. Fałszywy sygnał może sprowokować ostrzał pustego miejsca. Na ostatnie 20 sekund mgła znika.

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
| Jazda i latanie | Rajd, Dwupłatowce, Wojna złomów |
| Skakanie | Tor pułapek |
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
