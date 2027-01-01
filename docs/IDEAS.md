# Projekty i pomysły

Tu jest to, co przed nami. Gdy coś trafi do gry, usuń stąd projekt, a opis budowy i słowa autora wpisz do `src/<minigra>/CLAUDE.md`. Opisy rzeczy zrobionych przed 29 grudnia 2026 są w historii tego pliku (`git log -- docs/IDEAS.md`).

| Projekt | Stan |
|---|---|
| Chowany w graty (kradzież), wywiad i artyleria, Wojna złomów, Zamach na ministra, na końcu wykończenia w Nadgenerałach | **Zatwierdzone 28 grudnia.** Kolejność jest w `TODO.md` |
| Widok mapy zza stołu i mgła wojny | Pomysł autora z 1 stycznia, oceniony niżej, czeka na „tak” |
| Pociąg pancerny, Okręt podwodny | Autorowi się podobają. Rozpisane niżej, czekają na „tak” |
| Nasłuch, Kuchnia polowa, Nocna warta, Survivors na dwóch arenach | Autor nie zdecydował |

## Po rozgrywce i podczas czekania

Oba pomysły spodobały się autorowi. Do realizacji później, bez zmiany ustalonej kolejności.

- **Podsumowanie całego wieczoru.** Po zakończeniu Wielkiej wojny pokaż wspólną tabelę. Dla każdej osoby podaj wygrane minigry, zdobyte ordery, średnie miejsce, zarobione pieniądze, najczęściej pokonywanego rywala i największy awans w klasyfikacji. Wyróżnij najlepsze osiągnięcia i remisy. Bez ocen graczy i wpływu na wynik wojny. Przed pracą ustal, jak liczyć remisy z rywalem i czy łączyć kilka wojen.
- **Reakcje generałów.** Gdy ktoś skończył i czeka na innych, może kliknąć salut, śmiech, oklaski, ziewnięcie albo rzut czapką. Krótka animacja własnego generała ma być widoczna dla reszty. Nie może zasłaniać gry, ujawniać ukrytej odpowiedzi, przyspieszać gotowości ani blokować przejścia dalej. Sprawdź równoczesne reakcje ośmiu osób i ograniczenie ruchu.

Liczby w projektach to pierwszy strzał i wyjdą z pomiarów.

# Zatwierdzone

## Chowany w graty: kradzież z magazynu

**Skąd nuda (pomiar na botach):** schowany rusza się przez 1–2% czasu, czyli po prostu stoi. W osiem osób szuka się raz, a chowa siedem razy, zawsze w tym samym magazynie i tak samo. Znaleziony spędza prawie połowę szukania na kopaniu gratów. Szukanie jest dobre, a chowanie nie ma celu.

**Autor wybrał wersję A:**

1. Schowani kradną: pod siebie biorą spirytus i konserwy i dreptają z nimi do okna. Punkty są za to, co się wyniesie, a nie za stanie. Szukający widzi beczkę, która przed chwilą stała gdzie indziej.
2. Szukają **dwie osoby naraz**, a każdy dalej szuka dokładnie raz. W osiem osób są więc cztery rundy zamiast ośmiu. Przy nieparzystej liczbie w ostatniej rundzie szuka jedna osoba i ma więcej czasu.
3. Znaleziony po kilku sekundach wraca przez okno jako inny grat.
4. Każda runda jest w innym miejscu: magazyn, kuchnia, kancelaria generała.

## Wielka wojna: wywiad i artyleria (autor się zgodził)

**Wywiad.** Rozkaz „Szpieg” za 2 zł, na wybrane państwo. W następnej rundzie, gdy wszyscy wydają rozkazy, **widać na żywo strzałki, które ta osoba właśnie rysuje**, bez liczby wojska, i jej tajne zadanie. Podglądany dowiaduje się dopiero po rundzie, że ktoś patrzył, ale nie kto. Bronić się można tylko zmyłką: narysować jedno i zmienić w ostatniej sekundzie. Szpieg zajmuje jeden z trzech rozkazów, więc kosztuje też czas.

**Artyleria.** Budynek „Bateria” za 5 zł, zamiast fabryki albo koszar. Widać go na mapie, więc sąsiad ma się czego czepiać. Rozkaz „Ostrzał” za 2 zł sięga dwie prowincje dalej i trafia po przerzutach, a przed bitwami: burzy mur, a gdzie muru nie ma, zabiera dwóch żołnierzy. Sama ziemi nie zdobywa. Kto wymaszerował, temu nic nie zrobi.

**Balans:** nowe boty `spy` i `gunner` nie mogą wygrywać częściej niż zwykły, a samotny lider ma dalej wygrywać około jednej wojny na cztery.

## Wielka wojna: widok zza stołu i mgła wojny (pomysł autora, czeka na „tak”)

Autor: „widzimy więcej swoich rzeczy bliżej, może więcej prowincji zrobić i swojego generała przy stole, żeby było odczucie wydawania rozkazów, fog of war, fajnie zbalansować, ale żeby to nie było jakieś trudne”. Mamy być skupieni na granicach własnego państwa i wiedzieć, co dzieje się dalej, „tylko nie za dużo, chyba że coś tam mamy”.

**Ocena: dobry pomysł, i daje sens wywiadowi.** Dziś każdy widzi wszystko, więc szpieg nie miałby czego sprzedawać.

1. **Siedzisz przy stole.** Kamera jest nisko, za plecami własnego generała, a mapa jest obrócona tak, że własne państwo leży najbliżej. Rozkaz to ruch ręki: generał pcha figurkę kijem, stawia budynek, przybija pieczątkę. Kółko myszy albo Q pokazuje cały stół.
2. **Trzy poziomy wiedzy, bez nowych zasad do nauczenia:**

| Gdzie | Co widać |
|---|---|
| Własne prowincje i wszystko, co z nimi graniczy | Wszystko, jak teraz |
| Dalej | Kolor właściciela i dym tam, gdzie była bitwa. Wojsko i budynki pod chmurką |
| Tam, gdzie masz szpiega albo skąd strzela bateria | Wszystko, na dwie rundy |

3. **Jawne zostają** ranking, potęga i wyniki bitew. Inaczej nie wiadomo, na kogo się zmówić, a o to są kłótnie na Discordzie.
4. **Prowincji na razie tyle samo (32).** Przy ośmiu graczach, trzech rozkazach i ośmiu rundach więcej ziemi znaczyłoby mniej wojen: każdy miałby co brać bez bicia się. Wrażenie większej mapy da zbliżenie. Gdyby po pograniu było za ciasno, następny krok to 40 prowincji i cztery rozkazy, razem.

**Balans:** boty muszą dostać tę samą mgłę, inaczej oszukują. Lider ma dalej wygrywać około jednej wojny na cztery.

## Wojna złomów (pomysł autora: każdy buduje swoje auto, a potem bitwa)

**Ocena: najlepszy pomysł z tej partii.** Decyzje przed walką i walka z ich skutkami to coś, czego nie ma żadna minigra. Pojazdy ma już Rajd, Załoga i Warsztat, więc losowanie musi pilnować, żeby nie trafiały się obok siebie.

1. Auto ma cztery miejsca: podwozie, przód, dach i tył. Z każdego rodzaju losują się trzy części, **te same dla wszystkich**. Nie ma więc jednego najlepszego auta na zawsze, a wygrywa ten, kto zobaczy dobre połączenie.
2. Składa się 20 sekund. Części ważą, a ciężkie auto jest wolne, ale trudno je zepchnąć.
3. **Widok z auta** (autor, 1 stycznia): siedzi się za kierownicą. Przed sobą widać własną maskę z tym, co się na niej zamontowało, a u góry lusterko, w którym widać, kto siedzi na ogonie. Gdy odpadnie drzwi albo dach, widać przez dziurę.
4. Trzy bitwy po 45 sekund na dużej arenie. Przed następną każdy widzi cudze auta i wymienia jedną część, a ostatni w tabeli wybiera na końcu, czyli wie najwięcej. Dzięki temu na każde połączenie da się odpowiedzieć.
5. Części odpadają po trafieniu, tak jak w Rajdzie. Rozbity siada do dźwigu i zrzuca na resztę złom.
6. **Połączenia mają wynikać z tego, co części robią, a nie z ukrytych premii:**

| Połączenie | Co daje | Co na to pomaga |
|---|---|---|
| Rozlewacz oleju i miotacz ognia | Płonąca kałuża | Armatka wodna |
| Armatka wodna i prądnica | Mokrego kopie dwa razy mocniej | Olej: po nim woda spływa |
| Magnes i piła | Złapany nie ucieka spod piły | Klin i rakieta |
| Klin i rakieta | Przewraca na dach | Ciężkie podwozie |
| Działo i lekkie podwozie | Odrzut robi za napęd | Harpun |
| Harpun i kolce | Wciąga na kolce | Magnes: wyrywa harpun |

**Z 20 mechanik drugiego AI biorę siedem**, bo reszta tylko dołożyłaby zamieszania:

| Mechanika | W tej grze |
|---|---|
| Jedna z trzech (5), zestawy (6), kontry (7) | Składanie auta i tabela połączeń wyżej |
| Jeden zasób, dwa użycia (8) | Akumulator napędza i broń, i dopalacz. Strzelasz albo uciekasz |
| Zapowiedź zagrożenia (9) | Dźwig rzuca cień, zanim spadnie złom |
| Szansa na odrobienie (11) | Ostatni wybiera część po wszystkich i dostaje jedną dodatkową do wyboru |
| Kurcząca się strefa (12) | Ściany złomowiska zjeżdżają się jak prasa. W ostatnich 15 sekundach nie ma gdzie uciekać |

**Balans:** każdą część i każde połączenie mierzy się osobno na botach. Dobre połączenie ma wygrywać około półtora raza częściej niż po równo, żadna pojedyncza część nie więcej niż ćwierć ponad równo, a auto złożone na oślep ma przegrywać.

## Zamach na ministra (uwaga autora: VIP ma być prawdziwym zamachem)

**Ocena: zgoda, i ma zastąpić VIP-a z tortami, a nie stanąć obok.** Tort to był mój pomysł, a autor od początku widział strzelców na dachach. Tłum, trasa, zamiana stron i bieganie zostają. Dochodzą dachy, luneta z Zawodów snajperskich i planowanie.

1. Cztery rundy, każdy dwa razy broni i dwa razy atakuje, jak teraz.
2. **Planowanie, 20 sekund:** ulica z góry, z dachami, oknami i zaułkami. Każda strona widzi tylko swoich. Obrona zna trasę, a zamachowcy wiedzą, że to jedna z dwóch.
3. **Obrona wybiera miejsce:**
   - *dach:* luneta, z góry widać okna i tłum, ale strzał do cywila dużo kosztuje. Na dachach są najwyżej dwie osoby,
   - *przy ministrze:* zasłania go sobą albo powala na ziemię na dwie sekundy,
   - *w tłumie po cywilnemu:* podchodzi, sprawdza i zatrzymuje. Zamachowcy nie wiedzą, kto to.
4. **Zamachowiec wybiera sposób:**
   - *strzelec w oknie:* mierzy trzy sekundy, a wtedy błyszczy mu luneta,
   - *bomba:* zostawia walizkę albo wózek na trasie i sam ją odpala, ale ktoś może ją wcześniej wynieść,
   - *z bliska:* pistolet pod gazetą, trzeba podejść na trzy metry.
5. **Minister ma trzech sobowtórów.** Trafionego wynoszą, a z limuzyny wysiada następny. Jeden dobry strzał nie kończy więc rundy.
6. Zatrzymany albo zastrzelony wraca po sześciu sekundach z innej strony.

**Na co uważać:** snajper bez celu się nudzi, więc musi móc zejść po drabinie i zmienić dach. Minister jest zmyślony i nie przypomina nikogo prawdziwego.

## Nadgenerałowie: chwyt i wykończenia (pomysł autora, robimy później)

29 grudnia autor zapytał, czy bardziej zaawansowana walka to przesada, i podał przykłady: łapanie, podbródkowe, klaśnięcie z bliska, od którego pęka głowa, i mocny cios w brzuch na wylot. Zgodził się na chwyt i krótkie wykończenia: „wymyśl ich więcej, zapisz teraz i dodamy później”. Komba, blok i lista ruchów do zapamiętania to przesada, bo minigra trwa parę minut, a część osób gra w nią pierwszy raz.

**Zasady**

- **Chwyt** to jeden nowy klawisz. Złapany wisi najwyżej sekundę, potem leci tam, gdzie patrzy łapiący: przez budynek albo w innego gracza. Zryw wyrywa z chwytu, a cios od kogoś z boku go przerywa. Chwyt przegrywa ze zwykłym ciosem, a wygrywa z ładowaniem mocnego.
- **Wykończenie** działa tylko z bliska i tylko na kimś, komu zostało najwyżej 25% sił. Nie ma osobnego klawisza: decyduje to, czym się bije i z której strony.
- Trwa najwyżej 0,7 s. Bijący stoi wtedy w miejscu i można go trafić. Trafiony puszcza, a ofiara ucieka i przez chwilę nikt jej nie poprawi.
- Kamera ofiary pokazuje jej koniec, a reszcie nikt kamery nie zabiera.
- Punkty jak za zwykłe pokonanie. Inaczej wszyscy czekaliby z ostatnim ciosem.
- W zasadach to jeden stan i numer wykończenia. Każde następne to już tylko widok w `ui/world.ts` i części z `ui/gore.ts`, więc można je dokładać po jednym. Dźwięki z tego, co jest.

**Dla każdego**

| Kiedy | Co się dzieje |
|---|---|
| Naładowany mocny w brzuch | Pięść wychodzi plecami. Rywal wisi na ręce, patrzy na dziurę i dopiero z niej zjeżdża |
| Zwykły z serii, od dołu | Podbródkowy: głowa odlatuje w górę, a ciało jeszcze stoi i salutuje. Głowa spada po chwili |
| Chwyt z przodu | Osiłek wbija głową w jezdnię, zostają nogi. Śmigacz zabiera w górę i puszcza. Kombinator wyrywa wąsy, a za nimi idzie cała głowa |
| Chwyt od tyłu | Złamanie na kolanie, dwa kawałki lecą w dwie strony |
| Zryw w leżącego | Ląduje na nim obiema nogami. Zostają buty, czapka i kałuża |
| Rywal przy ścianie | Głowa przez ścianę. Z drugiej strony budynku widać samą głowę, zdziwioną |

**Dla mocy, każda ma własne**

| Moc | Co się dzieje |
|---|---|
| Laser z oczu | Świeci mu z bliska w oczy, światło wychodzi uszami, a potem stoi pusty mundur |
| Wielka pięść | Wbija go w ziemię jak pal, w trzech uderzeniach, aż zostaje sama czapka |
| Klaśnięcie | Głowa między dłońmi pęka, a czapka wylatuje w górę i siada z powrotem na szyi |
| Rzut czym popadnie | Bierze go za nogi, kręci jak młotem i puszcza. W ścianie zostaje dziura w jego kształcie |
| Żywa kula | Przejeżdża po nim i zwija go za sobą jak dywan |
| Prędkość | Przebiega na wylot. Przez sekundę nic, a potem rywal rozjeżdża się w plastry |
| Skok w miejscu | Pojawia się w środku rywala, więc rywal pęka jak balon |
| Magnes | Wyrywa z niego wszystko z metalu: medale, guziki i sztuczną szczękę, a potem to wszystko wraca prosto w niego |
| Gumowe ręce | Łapie za głowę i za nogi, rozciąga jak gumę i nie puszcza na czas |
| Kolos | Bierze go w dwa palce i pstryka za horyzont albo zgniata jak puszkę |
| Niewidzialność | Rywal unosi się za gardło, widać tylko pelerynę. Głowa robi dwa pełne obroty |
| Cofnięcie | Ten sam cios trzy razy, za każdym razem odpada co innego |
| Złodziej | Wyciąga mu serce, ogląda i chowa do kieszeni, a rywal jeszcze klepie się po swojej |
| Rozdwojenie | Jedna kopia ciągnie za ręce, druga za nogi |
| Odrastanie | Wbija mu własną urwaną rękę na wylot, a ona z drugiej strony macha na pożegnanie |

**Kolejność:** najpierw chwyt, brzuch, podbródkowy i Klaśnięcie, czyli to, o co prosił autor. Potem Rozdwojenie, Gumowe ręce, Wielka pięść, Kolos i Złodziej, bo najbardziej widać je z daleka. Reszta po pograniu, jeśli pierwsze się spodobają.

**Do sprawdzenia:** czy lepszy gracz nadal wygrywa 50–65% i czy nikt nie czeka z ciosem, aż rywal spadnie do 25%.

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
| Jazda i latanie | Rajd, Dwupłatowce, dojdzie Wojna złomów |
| Skakanie | Tor pułapek |
| Bijatyka | Zamiana, Nadgenerałowie |
| Oko i pamięć | Portret pamięciowy, Kto tu jest człowiekiem |
| Planowanie | Pętla |
| Pisanie, czytanie i wiedza | Dyktando, Rozbrajanie bomby, Egzamin na generała |
| Blef i znajomość kolegów | Przemyt, Kłamca |
| Granie w parze albo w drużynie | Załoga, VIP |
| Majsterkowanie i sprawne ręce | Warsztat, Składanie broni |
| Łamigłówka i liczenie | Enigma, Przetarg |
| Mocne nerwy i skradanie | Desant, Kapral patrzy, Chowany w graty |
| Czysty refleks | Ostatni gwóźdź |
| Słuch | nic |
