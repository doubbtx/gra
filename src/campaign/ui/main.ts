import { reactionBar } from '../../ui/reactionBar.ts';
import type { Difficulty } from '../../data/bots.ts';
import { recorded } from '../../data/clips.ts';
import { GENERALS, OWN, rivals, setGuests, voiceOf, type General } from '../../data/generals.ts';
import type { Party } from '../../game/minigame.ts';
import { photoOf } from '../../game/photos.ts';
import { freeGenerals, named } from '../../net/looks.ts';
import { readClient, checkNick, sizeOf, type Look, type Match } from '../../net/messages.ts';
import { savedNick, saveNick } from '../../online/nick.ts';
import { codeInLink, linkTo, SERVER, Session, wasIn, type RoomInfo, type Step } from '../../online/session.ts';
import { Art, portraits } from '../../ui/figure.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN, DEFAULTS, orderSeconds, payFor } from '../data/rules.ts';
import { GEAR, SHOP_NAMES } from '../data/shop.ts';
import { TWIST } from '../data/twists.ts';
import { armyText, BUILDINGS, describe, generalName, ONLINE, placeName, SHOP, TEXTS, WAR } from '../data/texts.ts';
import { mapLines, type MapMoment } from '../data/voices.ts';
import { botBet, botBuy, botPlans, createCampaignBot, finalOrders, remember, type CampaignBot } from '../sim/bots.ts';
import { applyResult, createCampaign, defenceOf, isCapital, powers, provincesOf, ranking, resolve, shop, stakes, trades, unitsOf } from '../sim/campaign.ts';
import { sees } from '../sim/fog.ts';
import { oddsOf, randomResult } from '../sim/minigame.ts';
import type { Building, Buy, CampaignState, Land, MinigameResult, Order, Orders, Unit } from '../sim/types.ts';
import { Board, type Arrow, type Glow } from './board.ts';
import { Ceremony, type War } from './ceremony.ts';
import { armyMark, Hud, type Choice, type Mark, type Setup } from './hud.ts';
import { icon } from './icons.ts';
import { Planner } from './planner.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { BUILT, MapSound } from './sound.ts';
import css from './style.css?inline';

const LOBBY = 'generaly:pokoj:1';
const SAVED = 'mapa-prowincji:2';
/** Starszy zapis: generałów z gry było ośmiu, więc własny miał numer 8. */
const BEFORE = { key: 'mapa-prowincji:1', own: 8 };
/** Gdzie na stole wiszą przywieszki z menu. */
const SIGNS: Readonly<Record<string, readonly [number, number, number]>> = { war: [1.4, 0, 5.4], photos: [0.5, 0, 10.9], online: [6, 0, 10.9] };
/** Najwyżej co tyle sekund szpieg donosi o następnej strzałce. */
const PEEK = 2.5;
const LEVELS: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/**
 * Rozgrywa minigrę o tym numerze. Null, gdy człowiek się poddał. `news` to zakupy, które widać przed wejściem.
 * `home` woła się przy powrocie: ma pokazać mapę i oddać ramkę na zdjęcie z minigry albo null, gdy zdjęcie ma zniknąć.
 */
type PlayMinigame = (minigame: number, party: Party, news: readonly string[], home: () => HTMLElement | null) => Promise<MinigameResult | null>;
/** Zamyka trwającą minigrę, gdy reszta pokoju poszła dalej. */
type StopMinigame = () => void;
/** Tyle bitew na rundę pokazuje się w zwykłym tempie. */
const SHOWN = 13;
/** Otwiera przebieralnię. Prawda, gdy gracz zapisał swojego generała. */
type Dress = () => Promise<boolean>;

function load(): Setup {
  const fallback: Setup = { general: 1, players: 8, level: 1 };
  try {
    const now = localStorage.getItem(SAVED);
    const saved = JSON.parse(now ?? localStorage.getItem(BEFORE.key) ?? '{}') as Partial<Setup>;
    if (now === null && saved.general === BEFORE.own) saved.general = OWN;
    const whole = (value: unknown, low: number, high: number, other: number) =>
      typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high ? value : other;
    return {
      general: whole(saved.general, 0, GENERALS.length - 1, fallback.general),
      players: whole(saved.players, CAMPAIGN.minPlayers, CAMPAIGN.maxPlayers, fallback.players),
      level: whole(saved.level, 0, LEVELS.length - 1, fallback.level),
    };
  } catch {
    return fallback;
  }
}

/** Mapa prowincji, czyli dom całej gry: stąd wchodzi się do minigier i tu wracają ich wyniki. */
function start(canvas: HTMLCanvasElement, ui: HTMLElement, playMinigame: PlayMinigame, stopMinigame: StopMinigame, dress: Dress): void {
  const art = new Art();
  const board = new Board(canvas, art);
  const faces = portraits(art);
  const hud = new Hud(ui, faces);
  const ceremony = new Ceremony(ui, art, faces.heads);
  const sound = new MapSound();
  const announcer = new Announcer((line) => sound.announce(line));
  /** Ile wojen skończyło się od otwarcia strony. */
  let wars = 0;
  const ending = new Ending(ui, sound, announcer);
  const setup = load();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  board.calm = calm.matches;
  calm.addEventListener('change', () => (board.calm = calm.matches));

  let state: CampaignState = createCampaign(setup.players, 1);
  let cast: number[] = [];
  /** Numer gracza przy tym komputerze. */
  let me = 0;
  /** Pokój ze znajomymi albo null, gdy gramy sami z botami. */
  let session: Session | null = null;
  let bots: CampaignBot[] = [];
  let luck = { rng: 1 };
  /** Rozkazy, które właśnie układa człowiek. */
  let planner: Planner | null = null;
  /** Prowincje tak, jak je teraz widać. W czasie pokazu gonią stan. */
  let view: readonly Land[] = [];
  /** Które z nich nie są pod mgłą. */
  let seen: boolean[] = [];
  /** Rozkazy, które boty ułożyły na początku rundy, i te, które mój szpieg zdążył już podejrzeć. */
  let plans: readonly Orders[] = [];
  let peeked: Orders = [];
  let peekIn = 0;
  /** Siły ataków pokazane na strzałkach w czasie pokazu. */
  let charges: { from: number; to: number; text: string; color: string }[] = [];
  /** Zakup przed minigrą i to, czy grochówka czeka jeszcze na ofiarę. */
  let choice: Choice = { buy: null, bet: -1, asking: '' };
  let secondsLeft = 0;
  let turnSeconds = 0;
  let ordering = false;
  let fast = false;
  let hover = -1;
  let quietUntil = 0;
  /** Trwa minigra, więc mapy nie widać i nie rysujemy jej. */
  let away = false;
  const said: string[] = [];

  const names = {
    player: (id: number) => generalName(cast[id]!),
    victim: (id: number) => GENERALS[cast[id]!]!.nameAcc,
    place: (id: number) => placeName(provincesOf(state)[id]!.key),
  };

  /** Nowa wojna to nowa mapa, chyba że `map` każe zostawić tę ze stołu. */
  function newCampaign(map?: number): void {
    const seed = Math.floor(Math.random() * 2 ** 31);
    state = createCampaign(setup.players, seed, map);
    luck = { rng: seed ^ 0x5bd1e995 };
    me = 0;
    cast = [setup.general, ...rivals(setup.general, setup.players - 1, Math.random)];
    hud.forget();
    bots = state.players.map((p) => createCampaignBot(seed + p.id * 7919));
    fights = [];
    show();
  }

  /** Ustawia makietę i znaczki tak, jak mówi stan. Apel po poprzedniej wojnie schodzi z ekranu. */
  function show(): void {
    ceremony.stop();
    view = state.land;
    charges = [];
    board.show(state, cast);
    seen = state.land.map(() => true);
    board.sit(state);
    board.veil(seen, true);
    board.smoke([]);
  }

  /** Prowincje, o które bito się w zeszłej rundzie. */
  let fights: readonly number[] = [];
  /** Zaczyna się wojna albo następna runda: mapa obraca się do gracza, a na dalekie kraje opada mgła. */
  function sitDown(): void {
    if (state.settings.arcade) return;
    board.sit(state, me);
    seen = sees(state, me);
    board.veil(seen, true);
    board.smoke(fights);
    board.spy(state, me);
  }

  function saveSetup(): void {
    try {
      localStorage.setItem(SAVED, JSON.stringify(setup));
    } catch {
      // Bez pamięci przeglądarki wybór po prostu nie przetrwa odświeżenia.
    }
  }

  /** Ekran przed wojną, na którym jest gracz. Wraca się na niego z minigry i z przebieralni. */
  let page: 'menu' | 'war' | 'photos' | 'game' = 'menu';

  /** Menu z nową mapą w tle, na przykład na starcie i po wojnie. */
  function menu(problem = ''): void {
    ordering = false;
    naming = null;
    newCampaign();
    go('menu', problem);
    refresh();
  }

  /** Przechodzi między menu, wyborem wojny i samymi minigrami. Mapa na stole zostaje ta sama. */
  function go(to: typeof page, problem = '', game = 0): void {
    if(page!==to)sound.effect('table_glide',.6);
    page = to;
    hud.sweep();
    board.setHero(setup.general);
    sound.mood('music_menu');
    if (to === 'menu') hud.front.menu(setup, sound.muted, Boolean(SERVER), problem);
    if (to === 'photos') hud.front.photos(setup);
    if (to === 'game') hud.front.game(game);
    if (to === 'war') {
      hud.guests(state, cast, powers(state), me);
      hud.front.war(setup);
    }
    board.look(to === 'war' ? 'map' : to === 'game' ? 'photos' : to);
    fit();
  }

  function beforeMinigame(): void {
    sound.mood('music_war');
    if (state.round === state.settings.rounds) sound.effect('jingle_final', 0.6, { wet: 0.15 });
    hud.close();
    sitDown();
    hud.rank(state, cast, powers(state), me);
    if (state.round === 1) announcer.say(wars ? 'again' : 'war');
    else if (state.round === state.settings.rounds) announcer.say('lastRound');
    else announcer.say('draw', ...(cast.some((id) => GENERALS[id]!.name === 'Ogórek') ? (['drawOgorek'] as const) : []));
    choice = { buy: null, bet: -1, asking: '' };
    void hud.draw(state, cast, board.calm, Boolean(session)).then(() => {
      if (session) {
        counted(session.room!);
        if (trades(state)) session.shopping();
        if (session.watching) return;
      }
      hud.shelf(state, cast, me, choice);
      sound.open();
    });
    fit();
  }

  /** Zamyka sklepy i wpuszcza do minigry z tym, co kto kupił i na kogo postawił. Bez zakupów z serwera za rywali decydują tutejsze boty. */
  function closeShops(buys: readonly (Buy | null)[] = bots.map((bot, id) => (id === me ? choice.buy : botBuy(bot, state, id))), bets: readonly number[] = bots.map((bot, id) => (id === me ? choice.bet : botBet(bot, state, id, buys[id]!)))): void {
    shop(state, buys, bets);
    hud.rank(state, cast, powers(state), me);
  }

  /** Stawia na to, że ostatni będzie ten gracz. -1 wycofuje zakład. */
  function bet(on: number): void {
    if (on === choice.bet) return;
    choice.bet = on;
    session?.bet(on);
  }

  /** To, o czym przed minigrą powinni wiedzieć wszyscy: utrudnienie, zakłady, kto ma sprzęt i kto zjadł grochówkę. */
  function news(): string[] {
    const list = (has: (id: number) => boolean) => state.players.flatMap(({ id }) => (has(id) ? [id === me ? `${names.player(id)} (${ONLINE.you})` : names.player(id)] : [])).join(', ');
    const gear = list((id) => state.kits[id]?.gear ?? false);
    const soup = list((id) => Boolean(state.kits[id]?.soup));
    // Kto na kogo postawił, zostaje tajemnicą. Wiadomo tylko, na kogo poszło najwięcej pieniędzy.
    const votes = state.players.map(({ id }) => state.bets.filter((on) => on === id).length);
    const most = Math.max(...votes);
    const doomed = most ? [SHOP.odds(votes.flatMap((n, id) => (n === most ? [names.player(id)] : [])).slice(0, 3).join(', '), most)] : [];
    return [...(state.twist ? [TWIST[state.twist].note] : []), ...doomed, ...(gear ? [`${GEAR[MINIGAMES[state.minigame]!.key].name}: ${gear}`] : []), ...(soup ? [SHOP.eats(soup)] : [])];
  }

  const party = (): Party => ({ cast, seed: Math.floor(Math.random() * 2 ** 31), difficulty: LEVELS[setup.level]! });

  /** Runda, z której zdjęcie leży już nad mapą. */
  let framed = 0;
  const minigameName = (): string => MINIGAMES[state.minigame]!.name;

  /** Wypłata pokazywana na podium. W trybie „Same minigry” nikt nic nie zarabia. */
  const pay = (place: number, players: number): string => `+${SHOP.money(payFor(place, players) * stakes(state))}`;

  /** Oddaje ekran minigrze i czeka na wynik. Zdjęcie z niej zostaje na stole tylko na wojnie. */
  async function visit(minigame: number, given: Party = party(), told: readonly string[] = []): Promise<MinigameResult | null> {
    away = true;
    const war = state;
    return playMinigame(minigame, given, told, () => {
      away = false;
      sound.settle();
      const back = given.kits && state === war ? hud.frame(minigameName()) : null;
      if (back) {
        framed = state.round;
        hud.bare();
      }
      wake();
      return back;
    });
  }

  /** Podpisuje zdjęcie z rundy kolorem zwycięzcy. Gdy nikt tu nie grał, kładzie zwykłe zdjęcie minigry. */
  function caption(places: readonly number[]): void {
    const winner = places.indexOf(1);
    if (framed !== state.round) hud.frame(minigameName()).append(Object.assign(new Image(), { src: photoOf(MINIGAMES[state.minigame]!.key), alt: '' }));
    framed = state.round;
    if (winner >= 0) hud.won(colour(winner), `${TEXTS.round(state.round, state.settings.rounds)}: ${minigameName()}. ${WAR.best(names.player(winner))}`);
  }

  async function playRound(): Promise<void> {
    const campaign = state;
    closeShops();
    let result: MinigameResult | null;
    try {
      result = await visit(state.minigame, { ...party(), kits: state.kits, twist: state.twist, pay }, news());
    } catch (error) {
      // Minigra się nie otworzyła, np. zabrakło pamięci karty graficznej. Kampania idzie dalej na losowaniu.
      console.error(error);
      return drawResult();
    }
    if (state !== campaign) return;
    // Kto się poddał, jest ostatni. O resztę miejsc grają boty bez nas.
    giveOrders(result ?? randomResult(luck, state.players.map((p) => (p.id === me ? 0 : oddsOf(state.kits[p.id])))));
  }

  async function practice(minigame: number): Promise<void> {
    try {
      await visit(minigame);
    } catch (error) {
      console.error(error);
    }
    // Zostajemy przy zdjęciach, żeby od razu wybrać następną.
    go('photos');
  }

  /** Z przebieralni wraca się od razu jako własny generał. */
  async function dressUp(): Promise<void> {
    away = true;
    // W przebieralni liczy się tylko własny generał, a nie goście z pokoju.
    if (session) setGuests([]);
    try {
      const saved = await dress();
      board.refresh();
      portraits(art);
      if (saved) {
        setup.general = OWN;
        saveSetup();
        mine = GENERALS[OWN] ?? null;
        session?.wear(myLook());
      }
    } catch (error) {
      console.error(error);
    } finally {
      away = false;
      sound.settle();
      if (session?.room) lobby(session.room);
      else {
        newCampaign(state.map);
        go(page);
      }
      wake();
      ui.querySelector<HTMLElement>('button[data-act=dress]')?.focus({ preventScroll: true });
    }
  }

  function drawResult(): void {
    giveOrders(randomResult(luck, state.players.map((p) => oddsOf(state.kits[p.id]))));
  }

  function giveOrders(result: MinigameResult): void {
    caption(result.places);
    applyResult(state, result);
    takeOrders(orderSeconds(DEFAULTS, state.round));
  }

  function takeOrders(seconds: number): void {
    const last = state.round === state.settings.rounds;
    sound.mood(last ? 'music_last' : 'music_war');
    if (last) sound.effect('map_last_round', 0.7);
    else sound.income((state.players[me]?.income.upkeep ?? 0) > 0);
    if (session?.watching) {
      sitDown();
      board.look('map');
      hud.rank(state, cast, powers(state), me);
      return waiting(ONLINE.watchOrders);
    }
    planner = new Planner(state, me);
    ordering = true;
    secondsLeft = turnSeconds = seconds;
    plans = session ? [] : botPlans(bots, state);
    if (!last && Math.random() < 0.35) announcer.say('orders');
    peeked = [];
    peekIn = PEEK;
    hud.whole = false;
    sitDown();
    board.look('seat');
    hud.rank(state, cast, powers(state), me);
    refresh();
    fit();
  }

  /** Przełącza między własną okolicą a całym stołem. */
  function zoom(whole = !hud.whole): void {
    if (!ordering || whole === hud.whole) return;
    hud.whole = whole;
    sound.effect('table_glide', 0.5);
    board.look(whole ? 'map' : 'seat');
    refresh();
  }

  /** Szpieg donosi po jednym rozkazie, a gdy podglądany zmienia zdanie, ogląda go od miejsca, w którym coś się zmieniło. */
  function peek(dt: number): void {
    const on = state.players[me]!.spy?.on;
    if (on === undefined) return;
    peekIn -= dt;
    const drawn = (session ? session.peek : plans[on]) ?? [];
    const same = peeked.findIndex((order, i) => JSON.stringify(order) !== JSON.stringify(drawn[i]));
    if (same >= 0) peeked = peeked.slice(0, same);
    else if (peekIn > 0 || peeked.length >= drawn.length) return;
    else {
      peeked = drawn.slice(0, peeked.length + 1);
      sound.effect(peeked.length === 1 ? 'map_report' : 'whisper', peeked.length === 1 ? 0.6 : 0.35);
    }
    peekIn = PEEK;
    arrows();
  }

  const myOrders = (): Orders => planner?.orders ?? [];

  /** Przerysowuje to, co wynika z rozkazów: moje państwo, uniesione prowincje, strzałki i panel. */
  function refresh(): void {
    const glow = new Map<number, Glow>();
    if (ordering && planner) {
      const { draft, desk, selected } = planner;
      view = draft.land;
      draft.land.forEach((land, id) => land.owner === me && board.setLand(id, land));
      for (const id of planner.targets()) glow.set(id, 'open');
      if (selected >= 0) glow.set(selected, 'chosen');
      if (desk.kind === 'march') glow.set(desk.to, 'chosen');
      if (desk.kind === 'shell') glow.set(desk.at, 'chosen');
      hud.orders(planner, names);
      hud.clock(secondsLeft);
    }
    arrows();
    board.highlight(glow);
    pin();
  }

  /** Strzałki moich rozkazów, a cudze takie, jakie widzi szpieg: bez liczby wojska. */
  function arrows(): void {
    if (!ordering || !planner) return board.plan([]);
    const { draft, desk, orders } = planner;
    const on = state.players[me]!.spy?.on ?? me;
    const lines = (list: Orders, color?: string): Arrow[] => list.flatMap((o) => (o.act === 'march' ? [{ from: o.from, to: o.to, ...(color ? { color } : {}) }] : o.act === 'shell' ? [{ from: o.from, to: o.at, high: true, ...(color ? { color } : {}) }] : []));
    board.plan([...draft.marches, ...lines(orders.filter((o) => o.act === 'shell')), ...lines(peeked, colour(on)), ...(desk.kind === 'march' ? [desk] : desk.kind === 'shell' ? [{ from: desk.from, to: desk.at, high: true }] : [])]);
    hud.report(state, me, peeked, cast, names);
  }

  /** Okienko stoi przy prowincji, o której mówi. Omija te, które można jeszcze kliknąć, i tę, z której rusza wojsko. */
  function pin(): void {
    const at = shown();
    if (!ordering || !planner) return;
    const { desk } = planner;
    if (desk.kind === 'country') return hud.pin(hud.strip(desk.player));
    if (at < 0) return;
    hud.pin(board.project(at, 0.4), [...planner.targets(), ...(desk.kind === 'march' || desk.kind === 'shell' ? [desk.from] : [])].filter((id) => id !== at).map((id) => board.project(id)));
  }
  /** Prowincja, o której mówi okienko, albo -1. */
  function shown(): number {
    if (!ordering || !planner || planner.desk.kind === 'none') return -1;
    const { desk } = planner;
    return desk.kind === 'march' ? desk.to : desk.kind === 'country' ? -1 : desk.at;
  }

  /** Kwestia generała. Człowiek i jego sprawy mają pierwszeństwo, reszta odzywa się czasem. */
  function say(player: number, moment: MapMoment, important: boolean): void {
    const now = performance.now();
    if (fast || now < quietUntil || (!important && Math.random() > 0.45)) return;
    const general = GENERALS[cast[player]!]!;
    // Mówi tylko to, co ma nagrane. Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    const fresh = recorded(voiceOf(general), mapLines(voiceOf(general), moment)).filter((line) => !said.includes(line));
    if (!fresh.length) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    said.push(line);
    if (said.length > 12) said.shift();
    sound.say(line, cast[player]!, 0.8, 0, true);
    quietUntil = now + 5000;
  }

  const colour = (id: number): string => GENERALS[cast[id]!]!.uniform;

  /** `given` to rozkazy wszystkich z serwera. Bez nich za rywali myślą tutejsze boty. */
  async function march(given?: readonly Orders[]): Promise<void> {
    const orders = given ?? finalOrders(bots, state, plans, bots.map((_, id) => (id === me ? myOrders() : null)));
    board.look('map');
    const placesNow = [...state.places];
    ordering = false;
    planner = null;
    hover = -1;
    hud.hint(null);
    // Pokaz biegnie za stanem, więc mapa, pasek i pieniądze przez chwilę pamiętają to, co było.
    const land = state.land.map((l) => ({ ...l }));
    const power = powers(state);
    const led = ranking(state)[0]!.player;
    sound.mood('music_battle');
    sound.effect('map_reveal', 0.7);
    const past = { ...state, land, phase: 'orders' as const, players: state.players.map((p) => ({ ...p })) };
    resolve(state, orders);
    fights = state.events.flatMap((e) => (e.type === 'battle' || e.type === 'shell' ? [e.province] : []));
    if (!given) bots.forEach((bot, id) => remember(bot, state, id));
    refresh();
    view = land;
    const worth = CAMPAIGN.power;
    const { events } = state;

    // Najpierw wychodzi na jaw, kto co zbudował i kogo wziął do wojska.
    const built = events.filter((e) => e.type === 'build' || e.type === 'recruit');
    if (built.length) {
      for (const e of built) {
        const at = land[e.province]!;
        if (e.type === 'recruit') at[e.unit === 'tank' ? 'tanks' : 'soldiers'] += e.n;
        else if (e.what === 'fort') at.fort = true;
        else at.building = e.what;
        if (e.type === 'build' && e.what === 'factory') power[e.player]! += worth.factory;
      }
      const open = [...new Set(built.map((e) => e.province))].filter((id) => seen[id]);
      hud.story(WAR.building, WAR.buildingHow, fast);
      if (open.length) sound.raise(built.filter((e) => seen[e.province]).map((e) => (e.type === 'recruit' ? (e.unit === 'tank' ? 'map_tank_new' : 'map_recruits') : BUILT[e.what])));
      // Pieniądze za zadania przyjdą dopiero na końcu.
      for (const p of past.players) p.money = state.players[p.id]!.money - (events.some((e) => e.type === 'task' && e.player === p.id) ? CAMPAIGN.task.pay : 0);
      for (const e of built) if (!seen[e.province]) board.setLand(e.province, land[e.province]!);
      await board.raise(open.map((id) => ({ id, land: land[id]! })), 0.8);
      hud.rank(past, cast, power, me);
      await board.wait(0.7);
    }

    // Potem wszystkie oddziały naraz wychodzą z domu.
    const moves = events.filter((e) => e.type === 'move');
    const battles = events.filter((e) => e.type === 'battle');
    for (const { from, soldiers, tanks } of [...moves, ...battles.flatMap((b) => b.parts)]) {
      const home = land[from]!;
      home.soldiers -= soldiers;
      home.tanks -= tanks;
      board.setArmy(from, home);
    }
    const open = moves.filter((m) => seen[m.from] || seen[m.province]);
    if (open.length) await Promise.all(open.map((m) => board.move(m.player, m, m.from, m.province, 0.7)));
    for (const m of moves) {
      const goal = land[m.province]!;
      goal.soldiers += m.soldiers;
      goal.tanks += m.tanks;
      board.setArmy(m.province, goal);
    }

    // Strzelają, gdy wszyscy już stoją na miejscach. O każdym wystrzale wiedzą wszyscy.
    for (const e of events) {
      if (e.type !== 'shell') continue;
      const { player, from, province, fort, killed } = e;
      const mine = player === me || e.owner === me;
      hud.story(WAR.shelling, describe(e, names), fast);
      if (!fast && Math.random() < 0.4) announcer.say('shelling');
      sound.fire(mine);
      await board.shell(from, province, fort, mine ? 0.9 : 0.6, () => sound.boom(fort, mine));
      const goal = land[province]!;
      goal.fort = false;
      goal.soldiers -= killed;
      reveal(province);
      board.setFort(province, false);
      board.setArmy(province, goal);
      await board.wait(mine ? 0.7 : 0.3);
    }
    board.plan(battles.flatMap((b) => b.parts.map(({ from }) => ({ from, to: b.province, color: colour(b.player) }))));
    charges = battles.map((b) => ({ from: b.parts[0]!.from, to: b.province, text: `${icon('march')}${b.attack}`, color: colour(b.player) }));
    hud.story(WAR.marching, battles.length ? WAR.marchingHow : WAR.peace, fast);
    if (battles.length) sound.charge();
    await board.wait(battles.length ? 2 : 1.4);

    // Przy dużej grupie bitew jest dwa razy tyle, więc cudze lecą szybciej i pokaz trwa tyle samo.
    const pace = Math.min(1, SHOWN / Math.max(1, battles.length));
    let mover = -1;
    for (const b of battles) {
      const { player, owner, won, province } = b;
      if (player !== mover) {
        mover = player;
        hud.rank(past, cast, power, me, mover);
        board.hop(mover);
      }
      hud.story(WAR.turn(names.player(player), placesNow[player]!), describe(b, names), fast);
      const mine = player === me || owner === me;
      const fought = unitsOf(b.met) > 0;
      charges = charges.filter((c) => c.to !== province || c.color !== colour(player));
      board.unplan(province, colour(player));
      reveal(province);
      await board.battle({ player, parts: b.parts, to: province, left: b.left, won, resisted: fought || b.fort }, mine ? 0.55 : 0.42 * pace, () => sound.clash(b.sent.tanks > 0, fought || b.fort, mine));
      sound.verdict(won, b.fort, fought, player === me ? 'taker' : owner === me ? 'loser' : 'other');
      Object.assign(land[province]!, b.left, won ? { owner: player, fort: false } : {});
      const price = worth.land + (b.building === 'factory' ? worth.factory : 0);
      if (won) {
        power[player]! += price + (owner >= 0 && fought ? worth.battle : 0);
        if (owner >= 0) power[owner]! -= price;
      } else if (owner >= 0) power[owner]! += worth.battle;
      hud.rank(past, cast, power, me, mover);
      if (won && owner >= 0 && Math.random() < 0.3) announcer.say('province');
      if (!won) say(owner === me ? me : player, owner === me ? 'held' : 'blocked', mine);
      else if (owner === me) say(me, 'robbed', true);
      else if (owner >= 0 && !mine && Math.random() < 0.5) say(owner, 'robbed', false);
      else say(player, b.fort ? 'breach' : owner >= 0 ? 'steal' : 'take', mine);
      await board.wait(mine ? 0.8 : 0.3 * pace);
    }
    charges = [];

    // Na koniec wychodzi na jaw, kto wykonał swoje tajne zadanie.
    const done = events.filter((e) => e.type === 'task');
    if (done.length) {
      for (const e of done) {
        power[e.player]! += worth.task;
        past.players[e.player]!.money += CAMPAIGN.task.pay;
      }
      hud.rank(past, cast, power, me);
      hud.story(WAR.tasksDone, done.map((e) => describe(e, names)), fast);
      sound.task();
      if (done.some((e) => e.player === me)) say(me, 'paid', true);
      await board.wait(1.4 + 0.7 * Math.min(4, done.length));
    }
    await board.wait(0.3);
    show();
    const [first, second] = ranking(state);
    const leading = first!.player;
    if (state.phase !== 'over' && leading !== led) sound.leads(leading === me);
    // Mówi w czasie losowania następnej minigry, więc zastępuje zwykły komunikat.
    if (state.phase !== 'over' && first!.total === second?.total) announcer.say('tiedLead');
    if (state.phase === 'over') await finish();
    else beforeMinigame();
  }

  /** Wynik bitwy znają wszyscy, więc mgła nad tym miejscem się rozchodzi, aż do następnych rozkazów. */
  function reveal(id: number): void {
    if (seen[id]) return;
    seen = seen.map((was, at) => was || at === id);
    board.veil(seen);
    sound.effect('map_fog', 0.3);
  }

  /** Koniec wydawania rozkazów: sami od razu patrzymy, co z nich wyszło, a w pokoju czekamy na resztę. */
  function giveUpTurn(): void {
    if (!session) return void march();
    sound.effect('map_wait', 0.5, { delay: 1.4 });
    session.orders(myOrders());
    ordering = false;
    hud.hint(null);
    board.highlight(new Map());
    waiting(ONLINE.ordersSent);
    const { round } = state;
    setTimeout(() => session && state.round === round && state.phase === 'orders' && !ordering && announcer.say('waiting'), 7000);
  }

  // Pokój ze znajomymi

  const myLook = (): Look => (setup.general === OWN && mine ? mine : setup.general);
  /** Własny generał, taki jak w przebieralni. W pokoju może dostać inny kolor munduru. */
  let mine: General | null = GENERALS[OWN] ?? null;

  /** Gracz właśnie wpisuje nick. `code` to pokój, do którego idzie, a null to nowy. */
  let naming: { code: string | null } | null = null;

  /** Pyta o nick, zanim ktoś wejdzie do pokoju, a w poczekalni pozwala go zmienić. */
  function askNick(code: string | null, problem = ''): void {
    naming = { code };
    const typed = ui.querySelector<HTMLInputElement>('.scene:not(.gone) .nick input')?.value;
    const seat = session?.room?.guests[session.room.me];
    hud.sweep();
    waitingRoom();
    hud.front.nick(typed ?? seat?.nick ?? (savedNick() || (setup.general === OWN && mine ? mine.name : '')), session ? 'rename' : code ? 'join' : 'create', problem);
    fit();
  }

  /** Pusty szereg, zanim serwer powie, kto w nim stoi. */
  function waitingRoom(): void {
    if (session?.room && !session.room.place) return;
    board.setLine(cast.map((general, i) => ({ general, human: i === me })));
    board.look('room');
  }

  function giveNick(typed: string): void {
    if (!naming) return;
    const nick = checkNick(typed);
    if (!nick) {
      sound.effect('ui_no', 0.6);
      return askNick(naming.code, ONLINE.nick.wrong);
    }
    const { code } = naming;
    naming = null;
    saveNick(nick);
    if (!session) return enterRoom(code);
    session.rename(nick);
    if (session.room) lobby(session.room);
  }

  function enterRoom(code: string | null): void {
    mine = GENERALS[OWN] ?? null;
    session = new Session(myLook(), savedNick(), code);
    hud.sweep();
    waitingRoom();
    hud.front.wait(ONLINE.connecting);
    fit();
    let restore = !code;
    // Kto zakłada pokój, zaczyna od ustawień, a link dostaje zaraz po nich.
    hud.front.settings = !code;
    let heard: RoomInfo | null = null;
    session.onRoom = (room) => {
      if (!away) {
        sound.room(heard, room);
        greet(heard, room);
      }
      heard = room;
      if (room.stage === 'lobby' && room.host === room.me) {
        try {
          if (restore) {
            restore = false;
            const saved = readClient({ t: 'options', options: JSON.parse(localStorage.getItem(LOBBY) ?? 'null') });
            if (saved?.t === 'options') session?.options(saved.options);
          } else localStorage.setItem(LOBBY, JSON.stringify(room.options));
        } catch { /* Pokój działa też bez pamięci przeglądarki. */ }
      }
      tellWatcher(room);
      if (room.stage !== 'lobby') counted(room);
      else if (!naming) lobbySoon(room);
    };
    session.onLost = (lost) => (hud.lost = lost);
    session.onRefused = (why) => leaveRoom(ONLINE.refused[why]);
    session.onDozing = () => hud.front.wait(ONLINE.waking);
    session.onQueued = hurry;
    void follow(session);
  }

  function leaveRoom(problem = ''): void {
    const was = session;
    session = null;
    naming = null;
    lined = { key: '', seats: [] };
    tellWatcher(null);
    was?.close();
    if (away) stopMinigame();
    setGuests([]);
    board.refresh();
    portraits(art);
    board.speed = fast ? 3 : 1;
    hud.lost = false;
    hud.online = false;
    menu(problem);
  }

  /** Numery generałów wszystkich z pokoju. Własni dostają kolejne numery za tymi z gry. */
  function seat(given: readonly Look[], nicks: readonly string[]): number[] {
    const looks = given.map((look, i) => (nicks[i] ? named(look, nicks[i]) : look));
    const own = looks.filter((look): look is General => typeof look !== 'number');
    const first = setGuests(own);
    board.refresh();
    portraits(art);
    return looks.map((look) => (typeof look === 'number' ? look : first + own.indexOf(look)));
  }

  /** Skład, który stoi już w szeregu, i numery jego generałów. */
  let lined: { key: string; seats: readonly number[] } = { key: '', seats: [] };
  /** Gdy naraz wchodzi kilka osób, liczy się tylko ostatni stan pokoju, rysowany raz na klatkę. */
  let coming: RoomInfo | null = null;
  function lobbySoon(room: RoomInfo): void {
    const planned = coming !== null;
    coming = room;
    const draw = () => {
      const latest = coming;
      coming = null;
      if (latest && session?.room?.stage === 'lobby' && !naming) lobby(latest);
    };
    if (document.hidden) draw();
    else if (!planned) requestAnimationFrame(draw);
  }

  function lobby(room: RoomInfo): void {
    if (away) return;
    ordering = false;
    if (room.place) {
      hud.sweep();
      waitingRoom();
      hud.front.wait(ONLINE.full, ONLINE.queue(room.place));
      return fit();
    }
    const looks = room.guests.map((g) => g.look);
    const size = sizeOf(room.options, looks.length);
    me = room.me;
    sound.mood('music_lobby', 'amb_room');
    // Rysowanie generałów i mapy trwa, więc dzieje się tylko wtedy, gdy ktoś przyszedł, wyszedł albo się zmienił.
    const now = JSON.stringify([looks, room.guests.map((g) => g.nick), size]);
    if (now !== lined.key) {
      const seats = seat(looks, room.guests.map((g) => g.nick));
      // Na mapie za szeregiem stoją już ci, którzy przyszli.
      cast = [...seats, ...freeGenerals(looks)].slice(0, Math.max(size, CAMPAIGN.minPlayers));
      state = createCampaign(cast.length, 1, undefined, room.options);
      show();
      lined = { key: now, seats };
    }
    const { seats } = lined;
    hud.sweep();
    hud.front.room(room, seats, setup.general, mine !== null, linkTo(room.code));
    const reactions = session!.reactions;
    board.setLine(cast.slice(0, size).map((general, i) => ({ general, human: i < room.guests.length })), reactions);
    reactionBar(ui.querySelector<HTMLElement>('.scene.is-room:not(.gone)')!, reactions, me, !room.reactions);
    board.look('room');
    fit();
  }

  /** Podpis na samym dole ekranu, na mapie i w minigrach: czyimi oczami patrzę i który jestem w kolejce. */
  const note = Object.assign(document.createElement('p'), { className: 'watch-note' });
  note.setAttribute('role', 'status');
  function tellWatcher(room: RoomInfo | null): void {
    const was = note.isConnected;
    if (!room?.place || room.stage === 'lobby') note.remove();
    else {
      note.textContent = ONLINE.watching(names.player(me), room.place);
      if (!was) document.body.append(note);
    }
  }

  /** Skład z początku wojny. Gdy za bota albo za kogoś, kto wyszedł, wejdzie ktoś nowy, zmienia się tylko nick. */
  let given: { looks: readonly Look[]; nicks: readonly string[] } = { looks: [], nicks: [] };
  function rename(room: RoomInfo | null): void {
    const nicks = given.nicks.map((nick, id) => room?.guests[id]?.nick ?? nick);
    if (nicks.every((nick, id) => nick === given.nicks[id])) return;
    given = { looks: given.looks, nicks };
    cast = seat(given.looks, nicks);
    show();
    hud.rank(state, cast, powers(state), me);
  }

  /** Co Halinka mówi o tych, którzy przychodzą, wychodzą i każą na siebie czekać. */
  function greet(was: RoomInfo | null, now: RoomInfo): void {
    if (!was) return;
    const idle = (room: RoomInfo) => room.guests.filter((g) => g.here && !g.ready).length;
    const back = now.guests.some((g, i) => g.here && was.guests[i]?.here === false);
    if (now.guests.length > was.guests.length) announcer.say('roomJoin');
    else if (now.guests.length < was.guests.length) announcer.say('roomLeft');
    else if (back) announcer.say('roomBack');
    else if (was.stage === 'lobby' && now.stage !== 'lobby' && sizeOf(now.options, now.guests.length) > now.guests.length) announcer.say('reserve');
    else if (now.stage === was.stage && now.stage !== 'lobby' && now.guests.length > 2 && idle(was) > 1 && idle(now) === 1 && now.guests[now.me]?.ready) announcer.say('roomWait');
  }

  /** Kto już kliknął „Gotowe”. */
  function counted(room: RoomInfo): void {
    hud.count(room.guests.map((g) => (g.here ? g.ready : null)));
  }

  function waiting(title: string): void {
    hud.waiting(title, 0, 0);
    if (session?.room) counted(session.room);
    fit();
  }

  function copyLink(): void {
    const input = ui.querySelector<HTMLInputElement>('.scene:not(.gone) .link input')!;
    const done = () => (ui.querySelector('.scene:not(.gone) button[data-act=copy]')!.textContent = ONLINE.copied);
    input.select();
    // Schowek działa tylko na bezpiecznych stronach. Gdzie indziej zostaje zaznaczony link.
    navigator.clipboard?.writeText(input.value).then(done, () => {});
  }

  /** Przyszedł następny krok, zanim skończyliśmy pokazywać poprzedni. */
  function hurry(step: Step): void {
    board.speed = 8;
    if (away && step.t !== 'result' && !(step.t === 'campaign' && step.match?.seed === playing)) stopMinigame();
  }
  /** Ziarno ostatniego meczu, w który weszliśmy. */
  let playing = -1;

  /** Prowadzi kampanię krok po kroku tak, jak każe serwer. */
  async function follow(room: Session): Promise<void> {
    for (;;) {
      const step = await room.next();
      if (!step || session !== room) return;
      if (!room.behind) board.speed = fast ? 3 : 1;
      if (step.t !== 'campaign') rename(room.room);
      if (step.t === 'campaign') {
        naming = null;
        given = step;
        lined = { key: '', seats: [] };
        cast = seat(step.looks, step.nicks);
        me = step.me;
        state = step.state;
        ordering = false;
        tellWatcher(room.room);
        hud.online = true;
        show();
        hud.close();
        board.look('map');
        hud.rank(state, cast, powers(state), me);
        refresh();
        // Po zerwaniu połączenia ten sam mecz przychodzi drugi raz, a my w nim cały czas jesteśmy.
        if (step.match) step.match.seed !== playing && (await playOnline(room, step.match));
        else if (step.stage === 'draw') beforeMinigame();
        else if (step.stage === 'orders') takeOrders(step.seconds);
        else if (step.stage === 'result') room.ready();
        else if (step.stage === 'over') await finish(false);
      } else if (step.t === 'load') {
        closeShops(step.buys, step.bets);
        await playOnline(room, step.match);
      }
      else if (step.t === 'result') {
        caption(step.places);
        applyResult(state, step);
        hud.rank(state, cast, powers(state), me);
        waiting(ONLINE.waiting);
        if (room.room?.stage === 'result' && !room.room.guests[me]?.ready) room.ready();
      } else if (step.t === 'orders') takeOrders(step.seconds);
      else await march(step.orders);
    }
  }

  async function playOnline(room: Session, match: Match): Promise<void> {
    const live = room.live;
    if (live?.match.seed !== match.seed) return;
    playing = match.seed;
    const online: Party['online'] = {
      social: {
        reactions: room.reactions,
        localOnly: room.room?.reactions !== true || room.watching,
        watching: room.watching,
        ready() {
          if (room.room?.stage !== 'result') return false;
          room.ready();
          return true;
        },
      },
      readiness() {
        const here = room.room?.guests.filter(g => g.here);
        return room.room?.stage === 'result' && here ? ONLINE.waitFor(here.filter(g => g.ready).length, here.length) : '';
      },
      open(rules) {
        const round = live.open(rules);
        room.ready();
        return round;
      },
    };
    try {
      await visit(match.minigame, { cast, seed: match.seed, difficulty: 'normal', kits: state.kits, twist: state.twist, ...(state.settings.arcade ? {} : { pay }), online }, news());
    } catch (error) {
      console.error(error);
      room.ready();
    }
    if (session === room) waiting(ONLINE.stillPlaying);
  }


  /** Apel z medalami, na którym zostaje się aż do następnej wojny. Kto wraca do pokoju po wojnie, widzi od razu ostatni obraz. */
  async function finish(parade = true): Promise<void> {
    const war = state;
    wars++;
    hud.clear();
    const shown: War = { state, cast, me: session?.watching ? -1 : me, photos: hud.photos, room: session?.room ?? null };
    // Same minigry nie mają medali, więc sam finał oglądają wszyscy.
    if (parade || state.settings.arcade) {
      sound.parade();announcer.say('ceremony');
      const done = await ceremony.play(shown, board.speed, {
        onDrum: (seconds) => sound.roll(seconds / board.speed),
        onLayer: () => sound.effect('podium_thud', 0.7),
        onChain: () => sound.chain(),
        onMedal: (gold) => sound.medal(gold),
        onDark: () => sound.dark(),
        onTank: () => {sound.tank();announcer.say('ceremonyTank')},
        onSalute: () => sound.salute(),
        onWinner: (won) => {
          sound.victory();
          quietUntil = 0;
          say(won, 'win', true);
        },
      });
      if (!done || state !== war) return;
    } else ceremony.show(shown);
    const table = ranking(state);
    quietUntil = 0;
    say(table[table.length - 1]!.player, 'last', true);
    setTimeout(() => state === war && announcer.say('end'), 5000);
  }

  // Przeglądarka pozwala grać dopiero po kliknięciu, a skład generałów zmienia się z każdą kampanią.
  addEventListener('pointerdown', () => !away && sound.unlock(cast));
  hud.onReel = (last) => {
    sound.reel(last);
    if (last) sound.card(MINIGAMES[state.minigame]!.key);
  };
  hud.onStamp = () => sound.stamp();
  // Ten, kto wpisuje nick, słyszy maszynę do pisania.
  ui.addEventListener('input', (e) => e.target instanceof HTMLInputElement && e.target.type === 'text' && sound.effect('ui_type', 0.5));

  hud.onAct = (act, value) => {
    if (!away) sound.click(act);
    if (act === 'nick') return giveNick(value);
    if (act === 'rename') return askNick(null);
    if (act === 'exit') return leaveRoom();
    if (act === 'unname') {
      naming = null;
      return session?.room ? lobby(session.room) : menu();
    }
    if (act === 'terms' || act === 'rules') return hud.front.unfold(act);
    if (act === 'copy') return copyLink();
    if(session&&act==='present'){sound.effect('ready_stamp',.7);return session.present()}
    if (session?.room?.stage === 'lobby') {
      const o = session.room.options;
      const n = Number(value);
      if (act === 'pool') {
        const excluded = o.excluded.includes(n) ? o.excluded.filter((id) => id !== n) : [...o.excluded, n];
        return session.options({ ...o, excluded });
      }
      if (['players', 'level', 'orders', 'shopping', 'rounds'].includes(act)) return session.options({ ...o, [act]: n });
      if (['bots', 'arcade', 'shops', 'soup', 'strange', 'bets'].includes(act)) return session.options({ ...o, [act]: Boolean(n) });
    }
    if (session && act === 'start') return session.start();
    if (session && act === 'lobby') return session.lobby();
    if (session && act === 'seen') {
      session.ready();
      return waiting(ONLINE.waiting);
    }
    if (act === 'other') {
      // Goście z pokoju też są na liście generałów, ale wybiera się tylko z tych z gry i własnego.
      const count = OWN + (mine ? 1 : 0);
      setup.general = (setup.general + Number(value) + count) % count;
      saveSetup();
      sound.effect('stand_turn',.7);
      if (session) return session.wear(myLook());
      newCampaign(state.map);
      return go(page);
    }
    if (act === 'players' || act === 'level') {
      setup[act] = Number(value);
      saveSetup();
      if (act === 'players') newCampaign(state.map);
      return go(page);
    }
    if (act === 'start') {
      if (state.phase === 'over') newCampaign();
      sound.effect('jingle_war', 0.7, { wet: 0.15 });
      hud.close();
      board.look('map');
      beforeMinigame();
    }
    if (act === 'menu') {
      if (state.phase === 'over' && ceremony.open) sound.effect('jingle_night', 0.6, { wet: 0.15 });
      if (codeInLink(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      naming = null;
      if (state.phase === 'over' || ordering) menu();
      else go('menu');
    }
    if (act === 'evening' || act === 'apel') {
      if (act === 'evening') {
        sound.evening(state.players.length);
        const war = state;
        setTimeout(() => state === war && !away && announcer.say('evening'), 2200);
      }
      ceremony.tell(act === 'evening');
    }
    if (act === 'war' || act === 'photos') go(act);
    if (act === 'look') go('game', '', Number(value));
    if (act === 'mute') {
      sound.muted = !sound.muted;
      ui.querySelector('button[data-act=mute]')!.textContent = sound.muted ? COMMON.soundOff : COMMON.soundOn;
    }
    if (away) return;
    if (act === 'dress') void dressUp();
    if (act === 'online') {
      sound.effect('phone_pick', 0.7);
      // Kto już kiedyś podał nick, od razu ustawia pokój. Zmieni go w poczekalni.
      savedNick() ? enterRoom(null) : askNick(null);
    }
    if (act === 'practice') void practice(Number(value));
    if (act === 'buy' || act === 'victim') {
      // Drugie kliknięcie w to samo odkłada rzecz na półkę.
      const again = choice.buy?.what === value || choice.asking === 'soup';
      choice.asking = act === 'buy' && value === 'soup' && !again ? 'soup' : '';
      if (act === 'victim') choice.buy = { what: 'soup', player: Number(value) };
      else choice.buy = again || choice.asking ? null : { what: 'gear' };
      // Na zakład idzie to, co zostanie po zakupach.
      if (choice.buy && state.players[me]!.money - CAMPAIGN.prices[choice.buy.what] < CAMPAIGN.bet.price) bet(-1);
      session?.buy(choice.buy);
      if (choice.buy) sound.pay();
      else sound.tap();
      return hud.shelf(state, cast, me, choice);
    }
    if (act === 'bet' || act === 'loser') {
      // Pierwsze kliknięcie pyta o nazwisko, a następne w kwit wycofuje zakład.
      const ask = act === 'bet' && choice.bet < 0 && !choice.asking;
      if (!ask) bet(act === 'loser' ? Number(value) : -1);
      choice.asking = ask ? 'bet' : '';
      if (choice.bet >= 0) sound.pay();
      else sound.tap();
      return hud.shelf(state, cast, me, choice);
    }
    if(act==='exact')sound.effect('card_turn',.7);
    if (act === 'exact') return hud.front.open ? hud.front.turn() : hud.turn();
    if (act === 'draw' && state.phase === 'minigame') {
      closeShops();
      drawResult();
    }
    if (act === 'play' && state.phase === 'minigame') void playRound();
    if (act === 'faster') {
      fast = !fast;
      ceremony.speed = board.speed = fast ? 3 : 1;
      // Jeden przycisk jest na mapie, a drugi na apelu.
      ui.querySelectorAll('button[data-act=faster]').forEach((button) => button.setAttribute('aria-pressed', String(fast)));
    }
    if (!ordering || !planner) return;
    const unit = value as Unit;
    if (act === 'ready') return giveUpTurn();
    if (act === 'table') return zoom();
    const before = planner.orders.length;
    if (act === 'build') planner.build(value as Building | 'fort');
    if (act === 'recruit') planner.recruit(unit);
    if (act === 'move') planner.move();
    if (act === 'aim') planner.aim();
    if (act === 'country') planner.look(Number(value));
    if (act === 'less') planner.step(unit, -1);
    if (act === 'more') planner.step(unit, 1);
    if (act === 'confirm') planner.confirm();
    if (act === 'cancel') planner.cancel();
    if (act === 'drop') planner.drop(Number(value));
    if (planner.orders.length > before) carry(planner.orders.at(-1)!);
    if (planner.orders.length !== before) session?.plan(planner.orders);
    refresh();
    // Okienko i kartki rysują się od nowa, więc klawiatura wraca na ten sam przycisk.
    ui.querySelector<HTMLElement>(`.table button[data-act="${act}"][value="${value}"]:not(:disabled)`)?.focus({ preventScroll: true });
  };

  /** Generał wykonuje rozkaz własną ręką: pcha figurki kijem, a to, co zbudował, wyrasta spod stołu. */
  function carry(order: Order): void {
    sound.order(order);
    const { land } = planner!.draft;
    if (order.act === 'march') void board.push(me, order, order.from, order.to);
    else if (order.act === 'spy') void board.send(state.players[me]!.capital, state.players[order.player]!.capital);
    else if (order.act === 'shell') board.tap(order.at);
    else {
      board.tap(order.at);
      void board.raise([{ id: order.at, land: land[order.at]! }], 0.45);
    }
  }

  function click(id: number): void {
    if (!ordering || !planner?.click(id)) return;
    sound.effect(planner.selected >= 0 ? 'map_pick' : 'ui_tap', 0.6);
    refresh();
  }

  /** Czyja to prowincja, kto jej pilnuje i co na niej stoi. */
  function hint(): void {
    canvas.classList.toggle('hot', ordering && hover >= 0);
    // O wybranej prowincji mówi już okienko.
    if (hover < 0 || hover === shown()) return hud.hint(null);
    const land = view[hover]!;
    const capital = isCapital(state, hover);
    const parts = [land.owner < 0 ? 'Niczyja' : land.owner === me ? 'Twoja' : `Ma ją ${names.player(land.owner)}`];
    if (capital) parts.push('Stolica, nie do zabrania');
    if (!seen[hover]) return hud.hint(board.project(hover, 1.7), names.place(hover), `${parts.join('. ')}. ${WAR.fog}`);
    if (unitsOf(land)) parts.push(armyText(land));
    if (!capital) parts.push(`Obrona ${defenceOf(land)}`);
    if (land.building) parts.push(BUILDINGS[land.building].name);
    if (land.fort) parts.push(BUILDINGS.fort.name);
    if (state.shops.includes(hover)) parts.push(SHOP.shop(SHOP_NAMES[state.shops.indexOf(hover)]!));
    hud.hint(board.project(hover, 1.7), names.place(hover), `${parts.join('. ')}.`);
  }

  /** Co robi kliknięcie w rzecz ze stołu w menu. To samo mówi przywieszka obok. */
  const WAYS = { hero: 'dress', phone: 'online', photos: 'photos', map: 'war' } as const;
  function touched(x: number, y: number): string | null {
    const thing = hud.front.open ? board.thing(x, y) : null;
    return thing && (thing !== 'phone' || SERVER) ? WAYS[thing] : null;
  }

  const aimed = (e: MouseEvent): number => board.pick(e.clientX, e.clientY, ordering ? planner?.targets() : []);
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (hud.front.open) {
      const act = touched(e.clientX, e.clientY);
      hover = -1;
      canvas.classList.toggle('hot', act !== null);
      ui.querySelectorAll<HTMLElement>('[data-sign]').forEach((sign) => sign.classList.toggle('hot', sign.dataset.sign === act));
      return;
    }
    hover = state.phase === 'over' ? -1 : aimed(e);
  });
  canvas.addEventListener('pointerleave', () => (hover = -1));
  canvas.addEventListener('click', (e) => {
    if (hud.front.open) {
      const act = touched(e.clientX, e.clientY);
      if (act) hud.onAct(act, '');
      return;
    }
    hover = aimed(e);
    click(hover);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !away) ui.querySelector<HTMLElement>('.scene:not(.gone) .back, .apel.done .back')?.click();
    if (!ordering || away || !planner) return;
    if (e.key === 'Escape') hud.onAct(planner.desk.kind === 'none' && planner.orders.length ? 'drop' : 'cancel', String(planner.orders.length - 1));
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) hud.onAct('confirm', '');
    if (e.code === 'KeyQ' && !e.repeat) zoom();
  });

  // Kółko do siebie odsuwa kamerę, a od siebie przybliża.
  canvas.addEventListener('wheel', (e) => zoom(e.deltaY > 0), { passive: true });

  function fit(): void {
    const { top, bottom, left } = hud.fit(innerWidth, innerHeight);
    board.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2), top, bottom, left);
    still = 0;
    ceremony.resize(hud.scale);
    if (hud.front.open) hud.hang((hook) => ('sign' in hook ? board.anchor(...SIGNS[hook.sign]!) : board.seat(hook.seat, hook.of, hook.up)));
    pin();
  }
  addEventListener('resize', () => !away && fit());

  let last = 0;
  let awake = false;
  /** Ile klatek narysowaliśmy pod kartą minigry. Potem mapa pod nią stoi, żeby nie liczyć rozmycia w kółko. */
  let still = 0;
  function wake(): void {
    fit();
    if (awake) return;
    awake = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    if (away) {
      awake = false;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    ending.watch(ordering ? { left: secondsLeft * 60, whole: turnSeconds * 60 } : null);
    if (ordering) {
      secondsLeft -= dt;
      hud.clock(secondsLeft);
      if (secondsLeft <= 0) giveUpTurn();
      peek(dt);
      hint();
      board.point(hover >= 0 ? hover : planner && planner.selected >= 0 ? planner.selected : state.players[me]!.capital);
      // Okienko jedzie razem z kamerą.
      if (board.gliding) pin();
    }
    if (session?.shopUntil) {
      const clock = ui.querySelector('.shop-clock');
      const left = Math.max(0, Math.ceil((session.shopUntil - now) / 1000));
      if (clock && clock.textContent !== left + ' s') clock.textContent = left + ' s';
    }
    still = hud.covered ? still + 1 : 0;
    if (still < 4 && !ceremony.open) {
      board.update(dt);
      marks();
    }
    requestAnimationFrame(frame);
  }

  /** Liczby nad mapą: wojsko na każdej prowincji i siła ataków na strzałkach. */
  function marks(): void {
    if (state.settings.arcade || state.phase === 'over' || (hud.front.open && page !== 'war')) return hud.marks([]);
    const list: Mark[] = view.flatMap((land, id) => (seen[id] && unitsOf(land) ? [{ ...board.project(id, 1.05, 2), html: armyMark(land), kind: 'army' as const, color: land.owner < 0 ? '#6f6147' : colour(land.owner) }] : []));
    for (const { from, to, text, color } of charges) list.push({ ...board.middle(from, to), html: text, kind: 'attack', color });
    if (ordering && planner) for (const m of planner.draft.marches) list.push({ ...board.middle(m.from, m.to), html: armyMark(m), kind: 'attack', color: '#ffbf3a' });
    if (ordering && planner) {
      for (const o of planner.orders) if (o.act === 'shell') list.push({ ...board.middle(o.from, o.at, true), html: icon('shell'), kind: 'attack', color: '#ffbf3a' });
      for (const o of peeked) {
        const color = colour(state.players[me]!.spy?.on ?? me);
        if (o.act === 'march') list.push({ ...board.middle(o.from, o.to), html: `${icon('march')}?`, kind: 'attack', color });
        if (o.act === 'shell') list.push({ ...board.middle(o.from, o.at, true), html: icon('shell'), kind: 'attack', color });
      }
    }
    hud.marks(list);
  }

  // Do zrzutów ekranu: stan wojny, który skrypt może podmienić przed rozkazami.
  if (import.meta.env.DEV) Object.assign(window, { war: { get state() { return state; }, get me() { return me; }, again: () => takeOrders(60), end: (next: CampaignState) => { state = next; cast = next.players.map((p) => p.id); void finish(false); } } });

  menu();
  wake();
  const invited = codeInLink(location.hash);
  // Po odświeżeniu strony wraca się od razu na swoje miejsce.
  if (invited && SERVER) wasIn(invited) ? enterRoom(invited) : askNick(invited);
  addEventListener('hashchange', () => {
    const code = codeInLink(location.hash);
    if (code && SERVER && code !== session?.room?.code) location.reload();
  });
}

export function openCampaign(stage: HTMLElement, playMinigame: PlayMinigame, stopMinigame: StopMinigame, dress: Dress): void {
  stage.innerHTML = `<style>${css}</style><canvas id="board"></canvas><div id="ui"></div>`;
  const ui = stage.querySelector<HTMLElement>('#ui')!;
  try {
    start(stage.querySelector('canvas')!, ui, playMinigame, stopMinigame, dress);
  } catch (error) {
    console.error(error);
    ui.innerHTML = `<p class="broken">${TEXTS.broken}</p>`;
  }
}
