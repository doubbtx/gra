import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { COURSES, LAYOUTS, RULES as R } from '../data/rules.ts';
import { type Golf, type Input, placesOf, distance } from '../sim/golf.ts';
import { GOLF } from '../sim/online.ts';
import { World } from './world.ts';
import { Controls } from './controls.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';

export const openGolf: OpenMinigame = (stage) =>
  openShell<Golf, Input>(stage, {
    css,
    key: 'golf',
    save: 'golf:1',
    rules: GOLF,
    act(canvas, desk) {
      const world = new World(canvas),
        controls = new Controls(canvas);
      let board: HTMLElement;
      return {
        world,
        controls,
        sound: new Sound(),
        opening: [],
        input: (s, i) => controls.take(s, i),
        reset() {
          world.marker = null;
        },
        onTick(events, s, i) {
          for (const e of events) {
            if (e.type === 'shift') desk.panel().tell('Dołek zmienił miejsce!');
            if (e.type === 'flip' && e.victim === i) desk.panel().tell('Armata odwrócona! R przywraca cel');
            if (e.player !== i) continue;
            if (e.type === 'cup') desk.panel().tell(s.players[i]!.shots === 1 ? 'Za pierwszym! +2' : 'W dołku!');
            if (e.type === 'flip') desk.panel().tell('Odwrócona armata! +1');
            if (e.type === 'crash') desk.panel().tell('Zderzenie!');
            if (e.type === 'wall') desk.panel().tell('Przeszkoda! Celuj wyżej');
            if (e.type === 'out') desk.panel().tell('Poza polem! Powrót do armaty');
            if (e.type === 'mine') desk.panel().tell('Mina!');
          }
        },
        update(s, i, cast) {
          world.overview = controls.overview;
          const panel = desk.panel(),
            p = s.players[i]!;
          if (!world.marker) {
            panel.own.innerHTML = '<div class="golf-pin"></div><div class="golf-card"></div><div class="golf-load"></div>';
            world.marker = panel.own.children[0] as HTMLElement;
            board = panel.own.children[1] as HTMLElement;
          }
          const ready = s.phase === 'ready';
          const sec = Math.ceil((s.phaseEndsAt - s.tick) / 60);
          panel.time(ready ? '1:00' : sec === 60 ? '1:00' : '0:' + String(sec).padStart(2, '0'), !ready && sec <= 10);
          panel.score(
            placesOf(s),
            s.players.map((q) => q.points),
            cast,
            i,
            (j) => (s.players[j]!.place ? ' ✓' : ''),
          );
          panel.announce(ready ? String(sec) : '');
          world.marker.textContent = Math.round(distance(p, s.cup)) + ' m';
          const wind = Math.abs(s.wind).toFixed(1).replace('.', ',');
          board.innerHTML =
            '<small>DOŁEK ' +
            (s.hole + 1) +
            ' / 3</small><b>' +
            COURSES[s.plan[s.hole]!] +
            '</b><strong>Wiatr ' +
            (s.wind < 0 ? '← ' : '→ ') +
            wind +
            ' m/s²</strong><small>Q · Widok z góry</small>';
          const load = board.nextElementSibling as HTMLElement;
          const power = Math.round((p.charge * 100) / R.charge);
          load.innerHTML = p.place
            ? '<b>' +
              p.place +
              '. miejsce</b>' +
              (p.moved ? 'Dołek przesunięty' : 'Kliknij, by przesunąć dołek <i style="transform:rotate(' + (controls.yaw - 0.43) + 'rad)">↑</i>')
            : '<small>STRZAŁ ' +
              (p.shots + Number(!p.flying)) +
              ' · ' +
              Math.round((Math.atan(p.slope) * 180) / Math.PI) +
              '°</small><b>' +
              (p.flying ? 'W locie' : p.ready > s.tick ? 'Ładowanie…' : 'Proch ' + power + '%') +
              '</b><div><span style="width:' +
              power +
              '%"></span></div>';
          panel.hint(
            !p.place && !p.flying && !p.shots
              ? s.hole === 0 && !ready
                ? 'Mysz – celuj   ·   Przytrzymaj i puść lewy przycisk'
                : LAYOUTS[s.plan[s.hole]!]!.tip
              : '',
          );
        },
        results: (s) => ({
          points: s.players.map((p) => p.points),
          columns: ['Dołki', 'Strzały', 'Odwrócenia'],
          cells: (i) => {
            const p = s.players[i]!;
            return [p.finished, p.total, p.flips];
          },
        }),
      };
    },
  });
