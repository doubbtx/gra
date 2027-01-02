/** Pani Halinka z kadr. Czyta komunikaty przez szczekaczkę na placu, bo nikt inny nie umie włączyć mikrofonu. */
export const NARRATOR = 'Halinka';

/**
 * Jej kwestie według chwili. Zatwierdził je autor gry i wszystkie są nagrane.
 */
export const NARRATOR_LINES = {
  auction: ['Przetarg uważam za uczciwy. Kto rzuci butem, ten wraca bez buta.'],
  junk: ['Inwentaryzacja magazynu. Kto się rusza, tego skreślam z listy.'],
  junkEnd: ['Ostatni szuka. Sprzętu ma być tyle, ile było.'],
  /** Palant: początek, nowy granat w kole i ktoś, kto wraca zza worków. */
  palant: ['Gramy w palanta. Piłki się skończyły, zostały granaty.', 'Kije są z inwentarza. Kto złamie, ten odbija głową.'],
  palantMore: ['Dokładam jeden. I tak był po terminie.'],
  palantBack: ['Zwolnienie lekarskie anulowane. Proszę wrócić do koła.'],
  /** Szlaban: początek i ostatnia runda. */
  szlaban: ['Szlaban otwarty. Zamknięty. Otwarty. No, mniej więcej.', 'Proszę nie stać na drodze. Innego miejsca nie ma.'],
  szlabanEnd: ['Ostatnia runda. Skierowania na ortopedię są u mnie.'],
  /** Poczta wojskowa: początek i ostatnia dostawa. */
  poczta: ['Przyszły paczki z domu. Co tyka, to nie od mamy.', 'Wydajemy pocztę. Kolejki nie ma, są łokcie.', 'Kurwa, coś tu tyka. A, włączone. Zapraszam po paczki.'],
  pocztaEnd: ['Ostatnia dostawa. Taśma wraca, bo kierowca nie podpisał.'],
  /** Łopatą w łeb: początek i końcówka, w której punkty rosną dwa razy szybciej. */
  lopata: ['Ćwiczenia w okopie. Kto wystaje, ten przestaje.', 'Głowy wystawiamy pojedynczo. Łopat starczy dla wszystkich.'],
  lopataEnd: ['Końcówka. Głowa liczy się teraz podwójnie.'],
  ceremony: ['Rozdanie medali. Kto nie dostał złotego, dostanie kapsel.', 'Żony proszę usiąść. Obie.', 'Proszę nie sikać za pomnikiem.', 'Panie generale, rozporek.'],
  ceremonyTank: ['Czołg jest pożyczony. Do piątku.'],
  /** Początek każdej minigry. */
  start: ['Ćwiczenia uznaje się za rozpoczęte. Kto nie podpisał listy, też bierze udział.', 'Kurwa, znowu oni. A, włączone. Dzień dobry.', 'Alkomat się zepsuł. Można zaczynać.'],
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
  /** Zamach na ministra: początek, zmiana stron i sobowtór w miejsce trafionego. */
  vip: ['Pan minister wita się z ludem. Nie wszyscy się ucieszą.'],
  vipSwap: ['Zmiana stron. Kto pilnował, ten teraz celuje.'],
  vipDouble: ['Minister cały i zdrowy. Wyjęliśmy następnego.'],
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
  leadDown: ['Prowadzący leży. Proszę nie deptać.', 'Lider odpadł. Zwolnienie do odbioru w pokoju osiem.', 'A taki był z siebie zadowolony.'],
  /** Ktoś trafia trzeci raz z rzędu. */
  streak: ['Trzeci pod rząd. Kończą mi się druki.', 'Proszę zwolnić. Nie nadążam z pieczątkami.'],
  self: ['Postrzelił się sam. Wpisuję: wypadek przy pracy.'],
  /** Zostało dokładnie dwadzieścia sekund. */
  lastSeconds: ['Zostało dwadzieścia sekund. Potem obiad.', 'Kończymy. Kto coś jeszcze chce, to teraz.', 'Dwadzieścia sekund. Kto nie zdąży, ten zdąży jutro.', 'Zostało dwadzieścia sekund. Ja już mam płaszcz.', 'Dwadzieścia sekund. Kurwa, gdzie ja mam klucze.', 'Zostało dwadzieścia sekund. Proszę się spieszyć z godnością.', 'Dwadzieścia sekund. Przegrywających proszę nie pocieszać.'],
  /** Zaraz koniec, ale nie wiadomo dokładnie kiedy. */
  closing: ['Kończymy. Kto coś jeszcze chce, to teraz.', 'Dość tego. Ja mam autobus za osiem.'],
  /** Będzie jeszcze jedna runda, a ta kończy się za dwadzieścia sekund. */
  roundSeconds: ['Dwadzieścia sekund do końca rundy. Przerwy na papierosa nie będzie.', 'Runda kończy się za dwadzieścia sekund. Zaległości odrobicie w następnej.', 'Za dwadzieścia sekund zmiana. Proszę po sobie posprzątać.'],
  timeUp: ['Koniec czasu. Łapy przy sobie.', 'Czas minął. Mój też, dwie godziny temu.', 'Koniec. Kto jeszcze strzela, ten zamiata.'],
  /** Odliczanie końca minigry. Kolejność ma znaczenie: pierwsza kwestia to „jeden”. Puszcza je `Synth.count`, a nie Announcer. */
  count: ['Jeden.', 'Dwa.', 'Trzy.', 'Cztery.', 'Pięć.', 'Sześć.', 'Siedem.', 'Osiem.', 'Dziewięć.', 'Dziesięć.'],
  submarine: ['Okręt przecieka. Wodę proszę oddawać sąsiadowi.', 'Schodzimy pod wodę. Okna proszę zamknąć.'],
  submarineNext: ['Druga runda. Kto utonął, ten się wytrze i siada.'],
  submarineBomb: ['Bomba głębinowa. Kto ma sucho, ten będzie miał mokro.'],
  scrap: ['Auta składamy z tego, co leży. Przegląd ważny do końca ulicy.', 'Prawa jazdy nie sprawdzam. Nie chcę wiedzieć.'],
  scrapRest: ['Przerwa. Można się pozbierać. Także z placu.'],
  scrapPress: ['Ściany ruszyły. Kto nie zdąży, idzie na wagę.'],
  heroes: ['Przyznano moce. Peleryny proszę oddać wyprane.', 'Latamy nad miastem. Kamienice potrącamy z żołdu.'],
  heroesHalf: ['Druga połowa. Miasta zostało mniej niż czasu.'],
  nail: ['Wieko samo się nie przybije. Palce liczymy przed i po.'],
  nailLast: ['Ostatni gwóźdź. Ten w środku prosi o ciszę.'],
  liar: ['Gramy w karty. Kłamać wolno, dać się złapać nie.', 'Rewolwer jest służbowy. Po użyciu proszę odłożyć.'],
  bomb: ['Bomba jest prawdziwa. Instrukcja trochę mniej.', 'Kto się boi, niech stanie dalej. W Niemczech na przykład.'],
  planes: ['Samoloty starsze ode mnie. Proszę nie szarpać.'],
  rally: ['Trasa przejezdna. Krowy uprzedzono na piśmie.'],
  /** Tylko wtedy, gdy jedzie Ogórek. */
  rallyOgorek: ['Pan Ogórek odda kluczyki.'],
  rallyLast: ['Ostatnie okrążenie. Hamulców i tak nikt nie używa.'],
  loop: ['Zaczynamy zmianę. Kto się zdubluje, ten robi za dwóch.'],
  parade: ['Defilada. Generałów proszę udawać ludzi.'],
  portrait: ['Świadek widział sprawcę. Rysujemy, zanim wytrzeźwieje.'],
  /** Wyniki każdej minigry: remis na szczycie, wygrana o punkt i wszyscy odpadli naraz. */
  tie: ['Remis. Nagrodę przetnę na pół.'],
  close: ['Jeden punkt różnicy. Ja bym się wstydziła.'],
  nobody: ['Nikt nie przeżył. Nareszcie cicho.'],
  /** Ostatni w tabeli wychodzi na pierwsze miejsce. */
  comeback: ['Ostatni wyszedł na pierwszego. Kontrola w drodze.'],
  /** Mapa: początek wojny, rozkazy, ostatnia runda, ostrzał z baterii i dwóch na pierwszym miejscu. */
  war: ['Wojna otwarta. Faktury zbieram od razu.', 'W poniedziałek kontrola. Schować ludzi.', 'Kurwa mać. Czy to już nadaje?'],
  orders: ['Wydajemy rozkazy. Po cichu, ściany mają szwagrów.', 'Czas na rozkazy. Kto nie umie czytać mapy, niech atakuje.', 'Panowie, ja wszystko słyszę.'],
  lastRound: ['Ostatnia runda wojny. Co kto ma zepsuć, to teraz.'],
  shelling: ['Ostrzał. Pranie proszę zebrać z balkonów.'],
  tiedLead: ['Dwóch na pierwszym miejscu. Biurko mam jedno.'],
  /** Czeka się na resztę. Gwiazdka to odgłos bez słów: siorbnięcie, ziewnięcie, westchnienie i chrząknięcie. */
  waiting: ['*herbata_1', '*ziewniecie_1', '*westchnienie_1', '*chrzakniecie_1'],
  /** Pokój. */
  roomJoin: ['Kolejny generał. Krzeseł już nie mam.', 'Nowy przyszedł. Proszę mu nie mówić, co tu robimy.'],
  roomLeft: ['Ktoś wyszedł. Liczymy łyżeczki.'],
  roomBack: ['Wrócił. Bez usprawiedliwienia.'],
  roomWait: ['Czekamy na jednego. Jak zawsze tego samego.'],
  reserve: ['Brakuje ludzi, więc dosiada się rezerwa.'],
  /** Podsumowanie wieczoru i następna wojna. */
  evening: ['Podsumowanie wieczoru. Rodzin prosimy nie zawiadamiać.', 'Wszystko policzone. Kto wygrał, ten wynosi butelki.'],
  /** Artyleria na ślepo: początek, ktoś właśnie dostał, komuś kichnął szeregowy, koniec strzelania i powtórka. */
  fog: ['Noc, nic nie widać. Czyli strzelamy jak zawsze.', 'Gdzie stoi wróg, nie wiadomo. Gdzie nasi, tym bardziej. Proszę strzelać.', 'Mapy są sprzed wojny. Nie powiem której.', 'Kto, kurwa, zgasił światło? A, noc. To zaczynamy.'],
  fogSilent: ['Nie odbiera. Pewnie je.', 'Stanowisko milczy. Wpisuję urlop.', 'Sygnał jest. Stanowiska nie ma.'],
  fogSneeze: ['Na zdrowie. Współrzędne zapisane.', 'Ktoś kichnął. Proszę nie dziękować, tylko uciekać.'],
  fogEnd: ['Przerwać ogień. Kto żyje, niech oddzwoni.'],
  fogFiles: ['Odtajniamy akta. Proszę nie patrzeć na kolegów.', 'Zaraz wyjdzie, kto w kogo. Skargi przyjmuję w poniedziałek.'],
  /** Cyrk garnizonowy: początek, trafiony szeregowy i ostatni numer. */
  cyrk: ['Cyrk przyjechał. A nie, to nasi.', 'Szeregowy zgłosił się na ochotnika. Jeszcze o tym nie wie.', 'Rzucamy obok szeregowego. Powtarzam: obok.', 'Kto trafi w szeregowego, ten pisze list do matki.'],
  cyrkHit: ['Żyje. Można dalej.', 'To było ucho. Ma drugie.', 'Proszę go nie dziurawić, jest na stanie.'],
  cyrkEnd: ['Ostatni numer. Wszystko liczy się podwójnie. Szeregowy też.'],
  /** Łap pałki: początek, ktoś złapał wszystkie sześć i ostatnia seria. */
  palki: ['Pałki spadają same. Tym razem wystarczy je złapać.', 'Badanie refleksu. Kto wczoraj pił, ten zobaczy dwanaście.', 'Sprzęt pożyczyła żandarmeria. Liczą każdą sztukę.'],
  palkiFull: ['Sześć na sześć. Proszę pokazać ręce.', 'Komplet. Żandarmeria prosi o zwrot.'],
  palkiEnd: ['Ostatnia seria. Lecą po dwie, rąk nie dokładamy.'],
  /** Olimpiada: otwarcie, każdy z dwunastu sportów i zakończenie. */
  olimpiada: ['Otwieram igrzyska. Dopingu nie badamy, bo nie ma czym.', 'Znicz zgasł dwa razy. Trzeci raz nie zapalam.', 'Liczy się udział. Tak mówią ci, co przegrali.', 'Stroje są w szatni. Został tylko rozmiar dziecięcy.'],
  olimpSprint: ['Sto metrów. Ostatni zamiata bieżnię.'],
  olimpWalk: ['Chód sportowy. Idziemy tak, jakby do toalety była kolejka.'],
  olimpHorse: ['Jeździectwo. Koni nie przydzielono, radzimy sobie sami.'],
  olimpVault: ['Skok o tyczce. Tyczka jest z anteny, więc dzisiaj bez telewizji.'],
  olimpHammer: ['Rzut kotłem. Grochówkę proszę wcześniej wylać.'],
  olimpLift: ['Podnoszenie ciężarów. Przepukliny zgłaszamy do piętnastej.'],
  olimpBike: ['Kolarstwo. Rowery są z komunii. Czyjej, nie wiem.'],
  olimpSki: ['Skoki narciarskie. Śniegu nie ma, ale spadać można.'],
  olimpSwim: ['Pływanie. Proszę nie pić, woda jest jeszcze po zeszłym turnusie.'],
  olimpDive: ['Skoki do wody. Najpierw sprawdzamy, czy jest woda.'],
  olimpRibbon: ['Gimnastyka ze wstążką. Kto się zaśmieje, ten jest następny.'],
  olimpFence: ['Szermierka. Masek nie ma, są durszlaki.'],
  olimpEnd: ['Koniec igrzysk. Medale proszę oddać, są na stanie.', 'Hymnu nie będzie. Wciągnęło kasetę.'],
  again: ['Jeszcze raz? Dobrze, ale piszę nadgodziny.'],
  /** Mapa: prowincja zmienia właściciela, losuje się minigra i koniec całej gry. */
  province: ['Prowincja przekazana. Klucze u portiera.'],
  draw: ['Losujemy następne zadanie. Reklamacji nie przyjmujemy.', 'Ktoś zostawił zęby na stołówce.', 'Pan generał ma telefon. Żona. Zła.', 'Ktoś mi podpierdolił zszywacz.'],
  /** Tylko wtedy, gdy gra Ogórek. */
  drawOgorek: ['Pan Ogórek znowu śpi w radiowozie.'],
  end: ['Koniec. Wygrał ten, co jeszcze stoi.', 'Kto zajebał mikrofon? A, mam.'],
} satisfies Record<string, readonly string[]>;

export type Announcement = keyof typeof NARRATOR_LINES;

/** Zwykłe chwile. Halinka odzywa się wtedy tylko po dłuższej ciszy, a o reszcie mówi zawsze. */
export const CASUAL: ReadonlySet<Announcement> = new Set<Announcement>(['cyrkHit', 'palkiFull', 'palantBack', 'fogSilent', 'fogSneeze', 'swap', 'shift', 'lead', 'leadDown', 'streak', 'self', 'comeback', 'closing', 'province', 'draw', 'drawOgorek', 'orders', 'shelling', 'tiedLead', 'waiting', 'roomJoin', 'roomLeft', 'roomBack', 'roomWait', 'reserve']);
