import { DEFAULTS } from '../src/campaign/data/rules.ts';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { Hud as CampaignHud } from '../src/campaign/ui/hud.ts';
import { Planner } from '../src/campaign/ui/planner.ts';
import { createCampaign, medals } from '../src/campaign/sim/campaign.ts';
import { endHtml, standsHtml } from '../src/campaign/ui/ceremony.ts';
import { colorGap, GENERALS, OWN, rivals, setOwn, voiceOf, type General } from '../src/data/generals.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';
import { BARRACKS_YARD } from '../src/data/arena.ts';
import { createMatch } from '../src/sim/match.ts';
import { createParade } from '../src/parade/sim/parade.ts';
import { createDictation } from '../src/dictation/sim/dictation.ts';
import { Hud as DictationHud } from '../src/dictation/ui/hud.ts';
import { createCrew } from '../src/crew/sim/crew.ts';
import { Hud as CrewHud } from '../src/crew/ui/hud.ts';
import { createExam } from '../src/exam/sim/exam.ts';
import { Hud as ExamHud } from '../src/exam/ui/hud.ts';
import { PARTS, THINGS } from '../src/portrait/data/rules.ts';
import { createPortrait } from '../src/portrait/sim/portrait.ts';
import { Hud as PortraitHud } from '../src/portrait/ui/hud.ts';
import { createAssembly } from '../src/assembly/sim/assembly.ts';
import { Hud as AssemblyHud } from '../src/assembly/ui/hud.ts';
import { createVip } from '../src/vip/sim/vip.ts';
import { Hud as VipHud } from '../src/vip/ui/hud.ts';
import { createAuction } from '../src/auction/sim/auction.ts';
import { Hud as AuctionHud } from '../src/auction/ui/hud.ts';
import { createJunk } from '../src/junk/sim/junk.ts';
import { Hud as JunkHud } from '../src/junk/ui/hud.ts';
import { createCorporal } from '../src/corporal/sim/corporal.ts';
import { Hud as CorporalHud } from '../src/corporal/ui/hud.ts';
import { createAirdrop } from '../src/airdrop/sim/airdrop.ts';
import { Hud as AirdropHud } from '../src/airdrop/ui/hud.ts';
import { Panel } from '../src/ui/panel.ts';
import { createWorkshop } from '../src/workshop/sim/workshop.ts';
import { Hud as WorkshopHud } from '../src/workshop/ui/hud.ts';
import { createSmuggle } from '../src/smuggle/sim/smuggle.ts';
import { createEnigma } from '../src/enigma/sim/enigma.ts';
import { Hud as EnigmaHud } from '../src/enigma/ui/hud.ts';
import { Hud as SmuggleHud } from '../src/smuggle/ui/hud.ts';
import { Packing } from '../src/smuggle/ui/packing.ts';
import { createSnipers } from '../src/snipers/sim/snipers.ts';
import { Hud as SnipersHud } from '../src/snipers/ui/hud.ts';
import { Hud as ParadeHud } from '../src/parade/ui/hud.ts';
import { BALLROOM } from '../src/swap/data/hall.ts';
import { createBrawl } from '../src/swap/sim/brawl.ts';
import { Hud as SwapHud } from '../src/swap/ui/hud.ts';
import { linesFor } from '../src/trap-run/data/voices.ts';
import { trackOf } from '../src/trap-run/sim/build.ts';
import { createRun } from '../src/trap-run/sim/race.ts';
import { Hud as TrapHud } from '../src/trap-run/ui/hud.ts';
import { Screens } from '../src/ui/screens.ts';
import { HATS, NAMES, UNIFORMS } from '../src/wardrobe/data/options.ts';
import { checkOwn, cleanText, guessAccusative, LIMITS, randomOwn, VOICES } from '../src/wardrobe/data/own.ts';

/** Powtarzalne „losowe” liczby. */
function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const sample = (): General => randomOwn(dice(77));

afterEach(() => setOwn(null));

test('wylosowany generał przechodzi zapis i odczyt bez zmian', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const own = randomOwn(dice(seed * 7919));
    assert.deepEqual(checkOwn(JSON.parse(JSON.stringify(own))), own);
  }
});

test('uszkodzony zapis generała jest odrzucany', () => {
  const good = sample();
  for (const bad of [null, undefined, 7, 'x', [], {}, [good]]) assert.equal(checkOwn(bad), null);
  for (const field of Object.keys(good)) {
    // Opis i krzyk gra ustala sama, więc nie liczy się, co jest w zapisie.
    if (field === 'role') continue;
    const text = field === 'name' || field === 'nameAcc' || field === 'country';
    for (const value of [undefined, null, 5, '', {}, [], '../x', '<b>', 'x'.repeat(5000), ...(text ? [] : ['toString', '__proto__', 'Kotlet'])]) {
      assert.equal(checkOwn({ ...good, [field]: value }), null, `${field}: ${String(value).slice(0, 20)}`);
    }
  }
  assert.equal(checkOwn({ ...good, girth: 40 }), null);
  assert.equal(checkOwn({ ...good, uniform: 'red;background:url(//x)' }), null);
});

test('starszy zapis, bez cery, wzoru, rękawiczek i spodni, dalej działa', () => {
  const { pattern, skin, gloves, trousers, ...old } = randomOwn(dice(5));
  assert.ok(pattern && skin && gloves && trousers);
  const back = checkOwn(JSON.parse(JSON.stringify(old)));
  assert.equal(back?.name, old.name);
  assert.equal(back?.pattern, 'none');
  assert.equal(checkOwn({ ...old, skin: 'red;}' }), null);
  assert.equal(checkOwn({ ...old, pattern: null }), null);
});

test('zapis nie przemyca niczego poza znanymi polami', () => {
  const own = checkOwn({ ...sample(), role: '<img src=x>', dodatek: 1 })!;
  assert.ok(!JSON.stringify(own).includes('<img'));
  assert.ok(!('dodatek' in own));
});

test('nazwisko ma tylko bezpieczne znaki i mieści się w limicie', () => {
  assert.equal(cleanText('name', "  O'Kapeć   2. "), 'O’Kapeć 2.');
  for (const bad of ['', '   ', '<b>x</b>', 'a&b', 'a"b', 'a`b', '-x', 'a\nb<', 'x'.repeat(LIMITS.name + 1), '\u202Eabc', 5, null]) assert.equal(cleanText('name', bad), null, String(bad));
  assert.equal(cleanText('name', 'x'.repeat(LIMITS.name)), 'x'.repeat(LIMITS.name));
});

test('gra zgaduje odmianę nazwiska', () => {
  // Na generałach z gry, bo ich odmianę ktoś sprawdził.
  for (const { name, nameAcc } of GENERALS) assert.equal(guessAccusative(name), nameAcc, name);
  const more = { Maciek: 'Maćka', Walonek: 'Walonka', Pierożek: 'Pierożka', Szufla: 'Szuflę', Bek: 'Beka', Długi: 'Długiego', 'Gruby Zenek': 'Grubego Zenka', Marzec: 'Marzca', Łoś: 'Łosia', Gnu: 'Gnu', 'Bolo 2': 'Bolę 2', '': '' };
  for (const [name, acc] of Object.entries(more)) assert.equal(guessAccusative(name), acc);
  for (const [name] of NAMES) assert.ok(cleanText('nameAcc', guessAccusative(name)), name);
});

test('własny generał dochodzi na koniec, a ci z gry się nie zmieniają', () => {
  assert.equal(OWN, 16);
  const before = [...GENERALS];
  setOwn(sample());
  assert.equal(GENERALS.length, OWN + 1);
  setOwn({ ...sample(), name: 'Drugi' });
  assert.equal(GENERALS.length, OWN + 1);
  assert.equal(GENERALS[OWN]!.name, 'Drugi');
  setOwn(null);
  assert.deepEqual([...GENERALS], before);
});

test('rywale to zawsze generałowie z gry, bez powtórek i w dobrej liczbie', () => {
  for (const [uniform] of UNIFORMS) for (const hat of Object.keys(HATS) as General['hat'][]) {
    setOwn({ ...sample(), uniform, hat });
    for (let general = 0; general <= OWN; general++) for (const count of [4, 5, 6, 7, 11, 15]) {
      const list = rivals(general, count, dice(general * 31 + count));
      assert.equal(new Set(list).size, count);
      assert.ok(!list.includes(general) && !list.includes(OWN));
    }
  }
});

test('rywal w tym samym kolorze co własny generał nie przychodzi', () => {
  for (const { uniform } of GENERALS.slice(0, OWN)) {
    setOwn({ ...sample(), uniform, hat: 'cone' });
    for (let count = 4; count <= 7; count++) {
      for (const i of rivals(OWN, count, dice(5))) assert.ok(colorGap(GENERALS[i]!.uniform, uniform) > 40, `${GENERALS[i]!.name} obok ${uniform}`);
    }
  }
});

test('własny generał ma co powiedzieć w każdej minigrze', () => {
  for (const voice of VOICES) {
    const own: General = { ...sample(), name: 'Nikt', voice };
    assert.equal(voiceOf(own), voice);
    assert.ok(OWN_LINES[voiceOf(own)] && Object.values(COMMON_LINES).every((lines) => lines.length));
    const { own: mine, common } = linesFor(voiceOf(own), 'win');
    assert.ok(mine.length + common.length > 0);
  }
  // Nowa ósemka nie ma nagrań, więc mówi głosami starej.
  assert.deepEqual(VOICES, GENERALS.slice(0, 8).map((g) => g.name));
  for (const general of GENERALS.slice(0, OWN)) assert.ok(VOICES.includes(voiceOf(general)), general.name);
});

// Panele składają się z HTML, a nazwisko i państwo wpisuje gracz. Udajemy stronę i zapisujemy każdy HTML, jaki na nią trafia.

const written: string[] = [];
function fakePage(): HTMLElement {
  const element = (): unknown => {
    const values: Record<string | symbol, unknown> = { children: [], offsetWidth: 100, offsetHeight: 40, scrollTop: 0, isConnected: false, textContent: '' };
    return new Proxy(() => {}, {
      get: (_, key) => {
        if (key in values) return values[key];
        if (key === 'querySelectorAll') return () => [];
        if (key === 'querySelector' || key === 'createElement') return () => element();
        return element();
      },
      set: (_, key, value) => {
        values[key] = value;
        if (key === 'innerHTML') written.push(String(value));
        return true;
      },
      apply: () => undefined,
    });
  };
  return element() as HTMLElement;
}

test('nazwisko z HTML w środku trafia na ekran jako zwykły tekst', () => {
  const evil = '<img src=x onerror=alert(1)>"\'&';
  // Takiego zapisu gra nie wczyta. Tutaj omijamy sprawdzanie, żeby panele obroniły się same.
  setOwn({ ...sample(), name: evil, nameAcc: evil, country: evil });
  const page = fakePage();
  Object.assign(globalThis, { document: page, innerWidth: 1000, innerHeight: 700, addEventListener: () => {}, matchMedia: () => ({ matches: true }) });
  const cast = [OWN, 1, 2, 3, 4];
  const art = { generals: GENERALS.map(() => ''), hats: GENERALS.map(() => ''), heads: GENERALS.map(() => '') };
  const quiet = new Proxy({}, { get: () => () => {} }) as never;
  // Bez karty graficznej nie ma podium. Zostaje tabela, a gra tylko o tym wspomina w konsoli.
  test.mock.method(console, 'error', () => {});
  const choice = { general: OWN, difficulty: 'normal' as const };

  const campaign = new CampaignHud(page, art);
  const war = createCampaign(5, 1);
  const setup = { general: OWN, players: 5, level: 1 };
  campaign.front.menu(setup, false, true, 'Nie ma takiego pokoju.');
  campaign.guests(war, cast, [9, 1, 1, 1, 1], 0);
  campaign.front.war(setup);
  campaign.front.photos(setup);
  campaign.front.game(0);
  campaign.front.nick('', 'create');
  const room = { t: 'room' as const, code: 'ABC234', key: '', me: 0, host: 1, guests: cast.map((look) => ({ look, nick: '', here: true, ready: true })), watchers: [evil], place: 0, options: { ...DEFAULTS, bots: true, players: 5, level: 1 }, stage: 'lobby' as const };
  campaign.front.room(room, cast, OWN, true, evil);
  campaign.front.room({ ...room, host: 0 }, cast, OWN, true, evil);
  for (const at of [null, { ...room, me: 1, host: 0 }]) written.push(standsHtml({ state: war, cast, me: 0, photos: [], room: at }, medals(war)), endHtml({ state: war, cast, me: 1, photos: [], room: at }, medals(war)));
  campaign.rank(war, cast, [9, 1, 1, 1, 1], 0);
  void campaign.draw(war, cast, true, true);
  campaign.story(`Rusza ${evil}`, evil, false);
  campaign.hint({ x: 1, y: 1 }, evil, evil);
  war.players[0]!.service.firsts = 9;
  // Rozkazy: nazwisko wchodzi do tajnego zadania.
  war.phase = 'orders';
  war.players[0]!.task = { key: 'rival', n: 1, since: 1, kept: 0 };
  const names = { player: () => evil, victim: () => evil, place: () => evil };
  const plan = new Planner(war, 0);
  for (const at of [-1, war.players[0]!.capital]) {
    plan.click(at);
    campaign.orders(plan, names);
  }

  const screens = new Screens(page, choice, { sensitivity: 1 }, art, quiet);
  const match = createMatch(BARRACKS_YARD, 5, 1);
  match.players[0]!.deaths = match.players[0]!.unarmedTicks = 9999;
  match.players[0]!.hats.push(1, 2, 3, 4);
  screens.cards.showMenu();
  screens.update(match, cast, 1, 60, false);
  screens.showResults(match, cast, 1);

  const run = new TrapHud(page, choice, art, quiet);
  const race = createRun(trackOf(1), 5, 1);
  race.players[0]!.points = 99;
  run.cards.showMenu();
  run.update(race, cast, 1, 9);
  run.showResults(race, cast, 1);

  const swap = new SwapHud(page, choice, art, art.hats, quiet);
  const brawl = createBrawl(BALLROOM, 5, 1);
  brawl.players[0]!.points = 99;
  brawl.players[1]!.pick = 0;
  swap.cards.showMenu();
  swap.updateArmoury(brawl, cast, 1, -1, 9);
  swap.update(brawl, cast, 1, 9);
  swap.showResults(brawl, cast, 1);

  const parade = new ParadeHud(page, choice, art, quiet);
  const march = createParade(5, 1);
  march.players[0]!.points = 99;
  parade.cards.showMenu();
  parade.update(march, cast, 1);
  parade.showResults(march, cast, 1);

  const snipers = new SnipersHud(page, choice, art, quiet);
  const range = createSnipers(5, 1);
  range.players[0]!.points = 99;
  snipers.cards.showMenu();
  snipers.update(range, cast, 1);
  snipers.showResults(range, cast, 1);

  const pictures = Object.fromEntries(PARTS.map((part) => [part, THINGS[part].map(() => '')])) as never;
  const portrait = new PortraitHud(page, choice, art, pictures, quiet);
  const spy = createPortrait(5, 1);
  portrait.cards.showMenu();
  Object.assign(spy, { phase: 'build', phaseEndsAt: 999 });
  spy.players[1]!.doneAt = 1;
  portrait.update(spy, cast, 1);
  spy.phase = 'reveal';
  portrait.label(spy, cast, 1, () => ({ x: 0, y: 0 }));
  portrait.showResults(spy, cast, 1);

  const dictation = new DictationHud(page, choice, art, quiet);
  const paper = createDictation(5, 1);
  dictation.cards.showMenu();
  Object.assign(paper, { phase: 'write', phaseEndsAt: 999 });
  paper.players[1]!.ink = 1;
  dictation.update(paper, cast, 1, { x: 0, y: 0, width: 1 });
  dictation.label(paper, cast, 1, () => ({ x: 0, y: 0 }));
  dictation.showResults(paper, cast, 1);

  const exam = new ExamHud(page, choice, art, quiet);
  const quiz = createExam(5, 1);
  exam.cards.showMenu();
  Object.assign(quiz, { phase: 'reveal', phaseEndsAt: 999, round: 3, options: [{ text: 'zmyślone', truth: false, by: [0, 1] }] });
  for (const p of quiz.players) Object.assign(p, { answer: 0, doneAt: 1 });
  exam.update(quiz, cast, 1, { board: { top: 0, height: 100 }, shown: 5, text: '', refused: false });
  quiz.round = 1;
  exam.update(quiz, cast, 1, { board: { top: 0, height: 100 }, shown: 5, text: '', refused: false });
  exam.label(quiz, cast, 1, 5, () => ({ x: 0, y: 0 }));
  exam.showResults(quiz, cast, 1);

  const crew = new CrewHud(page, choice, art, quiet);
  const plots = createCrew(5, 1);
  crew.cards.showMenu();
  crew.update(plots, cast, 1);
  Object.assign(plots, { phase: 'play', phaseEndsAt: 999 });
  crew.update(plots, cast, 1);
  crew.showResults(plots, cast, 1);

  const smuggle = new SmuggleHud(page, choice, art, quiet);
  const border = createSmuggle(5, 1);
  const packing = new Packing();
  packing.begin(border, 1);
  smuggle.cards.showMenu();
  Object.assign(border.players[0]!.places[0]!, { inside: true });
  for (const [phase, by] of [['pack', -1], ['scan', -1], ['verdict', -1], ['verdict', 1]] as const) {
    Object.assign(border, { phase, by, at: by < 0 ? 0 : 1, phaseAt: -900, phaseEndsAt: 999, queue: [0, 2, 1, 3, 4] });
    smuggle.update(border, cast, 1, packing);
    smuggle.label(border, 1, { screen: { left: 0, top: 0, right: 9, bottom: 9 }, above: () => ({ x: 0, y: 0 }) });
  }
  smuggle.showResults(border, cast, 1);

  const enigma = new EnigmaHud(page, choice, art, quiet);
  const cipher = createEnigma(5, 1);
  enigma.cards.showMenu();
  cipher.players.forEach((p, id) => Object.assign(p, { left: 2, tries: [{ keys: [0, 1, 2, 3], at: id ? 200 : 0, marks: [2, 1, 0, 0], truth: { good: 2, placed: 0 }, shown: id ? { good: 2, placed: 0 } : { good: 4, placed: 4 } }] }));
  for (const phase of ['crack', 'reveal'] as const) {
    Object.assign(cipher, { phase, phaseAt: -900, phaseEndsAt: 999 });
    enigma.update(cipher, cast, 1);
    enigma.label(cipher, cast, 1, { width: 150, height: 200 }, () => ({ x: 0, y: 0 }));
  }
  enigma.showResults(cipher, cast, 1);

  const assembly = new AssemblyHud(page, choice, art, quiet);
  const table = createAssembly(5, 1);
  assembly.cards.showMenu();
  Object.assign(table.players[0]!, { armedAt: 0, aim: 1 });
  for (const phase of ['show', 'build', 'tally'] as const) {
    Object.assign(table, { phase, phaseAt: -900, phaseEndsAt: 999 });
    assembly.update(table, cast, 1);
    assembly.label(table, cast, 1, 0, () => ({ x: 0, y: 0 }));
  }
  assembly.showResults(table, cast, 1);

  const vip = new VipHud(page, choice, art, quiet);
  const square = createVip(5, 1);
  vip.cards.showMenu();
  vip.onEvents([0, 1, 2, 3, 4].flatMap((id) => [{ type: 'hit', player: id, left: 2, bomb: false }, { type: 'caught', player: id, whom: 1, wanted: false, x: 0, y: 0 }, { type: 'killed', player: id, whom: 1, x: 0, y: 0, z: 0 }] as const), square, cast, 1);
  for (const phase of ['plan', 'play', 'tally'] as const) {
    Object.assign(square, { phase, phaseAt: -900, phaseEndsAt: 999 });
    vip.update(square, cast, 1, { x: 0, y: 0, z: 0 }, 0);
    vip.label(square, cast, 1, () => ({ x: 0, y: 0, behind: false }));
  }
  vip.showResults(square, cast, 1);

  const workshop = new WorkshopHud(page, choice, art, Array.from({ length: 20 }, () => ''), quiet);
  const hall = createWorkshop(5, 1);
  workshop.cards.showMenu();
  workshop.onEvents([0, 1, 2, 3, 4].flatMap((id) => [{ type: 'leave', player: id, place: 2, lost: 0 }, { type: 'bonk', player: id, whom: 1, thrown: true }, { type: 'stolen', player: id, whom: 1, part: 0 }, { type: 'loot', player: 1, whom: id }] as const), hall, cast, 1);
  for (const phase of ['countdown', 'play', 'tally'] as const) {
    Object.assign(hall, { phase, phaseAt: -900, phaseEndsAt: 999 });
    hall.players[0]!.job = { kind: 'steal', car: 1, slot: 0, at: 0 };
    workshop.update(hall, cast, 1, 10, 0, { socket: 1, pull: 0, home: 0, way: { slot: 0, turn: 1, far: 5 } });
    workshop.label(hall, cast, 1, () => ({ x: 0, y: 0, behind: false, far: 1 }));
  }
  workshop.showResults(hall, cast, 1);

  const panel = new Panel(page, 'airdrop', choice, art, quiet);
  panel.cards.showMenu();
  panel.cards.showResults({ places: [1, 2, 3, 4, 5], points: [5, 4, 3, 2, 1], columns: [], cells: () => [] }, cast, 1);
  panel.score([1, 2, 3, 4, 5], [5, 4, 3, 2, 1], cast, 1);

  const airdrop = new AirdropHud(page, art.hats);
  const sky = createAirdrop(5, 1);
  const world = { above: false, spot: () => ({ x: 0, y: 0, seen: true }) } as unknown as Parameters<AirdropHud['update']>[3];
  for (const p of sky.players) p.how = 'air';
  sky.players[0]!.tugWhom = 1;
  for (const phase of ['fall', 'show'] as const) {
    sky.phase = phase;
    airdrop.update(sky, 1, cast, world, 1);
  }

  const auction = new AuctionHud(page, art.hats, []);
  const sale = createAuction(5, 1);
  const stand = { above: { x: 0, y: 0 }, plate: () => ({ x: 0, y: 0 }) } as unknown as Parameters<AuctionHud['update']>[3];
  for (const p of sale.players) p.whisper = { to: 1, claim: 0 };
  sale.sale = { winner: 0, price: 100, second: 1, cut: 10 };
  for (const phase of ['show', 'bid', 'open'] as const) {
    sale.phase = phase;
    auction.update(sale, 1, cast, stand, 2);
  }

  const night = createCorporal(5, 1);
  const lamps = { spot: () => ({ x: 0, y: 0 }) } as unknown as Parameters<CorporalHud['update']>[3];
  new CorporalHud(page).update(night, 1, cast, lamps, 0);

  const store = createJunk(5, 1);
  const shelves = { spot: () => ({ x: 300, y: 300 }), sees: () => true, yaw: 0 } as unknown as Parameters<JunkHud['update']>[3];
  store.phase = 'show';
  // Podpisy przy krawędzi okna się chowają, więc trzeba znać jego szerokość.
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720 } });
  new JunkHud(page, [], []).update(store, 1, cast, shelves, 0);
  Reflect.deleteProperty(globalThis, 'window');

  const shown = written.filter((html) => html.includes('onerror=alert(1)'));
  assert.ok(shown.length >= 39, `nazwisko jest tylko w ${shown.length} miejscach`);
  for (const html of shown) assert.ok(!html.includes('<img src=x') && !html.includes(evil.slice(-3)), html.slice(0, 300));
});
