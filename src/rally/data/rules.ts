/** Liczby, którymi stroi się grę. Tu odległości są w metrach, prędkości w metrach na sekundę, a czas w tickach (60 na sekundę). */
export const TICKS_PER_SECOND = 60;

export const RULES = {
  /** Blachy z czołgu ze sklepu: jaka część uderzenia dochodzi do pojazdu i jak wolniej się rozpędza. */
  plates: { damage: 0.7, accel: 0.96 },
  minPlayers: 5,
  maxPlayers: 16,
  laps: 3,
  /** Tyle jest na wybór pojazdu. Gdy wszyscy wybrali wcześniej, nikt nie czeka. */
  garageTicks: 15 * TICKS_PER_SECOND,
  countdownTicks: 3 * TICKS_PER_SECOND,
  /** Po zwycięzcy reszta ma jeszcze tyle na dojechanie. Potem liczy się, kto jest dalej. */
  finishTicks: 20 * TICKS_PER_SECOND,
  /** Zabezpieczenie na wypadek, gdyby nikt nie dojechał. */
  raceTicks: 210 * TICKS_PER_SECOND,

  /** Na polach startowych: odstęp między rzędami i między dwiema kolumnami. */
  gridRow: 4.6,
  gridSide: 2.4,

  brake: 15,
  reverseTop: 6,
  /** Ile prędkości na sekundę gubi pojazd bez gazu i jak szybko zwalnia do tego, na co pozwala podłoże. */
  coast: 0.55,
  overspeed: 1.9,
  /** Jak szybko kierownica idzie za klawiszem. */
  steering: 0.13,
  /** Wolniej niż tyle pojazd toczy się jak wózek, bez liczenia opon, i skręca najwyżej tyle radianów na sekundę. */
  crawl: { speed: 5, turn: 1.2, grip: 9 },

  /** Opony. Każda trzyma tylko do pewnej siły, więc hamowanie albo gaz zabierają z tego, co zostaje na zakręt. */
  tyres: {
    /** Od osi do środka ciężkości, w metrach, i jak trudno obrócić pojazd. */
    axle: 1.25,
    inertia: 1.5,
    /** Jak ostro opona łapie i ile traci, gdy już się ślizga. */
    bite: 8,
    fade: 0.16,
    /** Najmocniejszy skręt kół klawiszem. Do kontry skręcają dalej. */
    steer: 0.38,
    /** Od jakiej prędkości gaz potrafi zerwać tył. */
    spinFrom: 7,
    /** Jaką część swojej siły zrywa gaz, gdy pojazd jedzie jeszcze prosto. */
    calmGas: 0.75,
    /** Ile ciężaru przechodzi na przód przy hamowaniu i na tył przy ruszaniu, i jak szybko. */
    shift: 0.24,
    settle: 0.16,
    /** Ręczny: ile trzymania na bok zostaje zablokowanym tylnym kołom i jak mocno hamują. */
    lockedSide: 0.3,
    lockedDrag: 0.6,
    /** Jaką częścią przyczepności pchają buksujące koła. */
    thrust: 0.6,
    /** Hamowanie silnikiem po puszczeniu gazu. */
    lift: 2.2,
    /** Jaka część przyczepności zostaje na trawie i w błocie pojazdowi, który nie jest do tego zrobiony. */
    loose: 0.58,
    /** Kierowca sam trochę kontruje: od jakiego kąta, jak mocno wraca do swojego i jak tłumi bujanie. */
    aidFrom: 0.1,
    aidFull: 0.28,
    hold: 0.35,
    calm: 0.2,
    /** O ile kąta opony zmienia pełny skręt klawiszem. */
    keys: 0.2,
    /** Kosinus kąta, przy którym nie ma już czego ratować. */
    lost: 0.24,
  },
  /** Obrót po przesadzonym poślizgu. */
  spinOut: { ticks: 50, speed: 0.55 },

  /** Punkty za jazdę bokiem. Liczą się metry trasy, więc kręcenie się w miejscu nic nie daje. */
  points: {
    /** Sinus kąta, od którego poślizg się zaczyna i na którym kończy, i jaka część prędkości pojazdu jest na to potrzebna. */
    start: 0.26,
    end: 0.17,
    from: 0.5,
    perMetre: 6.2,
    /** Najpłytszy poślizg prawie nic nie płaci, a najgłębszy tyle razy więcej, i przy jakim sinusie. */
    angle: [0.1, 2.5],
    deepest: 0.78,
    /** Przy tej prędkości punkty liczą się raz. Dwa razy szybciej to cztery razy więcej. */
    pace: 15,
    /** Bliżej niż tyle metrów od wału jest premia. */
    near: 1.9,
    wall: 1.6,
    /** Tak samo blisko przepaści premia jest większa. */
    brink: 2.2,
    /** Od takiego skrętu, w radianach na najbliższych kilkunastu metrach, droga jest zakrętem. Machanie bokiem na prostej płaci tylko taką część. */
    corner: 0.2,
    straight: 0.25,
    /** Mnożnik rośnie co tyle metrów jazdy bokiem przez zakręt. Zmiana kierunku nic nie daje. Po tylu tickach od zakrętu punkty się zapisują. */
    link: 22,
    most: 5,
    grace: 60,
    /** Tyle z cudzych niezapisanych punktów bierze ten, kto trafił. */
    steal: 0.5,
    /** Premia za kolejność na mecie ośmiu pojazdów. Przy większej grupie rozciąga się ją na wszystkich (`prizeOf`). */
    finish: [8500, 6300, 4700, 3500, 2500, 1700, 900, 0],
  },
  wallBounce: 0.25,
  wallScrub: 0.993,
  /** O tyle radianów na tick wał obraca maskę wzdłuż drogi. */
  wallTurn: 0.06,
  bounce: 0.35,

  /** Hopka wyrzuca od tej prędkości. */
  jumpSpeed: 9,
  jumpLift: 0.25,
  jumpMost: 5.4,
  gravity: 15,
  /**
   * Górki. Z góry pojazd się rozpędza, a pod górę zwalnia: `pull` to część ciążenia, która go ciągnie, a `top` mówi, o ile zmienia się jego największa prędkość na każdy metr spadku na metr drogi.
   * Na szczycie wyskakuje, jeśli po `ahead` sekundach byłby `lift` metrów nad drogą. Drift z góry trudniej utrzymać, więc płaci więcej: `style` na metr spadku, najwyżej `most`.
   */
  hills: { pull: 0.55, top: 0.9, ahead: 0.25, lift: 0.1, style: 3, most: 1.5 },
  /** Skok ze skoczni na mecie: punkty za każdy metr ponad `from`, najwyżej `most`. */
  leap: { from: 25, perMetre: 150, most: 6000 },

  /** Rozpęd po dociągnięciu się na haku. */
  boost: { top: 1.26, accel: 1.8 },

  /** W tunelu za kimś jedzie się szybciej: w takiej odległości w metrach, tak daleko od jego śladu i o tyle. */
  draft: { from: 3, to: 18, wide: 1.8, least: 12, top: 1.07 },

  /**
   * Trafiony nie kręci bączka i cały czas kieruje. Zostaje mu tyle prędkości (`speed`), a w bok szarpie go
   * o tyle metrów na sekundę, zależnie od tego, czym dostał. Przez `hold` ticków samo szarpnięcie nie wykręci mu bączka.
   */
  knock: { speed: 0.72, hold: 45, side: { gun: 1.6, rocket: 4, soup: 3.6, ram: 5, cannon: 5, mortar: 4 } },
  /** Po trafieniu tyle ticków nikt nie trafi go drugi raz. */
  mercyTicks: 240,

  /** Ostatniemu sprzęt ładuje się o tyle szybciej niż pierwszemu. */
  catchUp: 0.5,
  /** Im więcej graczy, tym wolniej ładuje się każdemu, żeby na drodze było tyle samo zamieszania. Czasy z tabeli pojazdów są dla tylu osób. */
  reloadPlayers: 6,

  /** Jak daleko od pojazdu może leżeć punkt, w który się celuje. */
  reach: { gun: 38, hook: 34, rocket: 46, soup: 27, potato: 34, cannon: 60 },
  /** `chips`: tyle kul w ten sam róg urywa koło, a w środek psuje broń. */
  gun: { shots: 12, every: 5, wide: 0.35, slow: 0.955, holes: 7, patch: 90, chips: 5 },
  hook: { speed: 56, wide: 0.5, pull: 17, drag: 9, ticks: 110, near: 4.4, top: 1.28, slowTop: 0.8, slingTicks: 90 },
  /** Rakieta wybucha tam, gdzie był celownik. */
  rocket: { speed: 44, blast: 3.2, lift: 4.2 },
  /** Chochla rzuca łukiem. Plama leży tam, gdzie był celownik. */
  soup: { throws: 2, every: 14, speed: 30, least: 14, r: 1.8, life: 11 * TICKS_PER_SECOND },
  /** Kartofel w rurze wydechowej: silnik gaśnie na tyle ticków. */
  potato: { speed: 48, wide: 0.45, choke: 75, slow: 0.86, mercy: 150 },
  /** Odrzut pcha czołg w przeciwną stronę, niż strzelił. */
  cannon: { speed: 62, wide: 0.35, kick: 5 },
  /** Przepychanie. Od takiej prędkości zderzenia ten, kto ma większy pęd, odpycha drugiego i zabiera mu część niezapisanych punktów, najwyżej raz na tyle ticków. */
  shove: { least: 2.2, push: 0.7, steal: 0.35, rest: 45 },

  /** Ile stanu pojazdu, od 1 do 0, zabiera każda krzywda pojazdowi o zwykłej wytrzymałości. Uderzenia liczą się od podanej prędkości, za każdy metr na sekundę ponad nią. */
  damage: {
    /** Dla tylu osób są te liczby. Im mniej graczy, tym rzadziej ktoś obrywa, więc każda krzywda jest większa. */
    players: 8,
    /** I dla wyścigu o takiej długości. Na krótszym jest mniej okazji, żeby komuś dołożyć, więc każda krzywda jest większa. */
    meters: 2050,
    crash: { from: 2.5, per: 0.006, most: 0.08 },
    bump: { from: 1.5, per: 0.007, most: 0.05, winner: 0.4 },
    shot: 0.0035,
    choke: 0.025,
    knock: { gun: 0.035, rocket: 0.12, soup: 0.035, ram: 0.095, cannon: 0.12, mortar: 0.16 },
    spin: 0.01,
    fall: 0.04,
  },
  /** Co traci rozbity pojazd, gdy ledwo się trzyma: część prędkości, zrywu i skrętu. Pierwsze rysy jeszcze nie szkodzą. */
  wear: { free: 0.25, top: 0.1, accel: 0.18, steer: 0.06 },
  /** Poniżej takiego stanu odpada blacha i zaczyna się dymić, a poniżej drugiego widać ogień. */
  stages: [0.66, 0.33],
  /**
   * Przepaść. Pojazd spada, gdy wystaje za krawędź o taką część swojego promienia (`over`). Po `ticks` wraca na drogę tyle metrów wcześniej (`back`)
   * i z taką prędkością (`speed`). Przed wyrwą stawia go za nią, jeśli nie miałby gdzie się rozpędzić (`runUp`). Kto zepchnął, dostaje `prize`.
   */
  fall: { over: 0.3, ticks: 100, deep: 9, back: 3, speed: 8, runUp: 45, mercy: 60, prize: 500 },
  /** Wrak leci za wał na tyle metrów, a po tylu tickach kierowca siedzi już przy dziale. */
  wreck: { ticks: 130, out: 2.8 },
  /**
   * Działo przy torze dla tych, którzy odpadli. Trafić ma być trudno: lufa jedzie do celownika powoli (metry na sekundę),
   * pocisk leci `least` sekund i jeszcze po sekundzie na każde `speed` metrów, a kierowcy cały czas widzą, gdzie spadnie.
   * Każdy następny przy dziale wydłuża wszystkim ładowanie o `crowd`. Bez tego pierwszy wrak robił lawinę i do mety nie dojeżdżał nikt.
   */
  mortar: { near: 12, reach: 74, turn: 26, least: 0.8, speed: 55, blast: 4, reload: 3.5, crowd: 0.6, move: 70, prize: 500, lift: 3.6 },

  /**
   * Urwane koło i popsuta broń. `middle`: taka część promienia pojazdu to broń, a wszystko dalej to cztery rogi z kołami.
   * Bez koła pojazd jedzie najwyżej tak szybko (`top`) i sam skręca w stronę brakującego (`pull`, część pełnego skrętu), a bez przedniego słabiej słucha kierownicy (`front`).
   * Popsuta broń ładuje się tyle razy dłużej i strzela najwyżej o tyle radianów krzywo.
   */
  parts: { middle: 0.42, top: 0.9, pull: 0.2, front: 0.85, reload: 2, crooked: 0.1 },
  /** Punkt naprawy: wystarczy przejechać tak blisko niego. */
  pit: { r: 3 },

  /** Czołg taranuje od takiej prędkości zderzenia. */
  ram: { least: 5 },
};
