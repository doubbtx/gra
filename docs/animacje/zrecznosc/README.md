# Animacje zręcznościówek

Zamówienie jest w [ANIMACJE-ZRECZNOSC.md](../../ANIMACJE-ZRECZNOSC.md). Ruchy można obejrzeć w zwolnionym tempie na `/ruchy/`.

## Łopatą w łeb

**Cios.** Kartofel unosi łopatę oburącz, odchyla się i wali całym ciałem. Ogórkowi głowa wchodzi w ramiona, a potem osuwa się z ręką na workach.

![Cios](lopata-cios.webp)

**Hełm na kiju.** Kartofel trafił w przynętę. Łopata grzęźnie, on ją szarpie, a Ogórek wychyla się i pokazuje palcem.

![Hełm na kiju](lopata-helm.webp)

**Od strony gracza.** Dłonie na własnym kiju widać tylko u siebie, żeby nie zdradzały cudzej przynęty.

![Od strony gracza](lopata-gracz.webp)

### Osiem klatek

![Cios, Klopsik](shovel0-side.webp)
![Cios, Kartofel](shovel2-side.webp)
![Cios, Kapeć](shovel7-side.webp)
![Cios, peleryna](shovel16-side.webp)
![Łopata utknęła](tug2-side.webp)
![Łopatą w łeb](bonk0-front.webp)
![Łopatą w łeb, Kartofel](bonk2-front.webp)
![Wyglądanie](peek0-front.webp)

Ruch liczą `shovelPose`, `bonkPose` i `peekPose` w `src/ui/moves.ts`. Droga płatu nad cudzą dziurą się nie zmieniła. Trzonek wychodzi z dłoni dzięki `Figure.grip`, które ustawia dłoń w danym miejscu sceny. Nogi opartej o worki nie ma, bo kamera jej nie widzi.

## Palant

**Od strony gracza.** U góry czekanie, uderzenie w punkt i zatrzymanie po nim. Niżej pudło: kij ciągnie generała dookoła.

![Od strony gracza](palant-gracz.webp)

**Całe koło.** Szeregowy wynurza się z granatem i go podaje, a kto odpadł, opiera się o worki i podrzuca granat.

![Całe koło](palant-kolo.webp)

### Osiem klatek

![Odbicie](bat0-front.webp)
![Odbicie, Kartofel](bat2-front.webp)
![W punkt](batBest0-front.webp)
![Pudło](batMiss7-front.webp)
![Podbicie](batTap0-front.webp)
![Czubkiem](batWeak2-front.webp)
![Machanie w locie i osmalona twarz](flail0-front.webp)
![Rzut od dołu](lob16-front.webp)

Ruch liczą `batPose`, `flail` i `lobPose` w `src/ui/moves.ts`. Kliknięcie to już kontakt, więc składanie się widać wcześniej, póki granat leci. Kij wkłada w dłonie `Figure.wield`, a sadzę na twarzy włącza `Figure.sooty`. Miejsce spotkania granatu z kijem się nie zmieniło. Przy 8 osobach rysowania jest tyle samo co przedtem.
