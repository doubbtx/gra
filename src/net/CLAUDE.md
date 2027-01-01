# Granie przez internet

Granie przez internet: zasady minigier dla serwera, pokój, wiadomości i mecz liczony w dwóch miejscach naraz. Nie zna przeglądarki.

`src/net/fresh.ts`: żeby słowa, pytania, trasy i areny nie wracały. Minigra mówi w `fresh`, czego używa partia i ile ostatnich rzeczy pamiętać, a `freshSeed` szuka ziarna bez powtórek. Pokój pamięta to u siebie, a gra z botami w przeglądarce (`src/game/past.ts`).

`src/net/kits.ts`: zakupy na jedną minigrę. `equip(ZASADY, kits)` oddaje te same zasady ze sprzętem i grochówką. Serwer i przeglądarka muszą dostać te same zakupy. Zepsuta grochówka zabiera pierwsze trzy sekundy, a gdy to za mało, minigra opisuje własną karę w `sicken` (w Przemycie później siada się do pakowania i nie ma się kontroli, w Enigmie później siada się do pierwszego szyfru, a w Warsztacie stoi się na początku obu rund). Sprzęt wkłada `outfit` z `sim/online.ts` minigry, a widać go na generale albo pojeździe.

W czasie rozkazów przeglądarka wysyła `plan` po każdej zmianie, a pokój przekazuje go tylko temu, kto ma u tej osoby szpiega. Za nieobecnych i boty plany układa pokój (`botPlans`).

W pokoju każdy ma nick, który podaje przed wejściem. Serwer trzyma go tylko przy miejscu w pokoju, a przeglądarka zamienia każdy wygląd z nickiem na generała o tym nazwisku (`named` w `src/net/looks.ts`), więc nick sam pokazuje się wszędzie tam, gdzie nazwisko.

`npm run sim:net` rozgrywa każdą minigrę przez udawane łącze i wypisuje szarpnięcia i opóźnienia. `--only bomb` mierzy jedną.
