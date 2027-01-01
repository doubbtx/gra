# Czy wiem, kiedy mam działać?

> **Tor pułapek usunięty 1 stycznia 2027.** Zastąpiła go [Na pełnej petardzie](../src/downhill/CLAUDE.md). To, co jest o nim niżej, zostaje jako zapis.

Audyt PC obejmuje menu, pokoje, Wielką wojnę, 26 minigier, wyniki i powrót na mapę. Uzupełnia [audyt wyglądu i kontrastu](UI-PC.md). **Wdrożono Egzamin oraz pięć opisanych poniżej poprawek.** Pozostałe wpisy to wnioski do sprawdzenia przy następnej pracy nad daną grą. Nie zmieniają kolejki z [TODO](TODO.md).

## Pięć poprawionych gier

Każdy z tych widoków czyta stan aktualnej rundy. Po powrocie do gry nie trzeba odtwarzać zdarzenia, które skróciło czas. Zasady, punktacja i sterowanie pozostały bez zmian. [Testy pięciu widoków](../test/action-hud.test.ts) można uruchomić przez `node --test test/action-hud.test.ts`.

| Gra | Co widać teraz | Próba po kolejnych zmianach |
|---|---|---|
| [Enigma](../src/enigma/ui/hud.ts) · [kadr](ui/kadry/enigma-rush.webp) | Przy skróconym czasie obok zegara widać, kto złamał szyfr. Zwycięska kombinacja wciąż jest ukryta. | Złam szyfr przy 65 s i przy 8 s. Tylko w pierwszej próbie zegar skróci się do 20 s. Po wyczerpaniu wszystkich prób nie zgłaszaj skrócenia. |
| [Dyktando](../src/dictation/ui/hud.ts) · [kadr](ui/kadry/dictation-rush.webp) | Sekundy przy polu pisania. Po skróceniu widać autora pierwszej poprawnej odpowiedzi, przy remisie wspólny komunikat. Po przyjęciu własnego wpisu widać zdobyte punkty. | Zacznij wpis przed skróceniem. Dokończ po nim i naciśnij Enter. Sprawdź słowo i zdanie, zacięcie, kleks i równoczesne odpowiedzi. |
| [Przemyt](../src/smuggle/ui/hud.ts) · [kadr](ui/kadry/smuggle-check.webp) | Właściciel ma kopnięcie, pozostali widzą liczbę kontroli. Przycisk odlicza dziesiąte części sekundy. Pasek rentgena mierzy ten sam czas do końca możliwości kontroli lub kopnięcia. | Porównaj oba widoki 27 kroków przed końcem skanu. Kontroler widzi odjazd bez podpowiedzi spacji. Właściciel nadal może użyć niewykorzystanego kopnięcia. Sprawdź również zero kontroli. |
| [Składanie broni](../src/assembly/ui/hud.ts) · [kadr](ui/kadry/assembly-spent.webp) | Czas pochodzi z jednego zegara. Obok jest imię uzbrojonego rywala albo liczba uzbrojonych. Wykrzyknik oznacza osobę z nabojem. | Po wystrzale lub odpadnięciu ostrzeżenie o tej osobie znika. Skrócenie trwa do końca etapu. Sprawdź ostatnią sekundę, dwóch strzelców i jednoczesne mocowanie części. |
| [Ostatni gwóźdź](../src/nail/ui/hud.ts) · [kadr](ui/kadry/nail-numb.webp) | Dostępność E odpowiada `canFist`. Szara pięść i pasek rozróżniają zdrętwienie ręki i wstrząs wieka. | Po własnym uderzeniu sprawdź blokadę przez 26 kroków, u rywala przez 22. Pasek dotyczy tylko blokady. Nie odlicza do sygnału młotka. Zmyłki i szturchanie pozostają w grze. |

**Odbiór na PC.** W Chromium sprawdzono przejście każdej gry w kampanii z sześcioma miejscami przez tabelę, podium, mapę i losowanie drugiej rundy. Środkowa część rozgrywki była przyspieszona z botami. Osobne próby interfejsu wykonano w ośmioosobowej grze lokalnej z ziarnem 11. Sprawdzono między innymi dokończenie wpisu w Dyktandzie po skróceniu czasu, zmianę stanu broni po strzale i powrót E po użyciu. Próby nie obejmowały pokoju z graczami na różnych komputerach.

## Nadal do sprawdzenia

- **Kłamca i Golf armatni** są już u drugiego AI. Zachowano zalecenia poniżej.
- **Mapa online.** Porównaj dwa okna po 10 sekundach w tle. Ryzyko rozjazdu czasu wynika z kodu, wymaga próby na dwóch klientach.
- **Pozostałe gry.** Rozdziel czas meczu od czasu na bieżącą czynność. Gdy wszyscy wybrali, wystarcza „Wszyscy gotowi”.

## Egzamin na generała

**Zrobione.** Zegar w rogu istniał. Na tablicy przy pytaniu doszły nazwa czynności, sekundy i liczba oddanych odpowiedzi. Po faktycznym skróceniu czasu zamiast liczby pojawia się „Połowa oddała → czas skrócony”. Ostatnie 5 s ma wyróżnione tło. Po oddaniu fałszywki gracz wie, że ma jeszcze zagłosować. Karta zasad odróżnia karę za błędny wybór od nagrody za bliskość liczby.

| Czynność | Start | Po oddaniu przez co najmniej połowę | Przykład w symulacji 8 osób |
|---|---:|---:|---:|
| Wybór odpowiedzi | 14 s | najwyżej 5 s | 9 → 5 |
| Na oko | 17 s | najwyżej 6 s | 14 → 6 |
| 1/2 · Zmyślanie | 30 s | najwyżej 11 s | 19 → 11 |
| 2/2 · Głosowanie | 18 s | najwyżej 6 s | 14 → 6 |

Próg wynosi 4 z 8 lub 3 z 5. Jeśli wcześniej zostały 2 s, nadal są 2 s i komunikat o skróceniu się nie pojawia. Po odpowiedzi wszystkich etap się kończy. W próbie z ośmioma botami było **9 skróceń na 7 pytań**, bo dwie fałszywki mają po dwa etapy. Przy pięciu miejscach wystąpiło 8 skróceń.

Źródła to [reguły](../src/exam/data/rules.ts), [przejście między etapami](../src/exam/sim/exam.ts), [zegar](../src/exam/ui/timing.ts) i [testy](../test/exam-clock.test.ts). Zasady, punktacja i długości etapów pozostały bez zmian.

[Ostatnie 5 s przy pytaniu](ui/kadry/exam-rush.webp) · [Zmyślanie z rekordem rundy](ui/kadry/exam-write.webp) · [Początek głosowania](ui/kadry/exam-vote.webp)

**Odbiór w Chromium.** W układzie działającej gry podmieniono treść nagłówka pytania kolejno na 220 pytań wyboru, 121 liczbowych i 156 fałszywek, te ostatnie w obu etapach. Zmierzono odstępy między nagłówkiem, pytaniem, odpowiedziami i stopką przy 1180×550, 1280×720, 1366×768 oraz 1920×1080. Po korekcie wysokości trzech rzędów żadna z 2612 prób nie wykazała nachodzenia na nagłówek ani stopkę. Sprawdzono teksty pytań, bez wszystkich możliwych wpisów i kombinacji odpowiedzi graczy. Rekord rundy przeniesiono nad tablicę. Przy 1280×720 między nim a tablicą zostało 15 px.

W przyspieszonej próbie na sześciu miejscach przejście menu → wojna → Egzamin → tabela → podium → mapa → druga runda zakończyło się bez błędów w konsoli. Do przejścia środkowej części partii użyto botów. To test przejść między ekranami. Osobne zrzuty powyżej pochodzą z minigry.

## Od menu do następnej rundy

| Miejsce | Co sprawdzić i po czym poznać, że działa |
|---|---|
| Menu, pseudonim i [garderoba](../src/wardrobe/ui/main.ts) | Zablokuj zapis w przeglądarce. Ostrzeżenie już istnieje. Przy kolejnym zatwierdzeniu powinno być jasne, że wygląd zostaje tylko na tę sesję. |
| [Poczekalnia](../src/campaign/ui/front.ts) | Porównaj widok gospodarza i gościa. Odłącz jedną osobę, pozostałe niech klikną gotowość. Przy przycisku pokaż, kto może rozpocząć i na kogo czekamy. Nie licz nieobecnych jako niegotowych. |
| Losowanie, zasady i ładowanie w pokoju | [Pokój](../src/net/room.ts) przewiduje do 45 s na losowanie z zasadami i 25 s na ładowanie. To osobne limity. Po gotowości pokaż „Czekamy na 2 osoby”, przy zbliżającym się terminie „Start najpóźniej za …”. Uwzględnij późne wejście. |
| Start, pauza, powrót do pokoju | Wróć w trakcie etapu, także po skróceniu. Odtwórz z bieżącego stanu pozostałe sekundy, swoją rolę i przyjęcie decyzji. Przy lokalnej pauzie zatrzymaj odliczanie. Jeśli gra w pokoju trwa w tle, napisz to przy wyjściu. |
| Wyniki i podium | Zachowaj kolejność tabela → Dalej → podium. Online działa licznik gotowych, a pokój ma na wyniki do 25 s. Połowę tego czasu można spędzić w tabeli. Pokaż wspólny pozostały czas w obu widokach, bez restartu po kliknięciu. Offline zostaw graczowi własne tempo. |
| [Rozkazy na mapie](../src/campaign/ui/main.ts) | Klient odejmuje najwyżej 0,1 s na klatkę. Przy braku klatek przez 10 s pierwsza klatka odejmie 0,1 s. Pokój liczy czas niezależnie i daje 2,5 s zapasu. Porównaj dwa okna po 10 s w tle, spróbuj wysłać rozkaz w ostatniej sekundzie. Sprawdź, co przyjęto. |
| Sklep, marsz i kolejna runda | Sklep wylicza sekundy z terminu końcowego. Użyj tego samego wzorca przy rozkazach online. Po wysłaniu zamiast aktywnego przycisku pokaż potwierdzenie. Przy przyspieszeniu marszu odróżnij pominięcie animacji od gotowości do kolejnej gry. |
| Koniec wojny | Oddziel wyniki wojny od tabeli jednej minigry. [Podsumowanie wieczoru](IDEAS.md#po-rozgrywce-i-podczas-czekania) czeka na realizację. [Gesty](../src/campaign/CLAUDE.md#reakcje-generałów) działają na podium i w poczekalni. |

## Osiem gier ze skróceniem czasu w trakcie gry

Kolumny **8** i **5** podają sekundy całej partii w dwóch próbach opisanych na dole. Strzałki pokazują, ile sekund zostało do starego i nowego terminu w tym samym kroku symulacji. To zmiana terminu w silniku. Gracz nie zawsze widzi obie liczby.

| Gra | 8 | 5 | Przyczyna i przykład z 8 osobami | Wniosek dla UI |
|---|---:|---:|---|---|
| [Egzamin](../src/exam/ui/hud.ts) | 148 | 190 | Połowa oddała, 9 → 5 | **Gotowe.** Osobne zegary pisania i głosowania. |
| [Enigma](../src/enigma/sim/enigma.ts) | 232 | 258 | Pierwszy złamany szyfr, 65 → 20 | **Gotowe.** Wyjaśnienie przy zegarze, bez zdradzania kodu. |
| [Golf armatni](../src/golf/sim/golf.ts) | 108 | 123 | Połowa skończyła dołek, 30 → 14 | Przy celowniku „Połowa w dołku · 14 s”. Po trafieniu zamiast tego pokaż, czy można jeszcze przesunąć dołek. Ostatnie 5 s blokuje przesunięcie. |
| [Dyktando](../src/dictation/sim/dictation.ts) | 128 | 137 | Pierwsza poprawna odpowiedź, słowo 9 → 6, zdanie 15 → 12 | **Gotowe.** Sekundy przy polu i potwierdzenie poprawności. |
| Tor pułapek | 187 | 145 | Pierwszy finisz uruchamia burzę, 23 → 12 | Są już komunikaty dla ról. Dołącz czas do właściwego polecenia. Sprawdź osobno tego, kto dobiegł pierwszy, biegacza i wieżę. |
| [Rajd](../src/rally/sim/race.ts) | 155 | 168 | Lider na mecie, 75 → 20 | Końcowe odliczanie już jest. Sprawdź, czy zostaje po wypadku i znika po własnym finiszu. W garażu 9 → 1 nastąpiło po gotowości wszystkich. |
| [Składanie broni](../src/assembly/ui/hud.ts) | 206 | 225 | Pierwszy uzbrojony, 28 → 11 | **Gotowe.** Licznik i ostrzeżenie są razem, poza podpowiedziami o częściach. |
| [Warsztat](../src/workshop/ui/hud.ts) | 177 | 172 | Pierwszy wyjazd, 34 → 20 | Wiadomość już podaje sekundy. Sprawdź kradzież tuż po wyjeździe. Jeśli zastępuje komunikat, przy zegarze zostaw „Pierwszy odjechał”. |

## Pozostałe 18 minigier

| Gra | 8 | 5 | Sytuacja i próba do wykonania |
|---|---:|---:|---|
| [Kłamca](../src/liar/sim/liar.ts) | 121 | 120 | „Twój ruch” już jest. Pierwszy ruch trwa 8 s, kolejny 5,5 s, ostatnie sprawdzenie 3,5 s. Przy ręce pokaż „Za 2 s zagrasz pierwszą kartę” lub „Za 2 s zagrasz zaznaczone”. Po zmianie gracza podmień polecenie. Oddzielnie zdecyduj, czy zachować automatyczne zagranie. |
| [Przemyt](../src/smuggle/ui/hud.ts) | 186 | 180 | **Gotowe.** Osobny czas decyzji i wyłączenie podpowiedzi spacji przy odjeździe. |
| [Przetarg](../src/auction/data/rules.ts) | 105 | 97 | Na czytanie jest 9 s, potem 6,5 s na skrzynię. Przez 1,25 s po młotku można jeszcze wejść. Zmień podpis przy spacji z „Możesz dołączyć” na „Puścisz, odpadasz” dokładnie na granicy. Wyjaśnij wypłatę dla przedostatniego. |
| [Ostatni gwóźdź](../src/nail) | 101 | 111 | **Gotowe.** Pasek blokady i powód niedostępności E. |
| [Rozbrajanie bomby](../src/bomb/data/rules.ts) | 150 | 150 | Oddziel zegar partii i zapalnik. Sprawdź dwa zdarzenia „−10 s”, własny błąd i psikus rywala. Przy zapalniku dopisz przyczynę, przy błędzie też koniec blokady. |
| [Portret pamięciowy](../src/portrait/ui/hud.ts) | 135 | 190 | Podczas oglądania jest numer rundy, przy składaniu zegar i braki. Dodaj spokojne „Zapamiętaj · 3 s” poza twarzą. Po oddaniu pokaż potwierdzenie. Nie zmieniaj zapamiętywanego wzoru. |
| [Nadgenerałowie](../src/heroes/ui/hud.ts) | 168 | 185 | Wybór mocy ma pasek i **sekundy (gotowe)**, walka ma zegar. Po pełnym wyborze 10 → 1 jest naturalne. Po nokaucie sprawdź widoczność miejsca powrotu pod drzewem. |
| [Zamiana](../src/swap/ui/hud.ts) | 98 | 108 | 11 → 1 po wyborze wszystkich. Przy zamianie ciał sprawdź, czy gracz od razu znajduje siebie i nową broń. Pokaż nad postacią „Ty · 2 serca” i ikonę przejętej broni. |
| [Jeden nabój](../src/data/texts.ts) | 93 | 93 | Po pudle spróbuj ponownie strzelić. Przy celowniku rozróżnij brak naboju i chwilową blokadę strzału. Zostaw istniejącą wskazówkę, gdzie odzyskać nabój. |
| [Pętla](../src/loop) | 111 | 111 | Przy pierwszym powtórzeniu oddziel żywą postać od kopii. Przy zegarze zmiany pokaż liczbę aktywnych kopii. Przy dostawie przez kopię podpisz źródło punktu. |
| [Kto tu jest człowiekiem](../src/parade/ui/hud.ts) | 80 | 80 | Zegar dotyczy całego marszu. Przy błędzie wskaż, którego rozkazu dotyczył. Nie odliczaj do kolejnej komendy i nie zdradzaj zmyłek. |
| [Zawody snajperskie](../src/snipers/ui/hud.ts) | 94 | 94 | W połowie partii zmienia się broń. Podczas zmiany pokaż nazwę nowej i gotowość strzału przy lunecie. Sprawdź próbę strzału w chwili wymiany. |
| [Załoga](../src/crew/ui/hud.ts) | 177 | 177 | Na ekranie miejsc widnieje pełny czas walki. Wyróżnij chwilę przejęcia sterowania i istniejące „Prowadzisz” lub „Strzelasz”. Przetestuj zmianę roli w kolejnej rundzie. |
| [VIP](../src/vip/ui/hud.ts) | 251 | 242 | W planowaniu odliczanie, potem numer rundy i droga ministra. W radiowozie jest czas powrotu. Przy powrocie przypomnij własny cel. Sprawdź obie role, bez pokazywania tajnej trasy napastnikowi. |
| [Desant](../src/airdrop/ui/main.ts) | 113 | 106 | Zostaw numer skoku i wysokość. Po lądowaniu zestaw wysokość otwarcia z wynikiem. Po zderzeniu z gęsią pokaż przyczynę, bez podawania bezpiecznego momentu otwarcia. |
| [Kapral patrzy](../src/corporal) | 93 | 93 | Po dostawie i po wyjściu z aresztu sprawdź, czy wiadomo, dokąd wrócić. Wróć do bieżącego celu, gdy znika pierwsza podpowiedź. Dopilnuj imion przy krawędzi. |
| [Chowany w graty](../src/junk/ui/main.ts) | 398 | 247 | Każdy szuka raz. Pokaż „Szuka 3 z 8 · potem Ty” tylko przy znanej kolejności. W trzeciej rundzie sprawdź przypomnienie roli i celu. Nie ujawniaj kryjówek. |
| [Dwupłatowce](../src/planes/ui/hud.ts) | 104 | 104 | Zacięcie ma już napis i wskaźnik. Przy jednoczesnym uszkodzeniu skrzydła sprawdź, czy widać, kiedy można znów strzelać i kiedy mechanicy faktycznie dokonali naprawy. |

**Czas czekania warto zbadać w Chowanym.** Cała partia ośmiu botów trwała 6 min 38 s, a VIP 4 min 11 s. To czas gry, nie pomiar bezczynności konkretnego gracza. Zmierz osobno od znalezienia do następnej decyzji. Nie wyrównuj wszystkich gier do jednego limitu.

## Jak powtórzyć pomiar

Podstawą jest wersja `2aa7bb3`. Oba przebiegi każdej z 26 gier dotarły do końca. Kolumna **8** oznacza ośmiu botów, **5** oznacza czterech botów i bezczynne pierwsze miejsce. Zmieniają się dwie rzeczy naraz. To próbki dla jednego ziarna, bez wniosków o średniej długości gry czy wpływie liczby osób. Wliczono przejścia w symulacji, pominięto menu, ładowanie i oglądanie wyników.

Z katalogu głównego uruchom w Node z obsługą TypeScript. Skrypt wypisuje krok, etap, oba pozostałe czasy i zdarzenia. W Kłamcy sprawdź również zmianę osoby przy stole. Kolejna tura może mieć tę samą nazwę etapu.

```sh
node --input-type=module <<'JS'
import { RULES } from './src/net/games.ts'
import { LocalRound } from './src/net/round.ts'
for (const n of [8, 5]) {
  for (const [name, rules] of Object.entries(RULES)) {
    const run = new LocalRound(rules, n, 11, 'normal')
    const s = run.state
    const changes = []
    while (s.phase !== 'over' && s.tick < 65000) {
      const phase = s.phase, end = s.phaseEndsAt
      run.advance(n === 5 ? rules.idle : null)
      const next = s.phaseEndsAt
      if (s.phase === phase && end > s.tick && next > s.tick && Math.abs(next - end) >= 60) {
        changes.push([s.tick, phase, Math.ceil((end - s.tick) / 60),
          Math.ceil((next - s.tick) / 60), s.events.map(e => e.type)])
      }
    }
    console.log(name, n, Math.round(s.tick / 60), s.phase, changes)
  }
}
JS
```

Skrypt wykrywa przesunięcia końca tego samego etapu o przynajmniej sekundę. Nie wykrywa osobnych liczników takich jak zapalnik, dostępność pięści czy blokada kontroli walizki. Te miejsca oraz przejścia kampanii sprawdzano w kodzie. Do osobnego odbioru z ludźmi zostają czytelność w ruchu, opóźnienie sieci i zachowanie po powrocie do karty.

## Warunki odbioru kolejnych zmian

- Sprawdź chwilę przed progiem, w jego trakcie i po nim. Powtórz z nieparzystą liczbą osób i przy czasie krótszym niż nowy limit.
- W jednym miejscu oblicz pozostałe sekundy z faktycznego terminu. Zaokrąglaj w górę. Napis i pasek muszą wskazywać ten sam etap.
- Pokaż czynność w miejscu decyzji. Po jej wykonaniu pokaż potwierdzenie, kolejną rolę lub powód czekania. Kolor uzupełnij tekstem. Pojedynczy komunikat łatwo przeoczyć po powrocie do karty.
- Przy 1280×720, 1366×768 i 1920×1080 wyłącz dźwięk. Sprawdź najdłuższy tekst, komplet ośmiu graczy i ostatnią sekundę. Szukaj kolizji z pytaniem, celownikiem i polem wpisywania.
