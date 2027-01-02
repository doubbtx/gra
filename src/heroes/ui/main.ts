import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { clockOf } from '../../ui/panel.ts';
import { BLINK, POWERS } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placesOf } from '../sim/heroes.ts';
import { HEROES } from '../sim/online.ts';
import type { HeroesState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Nadgenerałowie jako część gry. */
export const openHeroes: OpenMinigame = (stage) =>
  openShell<HeroesState, Input>(stage, {
    css,
    save: 'nadgeneralowie:1',
    key: 'heroes',
    rules: HEROES,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art), (choice) => controls.pick(choice)));
      /** Dla którego życia ustawiony jest wzrok. Nowa połowa zaczyna się twarzą do rynku. */
      let half = -1;
      return {
        world,
        controls,
        sound,
        opening: ['start', 'heroes'],
        reset: () => {
          own?.reset();
          half = -1;
        },
        input(state, human) {
          const me = state.players[human]!;
          controls.choose(state.phase === 'pick' && !me.picked);
          if (half !== state.half) {
            half = state.half;
            controls.face(me.ax, me.ay, me.az);
          }
          return controls.read();
        },
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.playTicks, last: state.half === 1 } : state.phase === 'pick' ? { left: state.phaseEndsAt - state.tick, whole: RULES.pickTicks } : null),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          const { points } = RULES;
          for (const e of events) {
            if (e.type === 'half') desk.say('heroesHalf');
            if (e.type === 'hit' && e.by === human) hud().hit(now);
            if (e.type === 'hit' && e.player === human) hud().hurt(now);
            if (e.type === 'through' && e.by === human) hud().pop(`+${points.wall}`, now);
            if (e.type === 'ko' && e.by === human) {
              hud().pop(`+${points.ko}`, now);
              panel.tell(TEXTS.ko(name(e.player)), 'good');
            }
            if (e.type === 'revenge' && e.player === human) {
              hud().pop(`+${points.revenge}`, now);
              panel.tell(TEXTS.revenge(name(e.whom)), 'good');
            }
            if (e.type === 'ko' && e.player === human) panel.tell(e.by < 0 ? TEXTS.koSelf : TEXTS.koBy(name(e.by), points.revenge), 'bad');
            if (e.type === 'assist' && e.player === human) {
              hud().pop(`+${points.assist}`, now);
              panel.tell(TEXTS.assist(name(e.whom)), 'good');
            }
            if (e.type === 'land' && e.player === human && e.hits) {
              hud().pop(`+${points.drop * e.hits}`, now);
              panel.tell(TEXTS.land, 'good');
            }
            if (e.type === 'steal' && e.by === human && e.power >= 0) panel.tell(TEXTS.stole(POWERS[e.power]!.name), 'good');
            if (e.type === 'steal' && e.player === human) panel.tell(TEXTS.stolen(name(e.by)), 'bad');
            // Po skoku za plecy wzrok ma być od razu na rywalu.
            if (e.type === 'power' && e.power === BLINK && e.player === human) {
              const me = state.players[human]!;
              controls.face(me.ax, me.ay, me.az);
            }
          }
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const left = state.phaseEndsAt - state.tick;
          world.way = controls.way;
          panel.announce(state.phase === 'rest' ? TEXTS.half : '', true);
          const clock = state.phase === 'play' ? left : state.phase === 'over' || state.phase === 'rest' ? 0 : RULES.playTicks;
          panel.time(clockOf(Math.max(0, Math.ceil(clock / 60))), state.phase === 'play' && left < 600);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(state.phase === 'play' && !state.half && left > RULES.playTicks - 700 ? TEXTS.hint : '');
          sound.flight(state, human);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kos, TEXTS.columns.assists, TEXTS.columns.walls, TEXTS.columns.falls],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kos, p.assists, p.walls, p.falls];
          },
        }),
      };
    },
  });
