# Do zrobienia

Stan na 27 grudnia 2026. Kolejność jest zalecana. Gdy coś skończysz, skreśl to tutaj i popraw stan w `IDEAS.md`.

## 1. W trakcie: Tor pułapek, naboje i strzał do wieży

Zatwierdzone przez autora. Projekt jest w `IDEAS.md`, w „Tor pułapek: naboje i strzał do wieży”.

**Zrobione, ale jeszcze nie w grze:** zasady, boty, pomiary i testy. Leżą w `docs/tor-naboje.patch`, bo bez widoku nie wolno ich wypuścić: gracze nie widzieliby, co się dzieje. Wkłada je `git apply docs/tor-naboje.patch`. Po skończeniu usuń ten plik.

**Zostało:**

1. Widok (`src/trap-run/ui/world.ts`, `models.ts`): naboje na torze i na plecach niosącego, karabin na worku ze strzałką, gdy ma się nabój, kucanie w wieży, lot trafionego z wieży w zaspę obok i jego powrót na szturm.
2. Celowanie: kamera patrzy znad karabinu na wieżę i jest tak przybliżona, żeby wieża była zawsze tej samej wielkości. Szyld „META” trzeba wtedy schować, bo zasłania sterujących. Celownik stoi tam, gdzie mówi `sightOf`, a lufa powoli idzie za kursorem. Rozkaz to `moveX` w górę i `moveY` w prawo.
3. Sterowanie (`ui/main.ts`): klik przy karabinie kładzie, następny strzela, spacja wstaje. W wieży spacja kuca.
4. Napisy: karta na dole, gdy ma się nabój, gdy jest się przy karabinie i gdy ktoś celuje w wieżę. Dopisać naboje w `TEXTS.scoring` i `TEXTS.controls`.
5. Dźwięki z tych, które są: `bullet_load`, `bullet_drop`, `sniper_old_shot`, `body_fall`.
6. Balans: trafienie jest w 24–28% biegów, czyli tak, jak miało być. Kto zawsze strzela (`--first sniper`), wygrywa jednak tylko 6% partii, a kto nie rusza naboi (`plain`), 12%. Strzelanie ma się opłacać przynajmniej tak samo, więc trzeba skrócić to, ile się na nim traci.

## 2. Czeka na wrażenia autora

To jest nowe i autor jeszcze o tym nie napisał. Zapytaj, zanim zaczniesz to przerabiać.

- VIP: list gończy, zamiana ubrań pod Q, strzałka do tortu.
- Apel z medalami: kurtyna, reflektor, wolniejsze tempo.
- Przebieralnia: nowe czapki, wąsy, nosy, buty, wzory munduru i bronie.
- Tor pułapek: co bieg inny tor i skoki w rytmie.
- Enigma: kolory na własnych próbach.
- Składanie broni: zielony cień, lista części, odkładanie prawym przyciskiem.
- Przemyt po przeróbce na prześwietlenie.
- Zawody snajperskie: co partię inna broń.
- Załoga: dwie dźwignie i ładowanie klawiszami.
- Czołg w Rajdzie po osłabieniu i koniec zaraz za metą.

## 3. Nowe minigry

Pięć propozycji z oceną jest w `IDEAS.md`, w „Nowe propozycje z 27 grudnia”. Żadna nie jest jeszcze zatwierdzona. Zalecana kolejność: Desant, Przetarg, Kapral patrzy, Nasłuch, Kuchnia polowa.

Do obejrzenia przez autora czeka też Nocna warta z gałęzi `claude/bold-dirac-2gpsam`. Powstała dawno, więc przed włączeniem trzeba ją dopasować do dzisiejszych zasad: pokoju, sklepów, medali i nicków.

## 4. Decyzje autora

- **Nazwa gry.** „Za dużo generałów” jest robocza.
- **Długość wojny.** Rund jest osiem, a minigier szesnaście. Można dodać w menu wybór: krótka (5 rund), zwykła (8) i długa (12).
- **Przedmioty z prowincji i zabieranie cudzych ziem.** Działają, ale autor nigdy ich osobno nie ocenił.
- **Kwestie w Rajdzie.** Autor pisał, że „to co gadają trochę wydaje się cringe”, ale wtedy nie było jeszcze wszystkich nagrań. Zapytaj, jak jest teraz.
- **Własna domena.** Dziś pamięć przeglądarki jest wspólna z innymi stronami na `doubbtx.github.io`. To koszt, więc decyduje autor.

## 5. Drobne rzeczy bez pytania

- Nikt nie odsłuchał uchem wszystkich nagrań. Niepewne są `narrator_vip-zmiana_1` i trudne słowa w Dyktandzie. Jeśli któreś brzmi źle, dopisz je do zamówienia.
- Nowe rzeczy grają pożyczonymi dźwiękami: zamiana ubrań w VIP-ie, apel, naboje w Torze. Można je zebrać w Etap 7 zamówienia.
- `scripts/simulate-gear.ts` nie zna `--seed`, więc nie da się go puścić na kilku ziarnach naraz.
- Render nie ma dostępu do repozytorium, dlatego serwer wdraża się ręcznie. Gdyby autor dał mu dostęp w ustawieniach GitHuba, zniknąłby najczęstszy powód, dla którego nie da się wejść do pokoju.

## 6. Odłożone albo odrzucone

- **Telefony:** autor nie chce, żeby się nimi zajmować.
- **Musztra i Zawleczka:** odrzucone przez autora.
- **Kalambury z rysowaniem:** odłożone, bo boty nie zgadną rysunku.
- **Survivors na dwóch arenach:** odłożone, opis jest w `IDEAS.md`.
- **Dymki z kwestiami:** usunięte na życzenie autora, nie wracają.
