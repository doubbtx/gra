# Przetarg

Autor: „w przetargu nie ma sensu kupować”, dlatego jest tajny klient.

Jedna skrzynia na środku i sześć rzeczy w środku. Każdy po cichu pakuje swoją, a potem skrzynie idą po kolei pod młotek i z wierzchu wychodzi rzecz po rzeczy. Cały blef to kolejność w skrzyni. Fazy (`phase`): `pack`, potem dla każdej skrzyni `lot` (licytacja) i `spill` (reszta wysypuje się na stół i jest liczenie). Wygrywa gotówka.

- **Zapas.** Każdy dostaje dziesięć rzeczy zawsze w tym samym składzie (`RULES.stock`): skarb, dwie średnie, pięć gratów i dwa kłopoty. Kłopot ma cenę ujemną i kto go kupi, ten dopłaca. Sześć idzie do skrzyni, a reszta do skupu za ćwierć ceny, więc zostawiony kłopot też kosztuje. Skład widać na górze przez całą licytację, a to, co już wyszło, jest skreślone. Stąd wiadomo, ile kłopotów może jeszcze siedzieć na dnie.
- **Tajny klient.** Każdy ma swojego (`Player.client`, numer z `SORTS` w `data/things.ts`) i co rundę innego. Dopłaca 200 zł za każdą rzecz jednego rodzaju: jedzenie, sprzęt, błyskotki, rzeczy do domu albo kłopoty. Ta sama skrzynia jest więc dla każdego warta co innego. `shownOf(state, gracz)` i `worthOf(skrzynia, klient)` liczą to razem z dopłatą. Cudzego klienta nigdzie nie pokazujemy, dopiero po młotku widać, ile dopłacił kupującemu. Klienci rozchodzą się po równo.
- **Pakowanie** to miejsca od 1 (wierzch) do 6 (dno). Kto nie zdąży, temu resztę dorzuca gra na oślep.
- **Licytacja.** Podbija się o 50 albo o 200 zł. Rozkaz niesie cenę, a nie kwotę podbicia, więc podbicie od starej ceny przepada (zdarzenie `late`), zamiast przepłacić. Młotek spada 3 sekundy po ostatnim podbiciu, ale po każdej nowej rzeczy zostaje co najmniej 1,8 s na reakcję. Po 22 sekundach zostaje tylko sekunda, a po 30 koniec.
- **Własną skrzynię** też można podbijać. Kto zostanie z nią sam, ten nic nie płaci i oddaje ją do skupu.
- **Ile skrzyń.** Do pięciu osób każdy sprzedaje dwa razy, a do ośmiu raz. Od dziewięciu pakuje się w parach (`isMine`: co drugie miejsce) i zysk idzie na pół. W drugiej rundzie jest inny wspólnik (`deal`).
- **But** jest jeden na partię i leci w tego, kto prowadzi. Trafiony nie podbija przez 4 sekundy, ale dalej prowadzi, więc czasem zostaje z cudzym kłopotem.
- **Stetoskop** mówi, jakiego rodzaju rzecz leży na dnie każdej skrzyni, i zabiera but. Po zepsutej grochówce przesiaduje się pierwszą skrzynię.

Na medale liczą się buty i skrzynie, na których ktoś stracił (`tally`).

Sieć wysyła wszystkim cały stan, więc cudze zapasy i klientów ukrywa tylko ekran (`ui/hud.ts`).

W scenie (`ui/world.ts`) skrzynia stoi na środku, sprzedawca za nią, lada z sześcioma miejscami przed nią, a licytujący po bokach w dwóch rzędach. Własne miejsce jest zawsze pierwsze z lewej przy skrzyni. Kartki z cenami i nazwisko prowadzącego chodzą za sceną przez `world.front(miejsce)` i `world.above(gracz)`. Kamera sama ustawia się tak, żeby kartki wisiały tuż nad panelem z ceną. Bryły biorą się z Przemytu i Warsztatu albo z `OWN` w `ui/models.ts`.

## Pomiar

`npm run sim:auction -- --games 200 --players 8 --first hard`

Głupie strategie: `idle` nic nie robi, `greedy` podbija bez końca, `seller` nie kupuje, `honest` pakuje same dobre rzeczy, `dump` same kłopoty, `random` pakuje na oślep, `peaceful` nie rzuca butem, `naive` nie patrzy na skład zapasu, `dear` kładzie na wierzchu najdroższe, a `oracle` zna zawartość i służy tylko do porównania.

Ostatni wynik dla 8 osób (po równo wypada 13%): lepszy bot wygrywa 49%, `oracle` 54%, `naive` 15%, `dump` 12%, `greedy` 7%, a `seller` i `idle` 0%. W cztery osoby lepszy bot ma 53%, a w parach 27% w dwanaście i 25% w szesnaście osób. Partia trwa 2:10 w osiem osób, 2:30 w cztery, 1:39 w dwanaście i 2:07 w szesnaście. Skrzynia kosztuje średnio 846 zł, a kupującemu daje 947. Na 39% zakupów się traci.

Przed klientem skrzynia była dla wszystkich warta tyle samo, więc brał ją ten, kto się najbardziej pomylił: kosztowała 614 zł, a dawała 521, i kto nic nie kupował, kończył powyżej średniej. Gdy zmieniasz ceny, zapas albo boty, pilnuj dwóch rzeczy: `seller` ma być wyraźnie poniżej średniej, a na zakupach ma się częściej zarabiać niż tracić.

Przy pakowaniu skup za ćwierć ceny jest ważny: przy połowie opłacało się zostawiać dobre rzeczy w domu i do skrzyń szły same graty.
