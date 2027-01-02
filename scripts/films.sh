#!/usr/bin/env bash
# Nagrywa filmy minigier na kartę z zasadami: public/films/<minigra>.mp4, siedem sekund bez dźwięku. Za człowieka gra bot. Potrzebny jest serwer z `npm run dev` i ffmpeg.
# Użycie: bash scripts/films.sh <pusty-katalog-roboczy> [minigra…]. Bez nazw robi wszystkie (kilka minut).
# Wiersz to: minigra, ziarno, sekunda początku, dopisek do `bot` (zob. scripts/shots.cjs) i kroki, które ustawiają scenę przed filmem.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$1; shift
mkdir -p public/films
export work
one() {
  IFS='|' read -r key seed at bot steps <<< "$1"
  node scripts/shots.cjs "http://localhost:${PORT:-5173}/$key/" "$work/$key" "1 bot $bot; ${steps:+$steps; }$at film f 7" --size 1024x640 --seed "$seed" | sed "s/^/$key /"
  ffmpeg -y -v error -framerate 15 -i "$work/$key/f/%04d.jpg" -vf scale=800:-2 -c:v libx264 -preset slow -crf 28 -maxrate 750k -bufsize 1500k -pix_fmt yuv420p -movflags +faststart -an "public/films/$key.mp4"
}
export -f one
films=(
  "one-bullet|7|20|lookX,lookY,slope 1|"
  "swap|7|24||"
  "loop|7|42||"
  "parade|7|16||"
  "rally|7|9||"
  "snipers|7|13|x,z = 1500|12 press Space"
  "portrait|7|22||"
  "dictation|7|10||"
  "exam|7|10||"
  "crew|7|14||"
  "smuggle|7|42||"
  "enigma|7|26||"
  "assembly|7|12||"
  "vip|7|36|x,y -1|"
  "workshop|7|16|lookX,lookY -1|"
  "airdrop|7|40||"
  "auction|9|35.2||"
  "corporal|7|30||"
  "junk|24|20|lookX,lookY,tilt -1|"
  "liar|9|12||"
  "bomb|7|12||11 beat KeyD 70; 11 beat KeyE 110"
  "planes|7|32|x,y,z 1|"
  "heroes|9|14|x,y,z 1|"
  "nail|11|9||"
  "scrap|7|14||1 set for(const o of game.state.players){o.done=true;o.lockAt=1}"
  "submarine|11|24||"
  "handcar|5|33.3||"
  "fog|13|9.9|lookX,lookY @ 3|"
  "palant|7|30||"
  "szlaban|11|24||"
  "poczta|7|30||"
  "lopata|5|18||"
)
for film in "${films[@]}"; do
  if (( $# == 0 )) || [[ " $* " == *" ${film%%|*} "* ]]; then printf '%s\0' "$film"; fi
done | xargs -0 -P 3 -I{} bash -c 'one "$1"' _ {}
