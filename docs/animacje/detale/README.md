# 6. Czapki, pióra, ordery i kurz

W zwolnionym tempie widać od lewej Pompę, Klopsika i generała z przebieralni w pelerynie i rękawicach. Kliknij obraz, żeby go powiększyć.

![Po lądowaniu czapka podskakuje i osiada](caps.webp)

![W biegu pióra uginają się za plecami, ordery się kołyszą, a spod butów unosi się kurz](boots.webp)

## Po osiem klatek

**Lądowanie Klopsika.** Najpierw ugina nogi, po chwili czapka unosi się nad głową i opada.

![Czapka z boku](land0.webp)

**Pompa.** Oba skrzydła z piórami kołyszą się na osobnych mocowaniach.

![Pióra podczas biegu z boku](run1.webp)

**Klopsik.** Każdy order wisi na własnej wstążce. Z przodu najlepiej widać kierunek wychylenia.

![Ordery i kurz z boku](run0.webp)
![Ordery od przodu](runFront.webp)

Pozostałe próby obejmują [lądowanie Pompy](land1.webp), [Kartofla](run2.webp), [Kapcia](run7.webp), [bieg w pelerynie](run16.webp) i [lądowanie w stroju z przebieralni](land16.webp).

## W grze

**Kapral patrzy.** Pierwsza noc. Spójrz na buty biegnących od strony koszar. [Wcześniejszy kadr](bieg.webp).

![Kurz spod butów na placu](pyl.webp)

**Podium po meczu Kapral patrzy.** Do zrzutów skróciłem mecz i ustawiłem Pompę na pierwszym miejscu. Porównaj [moment lądowania](kontakt.webp), odbicie poniżej i [powrót czapki na głowę](spokoj.webp).

![Czapka zwycięzcy podskakuje](podskok.webp)

## Dla kolejnej osoby

- Wspólny model ma osobne kości dla orderów i skrzydeł. W spoczynku są w pierwotnych pozycjach. Za ruch odpowiadają `trimmings` i `contact` w [decorations.ts](../../../src/ui/decorations.ts).
- `Figure.pose` rozpoznaje pozę lądowania. Na podium i w Desancie dostaje czas od lądowania z widoku. W Desancie przy widoku znad gracza rozwinięta czasza może zasłonić głowę.
- `Figure.footstep()` podaje miejsce oparcia konkretnego buta w chwili kontaktu. Kapral patrzy, Pętla i Jeden nabój korzystają z własnych efektów pyłu. W kałuży kaprala jest rozbryzg. Pauza i tryb „Mniej ruchu” wyłączają nowe efekty.
- Próba na `/ruchy/` w Chromium, osiem podstawowych postaci. Przed zmianą 62 wywołania rysowania na klatkę. Po zmianie 62 przy lądowaniu i 63 przy biegu z kurzem. Po zastąpieniu ostatniej postaci strojem z przebieralni odpowiednio 64 i 65. Strona do prób nie wchodzi do wydania gry.
