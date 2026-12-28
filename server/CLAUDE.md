# Serwer pokoi

Serwer pokoi. Trzyma je tylko w pamięci. Adres dla gry podaje się przy budowaniu w `VITE_ROOMS`, a strony, które wpuszcza, w `ORIGINS`. Strona i serwer muszą mieć te same zasady: `version.ts` liczy ich numer z plików w `net`, `sim` i `data`. Działa na Renderze jako `gra-pokoje-7jlk`, z ustawieniami z `render.yaml`. **Sam się nie aktualizuje**, bo Render nie ma podłączonego dostępu do repo. Po wypchnięciu zmiany w `net`, `sim`, `data` albo `server` trzeba uruchomić wdrożenie na Renderze, inaczej strona i serwer mają różne zasady i nikt nie wejdzie do pokoju. Wdrożenie zrywa trwające partie. Adres dla strony jest w `.env.production`.

Jak wdrożyć, jest w `docs/HANDOFF.md`.
