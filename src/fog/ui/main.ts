import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { clockOf } from '../../ui/panel.ts';
import { fieldOf, TEXTS } from '../data/texts.ts';
import { isUp } from '../sim/fog.ts';
import { FOG } from '../sim/online.ts';
import type { FogState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Ears } from './ears.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Artyleria na ślepo jako część gry. */
export const openFog: OpenMinigame = (stage) =>
  openShell<FogState, Input>(stage, {
    css,
    save: 'artyleria:1',
    key: 'fog',
    rules: FOG,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const ears = new Ears();
      const sound = new Sound(ears);
      world.ears = ears;
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art).heads));
      /** Co gracz już umie. Podpowiedź znika, gdy raz to zrobi. */
      let knows = { fire: 0, heard: 0, move: 0, trick: 0 };

      function hintOf(state: FogState, human: number): string {
        const me = state.players[human]!;
        if (state.phase === 'ready') return TEXTS.hints.crank;
        if (state.phase !== 'fight' || !isUp(me)) return '';
        if (knows.fire < 1 && !ears.marks.length) return TEXTS.hints.crank;
        if (knows.heard < 420) return TEXTS.hints.count;
        if (knows.fire && !knows.move) return TEXTS.hints.scoot;
        return knows.trick < 1 && me.crackers ? TEXTS.hints.trick : '';
      }

      return {
        world,
        controls,
        sound,
        opening: ['start'],
        input(state, human) {
          const input = controls.read(state, human);
          world.view = { yaw: controls.yaw, reach: controls.reach };
          sound.yaw = controls.yaw;
          return input;
        },
        reset: () => {
          ears.reset();
          own?.reset();
          knows = { fire: 0, heard: 0, move: 0, trick: 0 };
        },
        onTick(events, state, human) {
          const panel = desk.panel();
          const me = state.players[human]!;
          hud().onEvents(events, state);
          if (state.phase === 'fight' && isUp(me)) {
            sound.crank(world.busy);
            if (ears.marks.length) knows.heard++;
            // Podpowiedź o petardzie znika sama po kilku sekundach, bo nie każdy chce jej używać.
            if (knows.fire && knows.move && knows.heard >= 420) knows.trick += 1 / 330;
          }
          for (const e of events) {
            if (e.type === 'go' || e.type === 'calm') {
              panel.announce(TEXTS[e.type], true);
              setTimeout(() => panel.announce(''), e.type === 'go' ? 900 : 2200);
            }
            if (e.type === 'files') panel.announce('');
            if (e.type === 'shot' && e.by === human) knows.fire++;
            if (e.type === 'silent' && e.on === human) panel.tell('', '');
            if (e.type === 'push' && e.by === human) knows.move++;
            if (e.type === 'throw' && e.by === human) knows.trick++;
            if (e.type === 'sneeze' && e.by === human) panel.tell(TEXTS.sneezed, 'bad');
            if (e.type === 'back' && e.player === human) panel.tell(TEXTS.back(fieldOf(me)), 'good');
          }
        },
        clock: (state) => (state.phase === 'fight' ? { left: state.phaseEndsAt - state.tick, whole: state.phaseEndsAt - state.phaseAt, last: true } : null),
        update(state, human, cast, now) {
          const panel = desk.panel();
          const left = state.phase === 'fight' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(state.phase === 'fight' ? clockOf(Math.max(0, left)) : '', state.phase === 'fight' && left <= 15);
          // Punkty są tajne aż do akt, więc kratki stoją w kolejności z pokoju i niczego nie zdradzają.
          panel.score(state.players.map((_, id) => id + 1), state.players.map(() => '?'), cast, human);
          panel.hint(hintOf(state, human));
          hud().update(state, human, cast, world, ears, { x: Math.sin(controls.yaw), y: Math.cos(controls.yaw), reach: controls.reach }, 0, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kills, TEXTS.columns.downs, TEXTS.columns.fooled],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kills, p.downs, p.fooled];
          },
        }),
      };
    },
  });
