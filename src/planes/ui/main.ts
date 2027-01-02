import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PLANES } from '../sim/online.ts';
import { placesOf, skyOf } from '../sim/planes.ts';
import type { Input, PlanesState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Dwupłatowce jako część gry. */
export const openPlanes: OpenMinigame = (stage) =>
  openShell<PlanesState, Input>(stage, {
    css,
    save: 'dwuplatowce:1',
    key: 'planes',
    rules: PLANES,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art).hats));
      /** Dla którego samolotu ustawiony jest celownik. Nowy zaczyna z celownikiem przed dziobem. */
      let plane = -1;
      return {
        world,
        controls,
        sound,
        opening: ['start', 'planes'],
        reset: () => {
          own?.reset();
          plane = -1;
        },
        input(state, human) {
          const me = state.players[human]!;
          if (plane !== me.plane && me.how === 'fly') {
            plane = me.plane;
            controls.face(me.fx, me.fy, me.fz);
          }
          return controls.read(me, me.x * me.x + me.y * me.y > skyOf(state).radius ** 2);
        },
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.playTicks, last: true } : null),
        onTick(events, _state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          const { points } = RULES;
          for (const e of events) {
            if (e.type === 'start') panel.announce(TEXTS.go, true);
            if (e.type === 'hurt' && e.by === human) hud().hit(now);
            if (e.type === 'hurt' && e.player === human) hud().hurt(now);
            if (e.type === 'off' && e.by === human) hud().pop(`+${points.part}`, now);
            if (e.type === 'off' && e.player === human) panel.tell(TEXTS.lost[e.part]!);
            if (e.type === 'down' && e.by === human) {
              hud().pop(`+${points.down}`, now);
              panel.tell(TEXTS.shotDown(name(e.player)));
            }
            if (e.type === 'down' && e.player === human) panel.tell(e.by < 0 ? TEXTS.selfDown : TEXTS.downed(name(e.by)));
            if (e.type === 'ram' && e.player === human) {
              hud().pop(`+${points.ram}`, now);
              panel.tell(TEXTS.ram(name(e.whom)));
            }
            if (e.type === 'ram' && e.whom === human) panel.tell(TEXTS.rammed(name(e.player)));
            if (e.type === 'bag' && e.player === human) panel.tell(TEXTS.bag);
            if (e.type === 'blind' && e.player === human) panel.tell(TEXTS.floured(name(e.by)));
            if (e.type === 'blind' && e.by === human) panel.tell(TEXTS.flourHit(name(e.player)));
            if (e.type === 'fix' && e.player === human) panel.tell(TEXTS.fixed[e.part]!);
          }
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const left = state.phaseEndsAt - state.tick;
          world.way = controls.way;
          world.zoom = controls.zoom;
          if (state.phase === 'play' && left < RULES.playTicks - 80) panel.announce('');
          panel.time(state.phase === 'ready' ? TEXTS.ready : clockOf(Math.max(0, Math.ceil(left / 60))), state.phase === 'play' && left < 600);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(state.phase === 'ready' ? TEXTS.hintReady : left > RULES.playTicks - 900 && state.players[human]!.how === 'fly' ? TEXTS.hintLead : '');
          sound.engine(state, human);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.downs, TEXTS.columns.parts, TEXTS.columns.rams, TEXTS.columns.falls],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.downs, p.parts, p.rams, p.falls];
          },
        }),
      };
    },
  });
