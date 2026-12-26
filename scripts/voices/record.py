# Nagrywa kwestie z lines.json do raw/. Użycie: record.py <ziarno> [plik z numerami do powtórki]
# Gotowe pomija, więc można przerwać i wznowić.
import json, os, sys, time
import soundfile as sf
from cast import MOODS
from studio import Studio
REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref')
seed = int(sys.argv[1]); lines = json.load(open('lines.json')); only = set(json.load(open(sys.argv[2]))) if len(sys.argv) > 2 else None
def name(l): return f"{l['general']}-{l['id']}"
todo = [l for l in lines if (l['id'] in only if only is not None else not os.path.exists(f"raw/{name(l)}.wav"))]
# Najpierw to, co słychać najczęściej. W jednym rzucie kwestie podobnej długości, żeby żadna nie czekała na inne.
wave = lambda l: 0 if l['own'] else 2 if l['moment'].startswith('map-') else 1
todo.sort(key=lambda l: (wave(l), len(l['text']))); os.makedirs('raw', exist_ok=True); s = Studio(); t0 = time.time(); made = 0
groups = []
for l in todo:
    if groups and len(groups[-1]) < 8 and wave(groups[-1][0]) == wave(l): groups[-1].append(l)
    else: groups.append([l])
for g in groups:
    longest = 14 + max(len(l['text']) for l in g) * 6 // 7
    got = s.record([f"({MOODS[l['moment']]}){l['text']}" for l in g], [f"{REF}/{l['general']}.mp3" for l in g], seed + g[0]['id'], longest=longest)
    for l, (w, ok) in zip(g, got): sf.write(f"raw/{name(l)}.tmp.wav", w, s.sr); os.replace(f"raw/{name(l)}.tmp.wav", f"raw/{name(l)}.wav"); made += 1; ok or print('BEZ KOŃCA', name(l), l['text'], flush=True)
    print(f'{made}/{len(todo)} po {time.time() - t0:.0f} s', flush=True)
print('GOTOWE', flush=True)
