# Nagrywa próbki głosów do ref/, wszystkich generałów naraz. Użycie: audition.py <ziarno> [<ziarno>…]
# Wybraną wersję trzeba zapisać obok tego skryptu jako ref/<generał>.mp3. Wszystkie kwestie naśladują potem tę próbkę.
import os, sys, time
import soundfile as sf
from cast import VOICES
from studio import Studio

os.makedirs('ref', exist_ok=True)
s = Studio(); names = list(VOICES)
for seed in map(int, sys.argv[1:]):
    t = time.time(); got = s.record([f'({VOICES[n][0]}){VOICES[n][1]}' for n in names], [None] * len(names), seed)
    for n, (w, ok) in zip(names, got): sf.write(f'ref/{n}-{seed}.wav', w, s.sr); print('REF', n, seed, f'{len(w) / s.sr:.1f} s', '' if ok else 'BEZ KOŃCA', flush=True)
    d = sum(len(w) for w, _ in got) / s.sr; print(f'RAZEM {d:.0f} s nagrań w {time.time() - t:.0f} s, x{(time.time() - t) / d:.1f}', flush=True)
