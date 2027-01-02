# Przetarg

„Wciśnij mi złom”: każdy sam pakuje skrzynię, pisze na niej prawdę albo kłamstwo i sprzedaje ją, a w tym samym czasie licytuje cudze. Trzy rundy po cztery fazy (`phase`): `pack`, `look`, `bid`, `open`. Partia trwa około 2:10, a wygrywa największy majątek, czyli gotówka i prawdziwa wartość zakupów.

- **Zapas.** Każdy dostaje skarb, rzecz średnią i dwa graty (`tierOf`), a sprzedaje trzy z czterech. Kto już sprzedał skarb, ten przy następnym na pewno kłamie. To najlepsza wskazówka w grze.
- **Etykiety.** `LABELS` podaje cztery na każdą rzecz: prawdziwą i trzy drogie, najbardziej podobne. Każda fałszywa musi się różnić choć jedną cechą, pilnuje tego test. Sprawdzenie cechy mówi prawdę, chyba że sprzedawca dał łapówkę: wtedy pierwsze sprawdzenie każdego kupca zgadza się z etykietą.
- **Kto co kupuje.** `shifts` mówi, o ile miejsc w kole dalej siedzą trzej sprzedawcy, których ktoś ogląda. Co rundę zmienia się jeden, więc jest się za co odegrać. Każda skrzynia ma trzech kupców, także w szesnaście osób.
- **Pieniądze.** Kto prowadzi, ma je zarezerwowane (`spareOf`), a zapłata idzie dopiero po otwarciu (`settle`). Niesprzedana skrzynia wraca do zapasu i nikt nie wie, co w niej było.
- **But** jest jeden na partię i leci w tego, kto prowadzi przy danej skrzyni. Trafiony nie podbija przez 5 sekund, a prowadzi dalej.

Scena (`ui/world.ts`) pokazuje rząd skrzyń z punktu widzenia jednego gracza: trzy cudze i zawsze ostatnia własna. Karty pod nimi (`ui/hud.ts`) chodzą za skrzyniami przez `world.front(k)`. „Przekręt rundy” (`scoopOf`) pokazuje najbardziej przepłaconą skrzynię ze wszystkich, także spoza własnego rzędu. Bryły biorą się z Przemytu i Warsztatu albo z `OWN` w `ui/models.ts`.

Nie ma podwójnej ostatniej rundy, bo przy niej o wyniku decydował los.

## Pomiar

`npm run sim:auction -- --games 300 --players 8 --first hard`

Głupie strategie: `idle` nic nie robi, `honest` zawsze pisze prawdę, `liar` zawsze kłamie, `greedy` podbija bez końca, `blind` niczego nie sprawdza, `seller` nie kupuje, `peaceful` nie rzuca butem, a `oracle` zna zawartość skrzyń i służy tylko do porównania.

Ostatni wynik dla 8 osób (po równo wypada 13%): lepszy bot wygrywa 27%, kto nie rzuca butem 13%, kto zawsze kłamie 12%, `greedy` i `blind` po 8%, kto mówi tylko prawdę 6%, `seller` 1%, `idle` ani razu, a `oracle` 56%. Lepszy bot w pięć osób ma 42% (po równo 20%). Na partię wypada 11 kłamstw na 24 skrzynie. Kupiec na kłamstwie traci średnio 190 zł, a na skarbie zyskuje 140.
