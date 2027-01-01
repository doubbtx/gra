# Reakcje na cios i ogłuszenie · punkt 3

**Od lewej** · Klopsik dostaje lekko z przodu, Kapeć mocno z przodu, a generał z przebieralni mocno od tyłu. Najpierw odskakuje głowa, po niej tułów. Oba nagrania są zwolnione sześciokrotnie.

![Porównanie siły i kierunku](force.webp)

**Cios z boku i ogłuszenie.** Klopsik odchyla się w bok. Kapeć i generał w pelerynie uginają kolana i opuszczają dłonie. Przed końcem ogłuszenia prostują się.

![Odrzut w bok i ugięcie nóg z dwóch stron](daze.webp)

## Osiem klatek z boku

Ten sam generał po lekkim i mocnym uderzeniu z przodu, potem po ciosie od tyłu.

![Lekki](light0.webp)
![Mocny](heavy0.webp)
![Od tyłu](rear0.webp)

Cios z boku na tym pasku idzie w głąb ekranu. Kierunek lepiej widać od przodu na drugim nagraniu.

![Z boku](sideHit0.webp)

Ogłuszenie u Klopsika, Kartofla i Kapcia.

![Klopsik](stun0.webp)
![Kartofel](stun2.webp)
![Kapeć](stun7.webp)

Strój z przebieralni z peleryną i rękawicami. Najpierw sam cios, potem cios z ogłuszeniem.

![Mocny cios](heavy16.webp)
![Ogłuszenie](stun16.webp)

## Z gry

**Na pełnej petardzie.** Wózek Klopsika ustawiłem na wprost szlabanu. Po uderzeniu w belkę głowa i tułów odchylają się do tyłu. Generał wylatuje z fotela, a wózek jedzie dalej.

![Szlaban](wyrzut.webp)
![Odrzut](zjazd.webp)
![Lot](lot.webp)

**Kapral patrzy.** Do pierwszych trzech ujęć ustawiłem generałów obok siebie na pustym fragmencie placu. Pchnięcie wywołuje spacja. Pompa odchyla się, ugina kolana i wraca do gry. Dwa ostatnie kadry pochodzą ze zwykłego meczu ośmiu graczy.

![Klopsik popycha Pompę](prosto.webp)
![Ogłuszenie](kolana.webp)
![Powrót do gry](pion.webp)
![Pchnięcie w tłumie](kapral.webp)
![Po pchnięciu w tłumie](ugiety.webp)

**Zamiana.** Po prawej stronie dachu Ogórek trafia Trąbę. Iskra przez chwilę zasłania głowę, odchylenie widać najlepiej w ostatnim kadrze.

![Kontakt](zamach.webp)
![Odrzut](cios.webp)
![Po ciosie](cios2.webp)

**Archiwum · Tor pułapek sprzed zmiany na „Na pełnej petardzie”.** Klopsik pod żółtym znacznikiem dostaje pchnięcie w tłumie i wpada na minę. Przy wybuchu odrzut górnej części ciała łączy się z saltem z punktu 2.

![Pchnięcie](uderzenie.webp)
![Po pchnięciu](ogluszony.webp)
![Wybuch](mina.webp)

## Dla kolejnego autora

- Na stronie roboczej `/ruchy/` wybierz rodzaj ciosu, tempo i widok. Przycisk „Cios z boku” ustawia widok z przodu. Pasek do pobrania zawsze pokazuje profil.
- Widok zapisuje w `Figure.receiveHit` kierunek odrzutu na planszy, jego siłę i chwilę kontaktu. `hitAt` w `src/ui/moves.ts` przelicza kierunek względem bieżącego obrotu generała. `hitPose` steruje głową, tułowiem i ugięciem nóg. Pauza zatrzymuje ruch razem z zegarem gry.
- Kapral przekazuje kierunek pchnięcia. W „Na pełnej petardzie” odrzut w bok wynika z wyrzucenia z fotela, a do tyłu z uderzenia w szlaban. Siedzący kierowca ma osobny, nieruchomy model. Reakcja działa od chwili utraty fotela. Warsztat i Pętla korzystają z prędkości ofiary, Jeden nabój z kierunku strzału lub szarży, Chowany w graty z kierunku strzelającego. W Zamianie siła zależy od broni lub zderzenia, w Nadgenerałach od mocy ciosu. Ręce sterowane przez te minigry zachowują własne ruchy.
- Gdy wiadomo tylko, jak długo trwa ogłuszenie, postać ugina kolana bez odrzutu w losową stronę. Tak jest m.in. u stojącej załogi w Okręcie podwodnym. Skok i upadek mają pierwszeństwo przy ustawianiu nóg. Opcja „Mniej ruchu” wyłącza szarpnięcie i kołysanie.
- Koszt rysowania ośmiu generałów na stronie próbnej się nie zmienił. Przed i po zmianie było 62 wywołania na klatkę, z peleryną i rękawicami 64.

[Wróć do planu animacji](../../ANIMACJE.md)
