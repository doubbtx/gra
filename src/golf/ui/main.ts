import { Instruments } from './instruments.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { LAYOUTS, RULES as R } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canBrake, type Golf, type Input, placesOf, worth } from '../sim/golf.ts';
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
      /** Kto raz otworzył parasol, temu już nie trzeba o nim mówić. */
      let opened = false;
      let hole = 0;
      return {
        world,
        controls,
        sound: new Sound(),
        opening: ['golf'],
        input: (s, i) => controls.take(s, i),
        reset() {
          world.marker = null;
          hud = undefined;
          opened = false;
          hole = 0;
        },
        clock: (s) => (s.phase === 'play' ? { left: s.phaseEndsAt - s.tick, whole: R.seconds * 60, last: s.hole === R.holes - 1 } : null),
        onTick(events, s, i) {
          const panel = desk.panel(),
            me = s.players[i]!;
          hud?.onEvents(events, s, i);
          if (s.hole !== hole) {
            hole = s.hole;
            if (hole === R.holes - 1) desk.say('golfLast');
          }
          for (const e of events) {
            if (e.type === 'hurry') panel.tell(TEXTS.hurry);
            if (e.type === 'shift') panel.tell(TEXTS.shift);
            if (e.type === 'blast' && e.victim === i) panel.tell(TEXTS.downed);
            if (e.type === 'flip' && e.victim === i) panel.tell(TEXTS.flipped);
            // Pocisk, który ma wybuchnąć tam, gdzie właśnie lecę.
            if (e.type === 'shell' && e.player !== i && me.flying && !me.downedAt) {
              const t = R.flak.delay / 60;
              if (Math.hypot(me.x + me.vx * t - e.x!, me.y + me.vy * t - e.y!) < R.flak.radius + 4) panel.tell(TEXTS.shell);
            }
            if (e.player !== i) continue;
            if (e.type === 'umbrella') opened = true;
            if (e.type === 'cup') panel.tell(TEXTS.cup(e.gain!, me.shots === 1));
            if (e.type === 'flip') panel.tell(TEXTS.flip(e.gain!));
            if (e.type === 'blast') panel.tell(e.victim === -1 ? TEXTS.missed : TEXTS.hit);
            if (e.type === 'out') panel.tell(TEXTS.out);
            const bounce = TEXTS.bounce[e.type as keyof typeof TEXTS.bounce];
            if (bounce) panel.tell(bounce);
          }
        },
        update(s, i, cast) {
          world.overview = controls.overview;
          const panel = desk.panel(),
            p = s.players[i]!;
          hud ??= new Instruments(panel.own);
          world.marker = hud.marker;
          hud.update(s, i, controls, world.aimed);
          const ready = s.phase === 'ready';
          const sec = Math.ceil((s.phaseEndsAt - s.tick) / 60);
          panel.time(clockOf(ready ? R.seconds : sec), !ready && sec <= 10);
          panel.score(
            placesOf(s),
            s.players.map((q) => q.points),
            cast,
            i,
            (j) => (s.players[j]!.place ? ' ✓' : ''),
          );
          panel.announce(ready && sec <= 3 ? String(sec) : '');
          const tip = LAYOUTS[s.plan[s.hole]!]!.tip;
          const first = s.hole === 0 && !p.shots;
          panel.hint(
            ready
              ? worth(s) > 1
                ? TEXTS.double
                : tip
              : p.place
                ? ''
                : first && !p.flying
                  ? TEXTS.aim
                  : !opened && canBrake(s, p)
                    ? TEXTS.umbrella
                    : !p.shots
                      ? tip
                      : '',
          );
        },
        results: (s) => ({
          points: s.players.map((p) => p.points),
          columns: ['Dołki', 'Za pierwszym', 'Strzały', 'Zestrzelenia'],
          cells: (i) => {
            const p = s.players[i]!;
            return [p.finished, p.aces, p.total, p.hits];
          },
        }),
      };
    },
  });
