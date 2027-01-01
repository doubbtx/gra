# Czytelność na PC · 26 minigier i mapa

**Zacznij od wspólnej belki i konkretnej gry, którą masz zmienić.** Jeden arkusz odpowiada za słaby kontrast nicków w wielu grach. W Kłamcy już istnieje napis „Twój ruch”, a w Portrecie już jest licznik braków. Doprecyzuj je tam, gdzie gracz patrzy przed kliknięciem.

Stan kodu `c8177a6` · mysz i klawiatura · Chromium 1366×768 · 26 osobnych stron i ekran rozkazów. Pełny kadr każdej gry sprawdzony przy jednym momencie partii. Pozostałe sytuacje opisano na podstawie kodu i wskazano próby do wykonania. To historyczny pomiar. Późniejsze zmiany w Egzaminie, [pięciu kolejnych grach](AUDYT-CZASU.md#pięć-poprawionych-gier) i próby dla wszystkich gier opisuje [audyt czasu i decyzji](AUDYT-CZASU.md). Telefon służy autorowi do podglądu.

## Standard UI dla wszystkich minigier

Stosuj przy poprawianiu obecnych minigier i projektowaniu nowych. Na PC gracz powinien rozumieć sytuację bez otwierania instrukcji i bez dźwięku.

### Legenda kolorów

| Kolor komunikatu | Znaczenie | Przykład na ekranie |
|---|---|---|
| Żółty lub złoty | Twoja kolej, dostępna akcja lub ważna wskazówka | „Twój ruch · 5 s” przy kartach |
| Zielony | Potwierdzenie, sukces lub ukończone zadanie | „✓ Głos oddany” po przyjęciu głosu |
| Czerwony | Zagrożenie, błąd lub strata | „−10 s za błąd” przy zegarze bomby |
| Biały lub kremowy | Neutralna informacja na ciemnym tle | „Gra Guzik” |

Na jasnym tle używaj ciemnych liter. Kolor uzupełnij słowem, symbolem lub kształtem, żeby komunikat był czytelny także w szarości. Przy blokadzie pokaż kłódkę i powód, np. „Brakuje 15 zł”. Kolory mundurów i przedmiotów zachowują swoje znaczenie w grze.

### Siedem pytań kontrolnych

Sprawdź każdą fazę z perspektywy gracza. Odpowiedź powinna być widoczna wtedy, gdy jest potrzebna, blisko miejsca decyzji.

1. **Czy teraz moja kolej?** Wskaż, kto działa lub czy wszyscy grają jednocześnie.
2. **Co mogę zrobić?** Pokaż dostępną akcję i aktualny klawisz.
3. **Ile mam czasu?** Oddziel czas na decyzję od czasu rundy. Koniec czasu wygląda wszędzie tak samo: na 20 sekund przed końcem czerwony pasek „Zostało 20 sekund”, a potem duże cyfry od dziesięciu (w fazach krótszych niż 35 sekund od pięciu). Robi to `src/ui/ending.ts`, więc nie dodawaj własnego odliczania. Jeśli cyfry coś zasłaniają, przesuń `.ending` w stylu tej minigry.
4. **Dlaczego coś nie działa?** Przy zablokowanej akcji podaj brakujący warunek lub czas oczekiwania.
5. **Co właśnie się wydarzyło?** Pokaż skutek akcji. Rozróżnij wysłanie i przyjęcie odpowiedzi.
6. **Kto mi to zrobił?** Wskaż sprawcę, jeśli zasady pozwalają ujawnić jego tożsamość.
7. **Ile zyskałem albo straciłem?** Przy odpowiednim liczniku pokaż zmianę ze znakiem i jednostką.

Jeden komunikat może odpowiedzieć na kilka pytań. W Kłamcy „Twój ruch · 5 s” przy kartach wystarczy, by gracz wiedział, kto gra i ile czasu zostało.

## Instrukcja dla kolejnego AI

1. Sprawdź `git diff c8177a6 HEAD -- src/ui src/game src/<gra>` i lokalne zmiany. Otwórz odpowiedni rozdział poniżej, lokalny `CLAUDE.md` oraz [zgłoszenia](BUGS.md). Jeśli kod się zmienił, powtórz tylko scenę, której dotyczy zmiana. [Poprzednie pięć opisów](KOMUNIKATY.md) rozwija te same przypadki.
2. **Kadr** oznacza stan widziany na PC. **Kod** oznacza zachowanie wynikające z plików. **Próba** i **propozycja** pozostają do weryfikacji. Kierunek zaakceptowany przez autora i propozycja AI to osobne rzeczy.
3. Zacznij od stanu gry, potem zmieniaj tekst i wygląd. Użyj `round.me`, bieżącej fazy i istniejącego warunku dostępności akcji. Zdarzenia odbieraj z `advance`. Przy powrocie do pokoju odbuduj komunikat ze stanu. Nie pokazuj lokalnego kliknięcia jako potwierdzonego wyniku.
4. Po zmianie uzupełnij tę samą kartę o wersję, kadr przed i po, wynik próby oraz to, co pozostało. Wystarczy jeden wpis dla elementu wspólnego i odnośniki do wyjątków. Zmiana czcionki nie zamyka zgłoszenia o regule gry.

## Uwagi już przekazane drugiemu AI

Tylko kontekst ze zrzutów rozmowy autora. Poniższe tematy **już trafiły do drugiego AI**. Nie zakładaj, że są wdrożone. Nie dodawaj ich ponownie do kolejki.

- **Kłamca.** Za mało czasu na wybór, partia idzie dalej bez wybrania karty.
- **Ostatni gwóźdź.** Ruch ręki wygląda jak puszczenie mimo odrzucenia uderzenia. Autor rozważa usunięcie szturchania.
- **Portret pamięciowy.** Usunąć przeszkadzanie przez podmienianie cech. Samo zapamiętanie jest wystarczająco trudne.
- **Tempo.** Dłuższa partia jest w porządku, Chowany w graty się dłuży. Dawne 90 s jest punktem odniesienia. Zobacz już wybraną [wersję Chowanego](IDEAS.md#chowany-w-graty-kradzież-z-magazynu).
- **Golf armatni.** Poprawa przekazana drugiemu AI. **Wojna złomów** była opisana z kamerą z auta. Usuniętej gry nie ma w obecnej 26, a dawna uwaga nie zleca jej przywrócenia. Zachowaj ustaloną kolejność prac.

**Późniejsze uwagi z tej rozmowy.** Przetarg nudzi po dwóch partiach. [Wciśnij mi złom](PRZETARG.md) jest zapisanym pomysłem przebudowy. Tor pułapek frustruje i jest odbierany jako zapychacz. Przyczyna wymaga próby. Nowej wersji Toru nie uzgodniono.

## Co pokazywać podczas gry

- **Czyja kolej?** W grze turowej obok własnej akcji daj „Twój ruch · 5 s” lub „Gra Pompa”. Gdy grają wszyscy, podaj czasownik i przedmiot, np. „Wybierz mundur”. Oddziel czas ruchu od czasu całej partii.
- **Dlaczego nie działa?** Przy zablokowanym przycisku pokaż brakującą rzecz, kwotę lub czas, np. „Brakuje 15 zł”, „Ładowanie · 1,2 s”. Jeżeli czynność jest niedostępna, jej skrót też nie może wyglądać na aktywny.
- **Czy zostało przyjęte?** Rozróżnij „Wysyłam”, „Głos oddany” i „Czekamy na resztę”. Jeśli po oddaniu gracz nadal może działać, pokaż tę czynność. Po utracie połączenia nie zgaduj, ile osób jeszcze myśli.
- **Co mnie trafiło i co dalej?** Przyczynę i skutek połącz w jednym miejscu. „Guzik wytrącił nabój” ma sens dla ofiary. Rywalowi odpowiada „Masz nabój”. Nie ujawniaj przy tym ukrytej pozycji, tożsamości ani dobrej odpowiedzi.
- **Kolejność.** Pilna reakcja przed zmianą roli, ta przed potwierdzeniem wyniku, wynik przed dowcipem. Trwały stan utrzymuj aż się zmieni. Krótki efekt może zniknąć, a instrukcja powinna wrócić, jeśli wciąż pasuje. Nie przykrywaj celownika, ręki, przedmiotu ani ścieżki biegu.
- **Wspólne elementy.** `src/ui/chip.ts` i `chips.css` obsługują wynik. `src/ui/cards.ts` i `cards.css` obsługują zasady, pauzę i podsumowanie. Przy `openShell` korzystaj z `src/ui/panel.ts` i `panel.css`. Reguła `.note:not(:empty) + .tip` chowa poradę, więc stała informacja o kolejce nie może zależeć od tego pola. Starsze gry mają własne widoki. Zachowaj Rubik, obrysy, papier i pełnoekranową scenę. Własne nazwy w HTML przepuszczaj przez `plain`.

## Kolory, ciemne obiekty i czytelność

**Pomiar.** Uruchom `node docs/ui/kontrast.mjs` z katalogu gry w Node 24. Oblicza kontrast sRGB dla 14 mundurów z przebieralni i par z arkuszy. Progi kontrolne na podstawie [WCAG 2.2](https://www.w3.org/TR/WCAG22/#contrast-minimum) to 4,5 do 1 dla zwykłego tekstu, 3 do 1 dla dużego i dla potrzebnych do rozpoznania granic kontrolek. Jako duży traktuj co najmniej 24 px lub około 19 px przy pogrubieniu. To pomiar kolorów, bez efektów na krawędzi i ruchu sceny. Nawet przy nieaktywnym przycisku utrzymaj czytelną informację o powodzie blokady.

| Para ze sprawdzanej wersji | Kontrast | Decyzja do próby |
|---|---:|---|
| Papier `#f7eedf` i atrament `#241f2b` | 13,98 | Podstawowy tekst i czytelne klawisze |
| Złoto `#ffbf3a` i atrament | 9,78 | Akcja lub licznik, ciemne litery na złocie |
| Biel na złocie | 1,65 | Zamienić litery na atrament |
| Papier na czerwieni `#c32633` | 5,01 | Krótkie ostrzeżenie z tekstem lub znakiem |
| Biały nick na tle Guzika | 3,97 | Przyciemnić tło pod napisem |
| Złoty nick na tle Guzika | 2,41 | Biały nick na ciemniejszym tle, własna złota ramka |
| Portret, „Brakuje…” | 3,46 | Ważny stan pokazać na kryjącym podkładzie |
| Enigma, litery na szarym, żółtym i zielonym | 2,08 / 2,41 / 3,46 | Pełny atrament daje 6,31 / 6,66 / 4,65 |

**Wspólna belka.** Dla podstawowych reguł `.chips` przy mieszance 78% munduru z `#17131c` poniżej progu 4,5 są 3 z 14 białych nicków i 7 z 14 złotych. Prototyp Portretu stosuje 55% munduru i 45% ciemnego tła oraz biały nick. Najsłabszy wynik to 4,67 na żółtym, wszystkie 14 przechodzą. Zachować złotą ramkę właściciela, czapkę i nazwisko. Sprawdzić lokalne nadpisania kolorów, półprzezroczystości i pseudosymbole przed zastosowaniem globalnie. Zmienić tło tekstu, bez przemalowywania generała.

**Czarny mundur, czarna rzecz albo puste miejsce?** Czarny `#2b2a33` i granat Portretu `#33405c` mają zaledwie 1,37. W Portrecie między nimi już jest jasna ramka. Zachować ją. Na jasnej mapie śnieżnej ten sam przedmiot potrzebuje drugiej, ciemnej krawędzi. W ruchu sprawdzić sylwetkę na cieniu, niebie i po rozbłysku. W 3D rozjaśniać lokalnie krawędź przedmiotu, który gracz ma prawo widzieć. W skradaniu nie podświetlać ukrytych rywali.

| Sytuacja | Odczyt również bez barw |
|---|---|
| Mam czarną część | Pełna sylwetka, jasny brzeg i nazwa |
| Nie mam części | Puste gniazdo, przerywany obrys i „Brak koła” |
| Nie mogę teraz użyć | Symbol blokady i przyczyna, np. „Najpierw oś” |
| Wskazuję opcję | Podwójna ramka fokusu, ten sam sygnał myszą i z klawiatury |
| Wybrałem opcję | Trwały znacznik wyboru i nazwa. Potwierdzenie wyboru nie mówi jeszcze, czy odpowiedź jest poprawna |
| Cudzy efekt lub obrażenia | Ikona, nazwa sprawcy, jeśli jawny, oraz liczba ze znakiem |
| Ostrzeżenie | Kształt i ruch przed trafieniem, stała wersja przy ograniczeniu animacji |

Wycisz dźwięk i w narzędziach przeglądarki włącz na chwilę `document.documentElement.style.filter = 'grayscale(1)'`. Sprawdź kluczowe akcje i usuń filtr. Nie przyciemniaj całej kontrolki z tekstem przez `opacity`, jeśli nadal trzeba ją odczytać. Oceniaj też to, czy dwa podobne obiekty można odróżnić w ruchu.

## Dwa przykłady w działającej grze

**Kłamca.** Ustawiono testowo kolej gracza po rozdaniu. Te same karty, pusta pula i zegar. Obok „Twój ruch” pojawiają się sekundy pozostałe na decyzję, a przy ręce widać zakres 1–3, sposób wyboru oraz zatwierdzenie. „Sprawdzam!” wyjaśnia brak celu. Próbne przyciemnienie tła nicków do 61% jest pośrednie. Do dalszej próby wybierz 55% jak w Portrecie.

![Kłamca przed zmianą](ui/klamca-przed.png)

![Kłamca po tymczasowej zmianie wyglądu](ui/klamca-propozycja.png)

**Portret.** Wybrano kask i gitarę, brakuje munduru. Licznik jest uzupełniony nazwą brakującej cechy. Cyfry leżą na ciemnym kwadracie. Widać nazwy kolorów, zaznaczenia i opcje sterowania. Znak wyboru oznacza tylko własną decyzję. W gotowej wersji tekst „Potem Enter” ma się pojawić wyłącznie wtedy, gdy po wyborze można od razu oddać portret.

![Portret przed zmianą](ui/portret-przed.png)

![Portret po tymczasowej zmianie wyglądu](ui/portret-propozycja.png)

Kadry przed i po powstały w tej samej zatrzymanej klatce każdej gry. Zmienione elementy HTML i CSS wprowadzono tylko na czas zrzutów. Nie są działającą implementacją przycisków ani zmianą zasad.

## Karty wszystkich minigier

Numeracja według `src/campaign/data/minigames.ts`. W nagłówku jest klucz strony i sekunda zrzutu przy ziarnie 11. Ścieżki względne odnoszą się do `src/<klucz>/`. Opis dotyczy **obecnej gry**. Przy każdej karcie wskazano jedną rzecz, którą da się sprawdzić bez ponownego audytu.

### 01 · Jeden nabój · one-bullet · 5 s

[Zobacz kadr z gry](ui/kadry/one-bullet.webp)

**Kadr i kod.** Na jasnym dworcu jest mały celownik. W `src/ui/overlay.ts` stan naboju łączy kolor i rysunek, jest też kompas do amunicji. W `src/data/texts.ts` już jest porada po utracie naboju.

**Próba.** Spudłuj przy jasnym wagonie i w ciemnym magazynie. W pustym celowniku zostaw przerwę, w pełnym sylwetkę naboju, oba w podwójnym obrysie. Po utracie amunicji kierunek do naboju musi pozostać widoczny po zniknięciu porady. Nie dodawaj kolejnego pełnoekranowego napisu.

### 02 · Tor pułapek · trap-run · 11 s

[Zobacz kadr z gry](ui/kadry/trap-run.webp)

**Kadr i kod.** Złota strzałka nad biegnącym, czerwone elementy na śniegu, licznik biegu. Pułapka ostrzega, działa i wygasa. Trafiony obrońca może czekać do szturmu. Pierwszy na mecie wyłącza pułapki. `sim/track.ts` → `phaseOf`, `sim/race.ts`, `ui/hud.ts`, `data/texts.ts`.

**Próba.** Dla biegacza oznacz granicę niebezpieczeństwa pasami, zadziałanie ruchem, a zużycie wyraźnie opuszczonym mechanizmem. Dla wieży odróżnij „Kucasz”, „Zużyta” i „Szturm”. Sprawdź zmianę przy pierwszym finiszu i odczyt na śniegu. Zmierz bezczynność obrońcy po trafieniu i czas powtarzania tej samej przeszkody. To hipotezy dotyczące frustracji. [Na pełnej petardzie](PETARDA.md) jest osobnym pomysłem, bez zgody na wymianę gry.

### 03 · Zamiana · swap · 7 s

[Zobacz kadr z gry](ui/kadry/swap.webp)

**Kadr i kod.** W wyborze na dachu dymki „Zajęta” ciemnieją razem z kartą. Po rzucie czapką zmienia się ciało, broń i zdrowie. Złoty obrys wskazuje gracza. `ui/hud.ts`, `ui/overlay.ts`, `ui/style.css`.

**Próba.** Zajmij oba miejsca dla jednej broni. Przygaś miniaturę, zostaw czytelne „Zajęta”. Po zamianie przenieś obrys i skróty w tej samej klatce. Przy dwóch kolejnych zamianach sprawdź, czy gracz umie wskazać swoją nową postać i broń.

### 04 · Pętla · loop · 10 s

[Zobacz kadr z gry](ui/kadry/loop.webp)

**Kadr i kod.** Gracza wyróżnia „Ty”, a pola palet opierają się na kolorze. Spacja oznacza pchnięcie, rzut albo kradzież. Gra już oznacza kopie i podaje ich wkład po zmianie. `ui/overlay.ts`, `ui/hud.ts`, `data/texts.ts`.

**Próba.** Oznacz własną paletę stałym symbolem czapki, kopię przerywaną krawędzią. Przy cudzej palecie podnieś i odłóż skrzynię. Podpowiedź „Spacja · rzuć” ma zmienić się na „Spacja · kradnij” wyłącznie wtedy, gdy kradzież jest możliwa. Sprawdź w szarości.

### 05 · Kto tu jest człowiekiem · parade · 8 s

[Zobacz kadr z gry](ui/kadry/parade.webp)

**Kadr i kod.** Tryb lustra, tablica „Czapka”, czerwona instrukcja i „Źle stoisz!” przy postaci. Gracz patrzy naprzemiennie na trzy miejsca. `ui/hud.ts`, `ui/overlay.ts`, `data/texts.ts`.

**Próba.** Obok komendy zostaw znak odwróconych strzałek w trybie lustra. Przy komendzie kredą odróżniaj materiał i krój pisma. Nie podawaj prawidłowej odpowiedzi. Porównaj oryginalną komendę, lustro i kredę bez kolorów. Obrys „Ty” ma być prywatny.

### 06 · Rajd · rally · 7 s

[Zobacz kadr z gry](ui/kadry/rally.webp)

**Kadr i kod.** Garaż ma przycisk „Biorę”, zegar i podpowiedź klawiatury. W wyścigu istnieją pula poślizgu, mnożnik i meldunki o zapisie lub stracie. `ui/hud.ts` → `.drift`, `ui/overlay.ts`, `sim/race.ts` → `atStake`, `bank`.

**Próba.** Oddziel kwotę „W puli” od wyniku na belce. Przy zapisie pokaż „Zapisano +120”, przy stracie „Przepadło 120 z puli”. Kolor mnożnika uzupełnij cyfrą. Po zderzeniu sprawdź, czy gracz rozumie, która suma ocalała. Nie licz mnożnika drugi raz.

### 07 · Zawody snajperskie · snipers · 8 s

[Zobacz kadr z gry](ui/kadry/snipers.webp)

**Kadr i kod.** Na zielonej łące widać małe liczby nad celami, punkty innego gracza i poradę lunety. Wiatr odczytuje się z rękawa, broń zmienia się w połowie. `ui/overlay.ts`, `ui/hud.ts`, `data/texts.ts`.

**Próba.** Na jasnym niebie i trawie zachowaj ciemną krawędź kresek i kontrastowy środek. Odróżnij wartość celu „5” od przyznania „+5” i podpisu strzelca. Sprawdź przybliżenie tuż po zmianie broni, bez wskazywania gotowego punktu trafienia.

### 08 · Portret pamięciowy · portrait · 12 s

[Zobacz kadr z gry](ui/kadry/portrait.webp)

**Kadr i kod.** „Brakuje 3 rzeczy” jest na szarym przycisku. „Mundur” pokazuje kolorowe kwadraty z małymi cyframi. Przed wyborem nazwy są dostępne w atrybutach. `ui/hud.ts` → `drawers`, `ui/style.css` → `.drawer i + em`. Dla 7 z 14 próbek kontrast cyfry jest poniżej 4,5.

**Próba.** Jak w porównaniu powyżej, nazwa i numer mają własne tło. Przy ostatnim braku podaj konkretną cechę. Sprawdź także rundę z większą liczbą szuflad, zdjęcie i blokadę `readyAt`. Przy usuwaniu podmian uwzględnij `sim/portrait.ts`, `sim/online.ts`, boty, sterowanie, instrukcję, punktację i przejście po oddaniu. Samo ukrycie panelu ofiar zostawi akcję w symulacji.

### 09 · Dyktando · dictation · 5,4 s

[Zobacz kadr z gry](ui/kadry/dictation.webp)

**Kadr i kod.** Wyciszenie pokazuje wersję ze słuchu. Maszyna ma stany zacięcia, wysyłania i przyjęcia. Pierwsza poprawna odpowiedź może skrócić termin. `sim/dictation.ts` → `write`, `ui/hud.ts` → `.state`, `.answer`.

**Próba.** Oddaj błędne słowo z i bez ściągi. „Popraw za 2 s” ma wynikać z `jamUntil`. Przy skróceniu czasu na kartce jest już wyjaśnienie i licznik. Po ujawnieniu porównaj faktyczną pomyłkę z wzorem za pomocą podkreślenia i pary liter. Przed końcem nie ujawniaj pisowni. Nie zasłaniaj kartki informacją o kleksie.

### 10 · Egzamin na generała · exam · 6 s

[Zobacz kadr z gry](ui/kadry/exam.webp)

**Kadr i kod.** Cztery opcje na tablicy, status każdego gracza na ławce. Późniejsze fałszywki wymagają dwóch działań. `ui/hud.ts` → `hint`, `data/texts.ts`, `data/rules.ts`.

**Wdrożone po tym kadrze.** [Licznik na tablicy](AUDYT-CZASU.md#egzamin-na-generała), wyjaśnienie skrócenia, oznaczenie obu etapów fałszywki, potwierdzenie oddania i poprawiona karta zasad. Zachowano ostrzeżenie o trafieniu prawdy w pierwszym etapie. Przy kolejnych pracach sprawdź jeszcze rozróżnienie trafienia w punkt od nagrody za bliskość liczby na wynikach.

### 11 · Załoga · crew · 8 s

[Zobacz kadr z gry](ui/kadry/crew.webp)

**Kadr i kod.** Kierowca ma dźwignie, mapę, podpis „Prowadzisz”, partnera i „Nabite, stań”. Zmiana roli zmienia sens klawiszy. `ui/hud.ts`, `ui/overlay.ts`, `data/texts.ts` → `role`, `loaded`, `dropped`.

**Próba.** Po zmianie miejsc usuń poprzednie skróty. Przy ładowaniu podkreśl kolejną literę ramką. Upuszczenie pocisku ma resetować sekwencję i wyjaśnić to obu osobom. Sprawdź jedno przejście z kierowcy na strzelca i brak amunicji. Zachowaj mapę tylko u kierowcy.

### 12 · Przemyt · smuggle · 8 s

[Zobacz kadr z gry](ui/kadry/smuggle.webp)

**Kadr i kod.** Pusta walizka, czarny ekran podglądu, „W walizce 0 z 7” i aktywne „Gotowe”. Brak butelek jest poprawną taktyką. `ui/hud.ts`, `data/texts.ts` → `loot`, `noChecks`, `mine`.

**Próba.** Przy pustej walizce dodaj na monitorze „Pusta walizka”. Usuń napis po pierwszym przedmiocie. Utrzymaj różnicę między pustym obrazem, zakłóceniem i uszkodzonym podglądem, bez poprawiania widoczności ukrytych przedmiotów. Podpis spacji i czas na kontrolę zależą już od właściciela walizki.

### 13 · Enigma · enigma · 6,5 s

[Zobacz kadr z gry](ui/kadry/enigma.webp)

**Kadr i kod.** Puste pola, pięć prób, klawiatura i legenda dwóch rodzajów trafień. Własne wyniki mają klasy `.cap.m0`, `.m1`, `.m2`. Żółty wynik jest już okrągły. `ui/hud.ts`, `ui/style.css`.

**Próba.** W istniejącym widoku użyj ciemnej litery na trzech jasnych tłach. Uzupełnij legendę o szary stan, odróżnij ręczne skreślenie od automatycznej oceny. Sprawdź odczyt własnej taśmy bez koloru. Nie zmieniaj reguł ani informacji dostępnej rywalom.

### 14 · Składanie broni · assembly · 8 s

[Zobacz kadr z gry](ui/kadry/assembly.webp)

**Kadr i kod.** Wielkie „Składaj!” wchodzi nad blat. Lista podpowiada „Weź którąś ze złotych części”. W `ui/guide.ts` są już `ready`, `later`, `done` i przyczyny odmowy. Widok w `ui/hud.ts`.

**Próba.** Oznacz dostępne elementy otwartym gniazdem, zamontowane haczykiem, późniejsze blokadą. Wymuś błędną kolejność i obrót. Pokaż konkretny warunek przy blacie, np. „Najpierw kolba”, tylko jeśli wynika z `adviceFor`. Nie zdradzaj pułapki z obcą częścią. Zmierz, czy w trzeciej partii gracz nadal podejmuje decyzje.

### 15 · VIP · vip · 9 s

[Zobacz kadr z gry](ui/kadry/vip.webp)

**Kadr i kod.** Ochroniarz ma opis roli, krótki czas ustawienia i białą trasę na szarym placu. Podczas gry dochodzą tropy, zmiana stroju i odsiadka. `ui/hud.ts`, `ui/main.ts`, `data/texts.ts` → `plan`, `jail`.

**Próba.** Daj kropkom trasy ciemny brzeg. Wyróżnij tylko nową cechę na liście gończym, nie wskazuj osoby w tłumie. Po zmianie roli sprawdź oba przyciski myszy i zniknięcie starych podpowiedzi. Przy kolejnych wskazówkach zmierz, czy pomagają podjąć nową decyzję. Istniejący plan zmiany VIP w IDEAS jest osobnym zadaniem.

### 16 · Warsztat · workshop · 9 s

[Zobacz kadr z gry](ui/kadry/workshop.webp)

**Kadr i kod.** Lista rozróżnia „brak”, „luźne” i „dokręcone”. Czarne akumulator i komin słabo widać na ciemnym tle. `ui/style.css` → `.list .missing img` ma szarość i krycie 0,42. `ui/hud.ts` obsługuje listę i zadania.

**Próba.** Użyj jasnej podkładki pod ciemnym modelem. Odróżnij brak pustym obrysem, część luźną kluczem, przykręconą znakiem wyboru. Po kradzieży pokaż przy zmienionym wierszu, co zniknęło. Sprawdź na czarnym akumulatorze i jasnym reflektorze. Nie wygaszaj podpisu potrzebnej części.

### 17 · Desant · airdrop · 8 s

[Zobacz kadr z gry](ui/kadry/airdrop.webp)

**Kadr i kod.** Na tle pól widać wysokość i osobno jednostkę, cel oraz liczbę pozostałych skoczków. Wskaźnik może działać w stopach, zacinać się lub zniknąć. `ui/hud.ts` → `gauge`, `ui/main.ts`, `data/texts.ts`.

**Próba.** Połącz liczbę i jednostkę na jednym podkładzie. „Brak przyrządu” i „Zacięty” odróżnij od zera, bez pokazywania ukrytej wysokości. Gdy ktoś chwyta linkę, pokaż kto i jak zareagować. Test na tle chmur, z gęsią i przy dwóch komunikatach naraz.

### 18 · Przetarg · auction · 14 s

[Zobacz kadr z gry](ui/kadry/auction.webp)

**Kadr i kod.** Widać cenę 185 zł, „Już nie licytujesz” i mocno przygaszone wizytówki. `ui/style.css` → `.plates .out` ma krycie 0,5. `ui/hud.ts` → `.price span`. W `sim/auction.ts` zarówno puszczenie, jak i brak środków wywołują `drop(..., false)`. Trafienie butem ma już osobny komunikat.

**Próba.** Zostaw czytelny nick, skreśl tabliczkę, podaj pierwszy faktyczny powód odpadnięcia. Sprawdź ponowne dołączenie w pierwszych 1,25 s oraz przekroczenie budżetu przy trzymanej spacji. Nie wyłączaj możliwości rzutu butem, jeśli pozostała dostępna. [Pomysł przebudowy](PRZETARG.md) wymaga osobnej decyzji. Nie inwestuj w nowy ekran starej licytacji, jeśli wariant zostanie wymieniony.

### 19 · Kapral patrzy · corporal · 7 s

[Zobacz kadr z gry](ui/kadry/corporal.webp)

**Kadr i kod.** Przy wyjściu z koszar kilka tabliczek leży jedna nad drugą. W cieniu przedmioty i postacie są słabiej widoczne. Gra już ma komunikaty ukrycia, zagrożenia i wykrycia. `ui/hud.ts`, `ui/main.ts`, `data/texts.ts`.

**Próba.** Priorytet podpisu własnej postaci. Odsuwaj podpisy widocznych graczy w pionie, bez przesuwania ich nad inną osobę. Informację o zatrzymaniu pozostaw czytelną podczas pchnięcia. Osobno odtwórz skraj sklepu w 1280×720 i 1920×1080 według BUGS. Zachowaj ciemność poza stożkiem światła.

### 20 · Kłamca · liar · 3,4 s

[Zobacz kadr z gry](ui/kadry/liar.webp)

**Kadr i kod.** Złota ramka przy Guziku oznacza jego ruch. Przy ręce lokalnego gracza zostaje „Zaznacz karty”. Pierwszy ruch trwa 8 s, kolejny 5,5 s. Zwykle pierwszą sekundę kolejnego zajmuje lot kart, w którym `canLay` blokuje wykładanie. Po czasie `step` zagrywa zaznaczenie lub pierwszą dostępną kartę. `ui/hud.ts`, `sim/liar.ts`, `data/rules.ts`.

**Próba.** Rozdziel „Gra Guzik”, „Możesz sprawdzić Pompę” i „Twój ruch”. Obok decyzji pokaż pozostały czas. Przetestuj pusty wybór, zaznaczenie bez Entera i ręczny ruch na granicy czasu. Wymagana przez autora zmiana automatycznego zagrania jest otwartą sprawą. Sam zegar jej nie rozwiązuje. Zmierz czas od faktycznej dostępności wykładania. Osobno ustal zachowanie nieaktywnej osoby w pokoju.

### 21 · Rozbrajanie bomby · bomb · 6 s

[Zobacz kadr z gry](ui/kadry/bomb.webp)

**Kadr i kod.** W lewym rogu trwa partia 2:24, na własnej bombie 1:09, u innych graczy są jeszcze ich budziki. Instrukcja po prawej ma dwie kolumny modeli. `ui/hud.ts`, `ui/main.ts`, `data/texts.ts`.

**Próba.** Przy zegarze partii dopisz „Runda”. Po błędzie umieść „−10 s” przy budziku własnej bomby. Odróżnij przyczynę od psikusa rywala. Sprawdź, czy gracz umie powiedzieć, który licznik stracił czas. Nie oznaczaj za gracza właściwej strony instrukcji.

### 22 · Dwupłatowce · planes · 7 s

[Zobacz kadr z gry](ui/kadry/planes.webp)

**Kadr i kod.** Schemat samolotu, celownik, wiatr oraz narzędzia. `ui/hud.ts` ustawia częściom klasy `off`, `bad`, `hurt`. Przy zacięciu pasek ciepła staje się czasem do odblokowania. Podpowiedź wskazuje żółte kółko wyprzedzenia.

**Próba.** Dodaj przecięcie sylwetki utraconego skrzydła, kreskowanie uszkodzonego i opis „Zacięcie” przy zmienionym pasku. Na tle nieba zachowaj ciemny obrys celu. Porównaj stan po utracie jednego skrzydła, po naprawie i podczas sterowania wrakiem. Sprawdź dostępność mąki także bez koloru.

### 23 · Nadgenerałowie · heroes · 5 s

[Zobacz kadr z gry](ui/kadry/heroes.webp)

**Kadr i kod.** Trzy komiksowe karty, numery 1–3, różne opisy zalet i kosztów. W walce spacja zmienia znaczenie przy odrzucie, istnieją komunikaty utraty mocy i powrotu. `ui/hud.ts`, `ui/main.ts`, `data/texts.ts`.

**Próba.** Przy wyborze sprawdź najdłuższe opisy. Po odrzucie „Spacja · hamuj” ma pierwszeństwo przed opisem zrywu. Po kradzieży mocy wskaż, kto ją ma, i oznacz stan E. Po powrocie sprawdź widok przy wieży zgodnie z BUGS. Napis nie naprawi zasłoniętej kamery.

**Poprawione 1 stycznia.** [Kadr po zmianie](ui/kadry/heroes-behind.webp). Imię ma tylko ten, w kogo poleci cios, z kim się bijesz i na kim masz odwet. Bliscy są przygaszeni, a dalecy to same paski życia. Nad życiem stoi „−38 Ogórek”, czyli ile i od kogo. Czerwony pasek znaczy „reaguj teraz” (atak zza pleców, „Spacja hamuje”, „wyrwij się”), a papierowy tylko informuje. Po kradzieży mocy widać, kto ją ma, a przy okładkach są sekundy. Po pierwszej połowie jest „Brakuje 3 pkt”.

### 24 · Ostatni gwóźdź · nail · 5,3 s

[Zobacz kadr z gry](ui/kadry/nail.webp)

**Kadr i kod.** Na obrazie widać otwartą dłoń. W `ui/world.ts` → `hand` także zmyłka nr 1 i uderzenie pięścią podczas `wait` ustawiają `open`. Właściwe puszczenie w `go` otwiera dłoń po 12 ms, lecz `sim/nail.ts` → `strike` dla zwykłego gwoździa karze próby poniżej 90 ms. „Łokieć” osobno trzęsie kamerą. To trzy różne zjawiska. Samo usunięcie łokcia może pozostawić problem.

**Poprawione.** Ikona E używa `canFist`. W trakcie blokady wyświetla przyczynę i pasek. Nadal osobno oceniaj zachowanie ręki z młotkiem, zmyłki i szturchanie.

**Próba.** Nagraj na PC zwykły gwóźdź ze zmyłką, pięścią, łokciem i bez efektów. Podczas zmyłki zachowaj widoczny chwyt. Sprawdź tę samą fazę przy 30 i 60 klatkach na sekundę. Dla zwykłego gwoździa porównaj 89 i 90 ms, bez innych blokad. Osobno sprawdź śrubę, puknięcia i powrót dłoni przy długim gwoździu. Nie rozwiązuj tego wielkim „TERAZ”, które zastąpiłoby obserwację ręki.

### 25 · Golf armatni · golf · 4 s

[Zobacz kadr z gry](ui/kadry/golf.webp)

**Kadr i kod.** Wiatr, dołek 55 m, strzał, kąt i siła. Po trafieniu pojawia się inne sterowanie. `ui/main.ts` już opisuje przeszkody i wypadnięcie, `ui/instruments.ts` obsługuje ładowanie, przesunięcie flagi i koniec ostrzału.

**Próba.** Sprawdź odczyt chorągiewki na czerwonym dachu i trajektorii na niebie. Po zmianie roli zostaw „W dołku · teraz ostrzał” do pierwszej nowej akcji, o ile trwa ostrzał. R może znaczyć przywrócenie celu albo przesunięcie flagi, pokazuj wyłącznie właściwy wariant. Po wyjściu poza pole nie pokazuj zmyślonego dystansu. Zobacz MECHANIKI, temat prowadzi drugie AI.

### 26 · Chowany w graty · junk · 9 s

[Zobacz kadr z gry](ui/kadry/junk.webp)

**Kadr i kod.** Podczas ukrywania widać 0:03 i „Runda 1 z 8”. Etykieta Wąsalskiego przy lewym brzegu ma zakres około −63 do 10 px. `ui/hud.ts` → `.tags` filtruje widoczność i rolę, ale podpis centruje na pozycji obiektu. Znaleziony ma już kopanie gratów. `ui/main.ts` rozdziela podpowiedzi.

**Próba.** Najpierw sprawdź uprawnienie do zobaczenia postaci, potem pomiń podpis poza ekranem lub dosuń go do brzegu widocznego obiektu. Nigdy nie pokazuj schowanych szukającemu. W planowanym wariancie kradzieży komunikat ma zależeć od tego, czy niesiesz łup, jesteś przy oknie czy dopiero wracasz. Nie wdrażaj równolegle zmian do nieaktualnych zasad.

### 27 · Wojna złomów · scrap

[Zobacz kadr z gry](ui/kadry/scrap-clear.webp)

**Poprawione 1 stycznia.** Te same zasady co w Nadgenerałach, wspólne w `src/ui/duel.ts` i `duel.css`: imiona tylko przy tych, którzy się liczą, „−30 Kapeć” nad blachą, złoty znaczek przy osobie, na której masz odwet, czerwony pasek przy zagrożeniu i „Brakuje 2 pkt” po bitwie. Iskry i dźwięki z dalekich bójek są słabsze.

**Próba.** Czy w ośmiu wiadomo, kto Cię bije, i czy w kabinie przy pękniętej szybie da się to przeczytać.

### Mapa · Wielka wojna · campaign

[Zobacz kadr z gry](ui/kadry/campaign.webp)

**Kadr i kod.** Po lokalnym losowaniu miejsc widać ranking, 8 zł, trzy puste rozkazy i „Gotowe 75 s”. `src/campaign/ui/hud.ts` wyłącza przycisk zarówno przy pełnym planie, jak i zbyt wysokiej cenie. `ui/main.ts` w pokoju pokazuje już wysłanie i licznik gotowych. Nie przypisuj wszystkim rundom czasu z jednego kadru.

**Próba.** Dopisz „Brakuje X zł” przy koszcie, zachowaj przyczynę pełnego planu przy trzech rozkazach. Sprawdź cofnięcie, zakończenie przed trzecim rozkazem i stan po wysłaniu. Ruch wojsk oznacz kierunkiem i wzorem, własne granice jasną i ciemną kreską. Przetestuj czarny mundur przy granicy, małą wyspę i długi nick. Nie ujawniaj cudzych rozkazów przed rozstrzygnięciem.

## Tempo i powtarzalność

[Poprzedni pomiar w MECHANIKI](MECHANIKI.md) obejmuje po jednej partii dla 5, 6 i 8 botów. To dane orientacyjne. Nie mierz frajdy samym stoperem. Zanotuj najdłuższy odcinek od utraty wpływu na wynik do następnej prawdziwej decyzji. Oglądanie wyniku bywa ciekawe, wielokrotne wciskanie tego samego przycisku może być nudne.

| Miejsce do sprawdzenia | Czas 8 botów | Pytanie do trzeciej partii |
|---|---:|---|
| Chowany w graty | 6:44 | Ile razy po znalezieniu wraca istotna decyzja? W wersji bazowej osiem pełnych rund po 12 + 35 + 3,5 s daje 404 s. |
| VIP | 4:13 | Czy kolejny trop zmienia trasę, obserwowaną osobę lub decyzję o interwencji? |
| Składanie broni | 3:33 | Czy po poznaniu kolejności nadal trzeba ocenić sytuację? |
| Enigma | 3:24 | Co widzi i może zrobić gracz po wykorzystaniu prób? |
| Tor pułapek | 3:17 | Ile czasu tracą obrońcy oraz gracze powtarzający odcinek? |
| Przemyt | 3:12 | Ile walizek ogląda gracz po zużyciu ostatniej kontroli? |
| Kłamca | 2:00 | Ile z 5,5 s naprawdę pozostaje na wybór po poprzednim ruchu? |
| Przetarg | 1:42 | Czy po dwóch partiach nadal zmieniasz decyzję na podstawie zachowania innych? |

## Powtórzenie i odbiór

1. Na gałęzi gry sprawdź wersję i uruchom `npm run dev`. Przy zainstalowanych Playwright i Chromium przykładowa komenda to `node scripts/shots.cjs http://localhost:5173/portrait/ /tmp/portret "12 snap wybor" --size 1366x768 --seed 11`. Zmień ścieżkę i sekundę według nagłówka karty. Użyj świeżego profilu. Losowanie ostatnich tematów i obciążenie renderera mogą zmienić klatkę. W tej próbie użyto lokalnej kopii skryptu, systemowego Chromium, renderowania programowego i zapisu tekstów oraz rozmiarów elementów. Dla mapy użyto opcji losowania wyniku w kampanii z botami.
2. Przykład Kłamcy ustawia po 3,4 s `game.state.turn=game.me` i zatrzymuje grę w 8,6 s. To kontrolowane ustawienie sceny do oceny UI. Portret przy 12 s wybiera drugą czapkę, po 0,2 s czwarty przedmiot na plecy, po 0,3 s zapisuje widok. Drugi obraz w każdej parze to lokalny podgląd wyglądu.
3. **Sprawdzenie wykonane dodatkowo dla gwoździa.** `createNail(8,11)`, bez wejścia do początku `wait` w kroku 136, następnie tylko gracz 0 wysyła `fist`, dalej puste wejścia. W kroku 137 ikony graczy 0 i 1 spełniają warunek `can`, oba wyniki `canFist` są fałszywe. Warunek symulacji zaczyna zezwalać graczowi 1 w kroku 159, graczowi 0 dopiero w 163. Po poprawce stan ikony i możliwość użycia mają zgadzać się w każdym kroku.
4. **Do wykonania po wdrożeniu.** Sprawdź 1280×720 i 1920×1080, pełny ekran i okno, 5 i 8 osób, długie nicki, klawiaturę, mysz oraz wyciszenie. Odtwórz akcję, jej odrzucenie i powrót do gry. Sprawdź też pokój po utracie połączenia. Nie wykonano tu próby ze znajomymi ani pełnego przejścia wszystkich wariantów. Telefon wymaga tylko krótkiej kontroli podglądu.
5. Przy pierwszej próbie bez instrukcji przejdź przez [siedem pytań kontrolnych](#siedem-pytań-kontrolnych). Pomiń pytania, które nie dotyczą danej sytuacji. Brak odpowiedzi zapisz przy konkretnej fazie. Jeśli sam interfejs jest czytelny, sprawdź czas lub reguły zamiast dokładać komunikaty.
