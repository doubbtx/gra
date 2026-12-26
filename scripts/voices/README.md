# Nagrywanie głosów

Głosy robi model [VoxCPM2](https://github.com/OpenBMB/VoxCPM) (licencja Apache 2.0) na podstawie opisów z `cast.py`. Są wymyślone. Nie dajemy modelowi nagrań prawdziwych ludzi ani opisów, po których można kogoś rozpoznać.

Próbki w `ref/` to wzory ośmiu głosów. Każda nowa kwestia naśladuje próbkę swojego generała, więc nie wolno ich zgubić.

## Nowe albo zmienione kwestie

Potrzebne są: Python z pakietami `voxcpm`, `transformers` i `soundfile`, `ffmpeg`, około 12 GB pamięci i dwa modele z Hugging Face w katalogu roboczym: `openbmb/VoxCPM2` jako `model/` i `openai/whisper-large-v3-turbo` jako `whisper/`. Karta graficzna nie jest potrzebna. Osiem kwestii nagrywa się około minuty.

W katalogu roboczym, poza repo:

1. `node <repo>/scripts/voices/lines.ts --new > lines.json` wypisuje, czego brakuje.
2. `python <repo>/scripts/voices/record.py 1` nagrywa. Można przerwać i uruchomić jeszcze raz.
3. `python <repo>/scripts/voices/check.py` spisuje nagrania z powrotem na tekst i pokazuje te, których nie da się zrozumieć. Nie uruchamiaj go razem z nagrywaniem, bo zabraknie pamięci.
4. Numery nieudanych zapisz w `bad.json` jako listę i nagraj je jeszcze raz z innym ziarnem: `record.py 2 bad.json`. Potem usuń z listy te, które się udały.
5. W katalogu repo `node scripts/voices/pack.ts <katalog roboczy>` dokłada nagrania do `public/voices/` i zapisuje spis.
6. `npm test` sprawdza, czy spis zgadza się z plikami i czy każdy ma coś do powiedzenia w każdej chwili.

Nowy generał potrzebuje opisu w `cast.py` i próbki: `python audition.py 1 2 3`, a wybraną wersję zapisz jako `ref/<nazwisko>.mp3`.
