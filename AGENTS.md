# Dla AI, które pomaga przy tym projekcie

1. Przeczytaj `CLAUDE.md` (krótki), `docs/HANDOFF.md` i `docs/TODO.md`. Obowiązują Cię tak samo, choć nazwa pierwszego mówi o innym AI. Resztę otwieraj dopiero, gdy jest potrzebna.
2. Odpowiadaj autorowi po polsku, krótko i bez żargonu.
3. Pracuj na gałęzi `claude/practical-edison-0s1scz`. Zacznij od `git pull`, a przed każdym wypchnięciem zrób go jeszcze raz. Nigdy nie wypychaj na siłę. Pracuje na niej jednocześnie drugie AI.
4. Nagrania idą na gałąź `dzwieki`, a nie tutaj.

## Czego nie ruszać

**Minigry i mapa należą do drugiego AI.** Nie zmieniaj w nich zasad, liczb, wyglądu, napisów ani sterowania, czyli niczego w `src/*/sim`, `src/*/data`, `src/*/ui`, `src/game`, `src/net` i `server`. Wyjątek: podłączenie nagrania w pliku `ui/sound.ts` i to, o co autor poprosi wprost.

Widzisz w minigrze błąd? Nie poprawiaj. Dopisz go w `docs/BUGS.md`: gdzie, co zrobić, żeby się pokazał, co widać, a co powinno.

## Zawsze

- Nie generuj dźwięków w kodzie i nie dopisuj nowych kwestii generałów bez zgody autora.
- Bez prawdziwych osób, katastrof i wyzwisk za pochodzenie, wiarę czy orientację.
- Repozytorium jest publiczne: żadnych haseł, kluczy ani danych autora.
- Nie zmieniaj niczego na Renderze ani w ustawieniach repozytorium.
- Przed wypchnięciem: `bash scripts/check-all.sh`. Ma być 0 błędów i 0 niezdanych testów. Commity po polsku.
