#!/usr/bin/env python3
"""Generate ElevenLabs voice clips from docs/audio/files.csv."""
import csv
import json
import os
import random
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

CSV = Path("docs/audio/files.csv")
OUT = Path("generated-voices")
LIMIT = int(os.getenv("VOICE_LIMIT", "100"))
MODEL = os.getenv("ELEVENLABS_MODEL", "eleven_multilingual_v2")
KEY = os.environ["ELEVENLABS_API_KEY"]
VOICES = json.loads(os.environ["ELEVENLABS_VOICES_JSON"])
if not isinstance(VOICES, dict):
    sys.exit("ELEVENLABS_VOICES_JSON must be a JSON object")
if not 1 <= LIMIT <= 1000:
    sys.exit("VOICE_LIMIT must be 1..1000")

with CSV.open(encoding="utf-8-sig", newline="") as f:
    rows = [r for r in csv.DictReader(f) if r["kind"] in ("voice", "narrator") and r["text"].strip()]
rows = rows[:LIMIT]
missing = sorted({r["who"] for r in rows if not VOICES.get(r["who"])})
if missing:
    sys.exit("Missing ElevenLabs voice IDs for: " + ", ".join(missing))
if len({r["file"] for r in rows}) != len(rows):
    sys.exit("Duplicate output filenames in selected CSV rows")
OUT.mkdir(parents=True, exist_ok=True)
print(f"Selected {len(rows)} lines, model={MODEL}", flush=True)

def generate(row):
    filename = Path(row["file"]).name
    if filename != row["file"] or not filename.endswith(".wav"):
        raise ValueError(f"Unsafe or unexpected filename: {row['file']}")
    wav = OUT / filename
    mp3 = OUT / (Path(filename).stem + ".mp3")
    if wav.is_file() and wav.stat().st_size > 1000 and mp3.is_file():
        return filename
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[row['who']]}?output_format=mp3_44100_128"
    data = json.dumps({"text": row["text"], "model_id": MODEL}, ensure_ascii=False).encode("utf-8")
    for attempt in range(5):
        req = urllib.request.Request(url, data=data, headers={
            "xi-api-key": KEY, "Content-Type": "application/json"
        }, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                audio = resp.read()
            if len(audio) < 100:
                raise RuntimeError(f"Empty audio for {filename}")
            mp3.write_bytes(audio)
            break
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 4:
                raise RuntimeError(f"{filename}: ElevenLabs HTTP {exc.code}") from exc
            retry = exc.headers.get("Retry-After", "")
            delay = min(float(retry), 60) if retry.isdigit() else min(2 ** attempt + random.random(), 30)
            time.sleep(delay)
        except (urllib.error.URLError, TimeoutError) as exc:
            if attempt == 4:
                raise RuntimeError(f"{filename}: network failure") from exc
            time.sleep(min(2 ** attempt + random.random(), 30))
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", str(mp3), "-ac", "1", "-ar", "48000", "-c:a", "pcm_s24le", str(wav)],
        check=True)
    return filename

failures = []
with ThreadPoolExecutor(max_workers=3) as pool:
    jobs = {pool.submit(generate, row): row["file"] for row in rows}
    for future in as_completed(jobs):
        try:
            print("OK", future.result(), flush=True)
        except Exception as exc:
            failures.append(f"{jobs[future]}: {exc}")
            print("ERROR", failures[-1], file=sys.stderr, flush=True)
if failures:
    sys.exit(f"{len(failures)} generation failures; see logs")
print(f"Generated {len(rows)} clips", flush=True)
