# Czy teraz mój ruch?

Uzupełnienie [audytu 26 gier na PC](UI-PC.md). Przy zmianach Kłamcy najpierw sprawdź ustalenia o czasie i automatycznej akcji w karcie 20. Nie utrwalaj automatycznego zagrania tylko po to, żeby pokazać komunikat.

**Najpierw Kłamca i Przetarg.** W pierwszej grze karty mogą same wypaść z ręki. W drugiej gracz może stracić możliwość licytowania, choć nadal trzyma przycisk. W obu przypadkach warto wprost pokazać przyczynę.

To propozycje po przeglądzie kodu czterech minigier i mapy w wersji `c8177a6`. Przykłady z imionami i liczbami pokazują treść do sprawdzenia na PC. Nie są wynikiem testu z graczami.

## 1. Kłamca · kto gra i kto może sprawdzić

„Twój ruch” już pojawia się obok wywołanego stopnia. Problem w tym, że gracz patrzy wtedy na swoje karty, a przez pierwszą sekundę lotu poprzednich kart może już sprawdzać, ale jeszcze nie może wykładać.

**Przy własnych kartach, zależnie od sytuacji**

- Gdy można zagrać — **Twój ruch · wybierz 1–3 karty**.
- Gdy karty lecą i wolno sprawdzić — **Karty lecą · możesz sprawdzić**.
- Podczas cudzego ruchu — **Gra Guzik**. Jeśli wolno zakwestionować poprzednie zagranie, na przycisku „Sprawdzam!” zachować nazwisko autora kart. Może nim być zupełnie inna osoba.
- Po upływie czasu — **Czas minął · zagrano za ciebie**. Obok pokazać liczbę wyłożonych kart.
- Po ostatnim zagraniu, wyłącznie dla uprawnionych — **Ostatnia szansa na sprawdzenie**.

Próba dla trzech graczy i dwóch botów. Pompa kładzie karty, ruch przechodzi na Guzika. Trzecia osoba powinna natychmiast wiedzieć, że sprawdza Pompę. Po ruchu Guzika podpis przycisku musi się zmienić.

**W kodzie** · `src/liar/ui/hud.ts` i `src/liar/sim/liar.ts`. Wykorzystać `canLay`, `canCall` i `lastLay`. Zdarzenie `lay` podaje liczbę kart, ale wymaga dodatkowego oznaczenia automatycznego ruchu. Ręczne zagranie w ostatniej chwili ma pierwszeństwo. Sam odczyt zegara nie wystarczy.

## 2. Przetarg · dlaczego odpadłem

Pod ceną pojawia się „Już nie licytujesz”. Gra osobno zgłasza trafienie butem. Warto utrzymać przyczynę pod ceną do zakończenia licytacji tej skrzyni.

- **Cena przekroczyła twój budżet** — gdy zabrakło pieniędzy.
- **Opuszczasz tabliczkę · koniec licytacji dla ciebie** — po dobrowolnym wycofaniu.
- **Trafił cię Guzik · wypadasz z licytacji** — gdy trafienie wykluczyło gracza.
- **Za późno na dołączenie** — gdy minął czas na pierwsze zgłoszenie.

Na początku przez 1,25 s wolno ponownie podnieść tabliczkę. Wtedy podpowiedź **Możesz jeszcze dołączyć** ma sens tylko dla gracza, który ma dość pieniędzy i nie odpadł. Jeśli gracz wciąż może rzucić butem, zachować tę akcję na ekranie.

**W kodzie** · `src/auction/sim/auction.ts`, `src/auction/ui/main.ts` i `src/auction/ui/hud.ts`. Rozróżnić przyczyny w chwili odpadnięcia. Zdarzenie `down` rozpoznaje trafienie, ale łączy brak gotówki i puszczenie przycisku. Późniejsze trafienie wykluczonej osoby nie powinno zmieniać pierwotnej przyczyny.

## 3. Dyktando · kiedy znów mogę pisać

Obecny napis „Zacięta. Szukaj byka” mówi o błędzie. Nie podaje czasu blokady. Po jej zakończeniu pole ponownie działa.

> **Błąd · piszesz za 2 s**

> **Możesz poprawić**

> **Przyjęte · czekamy na resztę**

Umieścić kolejne stany w jednym miejscu nad polem. Ostatni pokazać dopiero po przyjęciu poprawnej odpowiedzi. Jeśli gracz ma kleks i istnieje cel, zachować podpowiedź rzutu. Po pierwszej poprawnej odpowiedzi rywala zegar może się skrócić. Wtedy przy zegarze na chwilę pokazać **Ktoś już napisał · mniej czasu**.

**W kodzie** · `src/dictation/sim/dictation.ts` i `src/dictation/ui/hud.ts`. Czas do odblokowania liczyć z `jamUntil`. Ze ściągą kara jest krótsza. Komunikat o skróceniu czasu tylko przy faktycznej zmianie terminu. Pierwszeństwo ma informacja o zacięciu.

## 4. Egzamin · czy oddana odpowiedź kończy zadanie

Przy fałszywce gracz działa dwukrotnie. Dziś po oddaniu widzi ogólne „Oddane. Czekamy na resztę”, a po rozpoczęciu głosowania pytanie o prawdziwą odpowiedź. Warto zapowiedzieć ten drugi krok.

> **1/2 · Zmyśl odpowiedź**

> **Oddane · za chwilę głosujesz**

> **2/2 · Wskaż prawdę**

> **Głos oddany · czekamy na resztę**

Gdy ktoś wpisał prawdę, zachować dotychczasowe ostrzeżenie i pozostać w pierwszym kroku. Kto nie zdążył nic wpisać, również musi zauważyć rozpoczęcie głosowania.

**W kodzie** · `src/exam/ui/hud.ts` i `src/exam/data/texts.ts`. Dopiski dotyczą tylko fałszywki. Wykorzystać istniejące pole podpowiedzi i fazy `ask` oraz `vote`.

## 5. Wielka wojna · czy moje rozkazy już poszły

Wszyscy planują równocześnie. Na mapie przycisk „Gotowe” i trzy kartki można odczytać tak, jakby trzecia kartka automatycznie kończyła planowanie.

- **Planujesz · 2 z 3 rozkazów** — po cofnięciu liczba też maleje.
- **3 z 3 · zatwierdź lub popraw** — dopóki trwa planowanie. Zachować możliwość wcześniejszego zakończenia.
- **Rozkazy wysłane · gotowi 5 z 8** — w pokoju już działa taki komunikat z licznikiem. Zachować go i pokazywać liczbę faktycznie oczekiwanych graczy.
- **Nie udało się uruchomić minigry · miejsca wylosowano** — w lokalnej kampanii, gdy uruchomienie minigry zgłosiło błąd i gra przechodzi do losowania. Nie używać przy świadomym pominięciu.

Gdy przycisk budowy jest szary, teraz widać cenę i stan kasy. Zamiast zmuszać do liczenia w trakcie tury, dodać pod ceną **Brakuje 15 zł**. Jeśli wykorzystano już trzy rozkazy, pierwszeństwo ma dotychczasowa informacja o konieczności skreślenia rozkazu.

**W kodzie** · `src/campaign/ui/hud.ts` i `src/campaign/ui/main.ts`. Powód awaryjnego losowania jest znany w obsłudze błędu w `playRound`. Potwierdzenie rozkazów opierać na stanie wysyłki, nie na liczbie wypełnionych kartek.

## Jak sprawdzić na PC

Użyć obecnych pól przy kartach, cenie, odpowiedzi i rozkazach. Stały napis mówi, co można zrobić. Krótki komunikat obok wyjaśnia ostatnie zdarzenie. Gdy zaczyna się nowy ruch, stary komunikat nie może zasłaniać nowej akcji.

1. Wyłączyć dźwięk. W oknie 1280×720 przy ośmiu osobach sprawdzić widoczność pola, skrótów i przycisków. Powtórzyć na pełnym ekranie, klikając myszą i używając klawiatury.
2. Przejść każdą sytuację dwa razy. Za pierwszym razem pozwolić zegarowi upłynąć, za drugim zadziałać na ostatniej sekundzie. Sprawdzić również powrót z tła w pokoju.
3. Zapytać gracza „Kto teraz działa?”, „Co możesz zrobić?” i „Dlaczego poprzednia akcja się skończyła?”. Jeśli musi zgadywać albo czekać na dźwięk, zanotować konkretny ekran i poprawić tekst lub jego położenie.
