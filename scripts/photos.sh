#!/usr/bin/env bash
# Robi zdjęcia minigier na karty i przejścia: public/photos/<minigra>.webp. Potrzebny jest serwer z `npm run dev` i python3 z Pillow.
# Użycie: bash scripts/photos.sh <pusty-katalog-roboczy> [minigra…]. Bez nazw robi wszystkie (około dwóch minut).
# Wiersz to: minigra, ziarno, kroki dla scripts/shots.cjs aż do `snap a` oraz kadr: środek w poziomie, w pionie i powiększenie.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$1; shift
mkdir -p public/photos
export work
export hide='0.5 set const s=document.createElement("style");s.textContent="#ui,#overlay,.own,#touch,.bar,.panel,.hud{opacity:0!important}";document.body.append(s)'
one() {
  IFS='|' read -r key seed steps x y zoom <<< "$1"
  node scripts/shots.cjs "http://localhost:5173/$key/" "$work/$key" "$hide; $steps" --seed "$seed" --density 2 | sed "s/^/$key /"
  python3 - "$work/$key/a.png" "public/photos/$key.webp" "$x" "$y" "$zoom" <<'P'
import sys
from PIL import Image
source, target, x, y, zoom = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6])
image = Image.open(source).convert('RGB')
width = min(image.width, image.height * 1.6) / zoom
height = width / 1.6
left = min(max(0, x * image.width - width / 2), image.width - width)
top = min(max(0, y * image.height - height / 2), image.height - height)
image.crop((round(left), round(top), round(left + width), round(top + height))).resize((1280, 800), Image.LANCZOS).save(target, quality=78, method=6)
P
}
export -f one
ahead='const s=game.state,m=s.players[game.me];'
shots=(
  "palant|7|0.6 bot; 33 snap a|0.5|0.55|1.25"
  "szlaban|11|1 bot; 29 snap a|0.5|0.6|1.2"
  "poczta|7|0.6 bot; 24 snap a|0.5|0.6|1.3"
  "lopata|5|0.6 bot; 33 snap a|0.52|0.5|1.1"
  "heroes|9|3 press Digit1; 5 set game.state.players.forEach(p=>p.picked=true); 8 set $ahead const L=Math.hypot(m.ax,m.ay),f=(id,d,r,u,o)=>Object.assign(s.players[id],{x:m.x+m.ax/L*d+m.ay/L*r,y:m.y+m.ay/L*d-m.ax/L*r,z:9+u,vx:0,vy:0,vz:0,ax:-m.ax/L,ay:-m.ay/L,az:0,how:'fly',stun:s.tick+200,safe:0,hp:130},o);Object.assign(m,{x:m.x+m.ax/L*18,y:m.y+m.ay/L*18,z:9,safe:0});f(1,7,2,1,{power:1,on:s.tick+14,stun:0});f(2,11,-4,3,{how:'flung',vx:-m.ay*.9,vy:m.ax*.9,vz:.1});f(3,16,5,5,{power:0});f(4,22,-1,9,{how:'drop',z:22});f(5,24,7,1,{});f(6,30,-6,8,{});f(7,34,3,12,{}); 8.2 snap a|0.28|0.52|1.55"
  "scrap|7|0.5 set const s=game.state;s.yard=0;s.players.forEach((p,i)=>{p.done=true;p.car=i===game.me?[0,3,0,0,1,4]:[[4,5,3,6,1,1],[5,6,6,5,2,2],[6,0,7,2,0,0],[1,1,5,1,4,4],[2,7,1,6,0,2],[3,4,6,3,2,3],[5,5,4,7,4,1]][i%7]}); 4.2 set const s=game.state,m=s.players[game.me];s.players.forEach((p,i)=>{if(i!==game.me)Object.assign(p,{x:-6+i*3.4,y:-12+(i%3)*5,hx:i%2?0.9:-0.6,hy:i%2?0.43:0.8,stun:s.tick+900,vx:0,vy:0})});Object.assign(m,{x:-2,y:-19,hx:0.1,hy:0.995,vx:0,vy:0});s.spots.push({kind:'oil',by:game.me,x:3,y:-13,r:3,since:s.tick,until:s.tick+800}); 4.3 set const c=document.querySelector('canvas');for(const b of [0,2])c.dispatchEvent(new MouseEvent('mousedown',{button:b,bubbles:true})); 4.8 snap a|0.5|0.47|1.06"
  "fog|13|4.1 bot; 15.9 snap a|0.5|0.5|1.3"
  "handcar|12|4.1 bot; 16 set $ahead const o=s.order,w=o.indexOf(game.me),f=s.track.forks.findIndex(f=>f.kind==='cow'&&f.x>m.x+30),x=s.track.forks[f].x+2;s.train.x=x-9;s.catchAt=s.tick+400;[[0,0,0],[-1,5,1],[1,8,0],[-2,12,1],[2,15,1],[3,19,0],[-3,22,1],[4,26,1]].forEach(([d,a,t],i)=>{const q=s.players[o[(w+d+o.length)%o.length]];if(!q)return;Object.assign(q,{x:x+a,v:8.5,next:f,turned:!!t,tilt:0,downTo:0})}); 16.6 snap a|0.5|0.42|1.1"
  "submarine|11|14 set $ahead const o=s.order,w=o.indexOf(game.me),n=o.length,L=s.players[o[(w+n-1)%n]],R=s.players[o[(w+1)%n]],hole=(p,i,state,item)=>p.holes[i]={state,item,until:s.tick+900,by:-1};const gone=o[(w+2)%n];s.players[gone].water=1;Object.assign(m,{x:1.9,water:0.34,stun:s.tick+400});[m,L,R].forEach(p=>p.holes.forEach(h=>h.state=0));hole(m,0,2,0);hole(m,2,2,1);hole(m,4,1,0);hole(m,5,2,4);hole(L,1,2,2);hole(L,4,1,0);hole(R,1,1,0);hole(R,4,2,3);L.water=0.72;R.water=0.16;window.gone=gone; 17 set $ahead const d=s.players[window.gone],w=s.order.indexOf(game.me);Object.assign(d,{x:w*6+4.3,vx:0,stun:0,valveAt:0,work:0});m.stun=s.tick+200;m.x=1.9;m.water=0.3; 17.2 snap a|0.5|0.42|1.2"
  "nail|11|0.5 set const s=game.state;s.nail=4;Object.assign(s.plan[5],{kind:'plain',wait:60,side:0,fakes:[[48,2]],backs:[]});s.phase='score';s.phaseEndsAt=s.tick+2; 1.9 set game.state.phaseEndsAt=game.state.tick+2; 2.9 set for(const i of [2,5])Object.assign(game.state.players[i],{done:2}); 3.22 snap a|0.5|0.5|1.12"
  "planes|7|5 set $ahead s.players.forEach((q,i)=>{const [d,r,u,...hp]=[[0,0,0,6,5,6,6,8],[66,42,20,6,5,0,6,8],[125,-40,34,2,5,6,6,8],[170,20,40,6,5,6,6,8],[230,70,60,6,5,6,6,8],[70,-44,6,2,2,0,0,3],[250,-90,30,6,5,6,6,8],[290,5,20,6,5,6,6,8]][i];Object.assign(q,{x:60+r,y:-330+d,z:120+u,fx:i%2?-0.6:0.6,fy:0.8,fz:0,tx:0,ty:0,tz:0,bank:i%2?-0.9:0.7,safe:0,hp,how:i===5?'wreck':'fly',since:s.tick})}); Object.assign(m,{fx:0,fy:1,bank:0.5,plane:m.plane+1}); 5.5 snap a|0.5|0.5|1.1"
  "bomb|7|3 set $ahead s.seed=5;m.bomb=1;s.players[4].fuse=54;s.players[2].fuse=20; 3.1 press KeyA; 3.8 move 575 515; 4 snap a|0.43|0.475|1.28"
  "liar|9|4 set const s=game.state;s.phase='turn';s.turn=-1;s.phaseAt=s.tick;s.phaseEndsAt=s.tick+900;s.pile=[[1,[0,1]],[3,[2,2,0]],[6,[1,1]],[0,[2,0]]].map(([player,cards],i)=>({player,cards,tick:s.tick-200+i,took:90,bare:i===1?1:-1}));s.pile.forEach(l=>l.cards.forEach((c,i)=>s.players[l.player].hand[i]=-1)); 4.4 snap a|0.5|0.42|1.12"
  "one-bullet|7|5 set $ahead [[260,-70],[330,60],[520,-10],[620,130]].forEach(([d,w],i)=>{const p=s.players[i+1];p.alive=true;p.protectedUntil=0;p.x=m.x+m.aimX*d-m.aimY*w;p.y=m.y+m.aimY*d+m.aimX*w;p.aimX=-m.aimX;p.aimY=-m.aimY;p.vx=p.vy=0}); 5.05 snap a|0.5|0.5|1"
  "swap|7|26 snap a|0.6|0.55|1.35"
  "loop|7|44 snap a|0.5|0.52|1.5"
  "parade|7|18 snap a|0.5|0.55|1.1"
  "rally|7|7 snap a|0.6|0.5|1.05"
  "snipers|7|34 snap a|0.5|0.5|1"
  "portrait|7|26 snap a|0.5|0.55|1"
  "dictation|7|12 snap a|0.4|0.3|1.7"
  "exam|7|12 snap a|0.5|0.85|1.5"
  "crew|7|12 set const s=game.state,t=s.tanks,m=t[0];t.slice(1).forEach((o,i)=>{const d=[13,20,27][i],w=[-3,5,-9][i];o.x=m.x+m.gunX*d-m.gunY*w;o.y=m.y+m.gunY*d+m.gunX*w;}); 12.05 snap a|0.5|0.5|1"
  "smuggle|7|44 snap a|0.5|0.5|1"
  "enigma|7|7 snap a|0.42|0.5|1.5"
  "assembly|7|7 snap a|0.42|0.5|1.1"
  "vip|7|1 set import('/src/vip/sim/crowd.ts').then(c=>window.crowd=c); 1.1 snap x; 1.2 snap x; 38 set const s=game.state,m=crowd.ministerAt(s),me=s.players[game.me],X=m.dirX,Y=m.dirY,at=(a,b)=>({x:m.x+X*a-Y*b,y:m.y+Y*a+X*b});Object.assign(me,{role:'suit',...at(2.6,-2.2)});s.players.filter((p,i)=>p.guard&&i!==game.me).forEach((p,i)=>Object.assign(p,{role:'suit',roof:false,...at(...[[-0.3,1.5],[-1.4,-1.3],[-1.9,1.6]][i%3])}));s.boxes.push({id:990,by:s.players.findIndex(p=>!p.guard),...at(-4.5,-2),firedAt:s.tick});const e=new PointerEvent('pointermove',{bubbles:true});Object.defineProperty(e,'movementX',{value:250});window.dispatchEvent(e); 38.62 snap a|0.3|0.6|1.3"
  "workshop|7|18 snap a|0.42|0.5|1"
  "airdrop|7|44 snap a|0.5|0.5|1.05"
  "auction|9|0.6 bot; 41.5 snap a|0.5|0.4|1.25"
  "corporal|7|34 snap a|0.62|0.55|1.4"
  "junk|24|0.6 set game.state.stash=Math.floor(game.state.stash/4)*4+13; 12 set $ahead const hid=s.players.map((_,i)=>i).filter(i=>s.order.indexOf(i)>1&&i!==game.me),put=(i,x,y,o)=>Object.assign(s.players[i],{x,y,vx:0,vy:0,stunUntil:s.tick+99},o);s.loot=[[6.3,-5.1,0],[6.5,-3.6,1],[7.4,-4.9,0]].map(([x,y,kind])=>({x,y,kind,at:0}));put(game.me,4.3,-4.5,{kind:1,loot:[2,0],stunUntil:0});put(s.order[0],6.9,-5.9,{lookX:0.2,lookY:0.98,dirX:0.2,dirY:0.98,tilt:-0.12,actAt:-99});put(hid[0],7.5,-3.3,{kind:-1,foundAt:s.tick,lookX:-0.6,lookY:-0.3,dirX:-0.8,dirY:-0.5});put(hid[1],5.9,-3,{kind:0});[s.order[1],hid[2],hid[3],hid[4]].forEach((id,i)=>put(id,-8+i,6,{})); 12.02 down KeyW; 12.2 snap a|0.47|0.56|1.25"
)
for shot in "${shots[@]}"; do
  if (( $# == 0 )) || [[ " $* " == *" ${shot%%|*} "* ]]; then printf '%s\0' "$shot"; fi
done | xargs -0 -P 3 -I{} bash -c 'one "$1"' _ {}
