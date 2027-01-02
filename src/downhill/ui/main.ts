import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { CARTS, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { placesOf, trackIn } from '../sim/downhill.ts';
import { DOWNHILL } from '../sim/online.ts';
import { forkAt } from '../sim/track.ts';
import type { DownhillState, GameEvent, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Na pełnej petardzie jako część gry. */
export const openDownhill: OpenMinigame = (stage) =>
  openShell<DownhillState, Input>(stage, {
    css,
    save: 'petarda:1',
    key: 'downhill',
    rules: DOWNHILL,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      let startedAt = 0;

      /** Jedna rada naraz. Podstaw uczy tylko pierwszy zjazd. */
      function hintOf(state: DownhillState, human: number): string {
        const me = state.players[human]!;
        if (state.phase !== 'race' || me.place) return '';
        const since = (state.tick - state.phaseAt) / 60;
        if (!state.race && since < 7) return TEXTS.hints.first;
        if (me.how === 'slide' && me.grabs < 2) return TEXTS.hints.slide;
        const fork = forkAt(trackIn(state), me.y + 50);
        return fork && me.y < fork.from ? TEXTS.hints.fork : '';
      }
      function tell(e: GameEvent, state: DownhillState, human: number, name: (id: number) => string): void {
        const panel = desk.panel();
        const mine = 'player' in e && e.player === human;
        const toMe = 'on' in e && e.on === human;
        if (e.type === 'seat') {
          if (toMe) panel.tell(e.how === 'return' ? TEXTS.thief(name(e.player)) : TEXTS.robbed(name(e.player)), 'bad');
          else if (mine && e.on >= 0) panel.tell(e.how === 'return' ? TEXTS.back(name(e.on)) : TEXTS.stole(name(e.on)), 'good');
          else if (mine && e.how === 'grab') panel.tell(TEXTS.grabbed(TEXTS.carts[CARTS[Math.max(0, state.carts[e.cart]!.kind)]!.key]), 'good');
        }
        if (e.type === 'burn' && toMe) panel.tell(TEXTS.burned(name(e.player)), 'bad');
        if (e.type === 'home' && !mine && e.place === 1 && !state.players[human]!.place) panel.tell(TEXTS.otherHome(name(e.player), RULES.late / 60));
        if (!mine) return;
        if (e.type === 'burn') panel.tell(TEXTS.burning(name(e.on)), 'good');
        if (e.type === 'bounce') panel.tell(TEXTS.bounced, 'bad');
        if (e.type === 'bar') panel.tell(TEXTS.bar, 'bad');
        if (e.type === 'hit' && e.cart >= 0 && e.what !== 'bale') panel.tell(TEXTS[e.what], 'bad');
        if (e.type === 'wreck') panel.tell(e.why === 'hit' ? TEXTS.wreck : TEXTS[e.why], 'bad');
        if (e.type === 'down') panel.tell(TEXTS[e.why], 'bad');
        if (e.type === 'load') panel.tell(TEXTS.load, 'good');
        if (e.type === 'home') panel.tell(TEXTS.home(e.place), 'good');
      }

      return {
        world,
        controls,
        sound,
        opening: ['start', 'downhill'],
        input: () => controls.take(),
        reset: () => own?.reset(),
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          for (const e of events) {
            if (e.type === 'grid') panel.announce(TEXTS.race(e.race + 1, RULES.races), true);
            if (e.type === 'grid' && e.race && e.race === RULES.races - 1) desk.say('downhillLast');
            if (e.type === 'beep') panel.announce(String(e.left));
            if (e.type === 'go') {
              startedAt = state.tick;
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 900);
            }
            if (e.type === 'score') desk.announcer.watch(state.players.map((p) => p.points));
            tell(e, state, human, name);
          }
        },
        clock: (state) => (state.phase === 'race' ? { left: state.phaseEndsAt - state.tick, whole: RULES.race, last: state.race === RULES.races - 1 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const ways = controls.ways;
          world.aim = ways;
          const left = state.phase === 'race' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : state.phase === 'grid' ? RULES.race / 60 : 0;
          panel.time(clockOf(Math.max(0, left)), state.phase === 'race' && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(hintOf(state, human));
          hud().update(state, human, cast, world, ways, startedAt);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.steals, TEXTS.columns.grabs, TEXTS.columns.bars],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.steals, p.grabs, p.bars];
          },
        }),
      };
    },
  });
