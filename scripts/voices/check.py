# Sprawdza nagrania bez słuchania: spisuje je Whisperem i porównuje z tekstem. Użycie: check.py [plik z numerami]
# Wynik w heard.json: numer -> [zgodność, co słychać, sekundy, znaki na sekundę, czas pliku]
import sys, os, json, re, time, unicodedata, difflib, numpy as np, soundfile as sf, torch, torchaudio.functional as F
from transformers import WhisperForConditionalGeneration, WhisperProcessor
import logging, warnings; warnings.filterwarnings('ignore'); logging.disable(logging.WARNING)
torch.set_num_threads(4); P = WhisperProcessor.from_pretrained('whisper'); M = WhisperForConditionalGeneration.from_pretrained('whisper', dtype=torch.float32)
SR = 16000
def words(s): return re.findall(r'\w+', unicodedata.normalize('NFC', s.lower()))
def fold(s): return ''.join(c for c in unicodedata.normalize('NFD', s.replace('ł', 'l')) if not unicodedata.combining(c)).replace('rz', 'z').replace('ch', 'h').replace('w', 'f').replace('sz', 's').replace('cz', 'c')
def same(text, heard):
    """Ile z tekstu słychać, od 0 do 1, bez kłótni o pisownię."""
    a, b = fold(''.join(words(text))), fold(''.join(words(heard))); return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() if a else 1.0
def transcribe(x):
    f = P(x, sampling_rate=SR, return_tensors='pt').input_features
    return P.batch_decode(M.generate(f, language='pl', task='transcribe', max_new_tokens=200), skip_special_tokens=True)[0].strip()
def load(path):
    x, sr = sf.read(path, dtype='float32'); return F.resample(torch.tensor(x), sr, SR).numpy()
def split(heard, texts):
    """Dzieli wspólny zapis na kwestie tak, żeby każda pasowała do swojego tekstu najlepiej."""
    w = heard.split(); n, m = len(w), len(texts); best = [[-1.0] * (n + 1) for _ in range(m + 1)]; back = [[0] * (n + 1) for _ in range(m + 1)]; best[0][0] = 0
    for i in range(1, m + 1):
        k = len(texts[i - 1].split())
        for j in range(n + 1):
            for p in range(max(0, j - 2 * k - 3), j + 1):
                if best[i - 1][p] < 0: continue
                s = best[i - 1][p] + same(texts[i - 1], ' '.join(w[p:j])) * len(texts[i - 1])
                if s > best[i][j]: best[i][j], back[i][j] = s, p
    parts, j = [], n
    for i in range(m, 0, -1): parts.append(' '.join(w[back[i][j]:j])); j = back[i][j]
    return parts[::-1]


lines = json.load(open('lines.json')); only = set(json.load(open(sys.argv[1]))) if len(sys.argv) > 1 else None
seen = json.load(open('heard.json')) if os.path.exists('heard.json') else {}
path = lambda l: f"raw/{l['general']}-{l['id']}.wav"
todo = [l for l in lines if os.path.exists(path(l)) and (l['id'] in only if only is not None else str(l['id']) not in seen or seen[str(l['id'])][4] != os.path.getmtime(path(l)))]
gap = np.zeros(int(SR * .7), dtype=np.float32); packs = []
for l in todo:
    x = load(path(l)); x = x / max(1e-4, abs(x).max()) * .8
    if packs and packs[-1][0] + len(x) + len(gap) < 27 * SR: packs[-1][0] += len(x) + len(gap); packs[-1][1].append((l, x))
    else: packs.append([len(x) + len(gap), [(l, x)]])
for n, (_, g) in enumerate(packs):
    heard = transcribe(np.concatenate([p for _, x in g for p in (x, gap)])); parts = split(heard, [l['text'] for l, _ in g])
    for (l, x), h in zip(g, parts):
        d = len(x) / SR; seen[str(l['id'])] = [round(same(l['text'], h), 2), h, round(d, 1), round(len(l['text']) / d), os.path.getmtime(path(l))]
        if only is not None or seen[str(l['id'])][0] < .8: print(seen[str(l['id'])][0], f"{d:.1f}s", l['general'], l['moment'], '|', l['text'], '|', h, flush=True)
    json.dump(seen, open('heard.json', 'w'), ensure_ascii=False); print(f'{n + 1}/{len(packs)}', flush=True)
