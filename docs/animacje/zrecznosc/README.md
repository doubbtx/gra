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
