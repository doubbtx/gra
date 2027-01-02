# Przetarg

Jedna skrzynia na środku i sześć rzeczy w środku. Każdy po cichu pakuje swoją, a potem skrzynie idą po kolei pod młotek i z wierzchu wychodzi rzecz po rzeczy. Cały blef to kolejność w skrzyni. Fazy (`phase`): `pack`, potem dla każdej skrzyni `lot` (licytacja) i `spill` (reszta wysypuje się na stół i jest liczenie). Wygrywa gotówka.

- **Zapas.** Każdy dostaje dziesięć rzeczy zawsze w tym samym składzie (`RULES.stock`): skarb, dwie średnie, cztery graty i trzy kłopoty. Kłopot ma cenę ujemną i kto go kupi, ten dopłaca. Sześć idzie do skrzyni, a reszta do skupu za ćwierć ceny, więc zostawiony kłopot też kosztuje. Skład widać na górze przez całą licytację, a to, co już wyszło, jest skreślone. Stąd wiadomo, ile kłopotów może jeszcze siedzieć na dnie.
- **Pakowanie** to miejsca od 1 (wierzch) do 6 (dno). Kto nie zdąży, temu resztę dorzuca gra na oślep.
- **Licytacja.** Podbija się o 50 albo o 200 zł. Rozkaz niesie cenę, a nie kwotę podbicia, więc podbicie od starej ceny przepada (zdarzenie `late`), zamiast przepłacić. Młotek spada 3 sekundy po ostatnim podbiciu, ale po każdej nowej rzeczy zostaje co najmniej 1,8 s na reakcję. Po 22 sekundach zostaje tylko sekunda, a po 30 koniec.
- **Własną skrzynię** też można podbijać. Kto zostanie z nią sam, ten nic nie płaci i oddaje ją do skupu.
- **Ile skrzyń.** Do pięciu osób każdy sprzedaje dwa razy, a do ośmiu raz. Od dziewięciu pakuje się w parach (`isMine`: co drugie miejsce) i zysk idzie na pół. W drugiej rundzie jest inny wspólnik (`deal`).
- **But** jest jeden na partię i leci w tego, kto prowadzi. Trafiony nie podbija przez 4 sekundy, ale dalej prowadzi, więc czasem zostaje z cudzym kłopotem.
- **Stetoskop** mówi, jakiego rodzaju rzecz leży na dnie każdej skrzyni, i zabiera but. Po zepsutej grochówce przesiaduje się pierwszą skrzynię.

Na medale liczą się buty i skrzynie, na których ktoś stracił (`tally`).

`view` w `sim/online.ts` zakrywa przed innymi zapasy i to, co jeszcze nie wyszło.

W scenie (`ui/world.ts`) skrzynia stoi na środku, sprzedawca za nią, lada z sześcioma miejscami przed nią, a licytujący po bokach w dwóch rzędach. Własne miejsce jest zawsze pierwsze z lewej przy skrzyni. Kartki z cenami i nazwisko prowadzącego chodzą za sceną przez `world.front(miejsce)` i `world.above(gracz)`. Kamera sama ustawia się tak, żeby kartki wisiały tuż nad panelem z ceną. Bryły biorą się z Przemytu i Warsztatu albo z `OWN` w `ui/models.ts`.

## Pomiar

`npm run sim:auction -- --games 200 --players 8 --first hard`

Głupie strategie: `idle` nic nie robi, `greedy` podbija bez końca, `seller` nie kupuje, `honest` pakuje same dobre rzeczy, `dump` same kłopoty, `random` pakuje na oślep, `peaceful` nie rzuca butem, `naive` nie patrzy na skład zapasu, `dear` kładzie na wierzchu najdroższe, a `oracle` zna zawartość i służy tylko do porównania.

Ostatni wynik dla 8 osób (po równo wypada 13%): lepszy bot wygrywa 73%, `dear` 19%, `naive` 11%, `dump` 7%, `greedy` 5%, a `oracle` 81%. W cztery osoby lepszy bot ma 70%, a w parach 20% w dwanaście i 19% w szesnaście osób. Partia trwa 2:02 w osiem osób, 2:22 w cztery, 1:28 w dwanaście i 1:52 w szesnaście. Jedna skrzynia to około 10 sekund i 10 podbić, a przy młotku widać średnio 3,3 rzeczy z sześciu. Na prawie 60% zakupów się traci, więc przebijanie się „bo szkoda puścić” jest najgorszym nawykiem.

Przy pakowaniu skup za ćwierć ceny jest ważny: przy połowie opłacało się zostawiać dobre rzeczy w domu i do skrzyń szły same graty.
