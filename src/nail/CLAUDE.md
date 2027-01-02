# Ostatni gwóźdź

Minigra na czysty refleks. Szeregowy trzyma gwóźdź, a uderzyć wolno dopiero, gdy puści. Dwanaście gwoździ w czterech seriach, około 110 sekund. Fazy: `show` (karta) → `wait` (czekanie i zmyłki) → `go` (bij!) → `score` (punkty i kłopoty) → następny gwóźdź albo `over`.

- **Rodzaje** (`KINDS` w `data/rules.ts`): zwykły, śruba (uderzyć nie wolno), dwa gwoździe, krzywy, długi i pukanie od środka.
- **Serie po trzy** (`RULES.series`): przez trzy gwoździe zasada jest ta sama, bo autor pisał, że „nie wiadomo, co się dzieje”. Pierwsza seria to zwykłe, dwie środkowe losują się z czterech, a w ostatniej wśród zwykłych siedzi jedna śruba. Przed serią na środku stoi duża karta z ruchomym pokazem (`ui/demo.ts` i `.demo` w stylach), a na początku czekania miga „Patrz na dłoń!”. Serie, zmyłki i czekanie losuje od razu `planOf` w `sim/nail.ts` i leżą w `state.plan`.
- **Czas uderzenia liczy ekran gracza**, inaczej wygrywałoby lepsze łącze. `World.shown` pamięta tick, który właśnie widać, `Controls.take` liczy z niego `ms`, a zasady przycinają to do `RULES.late` w tył. Szybciej niż `RULES.human` to zgadywanie i trafia w palce.
- **Kłopoty:** najszybszy klika kogoś w fazie `score`, a działa to przy następnym gwoździu. Kapeć zmienia zasady (`needs`), a para jest tylko w widoku i boty dostają za nią parę setnych (`HABITS`).
- **Otwarta dłoń znaczy tylko „bij”.** Autor: szeregowy czasem puszczał całą rękę, a uderzyć i tak nie było wolno. Zmyłki (`fakes`) ruszają więc dłonią zamkniętą: 0 poprawia chwyt, 1 zsuwa się po gwoździu, 2 wystawia gęś. Łokieć wyleciał.
- **Pięść w wieko** podrzuca skrzynię razem z gwoździami i dłońmi, ale żadna dłoń się nie otwiera. Dwa razy na partię.
- **Rękę z młotkiem rysuje stanowisko** (`Post` w `ui/world.ts`), a prawa ręka generała jest schowana, bo młotek musi trafić dokładnie w gwóźdź.
- `view` w `sim/online.ts` pokazuje własne uderzenie od razu, a miejsca i punkty dopiero z serwera.
- Trumny odpadły (`docs/DESIGN.md`), więc zabijamy skrzynię, a w środku siedzi gęś.
- Dźwięki to własne nagrania `nail_…`.

## Pomiar

`npm run sim:nail -- --games 400 --first hard`

2 stycznia, po wprowadzeniu serii: lepszy gracz wygrywa 61–68% (wcześniej 57%), partia trwa 109 s, na osobę wypadają prawie dwa uderzenia po palcach, a dwa ostatnie gwoździe w prawie połowie partii zmieniają prowadzącego. Kapeć zabiera mniej więcej połowę punktów z gwoździa, a para jedną piątą. Głupie strategie do `--first`: `idle` nic nie robi, `masher` wali bez przerwy, `guesser` zgaduje, kiedy szeregowy puści. Wszystkie trzy są ostatnie. `peaceful` gra normalnie, tylko nikomu nie przeszkadza.
