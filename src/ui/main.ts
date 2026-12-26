import type { Minigame, OpenMinigame, Party } from '../game/minigame.ts';
import { BARRACKS_YARD } from '../data/arena.ts';
import { BOT_SKILLS, type Difficulty } from '../data/bots.ts';
import { GENERALS } from '../data/generals.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { botInput, createBot, type BotMind } from '../sim/bots.ts';
import { bulletOf, createMatch, isLethal, speedOf, stackHeight, standings, step } from '../sim/match.ts';
import { buildGrid } from '../sim/navigation.ts';
import type { GameEvent, Input, MatchState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { portraits } from './figure.ts';
import { Overlay } from './overlay.ts';
import { anyOf, Screens, type Choice } from './screens.ts';
import { Sound } from './sound.ts';
import { Voices } from './voices.ts';
import css from './style.css?inline';
import { positionsOf, World, type Eye } from './world.ts';

const HUMAN = 0;
const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'jeden-naboj:1';
const FOV = 64;
/** Ten sam warunek co w style.css: panel na dole, plac na górze. */
const phone = matchMedia('(orientation: portrait) and (not (any-pointer: fine))');
const center = { x: BARRACKS_YARD.width / 2, y: BARRACKS_YARD.height / 2 };

/** Jeden nabój jako część gry. */
export const openOneBullet: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="arena"></canvas><canvas id="overlay"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#arena')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#overlay')!);
  const grid = buildGrid(BARRACKS_YARD);
  const controls = new Controls(canvas);
  const sound = new Sound();
  const voices = new Voices((bubble) => {
    if (mode === 'menu' || mode === 'off') return;
    const me = state.players[HUMAN]!;
    const from = bubble.at ?? state.players[bubble.player]!;
    const dx = from.x - me.x;
    const dy = from.y - me.y;
    const d = Math.max(60, Math.hypot(dx, dy));
    const own = bubble.player === HUMAN;
    const side = own ? 0 : (-dx * Math.sin(controls.yaw) + dy * Math.cos(controls.yaw)) / d;
    // Kwestii jest mało i są ważne, więc słychać je z całego placu.
    const volume = own ? 0.75 : Math.max(0.3, 0.65 - d / 1500);
    sound.say(bubble.text, cast[bubble.player]!, volume, side, own);
  });
  const saved = loadSettings();
  const choice: Choice = saved.choice;
  controls.sensitivity = saved.sensitivity;

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let state: MatchState;
  let previous: ReturnType<typeof positionsOf>;
  let minds: BotMind[] = [];
  /** cast[gracz] to numer generała. Człowiek jest zawsze graczem 0. */
  let cast: number[] = [];
  let tipsLeft = 2;
  let tipShown = false;
  let lastSecond = -1;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;
  let bob = 0;
  let fov = FOV;
  let resultsSince = 0;
  /** Lot kamery po trafieniu: skąd wystartowała, kiedy i kto trafił. */
  let flight: { x: number; y: number; since: number; killer: number } | null = null;

  const screens = new Screens(stage.querySelector('#ui')!, choice, { muted: sound.muted, sensitivity: saved.sensitivity }, portraits(world.art), {
    onPlay: startMatch,
    onLeave: () => leave(mode === 'results' ? placesNow() : null),
    onMenu: openMenu,
    onResume: resume,
    onMute: toggleMute,
    onChoice: saveSettings,
    onSensitivity: (value) => {
      controls.sensitivity = value;
      saveSettings();
    },
  });

  function openWorld(): World {
    try {
      return new World(canvas, BARRACKS_YARD);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'broken';
      message.textContent = TEXTS.no3d;
      stage.append(message);
      throw error;
    }
  }

  function loadSettings(): { choice: Choice; sensitivity: number } {
    const fallback = { choice: { general: 0, difficulty: 'normal' as Difficulty }, sensitivity: 1 };
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Record<string, unknown> | null;
      if (!raw) return fallback;
      const general = Number(raw.general);
      const difficulty = String(raw.difficulty);
      const sensitivity = Number(raw.sensitivity);
      return {
        choice: {
          general: Number.isInteger(general) && general in GENERALS ? general : 0,
          difficulty: Object.hasOwn(BOT_SKILLS, difficulty) ? (difficulty as Difficulty) : 'normal',
        },
        sensitivity: sensitivity >= 0.2 && sensitivity <= 3 ? sensitivity : 1,
      };
    } catch {
      return fallback;
    }
  }

  function saveSettings(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...choice, sensitivity: controls.sensitivity }));
    } catch {
      // Bez pamięci przeglądarki gra działa tak samo, tylko nie pamięta wyboru.
    }
  }

  function toggleMute(): boolean {
    sound.muted = !sound.muted;
    screens.setMuted(sound.muted);
    saveSettings();
    return sound.muted;
  }

  function ownParty(difficulty: Difficulty): Party {
    const others = GENERALS.map((_, i) => i).filter((i) => i !== choice.general);
    return { cast: [choice.general, ...others], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newMatch(party: Party): void {
    const { seed, difficulty } = party;
    cast = [...party.cast];
    state = createMatch(BARRACKS_YARD, cast.length, seed);
    previous = positionsOf(state);
    minds = state.players.map((p) => createBot(BOT_SKILLS[difficulty], seed + 31 * (p.id + 1)));
    world.reset();
    overlay.reset();
    voices.reset();
    flight = null;
    carry = 0;
    lastSecond = -1;
  }

  /** Za panelem menu boty grają same, bez odliczania. */
  function newDemo(): void {
    newMatch(ownParty('normal'));
    while (state.phase === 'countdown') step(state, [], BARRACKS_YARD);
    previous = positionsOf(state);
  }

  function openMenu(): void {
    mode = 'menu';
    controls.release();
    newDemo();
    screens.showMenu();
    wake();
  }

  function startMatch(): void {
    newMatch(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast);
    screens.setMuted(sound.muted);
    mode = 'play';
    controls.clear();
    controls.active = true;
    controls.capture();
    faceForward();
    screens.closeCurtain();
    screens.setPlaying(true);
    wake();
  }

  /** Miejsca kolejnych graczy, w układzie, którego oczekuje reszta gry. */
  function placesNow(): number[] {
    const places: number[] = [];
    for (const row of standings(state)) places[row.player] = row.place;
    return places;
  }

  function leave(places: number[] | null): void {
    mode = 'off';
    controls.release();
    voices.reset();
    document.body.classList.remove('aiming');
    const done = order?.done;
    order = null;
    screens.linked = false;
    done?.(places);
  }

  function faceForward(): void {
    const me = state.players[HUMAN]!;
    controls.yaw = Math.atan2(me.aimY, me.aimX);
    controls.pitch = 0;
  }

  function pause(): void {
    if (mode !== 'play') return;
    mode = 'paused';
    controls.release();
    screens.showPause();
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.clear();
    controls.active = true;
    controls.capture();
    screens.closeCurtain();
  }

  function humanInput(): Input {
    const move = controls.move();
    return {
      moveX: move.x,
      moveY: move.y,
      lookX: Math.cos(controls.yaw),
      lookY: Math.sin(controls.yaw),
      slope: Math.tan(controls.pitch),
      fire: controls.takeFire(),
      charge: controls.takeCharge(),
    };
  }

  function advance(now: number): void {
    const withHuman = mode === 'play';
    previous = positionsOf(state);
    const inputs = minds.map((mind, id) => (withHuman && id === HUMAN ? humanInput() : botInput(mind, state, id, grid)));
    step(state, inputs, BARRACKS_YARD);
    world.onEvents(state.events, state, cast, withHuman ? HUMAN : NOBODY);
    voices.onEvents(state.events, state, cast, withHuman ? HUMAN : NOBODY, now);

    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newDemo();
      return;
    }
    sound.onEvents(state.events, state, HUMAN, controls.yaw);
    screens.onEvents(state.events, cast, HUMAN);
    for (const event of state.events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      resultsSince = now;
      controls.release();
      screens.showResults(state, cast, HUMAN);
      voices.reset();
      voices.say(standings(state)[0]!.player, 'win', cast, now);
      voices.bubbles[0]!.until = Infinity;
    }
  }

  function onHumanEvent(e: GameEvent, now: number): void {
    const general = (player: number) => GENERALS[cast[player]!]!;
    if (e.type === 'shot' && e.player === HUMAN) overlay.onShot();
    if (e.type === 'spawn' && e.player === HUMAN) {
      flight = null;
      faceForward();
    }
    if (e.type === 'knock' && e.shooter === HUMAN && e.victim !== HUMAN) {
      overlay.onHit();
      screens.tell(TEXTS.youKnock(e.count));
    }
    if (e.type !== 'hit') return;
    if (e.victim === HUMAN) {
      flight = { x: e.x, y: e.y, since: now, killer: e.shooter };
      screens.tell(e.shooter === HUMAN ? TEXTS.gotSelf : TEXTS.gotHit(general(e.shooter).name), anyOf(TEXTS.condolences));
    } else if (e.shooter === HUMAN) {
      overlay.onHit();
      screens.tell(TEXTS.youHit(general(e.victim).nameAcc));
    }
  }

  function updateHud(): void {
    const seconds = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const inCountdown = state.phase === 'countdown';
    const sinceStart = RULES.matchTicks - (state.phaseEndsAt - state.tick);
    if (inCountdown) screens.announce(String(seconds));
    else screens.announce(sinceStart < TICKS_PER_SECOND * 0.8 ? TEXTS.go : '');
    if (seconds !== lastSecond && (inCountdown || seconds <= 10)) sound.tick(!inCountdown && seconds <= 3);
    lastSecond = seconds;

    const me = state.players[HUMAN]!;
    const empty = !inCountdown && me.alive && !bulletOf(state, HUMAN);
    if (empty && !tipShown && tipsLeft > 0) {
      tipShown = true;
      tipsLeft--;
    } else if (!empty) tipShown = false;
    screens.update(state, cast, HUMAN, inCountdown ? RULES.matchTicks / TICKS_PER_SECOND : seconds, tipShown);
  }

  function lookFrom(x: number, y: number, z: number, at: { x: number; y: number; z: number }): Eye {
    const flat = Math.max(1, Math.hypot(at.x - x, at.y - y));
    return { x, y, z, yaw: Math.atan2(at.y - y, at.x - x), pitch: Math.atan2(at.z - z, flat), roll: 0, fov: 52 };
  }

  function currentEye(now: number, alpha: number, dt: number): Eye {
    const calm = world.calm;
    if (mode === 'menu') {
      // Przelot nad placem. Patrzymy obok środka, żeby panel nie zasłaniał gry.
      const a = calm ? 1.2 : now / 14000;
      const eye = lookFrom(center.x + Math.cos(a) * 640, center.y + Math.sin(a) * 330, 270, { ...center, z: 60 });
      const covered = innerWidth > 900 ? 0.26 : 0;
      // W pionie, czyli na telefonie, panel zasłania dół ekranu zamiast boku.
      const below = phone.matches ? 0.14 : 0;
      return { ...eye, yaw: eye.yaw - covered, pitch: eye.pitch - below };
    }
    if (mode === 'results') {
      const winner = state.players[standings(state)[0]!.player]!;
      const a = calm ? 0.8 : (now - resultsSince) / 5200;
      // Kamera krąży wokół zwycięzcy, ale nie wjeżdża w koszary.
      const x = Math.max(40, Math.min(BARRACKS_YARD.width - 40, winner.x + Math.cos(a) * 230));
      const y = Math.max(60, Math.min(BARRACKS_YARD.height - 40, winner.y + Math.sin(a) * 230));
      const eye = lookFrom(x, y, 190, { x: winner.x, y: winner.y, z: 120 });
      return { ...eye, yaw: eye.yaw - (innerWidth > 900 ? 0.3 : 0) };
    }

    if (flight) {
      // Trafiony generał wylatuje w górę i widzi z powietrza, kto go trafił.
      const t = Math.min(1, (now - flight.since) / 900);
      const rise = 1 - (1 - t) ** 3;
      const killer = state.players[flight.killer]!;
      const target = flight.killer === HUMAN ? { ...center, z: 0 } : { x: killer.x, y: killer.y, z: 60 };
      const eye = lookFrom(flight.x, flight.y + 1, RULES.eyeHeight + rise * 330, target);
      return { ...eye, roll: calm ? 0 : (1 - rise) * 1.2, fov: FOV };
    }

    const me = state.players[HUMAN]!;
    const before = previous.players[HUMAN]!;
    const jumped = Math.abs(before.x - me.x) + Math.abs(before.y - me.y) > 90;
    const x = jumped ? me.x : before.x + (me.x - before.x) * alpha;
    const y = jumped ? me.y : before.y + (me.y - before.y) * alpha;
    const speed = speedOf(me);
    bob = speed > 0.6 ? bob + dt * (5 + speed * 1.6) : 0;
    const charging = state.tick < me.chargeUntil;
    fov += ((charging && !calm ? FOV + 13 : FOV) - fov) * (1 - Math.exp(-dt * 14));
    const stunned = state.tick < me.stunnedUntil;
    return {
      x,
      y,
      z: RULES.eyeHeight + (calm ? 0 : Math.sin(bob) * 1.5),
      yaw: controls.yaw,
      pitch: controls.pitch,
      roll: stunned && !calm ? Math.sin(now / 70) * 0.06 : 0,
      fov,
    };
  }

  function nearestBulletAngle(): number | null {
    const me = state.players[HUMAN]!;
    if (state.phase !== 'play' || !me.alive || bulletOf(state, HUMAN)) return null;
    let best = Infinity;
    let angle: number | null = null;
    for (const bullet of state.bullets) {
      if (bullet.holder >= 0 || isLethal(bullet)) continue;
      const d = Math.hypot(bullet.x - me.x, bullet.y - me.y);
      if (d < best) {
        best = d;
        angle = Math.atan2(bullet.y - me.y, bullet.x - me.x) - controls.yaw;
      }
    }
    return angle;
  }

  /** Dymek widać też zza muru: kto klnie, ten zdradza, gdzie stoi. */
  function drawBubbles(now: number): void {
    if (mode === 'paused') return;
    const drawn = [];
    for (const bubble of voices.bubbles) {
      const age = now - bubble.since;
      if (mode === 'play' && bubble.player === HUMAN) {
        drawn.push({ ...overlay.portraitMouth(), scale: 0.95, text: bubble.text, age, right: true, distance: 0 });
        continue;
      }
      const player = state.players[bubble.player]!;
      const at = bubble.at ?? player;
      const top = RULES.bodyHeight + (bubble.at ? 40 : stackHeight(player.hats.length) + 14);
      const spot = world.project({ x: at.x, y: at.y, z: top });
      if (!spot || spot.x < 0 || spot.x > innerWidth || spot.y > innerHeight) continue;
      const scale = Math.max(0.62, Math.min(1, 330 / spot.distance));
      drawn.push({ ...spot, scale, text: bubble.text, age });
    }
    // Bliższe na wierzchu.
    overlay.drawBubbles(drawn.sort((a, b) => b.distance - a.distance));
  }

  function drawOverlay(now: number, dt: number): void {
    const me = state.players[HUMAN]!;
    overlay.draw({
      alive: me.alive,
      loaded: bulletOf(state, HUMAN) !== undefined,
      stunned: state.tick < me.stunnedUntil,
      charging: state.tick < me.chargeUntil,
      chargeReady: 1 - Math.max(0, me.chargeReadyAt - state.tick) / RULES.chargeCooldownTicks,
      bulletAngle: nearestBulletAngle(),
      time: now,
      dt,
    });
  }

  function frame(now: number): void {
    if (mode === 'off') {
      awake = false;
      return;
    }
    const real = now - lastFrame;
    const elapsed = Math.min(100, real);
    lastFrame = now;
    if (mode === 'play') controls.update(elapsed / 1000);
    if (mode === 'menu' || mode === 'play') {
      carry += elapsed;
      while (carry >= TICK_MS && (mode === 'menu' || mode === 'play')) {
        carry -= TICK_MS;
        advance(now);
      }
    }
    const running = mode === 'menu' || mode === 'play';
    const dt = mode === 'paused' ? 0 : elapsed / 1000;
    const alpha = running ? carry / TICK_MS : 1;
    if (mode === 'play') updateHud();
    document.body.classList.toggle('aiming', mode === 'play');
    world.render({
      state,
      previous,
      alpha,
      time: now,
      dt,
      cast,
      viewer: mode === 'play' || mode === 'paused' ? HUMAN : NOBODY,
      winner: mode === 'results' ? standings(state)[0]!.player : NOBODY,
      eye: currentEye(now, alpha, dt),
    });
    overlay.clear();
    drawBubbles(now);
    if (mode === 'play') drawOverlay(now, dt);
    requestAnimationFrame(frame);
  }

  function resize(): void {
    const ratio = Math.min(2, devicePixelRatio || 1);
    world.resize(innerWidth, innerHeight, ratio);
    overlay.resize(innerWidth, innerHeight, ratio);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = overlay.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  controls.onRelease = pause;
  addEventListener('resize', () => mode !== 'off' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') pause();
    if (e.code === 'KeyM' && mode === 'play') screens.tell(toggleMute() ? TEXTS.soundOff : TEXTS.soundOn);
  });

  /** Włącza rysowanie, jeśli stało. */
  function wake(): void {
    resize();
    if (awake) return;
    awake = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  const game: Minigame = {
    menu: openMenu,
    play: (party) =>
      new Promise((done) => {
        order = { party, done };
        screens.linked = true;
        startMatch();
      }),
  };
  return game;
};
