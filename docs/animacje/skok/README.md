# Skok i wstawanie · punkt 2

Klopsik, Kapeć i generał z przebieralni w zwolnionym tempie. [Wróć do biegu](../README.md).

![Skok i lądowanie](leap.webp)

![Upadek i powrót na nogi](back.webp)

## Osiem klatek z boku

**Wybicie i lot.** W Torze pułapek nie ma czasu przygotowania. Pierwsze ugięcie nóg odbywa się już przy odbiciu. Wysokość i tempo lotu dyktuje gra.

![Wybicie i lot](jump0.webp)

**Lądowanie.** Generał ugina kolana i opuszcza brzuch. Jeżeli gracz od razu trafi w rytm, następne wybicie ma pierwszeństwo.

![Lądowanie](land0.webp)

**Upadek.** Przykład poślizgu na lodzie. Przy trafieniu miną obrót ciała trwa dłużej i obejmuje salto.

![Upadek](fall0.webp)

**Powrót z pleców.** Generał podnosi głowę, obraca tułów, podpiera się ręką i podciąga jedno kolano.

![Wstawanie](rise0.webp)

**Powrót po pompkach.** W Kapralu zaczyna na brzuchu i kończy wyprost w chwili zwolnienia.

![Po pompkach](pushup0.webp)

**Strój i sylwetka** · [Kartofel w fartuchu](rise2.webp) · [Kapeć w kapciach](land7.webp) · [Peleryna w locie](jump16.webp) · [Peleryna przy wstawaniu](rise16.webp).

## Widok w grze

**Tor pułapek** · dwa przebiegi z ziarnem 11 i zwykłą kamerą gry, 1440 × 810. W pierwszym ruszyłem później, żeby Klopsika nie zasłaniali rywale.

| W locie | Po lądowaniu |
|---|---|
| ![Lot](skok.webp) | ![Lądowanie](ladowanie.webp) |
| **Po wybuchu miny** | **Na plecach** |
| ![Mina](upadek.webp) | ![Leży](lezy.webp) |
| **Podparcie** | **Po powrocie na start** |
| ![Klęk](klek.webp) | ![Na starcie](wstal.webp) |

**Kapral patrzy** · Klopsik pod napisem „Koszary” po lewej. Kolejno 34 i 11 kroków symulacji przed zwolnieniem oraz koniec kary.

| Pompka | Podparcie | Powrót do gry |
|---|---|---|
| ![Pompka](pompka.webp) | ![Podparcie](podparcie.webp) | ![Koniec kary](koniec.webp) |

## Jak sprawdzić

Po `npm run dev` otwórz [próbę ruchu](http://localhost:5173/ruchy/). Dostępne są pauza, ćwierć tempa, widok z przodu i z boku, ograniczenie ruchu oraz zapis pasków PNG.

- W Torze pułapek sprawdź szybki drugi skok, poślizg i powrót po minie. W Pętli i Zamianie przewróć gracza. W Kapralu przebiegnij przez światło. W Jednym naboju po trafieniu generał leci, spada, a potem odradza się gdzie indziej.
- `Motion.at` w `src/ui/moves.ts` oznacza postęp od 0 do 1. `Figure.pose()` nakłada ruch na dotychczasowe stawy. W trybie ograniczonego ruchu pomija dodatkową pozę. Każda gra nadal wyznacza miejsce i czas odzyskania kontroli.
- `node test/moves.test.ts` sprawdza m.in. skok bez przerwy, przejście przez klęk, pauzę, powrót do spoczynku i zgodność trajektorii lotu w Jednym naboju z włączoną i wyłączoną animacją kończyn.
- Osiem podstawowych postaci na stronie próbnej wymagało 62 wywołań rysowania na klatkę, tyle samo co przy biegu. Po zastąpieniu ostatniej postaci strojem z peleryną było 64.
