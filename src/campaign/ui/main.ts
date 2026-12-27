import type { Difficulty } from '../../data/bots.ts';
import { recorded } from '../../data/clips.ts';
import { GENERALS, OWN, rivals, setGuests, voiceOf, type General } from '../../data/generals.ts';
import type { Party } from '../../game/minigame.ts';
import { freeGenerals, named } from '../../net/looks.ts';
import { readClient, checkNick, type Look, type Match } from '../../net/messages.ts';
import { savedNick, saveNick } from '../../online/nick.ts';
import { codeInLink, linkTo, SERVER, Session, wasIn, type RoomInfo, type Step } from '../../online/session.ts';
import { Art, portraits } from '../../ui/figure.ts';
import { ITEMS } from '../data/items.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { GEAR, SHOP_NAMES } from '../data/shop.ts';
import { attacksText, describe, generalName, ONLINE, placeName, SHOP, TEXTS } from '../data/texts.ts';
import { MAP_LINES, type MapMoment } from '../data/voices.ts';
import { botBuy, botOrders, createCampaignBot, remember, type CampaignBot } from '../sim/bots.ts';
import { applyResult, canUse, createCampaign, isCapital, medals, plannedLand, provincesOf, ranking, resolve, shop, sizes, targets } from '../sim/campaign.ts';
import { oddsOf, randomResult } from '../sim/minigame.ts';
import type { Buy, CampaignEvent, CampaignState, Item, ItemUse, MinigameResult, Orders } from '../sim/types.ts';
import { Board, type Arrow, type Glow } from './board.ts';
import { Ceremony } from './ceremony.ts';
import { Hud, type Setup } from './hud.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { Announcer } from '../../ui/announcer.ts';
import { MapSound } from './sound.ts';
import css from './style.css?inline';

const LOBBY = 'generaly:pokoj:1';
const SAVED = 'mapa-prowincji:1';
const LEVELS: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/** Jeden ruch człowieka, żeby „Cofnij” cofało dokładnie to, co było kliknięte. */
type Move = { attacks: number[] } | { slot: number; use: ItemUse };

/** Rozgrywa minigrę o tym numerze. Null, gdy człowiek się poddał. `back` to napis na zasłonie przy powrocie, a `news` to zakupy, które widać na niej na początku. */
type PlayMinigame = (minigame: number, party: Party, back: string, news: readonly string[]) => Promise<MinigameResult | null>;
/** Zamyka trwającą minigrę, gdy reszta pokoju poszła dalej. */
type StopMinigame = () => void;
/** Otwiera przebieralnię. Prawda, gdy gracz zapisał swojego generała. */
type Dress = () => Promise<boolean>;

function load(): Setup {
  const fallback: Setup = { general: 1, players: 8, level: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Partial<Setup>;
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
  const hud = new Hud(ui, portraits(art));
  const ceremony = new Ceremony(ui);
  const sound = new MapSound();
  const announcer = new Announcer((line) => sound.announce(line));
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
  let moves: Move[] = [];
  /** Przedmiot, który czeka na wskazanie miejsca. */
  let holding = -1;
  let choosing = false;
  /** Zakup przed minigrą i to, czy grochówka czeka jeszcze na ofiarę. */
  let buying: Buy | null = null;
  let asking = false;
  let secondsLeft = 0;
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
    bots = state.players.map((p) => createCampaignBot(seed + p.id * 7919));
    board.show(state, cast);
  }

  function saveSetup(): void {
    try {
      localStorage.setItem(SAVED, JSON.stringify(setup));
    } catch {
      // Bez pamięci przeglądarki wybór po prostu nie przetrwa odświeżenia.
    }
  }

  function menu(problem = '', map?: number): void {
    ceremony.stop();
    ordering = false;
    naming = null;
    newCampaign(map);
    hud.menu(setup, sound.muted, Boolean(SERVER), problem);
    refresh();
    fit();
  }

  function beforeMinigame(): void {
    hud.close();
    hud.bar(state, cast, sizes(state), me);
    const choice = state.events.find((e) => e.type === 'choice');
    announcer.say('draw');
    buying = null;
    asking = false;
    void hud.draw(state, choice ? names.player(choice.player) : null, board.calm, Boolean(session)).then(() => {
      if (session) {
        counted(session.room!);
        if (state.round > 1 && state.shops.length) session.shopping();
      }
      hud.shelf(state, cast, me, buying, asking);
      sound.open();
      fit();
    });
    fit();
  }

  /** Zamyka sklepy i wpuszcza do minigry z tym, co kto kupił. */
  function closeShops(buys: readonly (Buy | null)[] = bots.map((bot, id) => (id === me ? buying : botBuy(bot, state, id)))): void {
    shop(state, buys);
    hud.bar(state, cast, sizes(state), me);
  }

  /** Zakupy, o których powinni wiedzieć wszyscy: kto ma sprzęt i kto zjadł grochówkę. */
  function news(): string[] {
    const list = (has: (id: number) => boolean) => state.players.flatMap(({ id }) => (has(id) ? [id === me ? `${names.player(id)} (${ONLINE.you})` : names.player(id)] : [])).join(', ');
    const gear = list((id) => state.kits[id]?.gear ?? false);
    const soup = list((id) => Boolean(state.kits[id]?.soup));
    return [...(gear ? [`${GEAR[MINIGAMES[state.minigame]!.key].name}: ${gear}`] : []), ...(soup ? [SHOP.eats(soup)] : [])];
  }

  const party = (): Party => ({ cast, seed: Math.floor(Math.random() * 2 ** 31), difficulty: LEVELS[setup.level]! });

  /** Oddaje ekran minigrze i czeka na wynik. */
  async function visit(minigame: number, back: string, given: Party = party(), told: readonly string[] = []): Promise<MinigameResult | null> {
    away = true;
    try {
      return await playMinigame(minigame, given, back, told);
    } finally {
      away = false;
      sound.settle();
      wake();
    }
  }

  async function playRound(): Promise<void> {
    const campaign = state;
    closeShops();
    let result: MinigameResult | null;
    try {
      result = await visit(state.minigame, TEXTS.backToMap, { ...party(), kits: state.kits }, news());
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
      await visit(minigame, TEXTS.backToMenu);
    } catch (error) {
      console.error(error);
    }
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
      else menu();
      wake();
      ui.querySelector<HTMLElement>('button[data-act=dress]')?.focus({ preventScroll: true });
    }
  }

  function drawResult(): void {
    giveOrders(randomResult(luck, state.players.map((p) => oddsOf(state.kits[p.id]))));
  }

  function giveOrders(result: MinigameResult): void {
    applyResult(state, result);
    takeOrders(state.round === 1 ? CAMPAIGN.firstOrderSeconds : CAMPAIGN.orderSeconds);
  }

  function takeOrders(seconds: number): void {
    moves = [];
    holding = -1;
    choosing = false;
    ordering = true;
    secondsLeft = seconds;
    hud.bar(state, cast, sizes(state), me);
    refresh();
    fit();
  }

  const myOrders = (): Orders => ({
    attacks: moves.flatMap((m) => ('attacks' in m ? m.attacks : [])),
    items: moves.flatMap((m) => ('use' in m ? [m.use] : [])),
  });

  /** Co się stanie po kliknięciu w tę prowincję. Null, gdy nic. */
  function moveFor(id: number): Move | null {
    if (!ordering || choosing || id < 0) return null;
    const orders = myOrders();
    const item = state.players[me]!.items[holding];
    if (item && item !== 'choice') {
      const use: ItemUse = { item, province: id };
      const busy = orders.items.some((u) => u.item !== 'choice' && u.province === id) || (item === 'drop' && orders.attacks.includes(id));
      return !busy && canUse(state, me, use) ? { slot: holding, use } : null;
    }
    if (!targets(state, me, orders).includes(id)) return null;
    const left = state.attacks[me]! - orders.attacks.length;
    // Płot zwykle chce się od razu zniszczyć i zająć prowincję, więc jedno kliknięcie wydaje oba ataki.
    const planned = orders.attacks.includes(id) || orders.items.some((u) => u.item === 'drop' && u.province === id);
    return { attacks: state.fence[id] && !planned && left > 1 ? [id, id] : [id] };
  }

  function refresh(): void {
    const glow = new Map<number, Glow>();
    const arrows: Arrow[] = [];
    provincesOf(state).forEach((_, id) => board.setMarker(id, null));
    if (ordering) {
      const orders = myOrders();
      provincesOf(state).forEach((_, id) => moveFor(id) && glow.set(id, 'open'));
      for (const id of orders.attacks) glow.set(id, 'chosen');
      const taken = new Set<number>();
      for (const use of orders.items) {
        if (use.item === 'choice') continue;
        glow.set(use.province, 'chosen');
        if (use.item === 'drop') taken.add(use.province);
        else board.setMarker(use.province, use.item);
      }
      for (const id of new Set(orders.attacks)) {
        const distance = (from: number) => {
          const a = board.spot(from);
          const b = board.spot(id);
          return Math.hypot(a.x - b.x, a.z - b.z);
        };
        const from = provincesOf(state)[id]!.next.filter((n) => state.owner[n] === me || taken.has(n)).sort((a, b) => distance(a) - distance(b))[0];
        if (from !== undefined) arrows.push({ from, to: id });
        taken.add(id);
      }
      panel(orders);
    }
    board.highlight(glow);
    board.plan(arrows);
  }

  function panel(orders: Orders): void {
    const items = state.players[me]!.items;
    const total = state.attacks[me]!;
    const left = total - orders.attacks.length;
    const held: Item | undefined = items[holding];
    let hint = left ? 'Klikaj uniesione prowincje, żeby je zająć.' : 'Wszystko wydane. Wyślij rozkazy.';
    if (held) hint = held === 'drop' ? 'Desant: wskaż dowolną uniesioną prowincję.' : `${ITEMS[held].name}: wskaż swoją prowincję.`;
    if (held && ![...provincesOf(state).keys()].some((id) => moveFor(id))) hint = `${ITEMS[held].name}: nie masz jeszcze gdzie jej położyć. Stolicy nie trzeba bronić.`;
    hud.orders({
      available: state.bag,
      place: state.places[me]!,
      left,
      total,
      items: items.map((item, slot) => ({ item, used: (item === 'choice' && state.round === state.settings.rounds) || moves.some((m) => 'slot' in m && m.slot === slot), active: slot === holding })),
      hint,
      canUndo: moves.length > 0,
      choosing,
    });
    hud.clock(secondsLeft);
  }

  /** Kwestia generała. Człowiek i jego sprawy mają pierwszeństwo, reszta odzywa się czasem. */
  function say(player: number, moment: MapMoment, important: boolean): void {
    const now = performance.now();
    if (fast || now < quietUntil || (!important && Math.random() > 0.45)) return;
    const general = GENERALS[cast[player]!]!;
    // Mówi tylko to, co ma nagrane. Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    const fresh = recorded(voiceOf(general), MAP_LINES[moment]).filter((line) => !said.includes(line));
    if (!fresh.length) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    said.push(line);
    if (said.length > 12) said.shift();
    sound.say(line, cast[player]!, 0.8, 0, true);
    quietUntil = now + 5000;
  }

  /** `given` to rozkazy wszystkich z serwera. Bez nich za rywali myślą tutejsze boty. */
  async function march(given?: readonly Orders[]): Promise<void> {
    const orders = given ?? bots.map((bot, id) => (id === me ? myOrders() : botOrders(bot, state, id)));
    const placesNow = [...state.places];
    ordering = false;
    holding = -1;
    hover = -1;
    hud.hint(null);
    const land = sizes(state);
    const before = [...state.fence];
    const items = state.players.map((p) => [...p.items]);
    resolve(state, orders);
    if (!given) bots.forEach((bot, id) => remember(bot, state, id));
    refresh();
    // Własne tarcze i pułapki widać przez cały pokaz, cudze dopiero, gdy ktoś w nie wejdzie.
    for (const use of orders[me]!.items) if (use.item === 'shield' || use.item === 'trap') board.setMarker(use.province, use.item);
    // Pokaz biegnie za stanem, więc pasek przez chwilę pamięta przedmioty sprzed rundy.
    const past = { ...state, round: state.history.length, phase: 'minigame' as const, players: state.players.map((p) => ({ ...p, items: items[p.id]! })) };
    const step = 0.5;
    let mover = -1;
    const tell = (e: CampaignEvent) => hud.story(mover < 0 ? 'Koniec rundy' : `Rusza ${names.player(mover)}, miejsce ${placesNow[mover]}`, describe(e, names), fast);

    for (const e of state.events) {
      if (e.type !== 'take' && e.type !== 'breach' && e.type !== 'blocked' && e.type !== 'trapped' && e.type !== 'cutoff') continue;
      if (e.player !== mover) {
        mover = e.player;
        hud.bar(past, cast, land, me, mover);
        board.hop(mover);
      }
      tell(e);
      const mine = e.player === me;
      sound.onEvent(e.type, mine || ('from' in e && e.from === me));
      if (e.type === 'take') {
        await board.take(e.player, e.province, step);
        land[e.player]!++;
        if (e.from >= 0) land[e.from]!--;
        hud.bar(past, cast, land, me, mover);
        if (e.from >= 0 && Math.random() < 0.3) announcer.say('province');
        if (e.from === me) say(me, 'robbed', true);
        else if (e.from >= 0 && !mine && Math.random() < 0.5) say(e.from, 'robbed', false);
        else say(e.player, e.from >= 0 ? 'steal' : 'take', mine);
      } else if (e.type === 'breach') {
        await board.breach(e.player, e.province, step);
        say(e.player, 'breach', mine || e.owner === me);
      } else if (e.type === 'blocked') {
        await board.blocked(e.player, e.province, step);
        say(e.player, 'blocked', mine || e.owner === me);
      } else if (e.type === 'trapped') {
        await board.trapped(e.player, e.province, step);
        say(e.owner === me ? me : e.player, e.owner === me ? 'trapper' : 'trapped', true);
      } else {
        say(e.player, 'cutoff', mine);
        await board.wait(0.6);
      }
      await board.wait(mine || ('from' in e && e.from === me) ? 0.5 : 0.18);
    }

    mover = -1;
    provincesOf(state).forEach((_, id) => board.setMarker(id, null));
    hud.bar(past, cast, land, me);
    await board.growFences(provincesOf(state).map((p) => p.id).filter((id) => state.fence[id] && !before[id]), 0.4);
    const opened = state.events.filter((e) => e.type === 'item');
    if (opened.length) {
      const first = opened.find((e) => e.player === me) ?? opened[0]!;
      tell(first);
      sound.onEvent('item', true);
      say(first.player, 'item', true);
      await Promise.all(opened.map((e) => board.openCrate(e.province, 0.8)));
    }
    for (const e of state.events) {
      if (e.type !== 'choice' && !(e.type === 'full' && e.player === me)) continue;
      tell(e);
      await board.wait(1.4);
    }
    const crates = state.events.filter((e) => e.type === 'crate');
    if (crates.length) {
      hud.story('Koniec rundy', 'Spadają nowe skrzynie.', fast);
      await Promise.all(crates.map((e, i) => board.wait(i * 0.18).then(() => board.dropCrate(e.province, e.item, 0.9))));
    }
    await board.wait(0.3);
    board.show(state, cast);
    if (state.phase === 'over') await finish();
    else beforeMinigame();
  }

  /** Koniec wydawania rozkazów: sami od razu patrzymy, co z nich wyszło, a w pokoju czekamy na resztę. */
  function giveUpTurn(): void {
    if (!session) return void march();
    session.orders(myOrders());
    ordering = false;
    holding = -1;
    choosing = false;
    hud.hint(null);
    board.highlight(new Map());
    waiting(ONLINE.ordersSent);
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
    const typed = ui.querySelector<HTMLInputElement>('.nick input')?.value;
    const seat = session?.room?.guests[session.room.me];
    hud.nick(typed ?? seat?.nick ?? (savedNick() || (setup.general === OWN && mine ? mine.name : '')), session ? 'rename' : code ? 'join' : 'create', problem);
    fit();
  }

  function giveNick(typed: string): void {
    if (!naming) return;
    const nick = checkNick(typed);
    if (!nick) return askNick(naming.code, ONLINE.nick.wrong);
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
    hud.wait(ONLINE.connecting);
    fit();
    let restore = !code;
    session.onRoom = (room) => {
      if (room.stage === 'lobby' && room.host === room.me) {
        try {
          if (restore) {
            restore = false;
            const saved = readClient({ t: 'options', options: JSON.parse(localStorage.getItem(LOBBY) ?? 'null') });
            if (saved?.t === 'options') session?.options(saved.options);
          } else localStorage.setItem(LOBBY, JSON.stringify(room.options));
        } catch { /* Pokój działa też bez pamięci przeglądarki. */ }
      }
      if (room.stage === 'lobby') naming ? undefined : lobby(room);
      else counted(room);
    };
    session.onLost = (lost) => (hud.lost = lost);
    session.onRefused = (why) => leaveRoom(ONLINE.refused[why]);
    session.onDozing = () => hud.wait(ONLINE.waking);
    session.onQueued = hurry;
    void follow(session);
  }

  function leaveRoom(problem = ''): void {
    const was = session;
    session = null;
    naming = null;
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

  /** Numery generałów wszystkich z pokoju. Własni dostają kolejne numery za ósemką z gry. */
  function seat(given: readonly Look[], nicks: readonly string[]): number[] {
    const looks = given.map((look, i) => (nicks[i] ? named(look, nicks[i]) : look));
    const own = looks.filter((look): look is General => typeof look !== 'number');
    const first = setGuests(own);
    board.refresh();
    portraits(art);
    return looks.map((look) => (typeof look === 'number' ? look : first + own.indexOf(look)));
  }

  function lobby(room: RoomInfo): void {
    if (away) return;
    ceremony.stop();
    ordering = false;
    const looks = room.guests.map((g) => g.look);
    const seats = seat(looks, room.guests.map((g) => g.nick));
    // Na mapie za poczekalnią stoją już ci, którzy przyszli.
    cast = [...seats, ...freeGenerals(looks)].slice(0, room.options.players);
    me = room.me;
    state = createCampaign(cast.length, 1, undefined, room.options);
    board.show(state, cast);
    hud.lobby(room, seats, setup.general, mine ? OWN : OWN - 1, linkTo(room.code));
    fit();
  }

  /** Kto już kliknął „Gotowe”. */
  function counted(room: RoomInfo): void {
    const here = room.guests.filter((g) => g.here);
    hud.count(here.filter((g) => g.ready).length, here.length);
  }

  function waiting(title: string): void {
    hud.waiting(title, 0, 0);
    if (session?.room) counted(session.room);
    fit();
  }

  function copyLink(): void {
    const input = ui.querySelector<HTMLInputElement>('.link input')!;
    const done = () => (ui.querySelector('button[data-act=copy]')!.textContent = ONLINE.copied);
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
      if (step.t === 'campaign') {
        naming = null;
        cast = seat(step.looks, step.nicks);
        me = step.me;
        state = step.state;
        hud.online = true;
        board.show(state, cast);
        hud.close();
        hud.bar(state, cast, sizes(state), me);
        refresh();
        // Po zerwaniu połączenia ten sam mecz przychodzi drugi raz, a my w nim cały czas jesteśmy.
        if (step.match) step.match.seed !== playing && (await playOnline(room, step.match));
        else if (step.stage === 'draw') beforeMinigame();
        else if (step.stage === 'orders') takeOrders(step.seconds);
        else if (step.stage === 'result') room.ready();
        else if (step.stage === 'over') await finish(false);
      } else if (step.t === 'load') {
        closeShops(step.buys);
        await playOnline(room, step.match);
      }
      else if (step.t === 'result') {
        applyResult(state, step);
        hud.bar(state, cast, sizes(state), me);
        waiting(ONLINE.waiting);
        room.ready();
      } else if (step.t === 'orders') takeOrders(step.seconds);
      else await march(step.orders);
    }
  }

  async function playOnline(room: Session, match: Match): Promise<void> {
    const live = room.live;
    if (live?.match.seed !== match.seed) return;
    playing = match.seed;
    const online: Party['online'] = {
      open(rules) {
        const round = live.open(rules);
        room.ready();
        return round;
      },
    };
    try {
      await visit(match.minigame, TEXTS.backToMap, { cast, seed: match.seed, difficulty: 'normal', kits: state.kits, online }, news());
    } catch (error) {
      console.error(error);
      room.ready();
    }
    if (session === room) waiting(ONLINE.stillPlaying);
  }


  /** Apel z medalami, a po nim tabela. Kto wraca do pokoju po wojnie, widzi od razu tabelę. */
  async function finish(parade = true): Promise<void> {
    const war = state;
    if (parade) {
      hud.clear();
      fit();
      sound.parade();
      const done = await ceremony.play(state, cast, me, portraits(art), medals(state), fast, {
        wait: (seconds) => board.wait(seconds),
        onDrum: (seconds) => sound.roll(seconds / board.speed),
        onMedal: (gold) => sound.medal(gold),
        onWinner: (won) => {
          sound.onEvent('over', true);
          quietUntil = 0;
          say(won, 'win', true);
        },
      });
      if (!done || state !== war) return;
    }
    hud.over(state, cast, me, session?.room ?? null);
    fit();
    const table = ranking(state);
    quietUntil = 0;
    say(table[table.length - 1]!.player, 'last', true);
    setTimeout(() => state === war && announcer.say('end'), 5000);
  }

  // Przeglądarka pozwala grać dopiero po kliknięciu, a skład generałów zmienia się z każdą kampanią.
  addEventListener('pointerdown', () => !away && sound.unlock(cast));
  hud.onReel = (last) => sound.reel(last);

  hud.onAct = (act, value) => {
    if (act === 'nick') return giveNick(value);
    if (act === 'rename') return askNick(null);
    if (act === 'exit') return leaveRoom();
    if (act === 'copy') return copyLink();
    if (session && act === 'present') return session.present();
    if (session?.room?.stage === 'lobby') {
      const o = session.room.options;
      const n = Number(value);
      if (act === 'pool') {
        const excluded = o.excluded.includes(n) ? o.excluded.filter((id) => id !== n) : [...o.excluded, n];
        return session.options({ ...o, excluded });
      }
      if (['players', 'level', 'orders', 'shopping', 'rounds'].includes(act)) return session.options({ ...o, [act]: n });
      if (['arcade', 'shops', 'soup'].includes(act)) return session.options({ ...o, [act]: Boolean(n) });
    }
    if (session && act === 'start') return session.start();
    if (session && act === 'lobby') return session.lobby();
    if (session && act === 'seen') {
      session.ready();
      return waiting(ONLINE.waiting);
    }
    if (act === 'general' || act === 'players' || act === 'level') {
      setup[act] = Number(value);
      saveSetup();
      if (session) return session.wear(myLook());
      menu('', state.map);
      ui.querySelector<HTMLElement>(`button[data-act="${act}"][value="${value}"]`)?.focus();
    }
    if (act === 'start') {
      if (state.phase === 'over') newCampaign();
      beforeMinigame();
    }
    if (act === 'menu') {
      if (codeInLink(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      menu();
    }
    if (act === 'mute') {
      sound.muted = !sound.muted;
      ui.querySelector('button[data-act=mute]')!.textContent = sound.muted ? COMMON.soundOff : COMMON.soundOn;
    }
    if (away) return;
    if (act === 'dress') void dressUp();
    if (act === 'online') askNick(null);
    if (act === 'practice') void practice(Number(value));
    if (act === 'buy' || act === 'victim') {
      // Drugie kliknięcie w to samo odkłada rzecz na półkę.
      const again = buying?.what === value || (asking && value === 'soup');
      asking = act === 'buy' && value === 'soup' && !again;
      if (act === 'victim') buying = { what: 'soup', player: Number(value) };
      else buying = again || asking ? null : { what: value as 'gear' | 'item' };
      session?.buy(buying);
      if (buying) sound.pay();
      else sound.tap();
      hud.shelf(state, cast, me, buying, asking);
      return fit();
    }
    if (act === 'draw' && state.phase === 'minigame') {
      closeShops();
      drawResult();
    }
    if (act === 'play' && state.phase === 'minigame') void playRound();
    if (act === 'faster') {
      fast = !fast;
      board.speed = fast ? 3 : 1;
      ui.querySelector('button[data-act=faster]')?.setAttribute('aria-pressed', String(fast));
    }
    if (!ordering) return;
    if (act === 'undo') moves.pop();
    if (act === 'cancel') [holding, choosing] = [-1, false];
    if (act === 'item') {
      holding = holding === Number(value) ? -1 : Number(value);
      choosing = state.players[me]!.items[holding] === 'choice';
    }
    if (act === 'minigame') {
      moves.push({ slot: holding, use: { item: 'choice', minigame: Number(value) } });
      [holding, choosing] = [-1, false];
    }
    if (act === 'ready') giveUpTurn();
    else refresh();
  };

  function click(id: number): void {
    const move = moveFor(id);
    if (!move) return;
    moves.push(move);
    holding = -1;
    sound.tap();
    refresh();
  }

  /** Co to za prowincja i ile kosztuje. */
  function hint(): void {
    canvas.classList.toggle('hot', moveFor(hover) !== null);
    if (hover < 0) return hud.hint(null);
    const owner = state.owner[hover]!;
    const crate = state.crates.find((c) => c.province === hover);
    const parts = [owner < 0 ? 'Niczyja' : owner === me ? 'Twoja' : `Ma ją ${names.player(owner)}`];
    if (isCapital(state, hover)) parts.push('Stolica, nie do zabrania');
    else if (owner !== me) parts.push(`Koszt: ${attacksText(state.fence[hover] ? 2 : 1)}`);
    else parts.push(state.fence[hover] ? 'Ma płot' : 'Bez płotu');
    if (state.shops.includes(hover)) parts.push(SHOP.shop(SHOP_NAMES[state.shops.indexOf(hover)]!));
    if (crate) parts.push(`Skrzynia: ${ITEMS[crate.item].name}`);
    hud.hint(board.project(hover, 1.7), names.place(hover), `${parts.join('. ')}.`);
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    hover = state.phase === 'over' ? -1 : board.pick(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', () => (hover = -1));
  canvas.addEventListener('click', (e) => {
    hover = board.pick(e.clientX, e.clientY);
    click(hover);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ordering && !away) hud.onAct(holding >= 0 ? 'cancel' : 'undo', '');
  });

  function fit(): void {
    const { top, bottom } = hud.margins();
    const open = !ui.querySelector('.curtain')!.classList.contains('away');
    const left = open && innerWidth > 1000 ? 600 : 0;
    board.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2), top, bottom, left);
  }
  addEventListener('resize', () => !away && fit());

  let last = 0;
  let awake = false;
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
    if (ordering) {
      secondsLeft -= dt;
      hud.clock(secondsLeft);
      if (secondsLeft <= 0) giveUpTurn();
      hint();
    } else if (state.phase === 'minigame' && ui.querySelector('.curtain.away')) hint();
    if (session?.shopUntil) {
      const clock = ui.querySelector('.shop-clock');
      const left = Math.max(0, Math.ceil((session.shopUntil - now) / 1000));
      if (clock && clock.textContent !== left + ' s') clock.textContent = left + ' s';
    }
    board.update(dt);
    marks();
    requestAnimationFrame(frame);
  }

  function marks(): void {
    if (!ordering) return hud.marks([]);
    const orders = myOrders();
    const list = [...new Set(orders.attacks)].map((id) => {
      const numbers = orders.attacks.flatMap((a, i) => (a === id ? [i + 1] : []));
      const breaks = state.fence[id] && !plannedLand(state, orders).includes(id);
      return { ...board.project(id, 1.15), text: `${numbers.join('+')}${breaks ? ' tylko płot' : ''}` };
    });
    for (const use of orders.items) if (use.item === 'drop') list.push({ ...board.project(use.province, 1.6), text: ITEMS.drop.name });
    hud.marks(list);
  }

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
