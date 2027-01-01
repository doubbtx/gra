# Granie przez internet

Granie przez internet: zasady minigier dla serwera, pokój, wiadomości i mecz liczony w dwóch miejscach naraz. Nie zna przeglądarki.

`src/net/fresh.ts`: żeby słowa, pytania, trasy i areny nie wracały. Minigra mówi w `fresh`, czego używa partia i ile ostatnich rzeczy pamiętać, a `freshSeed` szuka ziarna bez powtórek. Pokój pamięta to u siebie, a gra z botami w przeglądarce (`src/game/past.ts`).

`src/net/kits.ts`: zakupy na jedną minigrę. `equip(ZASADY, kits)` oddaje te same zasady ze sprzętem i grochówką. Serwer i przeglądarka muszą dostać te same zakupy. Zepsuta grochówka zabiera pierwsze trzy sekundy, a gdy to za mało, minigra opisuje własną karę w `sicken` (w Przemycie później siada się do pakowania i nie ma się kontroli, w Enigmie później siada się do pierwszego szyfru, a w Warsztacie stoi się na początku obu rund). Sprzęt wkłada `outfit` z `sim/online.ts` minigry, a widać go na generale albo pojeździe.

W czasie rozkazów przeglądarka wysyła `plan` po każdej zmianie, a pokój przekazuje go tylko temu, kto ma u tej osoby szpiega. Za nieobecnych i boty plany układa pokój (`botPlans`).

W pokoju każdy ma nick, który podaje przed wejściem. Serwer trzyma go tylko przy miejscu w pokoju, a przeglądarka zamienia każdy wygląd z nickiem na generała o tym nazwisku (`named` w `src/net/looks.ts`), więc nick sam pokazuje się wszędzie tam, gdzie nazwisko.

**Boty tylko na życzenie.** Opcja `bots` jest domyślnie wyłączona: gra tylu, ilu przyszło, a zacząć można od trzech osób (`CAMPAIGN.minPlayers`, pilnuje tego `missing` w `messages.ts`). Gdy jest włączona, boty dopełniają skład do `players`. Za kogoś, kto wyszedł w trakcie, bot gra zawsze. Autor: „chcę, żeby się dało grać bez botów”, „pierwsze, co to mam ustawienia lobby”, a uzupełnianie botami „default powinno być, że nie”.

**Miejsca i kolejka.** W pokoju gra do 16 osób (`CAMPAIGN.maxPlayers`). `Room.seats` to grający, a `Room.queue` ci, dla których nie ma miejsca. W trakcie wojny nowa osoba siada za bota i bierze jego państwo, kolor i pieniądze. Gdy botów nie ma, czeka w kolejce i ogląda grę oczami pierwszego obecnego gracza (`watched`). Miejsce kogoś, komu zerwało połączenie, zwalnia się po 45 sekundach (`KEEP_MS`), a w poczekalni od razu. W środku minigry nikogo się nie przesadza. Wiadomość `room` mówi, kto ogląda (`watchers`) i który jest się w kolejce (`place`, 0 znaczy „gram”). Oglądający dostaje te same paczki co reszta, ale `RemoteRound` z `watch: true` niczego nie przewiduje i nie wysyła, tylko odtwarza z małym opóźnieniem.

**Paczki rozkazów** skraca `squeeze`, a rozwija `unsqueeze` w `round.ts`: bez zer na końcu i bez powtórzeń z poprzedniego ticku. To połowa danych, a darmowy serwer ma miesięczny limit. Pomiar z 1 stycznia dla 16 osób: około 5% jednego rdzenia (tyle samo co przy ośmiu) i 140–280 kB na sekundę na cały pokój.

Wyjątek w jednym pokoju nie wywraca serwera: pilnuje tego `guard` w `server/main.ts`.

`npm run sim:net` rozgrywa każdą minigrę przez udawane łącze i wypisuje szarpnięcia i opóźnienia. `--only bomb` mierzy jedną.
