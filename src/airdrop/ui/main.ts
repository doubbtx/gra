import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placesOf } from '../sim/airdrop.ts';
import { AIRDROP } from '../sim/online.ts';
import type { AirdropState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Desant jako część gry. */
export const openAirdrop: OpenMinigame = (stage) =>
  openShell<AirdropState, Input>(stage, {
    css,
    save: 'desant:1',
    key: 'airdrop',
    rules: AIRDROP,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art).hats));
      return {
        world,
        controls,
        sound,
        opening: ['airdrop'],
        input: () => ({ ...controls.steer, dive: controls.dive, tug: controls.tug, ...controls.presses() }),
        reset: () => own?.reset(),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'jump') panel.announce(TEXTS.go, true);
            if (e.type === 'can' && e.player === human) hud().pop(`+${e.worth}`, now);
            if (e.type === 'peck' && e.player === human) hud().pop(TEXTS.pecked, now);
            if (e.type === 'goose' && e.player === human && e.from >= 0) panel.tell(TEXTS.passed(name(e.from)));
            if (e.type === 'kick' && e.whom === human) panel.tell(TEXTS.kicked(name(e.player)));
            if (e.type === 'open' && e.player === human && e.by >= 0) panel.tell(TEXTS.forced(name(e.by)));
            if (e.type === 'open' && e.by === human) panel.tell(TEXTS.cord(name(e.player)));
            if (e.type === 'ready' && e.jump === RULES.jumps - 1) desk.say('airdropEnd');
            if (e.type === 'show') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const me = state.players[human]!;
          const since = state.phase === 'fall' ? me.how === 'air' : false;
          if (state.phase !== 'fall' || me.z < RULES.from - 40) panel.announce('');
          panel.time(TEXTS.jump(state.jump + 1, RULES.jumps));
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human, (id) => Hud.badge(state, id));
          // Podpowiedzi są tylko w pierwszym skoku. Potem każdy już wie.
          panel.hint(state.jump || state.phase !== 'fall' ? '' : since ? (me.z > 420 ? TEXTS.hintSteer : TEXTS.hintOpen) : me.how === 'chute' ? TEXTS.hintChute : '');
          sound.wind(state, human, now);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.lowest, TEXTS.columns.cords, TEXTS.columns.crashes],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.lowest ? TEXTS.meters(p.lowest) : '', p.kicks + p.cords, p.crashes];
          },
        }),
      };
    },
  });
