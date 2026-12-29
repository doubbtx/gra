import { Instruments } from './instruments.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { LAYOUTS, RULES as R } from '../data/rules.ts';
import { type Golf, type Input, placesOf } from '../sim/golf.ts';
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
      let hud: Instruments | undefined;
      return {
        world,
        controls,
        sound: new Sound(),
        opening: [],
        input: (s, i) => controls.take(s, i),
        reset() {
          world.marker = null;
          hud = undefined;
        },
        onTick(events, s, i) {
          for (const e of events) {
            if (e.type === 'blast' && e.victim === i) desk.panel().tell('Zestrzelenie! Teraz masz ochronę');
            if (e.type === 'shift') desk.panel().tell('Dołek zmienił miejsce!');
            if (e.type === 'flip' && e.victim === i) desk.panel().tell('Armata odwrócona! R przywraca cel');
            if (e.player !== i) continue;
            if (e.type === 'cup') desk.panel().tell(s.players[i]!.shots === 1 ? 'Za pierwszym! +2' : 'W dołku!');
            if (e.type === 'flip') desk.panel().tell(e.gain ? 'Odwrócona armata! +1' : 'Armata odwrócona!');
            if (e.type === 'blast') desk.panel().tell(e.victim === -1 ? 'Pudło!' : 'Trafienie!');
            if (e.type === 'gate') desk.panel().tell('Brama zamknięta!');
            if (e.type === 'sail') desk.panel().tell('W łopatę wiatraka!');
            if (e.type === 'train') desk.panel().tell('Pociąg miał pierwszeństwo!');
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
          hud ??= new Instruments(panel.own);
          world.marker = hud.marker;
          hud.update(s, i, controls);
          const ready = s.phase === 'ready';
          const sec = Math.ceil((s.phaseEndsAt - s.tick) / 60);
          panel.time('0:' + String(ready ? R.seconds : sec).padStart(2, '0'), !ready && sec <= 10);
          panel.score(
            placesOf(s),
            s.players.map((q) => q.points),
            cast,
            i,
            (j) => (s.players[j]!.place ? ' ✓' : ''),
          );
          panel.announce(ready ? String(sec) : '');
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
          columns: ['Dołki', 'Strzały', 'Zestrzelenia'],
          cells: (i) => {
            const p = s.players[i]!;
            return [p.finished, p.total, p.hits];
          },
        }),
      };
    },
  });
