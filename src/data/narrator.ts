/** Pani Halinka z kadr. Czyta komunikaty przez szczekaczkę na placu, bo nikt inny nie umie włączyć mikrofonu. */
export const NARRATOR = 'Halinka';

/**
 * Jej kwestie według chwili. Zatwierdził je autor gry i wszystkie są nagrane.
 * Dwie nagrane nie mają już swojej chwili, bo Tor pułapek ma nowe zasady: o stawianiu pułapek i o własnej pułapce.
 */
export const NARRATOR_LINES = {
  airdrop: ['Skaczemy z samolotu do oprysków. Spadochron otwieramy dla siebie, a nie dla rodziny.'],
  airdropEnd: ['Ostatni skok. Lądowanie w dziurze nie zwalnia z pracy.'],
  auction: ['Przetarg uważam za uczciwy. Kto rzuci butem, ten wraca bez buta.'],
  auctionEnd: ['Ostatnia skrzynia, liczona podwójnie. Zwrotów nie przyjmujemy.'],
  corporal: ['Po ciszy nocnej nikt nie wychodzi. Dla mnie dwie butelki.'],
  corporalEnd: ['Kapral robi się nerwowy. Ja też, bo sklep zamykają.'],
  junk: ['Inwentaryzacja magazynu. Kto się rusza, tego skreślam z listy.'],
  junkEnd: ['Ostatni szuka. Sprzętu ma być tyle, ile było.'],
  ceremony: ['Rozdanie medali. Kto nie dostał złotego, dostanie kapsel.'],
  ceremonyTank: ['Czołg jest pożyczony. Do piątku.'],
  /** Początek każdej minigry. */
  start: ['Ćwiczenia uznaje się za rozpoczęte. Kto nie podpisał listy, też bierze udział.', 'Kurwa, znowu oni. A, włączone. Dzień dobry.'],
  oneBullet: ['Uwaga, uwaga. Starczyło po jednym naboju na osobę. Proszę się nie pchać.'],
  ball: ['Bal uznaje się za otwarty. Krzesła wydajemy do odwołania.'],
  /** Zawody snajperskie: początek i złoty krasnal na łące. */
  range: ['Strzelamy do celów. Krowa nie jest celem.'],
  gnome: ['Wystawiono złotego krasnala. Proszę go nie oszczędzać.'],
  /** Dyktando: początek, ostatnie zadanie i słowo, którego nikt nie napisał. */
  dictation: ['Dyktando. Ściągać może tylko komisja.'],
  sentence: ['Teraz całe zdanie. Proszę się skupić.'],
  blank: ['Nikt nie napisał. Wpiszę, że wszyscy byli na przepustce.'],
  /** Egzamin: początek i ostatnie pytanie. */
  exam: ['Egzamin na generała. Ściągi proszę oddać po wszystkim, komisja też chce zdać.'],
  examLast: ['Ostatnie pytanie, za podwójne punkty. Komisja chce do domu.'],
  /** Załoga: początek i nowe pary w czołgach. */
  crew: ['Załogi do czołgów. Działkowców przeproszono z góry.'],
  crewSwap: ['Zmiana załóg. Proszę wytrzeć siedzenie po koledze.'],
  /** Przemyt: początek i ostatnia taśma. */
  smuggle: ['Odprawa celna. Kto wiezie butelkę, ten ją u mnie zostawia.'],
  smuggleLast: ['Ostatnia taśma, butelki liczą się podwójnie. Ja też liczę.'],
  /** Enigma: początek i ostatni szyfr. */
  enigma: ['Łamiemy szyfry. Kto złamie maszynę, ten za nią płaci.'],
  enigmaLast: ['Ostatni szyfr. Litery się powtarzają, tak jak zebrania.'],
  /** Zawody snajperskie: wszyscy dostają drugą broń. */
  rearm: ['Zmiana broni. Poprzednią proszę odłożyć, a nie rzucić w kolegę.'],
  /** Składanie broni: początek i ostatnia broń. */
  assembly: ['Części są na stole, instrukcja pod grochówką. Kto pierwszy, ten strzela.'],
  assemblyLast: ['Ostatnia broń. Jak komuś zostaną części, to ja nic nie widziałam.'],
  /** VIP: początek i zmiana stron. */
  vip: ['Pan minister otwiera rondo. Osoby z tortem proszone są o cofnięcie się.'],
  vipSwap: ['Zmiana stron. Kto pilnował, ten teraz rzuca.'],
  /** Warsztat: początek i pierwszy pojazd za bramą. */
  workshop: ['Pojazdy są prawie sprawne. Czego brakuje, tego szukamy u kolegi.'],
  workshopOut: ['Pierwszy wyjechał. Reszta ma dwadzieścia sekund i klucz francuski.'],
  /** Zamiana: czapki przeskakują. */
  swap: ['Zamiana. Reklamacji ciał nie przyjmujemy.', 'Proszę zmienić głowę. Dziękuję.'],
  /** Pętla: następna zmiana. */
  shift: ['Kopie zostają po godzinach. Nadgodzin nie płacimy.'],
  /** Ktoś inny wychodzi na prowadzenie. */
  lead: ['Zmiana na prowadzeniu. Poprzedni proszony o zdanie czapki.', 'Mamy nowego lidera. Premii nie przewidziano.'],
  /** Prowadzący oberwał. */
  leadDown: ['Prowadzący leży. Proszę nie deptać.', 'Lider odpadł. Zwolnienie do odbioru w pokoju osiem.'],
  /** Ktoś trafia trzeci raz z rzędu. */
  streak: ['Trzeci pod rząd. Kończą mi się druki.', 'Proszę zwolnić. Nie nadążam z pieczątkami.'],
  self: ['Postrzelił się sam. Wpisuję: wypadek przy pracy.'],
  /** Zostało dokładnie dwadzieścia sekund. */
  lastSeconds: ['Zostało dwadzieścia sekund. Potem obiad.', 'Kończymy. Kto coś jeszcze chce, to teraz.'],
  /** Zaraz koniec, ale nie wiadomo dokładnie kiedy. */
  closing: ['Kończymy. Kto coś jeszcze chce, to teraz.'],
  /** Tor pułapek: następny i ostatni bieg oraz bieg, w którym nikt nie dobiegł. */
  run: ['Tor przejezdny. Do wczoraj.'],
  lastRun: ['Ostatni bieg. Potem zamykam.'],
  nobody: ['Nikt nie dobiegł. Napiszę, że tor był za długi.'],
  /** Mapa: prowincja zmienia właściciela, losuje się minigra i koniec całej gry. */
  province: ['Prowincja przekazana. Klucze u portiera.'],
  draw: ['Losujemy następne zadanie. Reklamacji nie przyjmujemy.'],
  end: ['Koniec. Wygrał ten, co jeszcze stoi.', 'Dziękuję wszystkim. Mundury do prania, czapki do zwrotu.'],
} satisfies Record<string, readonly string[]>;

export type Announcement = keyof typeof NARRATOR_LINES;
