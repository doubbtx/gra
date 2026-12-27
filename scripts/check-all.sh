#!/bin/bash
# Sprawdza typy i puszcza wszystkie testy równolegle. Wypisuje tylko to, co nie przeszło, i sumy.
# Rajd jest osobno, bo trwa najdłużej. Użycie: bash scripts/check-all.sh
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d)
npm run check 2>&1 | grep error > "$out/typy" &
ls test/*.test.ts | grep -v rally | xargs node --test --test-concurrency=3 --test-reporter=tap 2>&1 | grep -E "^not ok|^# (pass|fail)" > "$out/testy" &
node --test --test-reporter=tap test/rally.test.ts 2>&1 | grep -E "^not ok|^# (pass|fail)" > "$out/rajd" &
wait
echo "Typy: $(grep -c error "$out/typy") błędów"; cat "$out/typy" "$out/testy" "$out/rajd"
