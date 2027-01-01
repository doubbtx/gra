# Okręt podwodny

Każdy ma swój przecięty na pół przedział i dwóch sąsiadów. Wody nie da się wylać, więc pompuje się ją za ścianę. Dwie rundy, partia trwa 2–2,5 minuty. Fazy: `seats` (kto obok kogo) → `flood` (gra) → `sunk` (punkty) → druga runda albo `over`. Runda kończy się, gdy zostanie jeden suchy, czyli zwykle po minucie. Zegar na 80 sekund jest na wszelki wypadek.

- **Okręt jest w kółko.** Kolejność siedzenia to `state.order`, a sąsiada podaje `beside`. Co rundę siedzi się obok kogo innego (`planOf`). Utopiony przedział odpada z `order`, więc sąsiedzi się zmieniają w trakcie rundy.
- **Pompa przelewa, nigdy nie wylewa.** Liczy się rytm, nie szybkie wciskanie: celny ruch podnosi `combo`, a każde `combo` daje więcej wody i szybszy takt. Zbyt szybkie walenie grzeje pompę i ją zaciera. Woda pamięta, czyja jest (`wet`), i stąd wiadomo, kto kogo utopił.
- **Rytm liczy ekran gracza** (`gap` w rozkazie), inaczej wygrywałoby lepsze łącze. Zasady przycinają go do `RULES.pump.late` ticków w obie strony, więc nie da się oszukać.
- **Zawór** na środku odbija wodę potrójnie i ogłusza tego, kto akurat pompuje. Sam wtedy też nie pompujesz. Wraca po 18 sekundach.
- **Łaty** (`ITEMS`) trzymają różnie długo, trzęsą się, zanim puszczą, i wtedy można je docisnąć.
- **Bomba głębinowa** spada na tego, kto ma najsuszej. Dlatego nie opłaca się prowadzić za bardzo tuż przed 20., 40. i 60. sekundą.
- **Utopiony gra dalej:** pływa po kadłubie (`sail`), a przytrzymane E wierci dziurę pod nim. Woda z tej dziury jest jego. Kto stanie pod wiertłem i wciśnie E, ten strąca nurka.
- **Punkty:** ilu osobom się dłużej wytrzymało i jeden za każdego, kto utonął w Twojej wodzie.
- Próbowaliśmy zasady, że w jednej rurze wygrywa tylko ten, kto ma lepszy rytm. Pomiar był gorszy, bo obrona przestała się opłacać. Teraz ruchy obu stron po prostu się dodają.

## Widok

- Własny przedział zawsze stoi na środku. Przy dwóch i trzech przedziałach ten sam sąsiad jest widoczny z obu stron, więc `World.twins` trzyma drugie kopie. Gdy przedział odpada, reszta zsuwa się przez `slide`, a kopie jeszcze przez `gap`.
- `standAt` odsuwa generała od grodzi, żeby nie chował się za pompą. W zasadach stoi bliżej ściany.
- Nic pod ścianą nie sięga wyżej niż metr, bo wyżej robią się dziury (`ROOM.holes`).
- Co napisać przy tym, przy czym się stoi, decyduje `promptOf` w `ui/hud.ts`, razem z powodem, dla którego czegoś teraz nie można.
- Strzałki na grodzi: złote, gdy woda idzie od Ciebie, czerwone, gdy do Ciebie, białe u innych.
- Dźwięki są pożyczone. Własne są zamówione w etapie 17 (`docs/audio/EFEKTY-16.md`).

## Pomiar

`npm run sim:submarine -- --games 120 --players 8 --first hard`

1 stycznia: lepszy gracz wygrywa 45–49% w ośmiu (po równo byłoby 13%), około 55% w pięciu, 66% w trzech i 28% w szesnastu. Pierwsza osoba tonie w 33. sekundzie, a ponad 90% tonie w cudzej wodzie. Druga runda w połowie partii zmienia prowadzącego. Bot, który tylko łata albo tylko pompuje, zawsze przegrywa, a bot, który pompuje za chętnie, spada z 45% do 14%. Głupie strategie do `--first`: `idle`, `patcher`, `pumper`, `masher`. Wszystkie wygrywają 0%. Olej ze sklepu daje 16–19%, a grochówka 9–10%.
