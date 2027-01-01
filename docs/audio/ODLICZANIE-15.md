# Koniec czasu · zamówienie dla Halinki i na trzy odgłosy

**Etap 15 · 30 nowych nagrań do gry „Za dużo generałów”: 21 głosów i 9 efektów**

Gdy w minigrze kończy się czas, gra ostrzega na 20 sekund przed końcem, a potem odlicza od dziesięciu albo od pięciu. Na razie słychać samo tykanie. Te nagrania są do podłożenia pod odliczanie.

To osobne zamówienie. Etapy 11–13 są wstrzymane, a zamówienie na Dyktando (etap 14) jest osobno. Zachowaj wszystkie wcześniejsze nagrania.

## Głos

Pani Halinka z kadr, ten sam głos co dotąd (ElevenLabs Eleven v4, wariant B). Jeśli nie masz zapisanego głosu, poproś o dostęp przed nagraniem. Nie podstawiaj innego i nie klonuj prawdziwej osoby.

> Polish woman, 59, army HR clerk reading announcements over the barracks loudspeaker. Calm, dry, polite, slightly bored alto voice, precise official diction like a railway station announcer, completely unimpressed by the chaos, with a hint of warm motherly irony underneath. Native Polish speaker, natural acting, close microphone, dry room, no loudspeaker effect.

Czytaj dokładnie to, co w kolumnie „Kwestia”, bez dopowiedzeń i bez cenzurowania.

### Odliczanie

Najważniejsza część. Każda liczba gra dokładnie co sekundę, więc **plik ma trwać najwyżej 0,7 s**, a głos zaczyna się w pierwszych 0,03 s. Nagraj całe odliczanie jednym ciągiem i potnij, żeby barwa i tempo były równe. Od dziesięciu do sześciu Halinka jest znudzona, a od pięciu robi się konkretna. Nie krzyczy.

| Plik | Kwestia | Jak zagrać |
|---|---|---|
| `narrator_licznik_10.wav` | Dziesięć. | starting a dull routine count, looking at the clock |
| `narrator_licznik_09.wav` | Dziewięć. | same as ten, already bored |
| `narrator_licznik_08.wav` | Osiem. | same, flat |
| `narrator_licznik_07.wav` | Siedem. | same, flat |
| `narrator_licznik_06.wav` | Sześć. | same, a little quicker |
| `narrator_licznik_05.wav` | Pięć. | first hint of interest, she looks up |
| `narrator_licznik_04.wav` | Cztery. | slightly louder |
| `narrator_licznik_03.wav` | Trzy. | firm, official |
| `narrator_licznik_02.wav` | Dwa. | firm, one step higher |
| `narrator_licznik_01.wav` | Jeden. | last warning, short and sharp, no shouting |

### Zostało 20 sekund do końca minigry

Dwa takie nagrania już są, więc numeracja zaczyna się od 3.

| Plik | Kwestia | Jak zagrać |
|---|---|---|
| `narrator_koniec-blisko_3.wav` | Dwadzieścia sekund. Kto nie zdąży, ten zdąży jutro. | comforting in the worst possible way |
| `narrator_koniec-blisko_4.wav` | Zostało dwadzieścia sekund. Ja już mam płaszcz. | matter-of-fact, one arm already in the sleeve |
| `narrator_koniec-blisko_5.wav` | Dwadzieścia sekund. Kurwa, gdzie ja mam klucze. | first part official, then to herself, sure that the microphone is off |
| `narrator_koniec-blisko_6.wav` | Zostało dwadzieścia sekund. Proszę się spieszyć z godnością. | polite request that she has made a hundred times |
| `narrator_koniec-blisko_7.wav` | Dwadzieścia sekund. Przegrywających proszę nie pocieszać. | dry, tiny satisfaction at the end |

### Zostało 20 sekund do końca rundy, a będzie następna

| Plik | Kwestia | Jak zagrać |
|---|---|---|
| `narrator_runda-blisko_1.wav` | Dwadzieścia sekund do końca rundy. Przerwy na papierosa nie będzie. | reading a rule that clearly has a history |
| `narrator_runda-blisko_2.wav` | Runda kończy się za dwadzieścia sekund. Zaległości odrobicie w następnej. | like a teacher before the bell |
| `narrator_runda-blisko_3.wav` | Za dwadzieścia sekund zmiana. Proszę po sobie posprzątać. | tired, already knows that nobody will |

### Czas minął

| Plik | Kwestia | Jak zagrać |
|---|---|---|
| `narrator_czas_1.wav` | Koniec czasu. Łapy przy sobie. | short, sharp, then immediately bored |
| `narrator_czas_2.wav` | Czas minął. Mój też, dwie godziny temu. | official, the second sentence under her breath |
| `narrator_czas_3.wav` | Koniec. Kto jeszcze strzela, ten zamiata. | plain statement of a rule |

## Efekty

Prawdziwe przedmioty nagrane z bliska, a nie elektronika. Bez mowy, muzyki, pogłosu i tła. Uderzenie zaczyna się w pierwszych 5 ms.

| Pliki | Sekundy | Po co | Prompt |
|---|---|---|---|
| `time_warn_1.wav` do `_2` | 0,6–1,1 | Ostrzeżenie: dwa szybkie dzwonki | Old brass hand bell rung twice, quick and impatient, by someone who wants to go home. Dry, close, bright attack, short ring. |
| `time_last5.wav` `time_last4.wav` `time_last3.wav` `time_last2.wav` `time_last1.wav` | 0,15–0,3 | Uderzenia na 5, 4, 3, 2, 1. Cyfra w nazwie to liczba sekund | Single wooden mallet hit on an empty army cooking pot. File last5 is the lowest and softest, each next one is a little higher and harder, last1 is the brightest. Same pot in all five. |
| `time_up_1.wav` do `_2` | 0,7–1,3 | Koniec czasu | Referee whistle blown short and hard by an out-of-breath man, cut off by one dull hit on a big metal lid. Dry, decisive ending. |

## Format i odbiór

- WAV PCM mono 48 kHz, najlepiej 24 bity, dopuszczalne 16. Szczyt najwyżej −1,5 dB, a głos około −16 LUFS.
- Dłuższe kwestie: do 0,1 s ciszy na początku i do 0,2 s na końcu. Liczby: cisza przycięta z obu stron.
- Licencja musi pozwalać na użycie w publicznej grze.
- Odsłuchaj każdy plik i porównaj go z tabelą. Puść liczby od 10 do 1 co sekundę i sprawdź, czy brzmią jak jedno odliczanie i nie zachodzą na siebie.

Nazwy plików są też w [files.csv](files.csv), w wierszach z etapem 15. Oddaj je w katalogu `audio/` na gałęzi `dzwieki` albo jako ZIP. Dopisz wiersze do `gotowe.csv` (`file,tool,licence,checked`) i krótką notatkę do `NOTATKI.md`. Nie zmieniaj kodu gry ani innych gałęzi i nie usuwaj wcześniejszych plików.
