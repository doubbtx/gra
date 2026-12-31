# Zgłoszone błędy

Dopisuje je drugie AI albo autor, a poprawia ten, kto zajmuje się minigrami. Poprawiony błąd usuń stąd.

| Gdzie | Co zrobić, żeby się pokazał | Co widać | Co powinno być |
|---|---|---|---|
| Kapral patrzy · 1280×720 i 1920×1080 | Zacznij partię z botami. Gdy kapral oświetla sklep, obserwuj gracza, który podchodzi do skrzynek skrajnie po prawej. W obu próbach było to przy 1:17 na zegarze. | Postać nadal jest na ekranie, ale prawa krawędź ucina końcówkę imienia „Pompa”. | Nad widocznym graczem mieści się całe imię. |
| Przemyt · koniec kontroli | Zostaw jedną kontrolę. Obserwuj obcą walizkę w ostatnich 0,45 s skanowania. | `canCheck` już blokuje kontrolę. Przycisk jest nieaktywny, ale nadal podpowiada spację. | Usuń podpowiedź w tym samym kroku i pokaż, że walizka odjeżdża. |
| Składanie broni · wiadomość o pierwszym uzbrojonym | Ukończ broń jako pierwszy przy 2,3 s do końca. Druga osoba nadal składa. | W `ui/hud.ts` komunikat liczy 2 s przez `Math.round`, zegar 3 s przez `Math.ceil`. | Obie liczby mają się zgadzać. Sprawdź też końcówkę poniżej 0,5 s. |
| Enigma, Dyktando i Golf · przeskok czasu | Powtórz [pomiar](AUDYT-CZASU.md#jak-powtórzyć-pomiar) z ośmioma botami. Obserwuj zmianę terminu w krokach 1879, 583 i 867 odpowiednio. | Po pierwszym złamaniu szyfru, pierwszym poprawnym słowie lub ukończeniu dołka przez połowę osób zostaje odpowiednio 20, 6 i 14 s. Brakuje jasnego powiązania przyczyny z zegarem w chwili skoku. | Przy rzeczywistym skróceniu wyjaśnij je osobie, która jeszcze gra. |
| Kłamca · karta w obu rozmiarach | Otwórz „Dokładne zasady” i przeczytaj ostatnie zdanie przed pierwszym „Sprawdzam!”. | „Za złapanie kłamcy są dwa punkty, za niesłuszne oskarżenie trzy” brzmi jak dwie nagrody dla sprawdzającego. | Powinno być jasne, że 3 punkty dostaje niesłusznie oskarżony, a sprawdzający pociąga za spust. |
| Kłamca · kucharz w obu rozmiarach | Porównaj zachętę „Połóż trzech kucharzy…” z „Dokładnymi zasadami”. | Karta sugeruje blef i mówi o wywołanym stopniu. Nie wyjaśnia, czy kucharz liczy się jako kłamstwo. | Powinno być jasne, że kucharz pasuje do każdego stopnia, więc za samych kucharzy nie można złapać gracza na kłamstwie. |
| Tor pułapek · karta w obu rozmiarach | Przed biegiem otwórz „Dokładne zasady” i porównaj je z opisem strzału przy sterowaniu. | Karta kończy się na zrzucaniu obsady wieży. Nie wiadomo, jak strzał i dobiegnięcie do mety wpływają na wynik ani co zyskuje obrona. | Gracz powinien wiedzieć, że trafienie z karabinu daje 8 pkt, tyle co pierwsze miejsce na mecie, a przy braku finiszu obrońcy, którzy nie zostali trafieni, dostają po 5 pkt. |
| Nadgenerałowie · 1280×720 i 1920×1080 | Leć główną ulicą między wieżą a kamienicą. Daj się znokautować przy drzewie na skrzyżowaniu. Obserwuj kamerę przy komunikacie „Wracasz z nieba. Wybierz, komu na głowę”. | W obu próbach przy 0:35 pierwszej połowy korona drzewa zasłoniła środek i prawą część ekranu, w tym miejsce walki. | Powinno być widać rywali i miejsce powrotu, gdy gra każe wybrać cel. |
| Ostatni gwóźdź · ikona E | Na początku zwykłej próby uderz pięścią. Porównaj stan ikony z możliwością ponownego użycia. Ziarno 11 i osiem osób, kroki 137–162, [przebieg](UI-PC.md#powtórzenie-i-odbiór). | Warunek w widoku sygnalizuje dostępność w trakcie blokady. | Użyć warunku canFist również w widoku. |
| Chowany w graty · lewa krawędź | Otwórz junk przy 1366×768, ziarno 11, 9 s. | Etykieta Wąsalskiego rozciąga się od −63 do 10 px, zostaje fragment. | Ukryć etykietę poza ekranem lub zmieścić ją nad widocznym obiektem, bez ujawniania pozycji szukającemu. |
| Belka graczy · własny nick | Wybierz żółty mundur. | Złoty nick na mieszanym tle ma kontrast 1,66 do 1. | Zachować kolor i obrys, zwiększyć kontrast tekstu zgodnie z [pomiarem](UI-PC.md). |

## Błędy językowe

| Plik | Jest | Powinno być |
|---|---|---|
| `src/airdrop/data/texts.ts:26` | Do tego wieje, 5 metrów na sekundę. | Do tego wieje 5 metrów na sekundę. |
| `src/airdrop/data/texts.ts:30` | 1 stóp, 2 stóp, 23 stóp | 1 stopa, 2 stopy, 23 stopy |
| `src/airdrop/data/texts.ts:38` | Shift opada szybciej, ale puść go przed ziemią. | Z wciśniętym Shiftem opadasz szybciej, ale puść go przed ziemią. |
| `src/bomb/data/texts.ts:49` | Baterii jest 2 lub więcej / Baterii jest 3 lub więcej | Są co najmniej 2 baterie / Są co najmniej 3 baterie |
| `src/liar/data/texts.ts:7` | „Sprawdzam!”, może krzyknąć każdy | „Sprawdzam!” może krzyknąć każdy |
| `src/nail/data/texts.ts:11` | robisz mu kłopot, gdy jesteś najszybciej | robisz mu kłopot, gdy jesteś najszybszy |
