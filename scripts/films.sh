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
  "auction|7|26.6||"
  "junk|24|20|lookX,lookY,tilt -1|"
  "liar|9|12||"
  "bomb|7|12||11 beat KeyD 70; 11 beat KeyE 110"
  "planes|7|32|x,y,z 1|"
  "heroes|9|14|x,y,z 1|"
  "nail|11|9||"
  "scrap|7|14||1 set for(const o of game.state.players){o.done=true;o.lockAt=1}"
  "submarine|11|24||"
  "fog|13|13.6|dirX,dirY,reach 1|"
  "palant|7|30||"
  "szlaban|11|24||"
  "cyrk|11|24||"
  "palki|11|38||"
  "olimpiada|11|4||0.5 set import('/src/olimpiada/sim/sports.ts').then(m=>window.put=(sport,at=0,n=1)=>{const s=game.state;Object.assign(s,{phase:'play',phaseAt:s.tick-at,phaseEndsAt:s.tick+1200,sports:[sport,sport,sport],course:m.PLAY[sport].lay({rng:n})});s.players.forEach(p=>p.body=m.newBody())}); 2 set put('horse',0,3); 3.9 set const end=game.state.tick+6,plan=[[130,'fence',50],[335,'dive',52]];const go=()=>{const next=plan[0];if(next&&game.state.tick>=end+next[0]){plan.shift();put(next[1],next[2])}requestAnimationFrame(go)};go()"
  "poczta|7|30||"
  "lopata|5|18||"
)
for film in "${films[@]}"; do
  if (( $# == 0 )) || [[ " $* " == *" ${film%%|*} "* ]]; then printf '%s\0' "$film"; fi
done | xargs -0 -P 3 -I{} bash -c 'one "$1"' _ {}
