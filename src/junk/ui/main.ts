import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { IDLE_INPUT, isOut, placesOf, roundsOf, seekersOf, seeks as seeksNow } from '../sim/junk.ts';
import { JUNK } from '../sim/online.ts';
import { roomOfStash, stashOf } from '../sim/stash.ts';
import type { Input, JunkState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { prizeIcons, thingIcons } from './models.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Chowany w graty jako część gry. */
export const openJunk: OpenMinigame = (stage) =>
  openShell<JunkState, Input>(stage, {
    css,
    save: 'graty:1',
    key: 'junk',
    rules: JUNK,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, thingIcons(), prizeIcons()));
      let quiet = 0;
      /** Kto szuka, a kto się chowa: na początku każdej rundy. */
      const brief = (state: JunkState, human: number, name: (id: number) => string) => {
        const panel = desk.panel();
        const mine = seeksNow(state, human);
        const pals = seekersOf(state).filter((id) => id !== human);
        panel.announce(mine ? TEXTS.youSeek : TEXTS.hideNow, true);
        if (!mine) panel.tell(TEXTS.seekers(pals.map(name)));
        sound.place(state);
        quiet = state.tick + 110;
      };
      return {
        world,
        controls,
        sound,
        opening: ['junk'],
        input: (state, human) => (seeksNow(state, human) && state.phase === 'hide' ? (controls.clear(), IDLE_INPUT) : controls.read()),
        reset: () => own?.reset(),
        clock: (state) => (state.phase === 'hunt' ? { left: state.phaseEndsAt - state.tick, whole: RULES.huntTicks(1), last: state.round === roundsOf(state.players.length) - 1 } : state.phase === 'hide' ? { left: state.phaseEndsAt - state.tick, whole: RULES.hideTicks } : null),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          const seeks = seeksNow(state, human);
          if (state.tick === 1) brief(state, human, name);
          for (const e of events) {
            if (e.type === 'round') {
              if (state.round === roundsOf(state.players.length) - 1) desk.say('junkEnd');
              hud().reset();
              controls.reset();
              brief(state, human, name);
            }
            if (e.type === 'hunt') {
              if (seeks) controls.reset();
              panel.announce(seeks ? TEXTS.go : TEXTS.coming, true);
              quiet = state.tick + 80;
            }
            if (e.type === 'show') {
              panel.announce(TEXTS.show, true);
              quiet = state.tick + 65;
            }
            if (e.type === 'noise') {
              const { x, y } = state.players[e.player]!;
              if (seeks) hud().hear(state, human, x, y, now);
              else if (e.paid) hud().pop('+1', x, y, 1.6, 'gold', now);
              else hud().pop('♪', x, y, 1.3, 'note', now);
            }
            if (e.type === 'clink' && seeks) hud().hear(state, human, state.players[e.player]!.x, state.players[e.player]!.y, now, 5 + e.count * 1.5);
            if (e.type === 'pick' && e.player === human) hud().pop(TEXTS.picked[e.kind]!, state.players[human]!.x, state.players[human]!.y, 1.4, e.kind === 2 ? 'gold' : '', now);
            if (e.type === 'out') {
              const { x, y } = roomOfStash(state.stash).exits[e.exit]!;
              if (seeks) hud().hear(state, human, x, y, now);
              else hud().pop(`+${e.points}`, x, y, 1.7, 'gold', now);
              if (e.player === human) panel.tell(TEXTS.outNow(e.points));
            }
            if (e.type === 'kick') {
              const { x, y } = state.players[e.whom]!;
              if (seeks) hud().hear(state, human, x, y, now);
              if (e.whom === human) panel.tell(TEXTS.kickedYou(name(e.player), e.lost >= 0));
            }
            if (e.type === 'wrong') {
              const { x, y } = stashOf(state.stash).things[e.thing]!;
              hud().pop(TEXTS.fine, x, y, 1.2, 'red', now);
            }
            if (e.type === 'found') {
              const { x, y } = state.players[e.whom]!;
              hud().pop(`+${e.points}`, x, y, 1.9, 'gold', now);
              if (e.whom === human) panel.tell(TEXTS.foundYou(name(e.player)));
              else if (e.player === human) panel.tell(TEXTS.found(name(e.whom), e.points));
            }
            if (e.type === 'pellet' && e.whom === human) panel.tell(TEXTS.pellet);
          }
          if (quiet && state.tick >= quiet) {
            quiet = 0;
            panel.announce('');
          }
          if (state.phase === 'hunt' && state.tick % (5 * TICKS_PER_SECOND) === 0) desk.announcer.watch(state.players.map((p) => p.points));
          sound.walk(state, human);
        },
        update(state, human, cast, now) {
          Object.assign(world, { yaw: controls.yaw, pitch: controls.pitch });
          sound.yaw = controls.yaw;
          const panel = desk.panel();
          const left = Math.ceil(Math.max(0, state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
          panel.time(state.phase === 'over' || state.phase === 'show' ? '0:00' : clockOf(left), state.phase === 'hunt' && left <= 8);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human, (id) => Hud.badge(state, id));
          const { hints } = TEXTS;
          const me = state.players[human]!;
          const seeks = seeksNow(state, human);
          // Za oknem odlicza się powrót.
          if (isOut(state, human) && !quiet) panel.announce(String(Math.max(1, Math.ceil((me.foundAt + RULES.found.back - state.tick) / TICKS_PER_SECOND))));
          else if (!quiet) panel.announce('');
          const text = state.phase === 'hide' ? (seeks ? '' : hints.hide) : state.phase !== 'hunt' ? '' : seeks ? hints.seek : me.foundAt >= 0 ? hints.out : me.loot.length ? hints.full : hints.steal;
          // Podpowiedzi widać, dopóki ktoś nie pokaże, że już wie: raz wyniesie łup albo kogoś znajdzie.
          panel.hint(seeks ? (me.finds ? '' : text) : me.stole && !isOut(state, human) ? '' : text);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.finds, TEXTS.columns.stole, TEXTS.columns.cheek, TEXTS.columns.caught],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.finds, p.stole, p.cheek, p.caught];
          },
        }),
      };
    },
  });
