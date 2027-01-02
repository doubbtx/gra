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

## Szlaban

**Zmiecenie.** Generał zgina się wpół na szlabanie, jedzie na nim kilka klatek i dopiero potem leci.

![Zmiecenie](szlaban-zmiecenie.webp)

**Scena.** Jedni skaczą z kolanami pod brodą, drudzy kucają, a odpadli stoją przy korbach.

![Scena](szlaban-scena.webp)

### Osiem klatek

![Przysiad](squat0-front.webp)
![Skok](leap0-front.webp)
![Skok, Kartofel z boku](leap2-side.webp)
![Ściągnięty w locie, Kapeć](pulled7-front.webp)
![Na styk](wobble0-front.webp)
![Zgięty na szlabanie](fold0-side.webp)
![Korba, Kartofel](crank2-side.webp)
![Łokieć na korbie](lounge0-front.webp)
![Radość: pięść](glad1-front.webp)
![Radość: taniec](glad2-front.webp)
![Radość: machanie](glad3-front.webp)

Ruch liczą `squatPose`, `leapPose`, `wobblePose`, `foldPose`, `crankPose`, `loungePose` i `joyPose` w `src/ui/moves.ts`. Korbę można wziąć do innej gry: `crankPose(sekundy, { y, z, r }, obroty)` dostaje miejsce koła, a oddaje kąt, dłonie, ciało i nogi. Dłonie trzeba potem dosunąć przez `Figure.grip`. Nogi w skoku są podkurczone dokładnie w tych tickach, w których według zasad są wysoko. Skrzynka z korbą jest wyższa o 37 cm, żeby dało się kręcić oburącz. Przy 8 osobach rysowania jest średnio o 13% więcej.

## Poczta wojskowa

**Rząd za taśmą.** Generałowie rzucają się na burtę, a zaraz potem jedzą, piją, czytają rachunek, odganiają gęś i dmuchają na spuchniętą dłoń.

![Rząd za taśmą](poczta-rzad.webp)

**Od strony gracza.** Własny generał stoi tyłem, więc z paczką w rękach odwraca się bokiem.

![Od strony gracza](poczta-gracz.webp)

### Osiem klatek

![Na burtę](lunge0-side.webp)
![Kęs](eat0-front.webp)
![Łyk, Kartofel](drink2-side.webp)
![Gotówka za pazuchę](stash0-front.webp)
![Słoik od mamy, Kartofel](hug2-front.webp)
![Rachunek](bill0-front.webp)
![Odgania gęś](shoo0-front.webp)
![Dmucha na dłoń, Kapeć](blow7-front.webp)
![To nie ja](innocent0-front.webp)
![Osmalony, Kapeć](singed7-front.webp)

Ruch liczą `lungePose`, `treatPose`, `billPose`, `shooPose`, `blowPose`, `lickPose`, `innocentPose` i `singedPose` w `src/ui/moves.ts`. Zabawa z paczką trwa pół sekundy, a przy najszybszej taśmie jedną trzecią sekundy (`TREAT` w `src/poczta/ui/world.ts`), i nowe sięgnięcie zawsze ją przerywa. Liżąc serduszko, generał wyciąga rękę o 4 ticki później, ale klepie w tej samej chwili co dawniej. Niewinną minę widzi tylko ten, kto przykleił. Przy 8 osobach rysowania jest tyle samo co przedtem.

## Ruchy na zapas

Nie są jeszcze w żadnej grze. Można je obejrzeć na stronie `/ruchy/`.

**Rozpacz kupującego**, `despairPose(sekundy)`: łapie się za czapkę, kolana miękną, siada i kręci głową. Trwa `DESPAIR`, a potem zostaje w tej pozie.

![Rozpacz](despair0-front.webp)
![Rozpacz, Kartofel z boku](despair2-side.webp)

**Zatykanie uszu przy wystrzale działa**, `plugPose(skulenie, sekundy od huku)`: przed strzałem rośnie samo skulenie, a huk wciska go niżej i podrzuca czapkę.

![Zatyka uszy](plug0-front.webp)
![Zatyka uszy, Kartofel z boku](plug2-side.webp)
