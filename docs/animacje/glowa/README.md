# Głowa żyje · punkt 4

**Podium.** Zwycięzca śmieje się do kamery. Reszta co chwilę zerka na niego i wraca do kamery. Drugie miejsce jest wściekłe, a ostatnie zmęczone.

![Podium](podium.webp)

**Poczekalnia.** Każdy patrzy raz na sąsiada, raz w kamerę. Gdy ktoś robi reakcję, wszyscy patrzą na niego i się śmieją.

![Poczekalnia](poczekalnia.webp)

## Osiem klatek z bliska

Mrugnięcie, a potem spojrzenie. Cel przeskakuje z lewej strony na prawą, później za plecy. Głowa skręca najwyżej o 60 stopni, resztę robią oczy.

![Mruganie](blink0.webp)
![Spojrzenie Klopsika](look0.webp)
![Spojrzenie w pelerynie](look16.webp)

Miny: cios, strach, radość, złość i zmęczenie.

![Cios](hurt0.webp)
![Strach](fear7.webp)
![Radość](joy2.webp)
![Złość](anger0.webp)
![Zmęczenie](tired2.webp)

## Z gry

**Kapral patrzy.** Kapral się odwraca, więc wszyscy patrzą na niego.

![Kapral patrzy](kapral.webp)

**Przetarg i Kłamca.** Licytujący patrzą na skrzynię i na siebie. Przy stole wszyscy patrzą na tego, o kogo teraz chodzi.

![Przetarg](przetarg.webp)
![Kłamca](klamca.webp)

**Apel.** Nagrodzeni i pominięci robią różne miny.

![Apel](apel.webp)

## Dla kolejnego autora

- Miny są w `src/ui/face.ts`. Tych samych części używają reakcje w poczekalni (`gesture.ts`). Mina to liczby od 0 do 1, a `mixMoods` miesza je przy zmianie.
- Spojrzenie i mruganie są w `src/ui/gaze.ts`. `follow` skręca głowę sprężyną, więc zmiana celu w pół obrotu nią nie szarpie. `choose` wybiera, na kogo patrzeć: nowy cel musi być wyraźnie bliżej, a stary zostaje co najmniej 1,1 sekundy.
- Widok trzyma jeden `Glances` i przed `pose` woła `update(figurki, dt, …)`. Bez niczego więcej każdy patrzy na najbliższego, a po ciosie z `receiveHit` na tego, kto oberwał. `focus` podaje kogoś ważniejszego, `also` miejsca, które nie są generałami, `eye` kamerę gracza, którego nie widać, a `clear` sprawdza, czy coś nie zasłania.
- Minę podaje się jako `mood` w `pose` albo na chwilę przez `figure.feel('joy', 1.5)`. Cios, upadek, szarża, ogłuszenie i długi bieg mają miny same z siebie.
- W Jednym naboju nikt nie patrzy przez mur. W Chowanym w graty w czasie szukania nikt się nie rozgląda, bo głowa pilnującego mówiłaby, gdzie ktoś stoi.
- Bez skręcania głowy, ale z mruganiem: Nadgenerałowie (maski są przypięte do tułowia), Okręt podwodny, Desant, Zawody snajperskie, Portret pamięciowy, Defilada i przebieralnia. Golfa, VIP-a i Wojny złomów nie ruszałem, mruganie działa tam samo z siebie.
- Ośmiu generałów rysuje się w 62 wywołaniach, z peleryną i rękawicami w 64. Tyle samo co przed zmianą.

[Wróć do planu animacji](../../ANIMACJE.md)
