# Głosy do gry „Za dużo generałów”

Kim są postacie, jak brzmią, co mówią i jak nazwać pliki. Zasady pracy są w [PROMPT.md](PROMPT.md), odgłosy i muzyka w [EFFECTS.md](EFFECTS.md), a wszystkie nazwy plików naraz w [files.csv](files.csv).

## O grze

Gra imprezowa w przeglądarce dla 5–8 znajomych. Ośmiu generałów z wojska, w którym jest więcej generałów niż naboi, strzela do siebie, biega po torze z pułapkami, bije się krzesłami na balu i kłóci o prowincje na mapie. Wygląda jak kanciasta kreskówka 3D, a humor jest czarny, wulgarny i bardzo polski.

Śmieszy to, że nikt się nie wygłupia. Oni mówią serio, zmęczonym głosem, jak faceci w pracy. Wzorem jest podsłuchana rozmowa pod magazynem, a nie kabaret.

## Zasady nagrań głosu

**Aktorstwo**
- Mowa ma brzmieć jak zwykła rozmowa: z oddechem, zawahaniem i zjedzoną końcówką. Żadnego lektora z reklamy.
- „Kurwa” i „chuj” to przecinki, a nie okrzyki. Nie akcentuj ich mocniej niż reszty, chyba że wskazówka mówi inaczej.
- Westchnienie, sapnięcie albo krótka pauza są mile widziane. Dodatkowe słowa nie.
- Każde słowo musi być zrozumiałe za pierwszym razem, bo w grze jest głośno.
- Nie naśladuj głosu żadnej prawdziwej osoby. Nagrywaj tylko ludzi, którzy się na to zgodzili.

**Plik**
- WAV, mono, 48 kHz, 24 bity (16 też wystarczy). Jeden plik to jedna kwestia, nazwa z tabeli.
- Czysty głos: bez muzyki, pogłosu i efektów. Odległość i echo dodaje gra.
- Najwyżej 0,1 s ciszy na początku i 0,2 s na końcu. Długość zwykle 1–4 sekundy.
- Podobna głośność wszystkich plików, około -16 LUFS, szczyt najwyżej -1,5 dB. Trąba też, bo jego krzyk ma być słychać w barwie, a nie w głośności.
- Licencja narzędzia musi pozwalać na użycie nagrań w publicznej grze. Zapisz, czym je zrobiono.

**Gdy narzędzie ma jedno pole**, wklej tak:

```
[Prompt głosu postaci]
Delivery: [Jak zagrać]
Say exactly this in Polish: [Kwestia]
```

## Kto kiedy mówi

Głosy nie mogą się wysypywać jeden na drugi, więc w gotowej grze podział będzie taki. Pilnuje tego programista, tu jest po to, żeby było wiadomo, co jest najważniejsze:

- **Generałowie** odzywają się tylko w przełomowych momentach: jeden na starcie, gdy ktoś straci cały stos czapek, gdy ktoś załatwi sam siebie, gdy oberwie prowadzący i gdy ktoś wygra.
- **Narratorka** mówi, co się dzieje w całej grze: kto prowadzi, ile zostało czasu, co teraz.
- Naraz mówi jedna osoba, a między kwestiami jest co najmniej 8 sekund ciszy. Wyjątkiem jest zwycięzca.
- Przy zwykłym pudle, pchnięciu albo pustej broni słychać same dźwięki.

**Etap 1** to 97 nagrań i on wystarczy, żeby gra żyła. **Etap 2** to 88 nagrań na zapas, żeby kwestie rzadziej się powtarzały.

## Żeby się nie mylili

Ośmiu facetów w podobnym wieku łatwo zlewa się w jednego. Każdy musi być do poznania po jednym słowie:

| Generał | Wiek | Wysokość | Tempo | Czym się wyróżnia |
|---|---|---|---|---|
| Klopsik | 58 | niski, ok. 105 Hz | średnie | ciepły, konspiracyjny, z kącika ust |
| Pompa | 55 | baryton, ok. 125 Hz | dostojne, potem się sypie | teatralny, próżny, dźwięczny |
| Kartofel | 60 | najniższy, ok. 85 Hz | wolne, z zadyszką | głęboki, chropowaty, sapiący |
| Ogórek | 52 | wyższy, ok. 140 Hz | chwiejne, raz szybko, raz wolno | zachrypnięty, pijany, pogodny |
| Wąsalski | 74 | ok. 115 Hz, skrzypiący | wolne, z ciężarem | stary, suchy, zgorzkniały |
| Guzik | 45 | najwyższy z mówiących, ok. 150 Hz | szybkie | gładki, nosowy, handlowy |
| Trąba | 62 | krzyk z piersi, 180-220 Hz | szarpane, jak komendy | zawsze wrzeszczy, zdarte gardło |
| Kapeć | 63 | ok. 100 Hz, płaski | najwolniejsze | cichy, senny, zrezygnowany |

Wysokości to cel, nie wymóg. Ważne, żeby różnice między postaciami było słychać.

## gen. Klopsik

**Historia.** Kwatermistrz od dwudziestu sześciu lat. W tym czasie z magazynu zniknęło czterysta kocy, trzy kuchnie polowe i jeden kwatermistrz przed nim. Papiery zawsze się zgadzają, bo pisze je sam, a braki zjadają myszy. Na każdego patrzy jak na klienta i od razu widzi, ile dostanie za jego buty. Nie jest zły. Oddałby wszystko, gdyby ktoś poprosił. No, połowę.

**Jak mówi.** Mówi ciszej, niż trzeba, jakby handlował z bagażnika. Przekleństwa wypowiada bez złości, jak przecinki. Podnosi głos tylko wtedy, gdy ktoś zbliża się do jego szafek.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): cmoknięcie przy wycenie, krótki śmiech przez nos, sapnięcie przy schylaniu.

**Prompt głosu**

```
Polish man, 58, heavyset army quartermaster. Low warm chesty voice, slightly oily and confidential, speaks from the corner of his mouth as if selling something from a car boot. Relaxed medium pace, sly smile in the voice. Native Polish speaker, everyday conversation, close microphone, dry room.
```

**Kwestie próbne:** „O, buty zajebiste. To ja biorę.” „Dobra, chuj, wpisze się, że nie było.” „Dobra, oddam. Połowę oddam.”

### Klopsik: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `klopsik_kill_1.wav` | Trafił rywala i zabiera mu czapkę | O, buty zajebiste. To ja biorę. | delighted appraisal of the boots, whistle in the voice, then instant decision |
| `klopsik_kill_2.wav` | Trafił rywala i zabiera mu czapkę | Za tę czapkę to ze dwie stówki będą. | mental arithmetic, licking his lips, greedy and quiet |
| `klopsik_kill_3.wav` | Trafił rywala i zabiera mu czapkę | Nie wierzgaj, bo mi mundur pobrudzisz! | fussy annoyance, protecting merchandise, not anger |
| `klopsik_miss_1.wav` | Spudłował | Kurwa, a już miałem na niego kupca. | pained whisper, a deal just fell through |
| `klopsik_miss_2.wav` | Spudłował | Dobra, chuj, wpisze się, że nie było. | quick bureaucratic solution, shrugging |
| `klopsik_miss_3.wav` | Spudłował | Dobra, wpiszę, że myszy zjadły. | very calm lie he has used a hundred times |
| `klopsik_die_1.wav` | Został trafiony | Tylko mi się nie wpierdalać do szafek! | sudden panic with his last breath, only the lockers matter |
| `klopsik_die_2.wav` | Został trafiony | Dobra, oddam. Połowę oddam. | grudging surrender, pause, then haggling even now |
| `klopsik_start_1.wav` | Początek meczu | Dobra, kto komu i za co? | brisk and businesslike, as if splitting a bill |
| `klopsik_self_1.wav` | Trafił sam siebie | W raporcie piszcie, że wróg. | dictating a report, calm and experienced at this |
| `klopsik_knocked_1.wav` | Ktoś strącił mu czapki | Własnych, kurwa, nie masz? | hissed accusation, moral high ground of a thief |
| `klopsik_win_1.wav` | Wygrał | Sam jestem, kurwa, w szoku. | honest, hushed, slowly starting to smile |
| `klopsik_map-steal_1.wav` | Mapa: zabiera komuś prowincję | No co? Trzeba było pilnować. | innocent, hands spread, not sorry at all |
| `klopsik_map-win_1.wav` | Mapa: wygrał całą kampanię | Wszystko moje. I kto to teraz posprząta? | proud for one second, then sees the mess |

### Klopsik: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `klopsik_kill_4.wav` | Trafił rywala i zabiera mu czapkę | Tobie to już i tak niepotrzebna. | friendly and reasonable, already taking the hat |
| `klopsik_miss_4.wav` | Spudłował | Krzywe to jakieś, chuja się tym trafi. | examining the gun, blaming the equipment, muttering |
| `klopsik_die_3.wav` | Został trafiony | I po chuj ja się wychylałem. | groan, regret, talking to himself |
| `klopsik_die_4.wav` | Został trafiony | Starej powiedzcie, że delegacja. | whispered instruction to an accomplice, practical |
| `klopsik_tackle_1.wav` | Staranował kogoś | I co? I chuja masz, nie nabój. | smug, short questions, enjoying it quietly |
| `klopsik_back_1.wav` | Wraca do gry po trafieniu | Żadne światełko. Kolejka była. | disappointed report from the afterlife, dry |
| `klopsik_empty_1.wav` | Strzela, a broń jest pusta | No i chuj, nie ma. | checking a shelf he emptied himself, shrugging |
| `klopsik_map-robbed_1.wav` | Mapa: stracił prowincję | No i co ja teraz żonie powiem? | small lost voice, real fear of his wife |
| `klopsik_map-breach_1.wav` | Mapa: rozwala płot | Nowy był? No to już nie jest. | fake sympathy, inspecting the broken fence |
| `klopsik_map-trapper_1.wav` | Mapa: ktoś wpadł w jego pułapkę | Ja pierdolę, to naprawdę zadziałało? | amazed that equipment from his store works |
| `klopsik_map-item_1.wav` | Mapa: dostał przedmiot | Biorę, zanim się ktoś doliczy. | fast whisper, hiding it under his coat |
| `klopsik_map-last_1.wav` | Mapa: ostatni w kampanii | Małe, ale za to czynsz niski. | finding the bright side, estate agent optimism |

## gen. Pompa

**Historia.** Prowadził sto dwanaście defilad i ani jednej wojny. Husarskie skrzydła kupił z własnej kieszeni i odlicza je od podatku. Umie maszerować, salutować i ładnie stać, a na resztę jest regulamin. Najbardziej boi się nie śmierci, tylko błota na mundurze. Kiedy coś mu się przypadkiem uda, rozgląda się, czy ktoś to widział. Nikt nie widział.

**Jak mówi.** Zaczyna jak spiker na akademii, a przy pierwszej niespodziance wychodzi z niego zwykły facet. Żart jest właśnie w tym pęknięciu, więc musi być słychać oba głosy.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): dumne odchrząknięcie, wciągnięcie brzucha, urażone „hm”.

**Prompt głosu**

```
Polish man, 55, vain parade general. Resonant theatrical baritone, puffed-up and dignified, carefully articulated like a master of ceremonies, but his dignity cracks into an ordinary surprised man the moment something goes wrong. Native Polish speaker, natural acting, close microphone, dry room.
```

**Kwestie próbne:** „No i chuj, i nikt nie widział, jak ładnie.” „Na defiladzie to nikt tak nie lata.” „No i cały mundur w pizdu.”

### Pompa: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `pompa_kill_1.wav` | Trafił rywala i zabiera mu czapkę | Nogi razem, jak już leżysz. | inspecting the fallen like a guard of honour, strict and tidy |
| `pompa_kill_2.wav` | Trafił rywala i zabiera mu czapkę | No i chuj, i nikt nie widział, jak ładnie. | proud, looks around for witnesses, crushed |
| `pompa_miss_1.wav` | Spudłował | Nikt mi nie mówił, że to trzeba umieć. | offended that nobody warned him, slightly whining |
| `pompa_miss_2.wav` | Spudłował | Na defiladzie to nikt tak nie lata. | watching the bullet fly off, professional parade criticism |
| `pompa_die_1.wav` | Został trafiony | No i cały mundur w pizdu. | heartbroken, not about himself but about the uniform |
| `pompa_start_1.wav` | Początek meczu | Dobra, kto ma mapę? Nikt? Zajebiście. | dignified question, waits for an answer, silence, then dry defeated "zajebiście" |
| `pompa_self_1.wav` | Trafił sam siebie | Kto mi to w ogóle dał do ręki? | indignant, looking at the gun as if someone else is to blame |
| `pompa_knocked_1.wav` | Ktoś strącił mu czapki | No weź, no. Tak ładnie stały. | whining, hurt pride, almost a child |
| `pompa_win_1.wav` | Wygrał | I kto się, kurwa, nie nadaje? No kto? | triumph over everyone who ever doubted him, second question savoured |
| `pompa_map-win_1.wav` | Mapa: wygrał całą kampanię | Wszystko moje. I kto to teraz posprząta? | proud for one second, then sees the mess |

### Pompa: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `pompa_kill_3.wav` | Trafił rywala i zabiera mu czapkę | O kurwa, trafiłem. No nie wierzę. | genuine shock, voice jumps up, then hushed disbelief |
| `pompa_kill_4.wav` | Trafił rywala i zabiera mu czapkę | Przepraszam. A nie, jednak nie. | automatic polite apology, short pause, changes his mind coldly |
| `pompa_miss_3.wav` | Spudłował | To był ostrzegawczy. | instant dignified lie, chin up, no hesitation |
| `pompa_die_2.wav` | Został trafiony | O. To chyba we mnie. | small surprised "o", pause, polite realisation |
| `pompa_die_3.wav` | Został trafiony | A szło tak dobrze. No, nie szło. | wistful and grand, pause, honest correction in a small voice |
| `pompa_tackle_1.wav` | Staranował kogoś | O, coś ci wypadło. | fake courtesy, light and airy, pointing with a glove |
| `pompa_back_1.wav` | Wraca do gry po trafieniu | Dobra. To teraz ja. | collects himself, short pause, tries to sound heroic |
| `pompa_empty_1.wav` | Strzela, a broń jest pusta | Pif. No co, może nie zauważy. | says the gunshot aloud with dignity, then whispers sideways |
| `pompa_map-take_1.wav` | Mapa: zajmuje pustą prowincję | Ładnie tu. Znaczy chujowo, ale moje. | admiring the view, then an honest correction |
| `pompa_map-robbed_1.wav` | Mapa: stracił prowincję | No i co ja teraz żonie powiem? | small lost voice, real fear of his wife |
| `pompa_map-trapped_1.wav` | Mapa: wpadł w pułapkę | Halo? Wyciągnie mnie ktoś? | polite call from the bottom of a hole, dignity gone |
| `pompa_map-item_1.wav` | Mapa: dostał przedmiot | O, dla mnie? No nie trzeba było. | theatrical modesty, already reaching for it |
| `pompa_map-last_1.wav` | Mapa: ostatni w kampanii | Małe, ale za to czynsz niski. | finding the bright side, estate agent optimism |

## gen. Kartofel

**Historia.** Szef kuchni polowej, sto dwadzieścia kilo przed obiadem. Od trzydziestu lat gotuje jedną zupę. To cały czas ta sama zupa, tylko dolewa. Nikt nie wie, co w niej jest, a kto zapytał, ten dostał dokładkę. O ludziach myśli w porcjach. Fartucha nie prał od przysięgi, bo wtedy rozpadłby się dowód.

**Jak mówi.** Ciągle lekko zdyszany, jakby właśnie wniósł kocioł po schodach. Nic go nie dziwi i nic go nie wzrusza. Najstraszniejsze rzeczy mówi tonem „podać chleba?”.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): ciężki oddech przez nos, mlaśnięcie, stęknięcie przy każdym ruchu.

**Prompt głosu**

```
Polish man, 60, very fat army cook, 120 kilos. Extremely deep gravelly bass, thick and wheezy, slightly out of breath, slow and completely unbothered, as if talking over a pot of soup. Audible heavy breathing between phrases. Native Polish speaker, everyday conversation, close microphone, dry room.
```

**Kwestie próbne:** „No, jedna porcja mniej do wydania.” „Gorsze rzeczy w tej zupie pływały.” „Zupę zamieszajcie. Albo nie, chuj z nią.”

### Kartofel: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `kartofel_kill_1.wav` | Trafił rywala i zabiera mu czapkę | No, jedna porcja mniej do wydania. | counting portions, satisfied, purely practical |
| `kartofel_kill_2.wav` | Trafił rywala i zabiera mu czapkę | Gorsze rzeczy w tej zupie pływały. | low chuckle, comforting in the worst possible way |
| `kartofel_miss_1.wav` | Spudłował | Kurwa, ręce mam całe w smalcu! | angry at his greasy hands, wiping them on the apron |
| `kartofel_miss_2.wav` | Spudłował | No to chuj, obiadu dzisiaj nie będzie. | final verdict, threatening everybody at once |
| `kartofel_die_1.wav` | Został trafiony | Dobra, sami se gotujcie. | insulted, throws the ladle down |
| `kartofel_die_2.wav` | Został trafiony | Zupę zamieszajcie. Albo nie, chuj z nią. | last instruction, important, then gives up on it |
| `kartofel_start_1.wav` | Początek meczu | Ja tu tylko za kolegę. | flat excuse, slightly out of breath, not his shift |
| `kartofel_self_1.wav` | Trafił sam siebie | Tylko żonie nie mówcie. | sudden worry, lowered voice, the only thing he fears |
| `kartofel_knocked_1.wav` | Ktoś strącił mu czapki | Kurwa, tyle to zbierałem! | real heartbreak, voice cracks on "tyle" |
| `kartofel_win_1.wav` | Wygrał | I po chuj mi teraz tyle czapek? | puzzled, arms full of hats, practical problem |
| `kartofel_map-steal_1.wav` | Mapa: zabiera komuś prowincję | Nie płacz, i tak tu nic nie było. | comforting in a heavy, useless way |
| `kartofel_map-win_1.wav` | Mapa: wygrał całą kampanię | Wszystko moje. I kto to teraz posprząta? | proud for one second, then sees the mess |

### Kartofel: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `kartofel_kill_3.wav` | Trafił rywala i zabiera mu czapkę | I kto to teraz będzie sprzątał? | annoyed housekeeper looking at a mess, heavy breath |
| `kartofel_miss_3.wav` | Spudłował | No i cały przydział poszedł. | heavy sigh, as if the whole pot was spilled |
| `kartofel_die_3.wav` | Został trafiony | Dobra, wygrałeś. Idź już. | slow, wheezing, waving someone away |
| `kartofel_tackle_1.wav` | Staranował kogoś | Sto dwadzieścia kilo idzie, kurwa, uwaga. | out of breath and rolling, matter-of-fact warning that comes too late, short pauses before "kurwa" and "uwaga" |
| `kartofel_back_1.wav` | Wraca do gry po trafieniu | Teraz to się wkurwiłem. | quiet and dangerous, no shouting at all |
| `kartofel_empty_1.wav` | Strzela, a broń jest pusta | No i po chuj ja to w ogóle noszę? | philosophical complaint, heavy breath, to himself |
| `kartofel_map-robbed_1.wav` | Mapa: stracił prowincję | Ale tam były moje kapcie! | sudden pain, the only thing he really cared about |
| `kartofel_map-trapper_1.wav` | Mapa: ktoś wpadł w jego pułapkę | Siedź tam, obiad ci zrzucimy. | kind host voice, looking down into the hole |
| `kartofel_map-item_1.wav` | Mapa: dostał przedmiot | Co to jest i czemu cieknie? | suspicious sniff, short pause before the leak |
| `kartofel_map-last_1.wav` | Mapa: ostatni w kampanii | Dobra, pierdolę, idę na emeryturę. | final decision, takes off the hat |

## gen. Ogórek

**Historia.** Na przysiędze był trzeźwy i do dziś nie wie, na co przysięgał. Został generałem, bo podpisał listę obecności w złej rubryce, a potem głupio było to odkręcać. Pije zawsze za kolegę, chociaż koledzy proszą, żeby przestał. Wojnę traktuje jak bar, w którym zaraz zamkną. Nikomu nie życzy źle. Po prostu widzi dwóch i strzela w środek.

**Jak mówi.** Pijany jak człowiek, który udaje trzeźwego, a nie jak klaun z kabaretu. Bełkot ma być lekki, a każde słowo zrozumiałe. Szczerze się dziwi, jest serdeczny, gubi wątek w połowie zdania.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): zduszone czknięcie, chichot, długie „yyy”.

**Prompt głosu**

```
Polish man, 52, skinny and permanently tipsy army general. Raspy, hoarse, higher-pitched voice, friendly and genuinely surprised by everything, slightly slurred but every word understandable, uneven tempo, trying to sound sober. Native Polish speaker, natural acting, not a comedy sketch, close microphone, dry room.
```

**Kwestie próbne:** „O kurwa, to nabite było?” „Dwóch was było, to jebnąłem w środek.” „No to po maluchu, za kolegę.”

### Ogórek: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `ogorek_kill_1.wav` | Trafił rywala i zabiera mu czapkę | O kurwa, to nabite było? | total shock, sobering up for one second |
| `ogorek_kill_2.wav` | Trafił rywala i zabiera mu czapkę | To ty nie jesteś ten drugi? | squinting, honestly confused, apologetic |
| `ogorek_kill_3.wav` | Trafił rywala i zabiera mu czapkę | No to po maluchu, za kolegę. | warm toast, raising a small glass |
| `ogorek_miss_1.wav` | Spudłował | Dwóch was było, to jebnąłem w środek. | explains his logic proudly, it made sense to him |
| `ogorek_miss_2.wav` | Spudłował | Na trzeźwo to bym w ogóle nie trafił. | thoughtful, defending his method |
| `ogorek_die_1.wav` | Został trafiony | O, już zamykają? | fading out, thinks the bar is closing, a bit sad |
| `ogorek_start_1.wav` | Początek meczu | No i po chuj ja dzisiaj wstawałem. | hungover, long sigh first, starts quietly, stress on "po chuj", trails off |
| `ogorek_self_1.wav` | Trafił sam siebie | Ja to jednak głupi chuj jestem. | quiet honest reflection, no self-pity, small chuckle |
| `ogorek_knocked_1.wav` | Ktoś strącił mu czapki | Kurwa, tyle to zbierałem! | real heartbreak, voice cracks on "tyle" |
| `ogorek_win_1.wav` | Wygrał | No, to kto dzisiaj stawia? | rubbing his hands, warm and hopeful |
| `ogorek_map-steal_1.wav` | Mapa: zabiera komuś prowincję | Tylko na chwilę biorę. No, może dwie. | friendly, borrowing, then adds more time |
| `ogorek_map-win_1.wav` | Mapa: wygrał całą kampanię | No i po wojnie. To ja idę spać. | content yawn, the war was just a delay before bed |

### Ogórek: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `ogorek_kill_4.wav` | Trafił rywala i zabiera mu czapkę | O, czapka. Ładna. | childlike delight, tiny pause, then sincere "ładna" |
| `ogorek_miss_3.wav` | Spudłował | Blisko. Kurwa, nawet dość blisko. | impressed with himself, nodding, second sentence proud |
| `ogorek_miss_4.wav` | Spudłował | Dobra, wiem, gdzie leży. Chyba wiem. | confident start, pause, confidence disappears |
| `ogorek_die_2.wav` | Został trafiony | No i chuj, no i cześć. | cheerful shrug, saying goodbye at a party |
| `ogorek_die_3.wav` | Został trafiony | Zajebiście. Przynajmniej se odpocznę. | relieved exhale, sincerely happy about the rest |
| `ogorek_tackle_1.wav` | Staranował kogoś | Ja z rozpędu. Samo poszło. | innocent, a bit proud, slightly slurred |
| `ogorek_back_1.wav` | Wraca do gry po trafieniu | Dobra, na czym skończyliśmy? | chirpy, as if back from the toilet |
| `ogorek_empty_1.wav` | Strzela, a broń jest pusta | A, no tak. Pusty. | gun just clicked, slow realisation, no surprise |
| `ogorek_map-robbed_1.wav` | Mapa: stracił prowincję | No i co ja teraz żonie powiem? | small lost voice, real fear of his wife |
| `ogorek_map-breach_1.wav` | Mapa: rozwala płot | Ja tylko oglądam. Samo się urwało. | innocent, with a plank in his hand |
| `ogorek_map-blocked_1.wav` | Mapa: atak odbity blachą | No nie, blachę dał. No weź. | deflated, like a child cheated in a game |
| `ogorek_map-last_1.wav` | Mapa: ostatni w kampanii | Małe, ale za to czynsz niski. | finding the bright side, estate agent optimism |

## gen. Wąsalski

**Historia.** Czterdzieści lat służby, z tego trzydzieści osiem w tym samym fotelu. Dawniej wszystko było lepsze: czołgi, kiełbasa i wróg. Zapytany o szczegóły, macha ręką. Legitymację nosi na sercu, chociaż instytucji, która ją wydała, już nie ma. Nie zgadza się na demokrację, telefony i na to, że go trafiono. Kiedyś by nie trafili.

**Jak mówi.** Emeryt w kolejce do lekarza, któremu ktoś wszedł przed nosem. Nie krzyczy, tylko wydaje wyroki. Na „kiedyś” i „za komuny” głos mu mięknie, a zaraz potem znów twardnieje.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): suchy kaszel, pogardliwe prychnięcie, westchnienie z jękiem.

**Prompt głosu**

```
Polish man, 74, bitter old general. Dry, creaky, aged voice with vocal fry, slightly nasal, slow and heavy, contemptuous of everything modern, speaks like a pensioner complaining in a queue. Quiet authority, never shouts. Native Polish speaker, everyday conversation, close microphone, dry room.
```

**Kwestie próbne:** „Kiedyś to by cię za to zamknęli.” „Czterdzieści lat służby i takie gówno.” „Wzrok już nie ten. Nabój też nie.”

### Wąsalski: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `wasalski_kill_1.wav` | Trafił rywala i zabiera mu czapkę | Kiedyś to by cię za to zamknęli. | stern verdict, longing for the old days |
| `wasalski_kill_2.wav` | Trafił rywala i zabiera mu czapkę | I na chuj ci była ta demokracja? | contemptuous rhetorical question, slow, stress on "demokracja" |
| `wasalski_kill_3.wav` | Trafił rywala i zabiera mu czapkę | Za moich czasów to się, kurwa, uciekało. | nostalgic pride, soft at first, hard on "uciekało" |
| `wasalski_miss_1.wav` | Spudłował | Czterdzieści lat służby i takie gówno. | bitter summary of an entire career |
| `wasalski_miss_2.wav` | Spudłował | Wzrok już nie ten. Nabój też nie. | melancholy, pause, blames the bullet too |
| `wasalski_die_1.wav` | Został trafiony | Za komuny by mnie tak nie zajebali. | outraged that even dying has become worse |
| `wasalski_die_2.wav` | Został trafiony | A legitymację to sobie zostawię! | clutching his chest pocket, last stubborn point |
| `wasalski_start_1.wav` | Początek meczu | Jeden? No chyba was pojebało. | disbelief, looking at the single bullet in his palm, first word is a flat question |
| `wasalski_self_1.wav` | Trafił sam siebie | Kto mi to w ogóle dał do ręki? | indignant, looking at the gun as if someone else is to blame |
| `wasalski_knocked_1.wav` | Ktoś strącił mu czapki | Te z dołu były moje. Znaczy, moje moje. | arguing his claim, gets tangled, insists on the last word |
| `wasalski_win_1.wav` | Wygrał | No i co, i to już? I chuj, i tyle? | underwhelmed, looking around, expected more from life |
| `wasalski_map-win_1.wav` | Mapa: wygrał całą kampanię | No i po wojnie. To ja idę spać. | content yawn, the war was just a delay before bed |

### Wąsalski: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `wasalski_kill_4.wav` | Trafił rywala i zabiera mu czapkę | Dobra, następny. | bored clerk calling the next person in a queue |
| `wasalski_miss_3.wav` | Spudłował | Ja pierdolę, no obok samego łba. | through his teeth, bitter, stress on "samego łba" |
| `wasalski_tackle_1.wav` | Staranował kogoś | Gdzie się, kurwa, pchasz, jak ja idę? | offended old man in a narrow corridor, slow and heavy |
| `wasalski_back_1.wav` | Wraca do gry po trafieniu | Teraz to się wkurwiłem. | quiet and dangerous, no shouting at all |
| `wasalski_empty_1.wav` | Strzela, a broń jest pusta | Zacięło się, kurwa, czy jak? | shaking and hitting the gun, irritated |
| `wasalski_map-take_1.wav` | Mapa: zajmuje pustą prowincję | Dobra, biorę. Kto to będzie kosił? | takes it with a grunt, worried about the lawn |
| `wasalski_map-robbed_1.wav` | Mapa: stracił prowincję | Dobra. Dobra, kurwa. Zapamiętam. | swallowed anger, three steps, last word is a threat |
| `wasalski_map-breach_1.wav` | Mapa: rozwala płot | Kto to stawiał? Bo chujowo. | craftsman contempt, tapping the wood |
| `wasalski_map-cutoff_1.wav` | Mapa: odcięty od swoich | No i którędy ja mam teraz iść? | offended, turning around with a map |
| `wasalski_map-last_1.wav` | Mapa: ostatni w kampanii | Dobra, pierdolę, idę na emeryturę. | final decision, takes off the hat |

## gen. Guzik

**Historia.** Od przetargów. Każdy wygrywa firma szwagra, założona dzień wcześniej. Kask nosi, bo raz pojechał na budowę i spodobało mu się zdjęcie. Kamizelki kuloodporne mają przyjść w marcu. Nie powiedział którego roku. Wszystko załatwia od ręki, tylko ręka jest zawsze w cudzej kieszeni.

**Jak mówi.** Rozmawia tak, jakby drugą ręką trzymał telefon. Miły, dopóki nie trzeba płacić. Nawet umierając, negocjuje warunki. Żadnego krzyku, najwyżej przyspiesza.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): szybkie „no, no, no”, cmoknięcie, krótki nerwowy śmiech.

**Prompt głosu**

```
Polish man, 45, slick army procurement officer. Smooth, fast, slightly nasal tenor, businesslike and insincerely friendly, talks like a contractor closing a deal on the phone while walking. Light and quick, always negotiating. Native Polish speaker, everyday conversation, close microphone, dry room.
```

**Kwestie próbne:** „Podpisz tu tylko, że nie masz uwag.” „Załatwione. Na fakturę czy bez?” „Kurwa, a szwagrowi obiecałem ten most.”

### Guzik: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `guzik_kill_1.wav` | Trafił rywala i zabiera mu czapkę | Podpisz tu tylko, że nie masz uwag. | fast, hands over a paper, casual |
| `guzik_kill_2.wav` | Trafił rywala i zabiera mu czapkę | Załatwione. Na fakturę czy bez? | satisfied, clicks his pen, routine question |
| `guzik_miss_1.wav` | Spudłował | A dobra, weźmie się z innej kupki. | no problem at all, takes from another pile |
| `guzik_miss_2.wav` | Spudłował | Reklamację się napisze. | cool promise of paperwork |
| `guzik_die_1.wav` | Został trafiony | A kamizelki to miały przyjść w marcu… | weak voice, trailing off, he really believed in March |
| `guzik_die_2.wav` | Został trafiony | Kurwa, a szwagrowi obiecałem ten most. | real regret, thinking about the bridge money |
| `guzik_die_3.wav` | Został trafiony | Dobra, ale to musi być na piśmie. | dying but insisting on a proper document |
| `guzik_start_1.wav` | Początek meczu | Gdzie tu się podpisuje, że się było? | quick and practical, already looking for a pen |
| `guzik_self_1.wav` | Trafił sam siebie | Dobra, to zostaje między nami. | fast hush-hush agreement, closing the topic |
| `guzik_knocked_1.wav` | Ktoś strącił mu czapki | No i od nowa, ja pierdolę. | deflated, a long day just got longer |
| `guzik_win_1.wav` | Wygrał | No, to kto dzisiaj stawia? | rubbing his hands, warm and hopeful |
| `guzik_map-steal_1.wav` | Mapa: zabiera komuś prowincję | Od dzisiaj moje. Pismo ci przyjdzie. | smooth official tone, no emotion |
| `guzik_map-win_1.wav` | Mapa: wygrał całą kampanię | Wszystko moje. I kto to teraz posprząta? | proud for one second, then sees the mess |

### Guzik: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `guzik_kill_3.wav` | Trafił rywala i zabiera mu czapkę | Nic osobistego. No, trochę. | polite business tone, pause, then honest "no, trochę" with a small smile |
| `guzik_miss_3.wav` | Spudłował | Nie no, zajebiście. Po prostu zajebiście. | sarcastic, quiet anger, second "zajebiście" slower than the first |
| `guzik_die_4.wav` | Został trafiony | Dobra, pierdolę, nie gram. | offended, leaving the table mid-negotiation |
| `guzik_tackle_1.wav` | Staranował kogoś | Przepraszam, pan tu nie stał. | icy politeness of a man jumping a queue |
| `guzik_back_1.wav` | Wraca do gry po trafieniu | Dobra, który to był? | rolling up his sleeves, looking for the culprit |
| `guzik_empty_1.wav` | Strzela, a broń jest pusta | Ty, poczekaj no chwilę, co? | nervous stalling, friendly to the man aiming at him |
| `guzik_map-take_1.wav` | Mapa: zajmuje pustą prowincję | Tu się postawi garaż i chuj. | developer planning, points with a pen |
| `guzik_map-robbed_1.wav` | Mapa: stracił prowincję | No i co ja teraz żonie powiem? | small lost voice, real fear of his wife |
| `guzik_map-last_1.wav` | Mapa: ostatni w kampanii | Małe, ale za to czynsz niski. | finding the bright side, estate agent optimism |

## gen. Trąba

**Historia.** Od musztry. Stracił słuch w pierwszym tygodniu służby, od własnego głosu. Szeptem budzi sąsiednią jednostkę. Raz spróbował mówić normalnie i żona wezwała lekarza. Uważa, że ludzie nie wykonują rozkazów, bo nie słyszą, więc krzyczy głośniej. Nie potrafi inaczej ani zamówić herbaty, ani umrzeć.

**Jak mówi.** Krzyk z brzucha, przez cały plac, a nie pisk do mikrofonu. Gardło zdarte od trzydziestu lat. W środku jest zwykłe, codzienne oburzenie i to ono jest śmieszne. Nawet w krzyku każde słowo musi być zrozumiałe.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): zaczerpnięcie powietrza przed krzykiem, warknięcie, chrząknięcie jak silnik.

**Prompt głosu**

```
Polish man, 62, army drill commander who can only shout. Huge booming chest voice, hoarse and worn out from decades of yelling across a parade ground, clipped commands, outraged about everyday things. Loud and projected but clear, no distortion. Native Polish speaker, natural acting, microphone at a distance, dry room.
```

**Kwestie próbne:** „CO TO, KURWA, MA BYĆ?!” „KTO CI POZWOLIŁ UMIERAĆ?!” „JA JESZCZE, KURWA, NIE SKOŃCZYŁEM!”

### Trąba: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `traba_kill_1.wav` | Trafił rywala i zabiera mu czapkę | KTO CI POZWOLIŁ UMIERAĆ?! | furious at the man for dying without permission |
| `traba_miss_1.wav` | Spudłował | CO TO, KURWA, MA BYĆ?! | shouting at the gun, the wall and the weather |
| `traba_miss_2.wav` | Spudłował | KTO SIĘ ŚMIEJE?! KTO SIĘ, KURWA, ŚMIEJE?! | spinning around to catch who laughed, second time even angrier |
| `traba_die_1.wav` | Został trafiony | JA JESZCZE, KURWA, NIE SKOŃCZYŁEM! | interrupted mid-speech by his own death, outraged |
| `traba_die_2.wav` | Został trafiony | NO JA CI ZARAZ, GÓWNIARZU, DAM! | threatening from the ground, voice breaking but not giving up |
| `traba_start_1.wav` | Początek meczu | KTO TO, KURWA, W OGÓLE WYMYŚLIŁ? | outraged shout at nobody in particular, stress on "kto" |
| `traba_self_1.wav` | Trafił sam siebie | NIC NIE MÓWCIE. ANI, KURWA, SŁOWA. | shouting for silence, embarrassed, daring anyone to comment |
| `traba_knocked_1.wav` | Ktoś strącił mu czapki | CO TY ODPIERDALASZ? TO MOJE! | furious disbelief, second sentence louder |
| `traba_win_1.wav` | Wygrał | I KTO SIĘ, KURWA, NIE NADAJE? NO KTO? | triumph over everyone who ever doubted him, second question savoured |
| `traba_map-steal_1.wav` | Mapa: zabiera komuś prowincję | ZOSTAW KLUCZE I WYPIERDALAJ. | short barked order, end of discussion |
| `traba_map-win_1.wav` | Mapa: wygrał całą kampanię | WSZYSTKO MOJE. I KTO TO TERAZ POSPRZĄTA? | proud for one second, then sees the mess |

### Trąba: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `traba_kill_2.wav` | Trafił rywala i zabiera mu czapkę | DAWAJ TĘ CZAPKĘ I NIE PIERDOL. | impatient order, hand stretched out |
| `traba_kill_3.wav` | Trafił rywala i zabiera mu czapkę | NO I PO CHUJ BYŁO SIĘ WYCHYLAĆ? | scolding shout, rhetorical question |
| `traba_miss_3.wav` | Spudłował | NO ŻESZ KURWA MAĆ! | one explosive roar, stretched "no żesz" |
| `traba_tackle_1.wav` | Staranował kogoś | SPIERDALAJ MI STĄD Z TYM! | full-power shout, one breath, stress on the first word |
| `traba_back_1.wav` | Wraca do gry po trafieniu | DOBRA, KTÓRY TO BYŁ? | rolling up his sleeves, looking for the culprit |
| `traba_empty_1.wav` | Strzela, a broń jest pusta | ZACIĘŁO SIĘ, KURWA, CZY JAK? | shaking and hitting the gun, irritated |
| `traba_map-robbed_1.wav` | Mapa: stracił prowincję | DOBRA. DOBRA, KURWA. ZAPAMIĘTAM. | swallowed anger, three steps, last word is a threat |
| `traba_map-blocked_1.wav` | Mapa: atak odbity blachą | O TY CHUJU. DOBRE. ALE CHUJU. | anger turns into respect and back |
| `traba_map-last_1.wav` | Mapa: ostatni w kampanii | DOBRA, PIERDOLĘ, IDĘ NA EMERYTURĘ. | final decision, takes off the hat |

## gen. Kapeć

**Historia.** Do emerytury zostały mu dwa lata i liczy je co do obiadu. Na wojnę chodzi w kapciach, bo do butów trzeba się schylić. Ma działkę, na niej altankę, a w altance leżak, i to jest cały jego plan strategiczny. Umieranie zwyczajnie mu się nie opłaca, bo przepadną składki. Nikogo nie nienawidzi. Nie ma na to siły.

**Jak mówi.** Mówi najciszej ze wszystkich, prawie bez melodii, jak ktoś obudzony z drzemki. Końcówki zdań zjada. Im gorsza sytuacja, tym spokojniejszy. Ożywia się tylko na słowa „działka”, „składki” i „dwa lata”.

**Odgłosy bez słów** (dodatek, gdy zostanie czas): długie westchnienie, ziewnięcie, mruknięcie zamiast odpowiedzi.

**Prompt głosu**

```
Polish man, 63, exhausted general two years before retirement. Soft, flat, sleepy, low voice, almost monotone, mumbling and sighing, as if just woken from a nap on the sofa. Very slow, zero energy, completely resigned, trails off at the end of sentences. Native Polish speaker, everyday conversation, close microphone, dry room.
```

**Kwestie próbne:** „Pierdolę, niech leży. Nie schylam się.” „Mnie to się nawet, kurwa, nie chciało.” „Za te pieniądze to i tak dobrze.”

### Kapeć: Etap 1

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `kapec_kill_1.wav` | Trafił rywala i zabiera mu czapkę | No widzisz, i masz już spokój. | gentle, almost envious |
| `kapec_kill_2.wav` | Trafił rywala i zabiera mu czapkę | Mnie to się nawet, kurwa, nie chciało. | slow confession, he would rather have stayed seated |
| `kapec_miss_1.wav` | Spudłował | Pierdolę, niech leży. Nie schylam się. | looks at the bullet on the ground, decides against it |
| `kapec_miss_2.wav` | Spudłował | A chuj, młodszy niech strzela. | handing the job over, waving a hand |
| `kapec_miss_3.wav` | Spudłował | Za te pieniądze to i tak dobrze. | content with mediocre work, small shrug |
| `kapec_die_1.wav` | Został trafiony | Dwa lata mi, kurwa, zostały! | the only time he raises his voice, desperate about the two years |
| `kapec_die_2.wav` | Został trafiony | I tyle z tej działki, ja pierdolę. | watching the garden plot disappear, quiet grief |
| `kapec_die_3.wav` | Został trafiony | To ja całe życie składki płaciłem i co? | baffled complaint at a counter window |
| `kapec_start_1.wav` | Początek meczu | Dobra, chuj, miejmy to z głowy. | long sigh, getting up from a chair, wants it to be over |
| `kapec_self_1.wav` | Trafił sam siebie | Nie pytajcie. Sam, kurwa, nie wiem. | flat, exhausted, cutting off the question |
| `kapec_knocked_1.wav` | Ktoś strącił mu czapki | No i od nowa, ja pierdolę. | deflated, a long day just got longer |
| `kapec_win_1.wav` | Wygrał | Zajebiście. To mogę już iść do domu? | flat "zajebiście" with no joy, then real hope in the question |
| `kapec_map-win_1.wav` | Mapa: wygrał całą kampanię | No i po wojnie. To ja idę spać. | content yawn, the war was just a delay before bed |

### Kapeć: Etap 2

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `kapec_kill_3.wav` | Trafił rywala i zabiera mu czapkę | No i po co żeś tu lazł? | mild fatherly reproach, tired, no triumph |
| `kapec_miss_4.wav` | Spudłował | No i teraz zapierdalaj po niego, człowieku. | talking to himself, deep tiredness at the thought of walking |
| `kapec_die_4.wav` | Został trafiony | No dobra, to ja se poleżę. | almost pleased, settling down comfortably |
| `kapec_die_5.wav` | Został trafiony | Trudno. Obudźcie na obiad. | yawning, resigned, already half asleep |
| `kapec_tackle_1.wav` | Staranował kogoś | No i czego leżysz? Wstawaj. | mild impatience, like waking a child for school |
| `kapec_back_1.wav` | Wraca do gry po trafieniu | I znowu to samo, ja pierdolę. | dragging himself up, endless routine |
| `kapec_empty_1.wav` | Strzela, a broń jest pusta | A, no tak. Pusty. | gun just clicked, slow realisation, no surprise |
| `kapec_map-take_1.wav` | Mapa: zajmuje pustą prowincję | Stało puste, to wziąłem, nie? | mumbled excuse, shrug, already sitting down |
| `kapec_map-robbed_1.wav` | Mapa: stracił prowincję | Ale tam były moje kapcie! | sudden pain, the only thing he really cared about |
| `kapec_map-blocked_1.wav` | Mapa: atak odbity blachą | Dobra, to ja może jutro przyjdę. | relieved excuse to go home |
| `kapec_map-trapped_1.wav` | Mapa: wpadł w pułapkę | No i siedzę. No i zajebiście. | flat acceptance, almost comfortable |
| `kapec_map-cutoff_1.wav` | Mapa: odcięty od swoich | Dobra, to nigdzie nie idę. Też dobrze. | quick surrender, second sentence happier |
| `kapec_map-last_1.wav` | Mapa: ostatni w kampanii | Dobra, pierdolę, idę na emeryturę. | final decision, takes off the hat |

## Narratorka: pani Halinka z kadr

> **Zatwierdzona przez autora i jest w grze.** Teksty i chwile są w `src/data/narrator.ts`. Dwie kwestie, o stawianiu pułapek i o własnej pułapce, zostały bez swojej chwili, bo Tor pułapek ma nowe zasady.

**Historia.** Trzydzieści jeden lat w kadrach. Przez szczekaczkę na placu odczytuje komunikaty, bo nikt inny nie umie włączyć mikrofonu. Wojna to dla niej papiery: zwolnienia, zwroty butów i rachunki za naboje. Generałów traktuje jak niegrzecznych petentów. Nikomu nie kibicuje, ale zna wszystkie ich sprawy.

**Jak mówi.** Uprzejmie, sucho i bez emocji, jak na dworcu albo w przychodni. Im większa rzeź na placu, tym spokojniejszy głos. Przeklina tylko wtedy, gdy myśli, że mikrofon jest wyłączony. Jedyny kobiecy głos w grze, więc od razu wiadomo, że to nie generał. Nagranie ma być czyste, efekt starego głośnika doda gra.

**Prompt głosu**

```
Polish woman, 59, army HR clerk reading announcements over the barracks loudspeaker. Calm, dry, polite, slightly bored alto voice, precise official diction like a railway station announcer, completely unimpressed by the chaos, with a hint of warm motherly irony underneath. Medium-slow pace. Native Polish speaker, natural acting, close microphone, dry room, no loudspeaker effect.
```

**Inny pomysł:** zamiast niej lektor jak ze starych filmów na kasetach, który najgorsze przekleństwa czyta spokojnie i bez żadnych emocji. Głos ma być wymyślony, a nie podrobiony po znanym lektorze.

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `narrator_start_1.wav` | Jeden nabój: początek | Uwaga, uwaga. Starczyło po jednym naboju na osobę. Proszę się nie pchać. | reading a notice, bored |
| `narrator_start_2.wav` | Jeden nabój: początek | Ćwiczenia uznaje się za rozpoczęte. Kto nie podpisał listy, też bierze udział. | official, second sentence slightly satisfied |
| `narrator_start_3.wav` | Jeden nabój: początek | Kurwa, znowu oni. A, włączone. Dzień dobry. | private sigh, sudden freeze, then sweet official voice |
| `narrator_start-bal_1.wav` | Zamiana: początek | Bal uznaje się za otwarty. Krzesła wydajemy do odwołania. | festive by her standards, so almost not |
| `narrator_zamiana_1.wav` | Zamiana: czapki przeskakują | Zamiana. Reklamacji ciał nie przyjmujemy. | automatic, like a shop notice |
| `narrator_zamiana_2.wav` | Zamiana: czapki przeskakują | Proszę zmienić głowę. Dziękuję. | like asking to change the queue |
| `narrator_zmiana_1.wav` | Pętla: kolejna zmiana | Kopie zostają po godzinach. Nadgodzin nie płacimy. | reading a rule she finds perfectly fair |
| `narrator_lider_1.wav` | Zmiana na prowadzeniu | Zmiana na prowadzeniu. Poprzedni proszony o zdanie czapki. | dry, no emotion |
| `narrator_lider_2.wav` | Zmiana na prowadzeniu | Mamy nowego lidera. Premii nie przewidziano. | polite, tiny pause before the second sentence |
| `narrator_lider-lezy_1.wav` | Prowadzący oberwał | Prowadzący leży. Proszę nie deptać. | calm request, like about a wet floor |
| `narrator_lider-lezy_2.wav` | Prowadzący oberwał | Lider odpadł. Zwolnienie do odbioru w pokoju osiem. | routine |
| `narrator_seria_1.wav` | Ktoś trafia trzeci raz z rzędu | Trzeci pod rząd. Kończą mi się druki. | mild reproach, paper rustling |
| `narrator_seria_2.wav` | Ktoś trafia trzeci raz z rzędu | Proszę zwolnić. Nie nadążam z pieczątkami. | tired, stamping |
| `narrator_sam_1.wav` | Ktoś załatwił sam siebie | Postrzelił się sam. Wpisuję: wypadek przy pracy. | writing while speaking |
| `narrator_sam_2.wav` | Ktoś załatwił sam siebie | Wpadł we własną pułapkę. Schodzi ze stanu. | completely neutral |
| `narrator_koniec-blisko_1.wav` | Zostało 20 sekund | Zostało dwadzieścia sekund. Potem obiad. | slightly livelier on "obiad" |
| `narrator_koniec-blisko_2.wav` | Zostało 20 sekund | Kończymy. Kto coś jeszcze chce, to teraz. | jingling keys, ready to close the office |
| `narrator_bieg_1.wav` | Tor pułapek: kolejny bieg | Tor przejezdny. Do wczoraj. | pause between the sentences |
| `narrator_bieg_2.wav` | Tor pułapek: kolejny bieg | Ostatni bieg. Potem zamykam. | final, tired |
| `narrator_pulapki_1.wav` | Tor pułapek: już niepotrzebne, pułapek się nie stawia | Proszę stawiać pułapki. Czytelnie i z podpisem. | like explaining a form |
| `narrator_nikt_1.wav` | Tor pułapek: nikt nie dobiegł | Nikt nie dobiegł. Napiszę, że tor był za długi. | protective, covering up for them |
| `narrator_mapa_1.wav` | Mapa: prowincja zmienia właściciela | Prowincja przekazana. Klucze u portiera. | quick and routine |
| `narrator_mapa_2.wav` | Mapa: prowincja zmienia właściciela | Losujemy następne zadanie. Reklamacji nie przyjmujemy. | polite but final |
| `narrator_wygrana_1.wav` | Koniec gry | Koniec. Wygrał ten, co jeszcze stoi. | plain statement of fact |
| `narrator_wygrana_2.wav` | Koniec gry | Dziękuję wszystkim. Mundury do prania, czapki do zwrotu. | warm for the first time, then practical |

### Etap 5: nowe kwestie narratorki (nagrane)

Ten sam głos co wyżej. Słowa do dyktanda są osobno, w [DICTATION.md](DICTATION.md).

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `narrator_dyktando_1.wav` | Dyktando: początek | Dyktando. Ściągać może tylko komisja. | strict for one second, then bored again |
| `narrator_dyktando-koniec_1.wav` | Dyktando: ostatnie zadanie | Teraz całe zdanie. Proszę się skupić. | like a teacher who has given up |
| `narrator_dyktando-nikt_1.wav` | Dyktando: nikt nie napisał | Nikt nie napisał. Wpiszę, że wszyscy byli na przepustce. | protective, covering up for them |
| `narrator_strzelnica_1.wav` | Zawody snajperskie: początek | Strzelamy do celów. Krowa nie jest celem. | reading a rule that clearly has a history |
| `narrator_krasnal_1.wav` | Zawody snajperskie: złoty krasnal | Wystawiono złotego krasnala. Proszę go nie oszczędzać. | festive by her standards, so almost not |

### Etap 6: nowe kwestie narratorki (nagrane)

Ten sam głos co wyżej.

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `narrator_egzamin_1.wav` | Egzamin: początek | Egzamin na generała. Ściągi proszę oddać po wszystkim, komisja też chce zdać. | reading a rule she wrote herself, bored |
| `narrator_egzamin-koniec_1.wav` | Egzamin: ostatnie pytanie | Ostatnie pytanie, za podwójne punkty. Komisja chce do domu. | one foot already out of the office |
| `narrator_zaloga_1.wav` | Załoga: początek | Załogi do czołgów. Działkowców przeproszono z góry. | flat, as if apologising is a separate form |
| `narrator_zaloga-zmiana_1.wav` | Załoga: zmiana par | Zmiana załóg. Proszę wytrzeć siedzenie po koledze. | tired mother of eight |
| `narrator_przemyt_1.wav` | Przemyt: początek | Odprawa celna. Kto wiezie butelkę, ten ją u mnie zostawia. | matter-of-fact, the second part a bit too quickly |
| `narrator_przemyt-koniec_1.wav` | Przemyt: ostatnia taśma | Ostatnia taśma, butelki liczą się podwójnie. Ja też liczę. | end of shift, the last sentence dry and personal |
| `narrator_enigma_1.wav` | Enigma: początek | Łamiemy szyfry. Kto złamie maszynę, ten za nią płaci. | reading a rule that already cost someone a salary |
| `narrator_enigma-koniec_1.wav` | Enigma: ostatni szyfr | Ostatni szyfr. Litery się powtarzają, tak jak zebrania. | bored, she sat through all of those meetings |
| `narrator_strzelnica-bron_1.wav` | Zawody snajperskie: zmiana broni | Zmiana broni. Poprzednią proszę odłożyć, a nie rzucić w kolegę. | tired, she has seen it happen |
| `narrator_skladanie_1.wav` | Składanie broni: początek | Części są na stole, instrukcja pod grochówką. Kto pierwszy, ten strzela. | flat, like reading a lunch menu |
| `narrator_skladanie-koniec_1.wav` | Składanie broni: ostatnia broń | Ostatnia broń. Jak komuś zostaną części, to ja nic nie widziałam. | quieter, almost a favour |
| `narrator_vip_1.wav` | VIP: początek | Pan minister otwiera rondo. Osoby z tortem proszone są o cofnięcie się. | official, without any belief that it will work |
| `narrator_vip-zmiana_1.wav` | VIP: zmiana stron | Zmiana stron. Kto pilnował, ten teraz rzuca. | matter-of-fact, tiny satisfaction at the end |
| `narrator_warsztat_1.wav` | Warsztat: początek | Pojazdy są prawie sprawne. Czego brakuje, tego szukamy u kolegi. | reading a rule she wrote herself |
| `narrator_warsztat-koniec_1.wav` | Warsztat: ktoś wyjechał | Pierwszy wyjechał. Reszta ma dwadzieścia sekund i klucz francuski. | dry, slightly hurried |

### Etap 7: nowe kwestie narratorki (do nagrania)

Ten sam głos co wyżej.

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `narrator_desant_1.wav` | Desant: początek | Skaczemy z samolotu do oprysków. Spadochron otwieramy dla siebie, a nie dla rodziny. | reading a rule she wrote herself, bored |
| `narrator_desant-koniec_1.wav` | Desant: ostatni skok | Ostatni skok. Lądowanie w dziurze nie zwalnia z pracy. | flat, one foot already out of the office |
| `narrator_przetarg_1.wav` | Przetarg: początek | Przetarg uważam za uczciwy. Kto rzuci butem, ten wraca bez buta. | matter-of-fact, the first part slightly too loud |
| `narrator_przetarg-koniec_1.wav` | Przetarg: ostatnia skrzynia | Ostatnia skrzynia, liczona podwójnie. Zwrotów nie przyjmujemy. | dry, slightly hurried |
| `narrator_kapral_1.wav` | Kapral patrzy: początek | Po ciszy nocnej nikt nie wychodzi. Dla mnie dwie butelki. | strict, then quietly, looking away |
| `narrator_kapral-koniec_1.wav` | Kapral patrzy: ostatnie 20 sekund | Kapral robi się nerwowy. Ja też, bo sklep zamykają. | tired mother of eight |

### Etap 9: nowe kwestie narratorki (do nagrania)

Ten sam głos co wyżej.

| Plik | Kiedy | Kwestia | Jak zagrać |
|---|---|---|---|
| `narrator_chowany_1.wav` | Chowany w graty: początek | Inwentaryzacja magazynu. Kto się rusza, tego skreślam z listy. | reading a rule she wrote herself, bored |
| `narrator_chowany-koniec_1.wav` | Chowany w graty: ostatnia runda | Ostatni szuka. Sprzętu ma być tyle, ile było. | tired, already sure that it will not be |
| `narrator_apel_1.wav` | Apel z medalami: początek | Rozdanie medali. Kto nie dostał złotego, dostanie kapsel. | official, the last word quicker and quieter |
| `narrator_apel-czolg_1.wav` | Apel z medalami: zwycięzca w czołgu | Czołg jest pożyczony. Do piątku. | dry, right after the crash, without any surprise |

## Etap 11. Nowe kwestie do nagrania

45 nowych nagrań. Każdy tekst nagrywa jedna postać. Litera po imieniu wskazuje głos z poprzedniej dostawy ElevenLabs Eleven v4. T oznacza rozkaz autora o trawie. Numery zachowują kolejność z przeglądu, luki są celowe. Kolumna „Kiedy” daje kontekst do zagrania kwestii. Miejsce w grze dobierzemy przy podłączaniu. Kwestie 39 i 95 wymagają obecności Ogórka. Kwestia 100 będzie zamiennikiem dotychczasowego żartu o włączonym mikrofonie w danej partii.

| Nr | Głos | Kiedy | Tekst | Plik | Jak zagrać |
| --- | --- | --- | --- | --- | --- |
| 05 | Klopsik F | Zajęcie prowincji | O, tu mieszka ta kurwa z księgowości. | `klopsik_11_05.wav` | quiet recognition, then lower the voice to share a secret |
| 48 | Klopsik F | Po zniszczeniu płotu | Łopatę połamał. No artysta, kurwa. | `klopsik_11_48.wav` | genuine disbelief at the damaged tool, dry admiration after a beat |
| 60 | Klopsik F | Utrata prowincji | Kto zajebał drzwi od kibla?! | `klopsik_11_60.wav` | startled inventory check, raise the pitch on the missing item |
| 79 | Klopsik F | Chowany w graty, po odkryciu kryjówki | Kto nasrał do hełmu? Pytam poważnie. | `klopsik_11_79.wav` | disgust held in check, slow and deadly serious on the second sentence |
| 41 | Pompa A | Początek pojedynku | Co się patrzysz? Zakochałeś się? | `pompa_11_41.wav` | vain and pleased to be watched, turn it into a private question |
| 50 | Pompa A | Po trafieniu rywala | Ty się nie uśmiechaj, ty jesteś następny. | `pompa_11_50.wav` | calm warning to the next man, precise final word |
| 73 | Pompa A | Po wykryciu kłamstwa | Kto panu powiedział, że pan myśli? | `pompa_11_73.wav` | exaggerated formal courtesy, mildly offended |
| 74 | Pompa A | Ktoś zostaje liderem | No popatrzcie, jaki kurwa samodzielny. | `pompa_11_74.wav` | mock admiration to the men nearby, stretch the last word |
| 44 | Kartofel A | Początek rundy | Co to jest za zbiegowisko debili? | `kartofel_11_44.wav` | deep grumble through a short breath, surveying the crowd |
| 51 | Kartofel A | Po przegranej rundzie | Kto to tak spierdolił? Przyznać się! | `kartofel_11_51.wav` | frustration rising into a short order, out of breath |
| 57 | Kartofel A | Po trafieniu rywala | Matka wie, że ty tu jesteś? | `kartofel_11_57.wav` | almost fatherly concern, no laugh |
| 76 | Kartofel A | Początek toru pułapek | Nie ma, że deszcz. Ja też moknę. | `kartofel_11_76.wav` | weary dismissal, stressing that he too is getting wet |
| 55 | Ogórek C | Po wyprzedzeniu rywala | A ty dokąd? Wojna ci się skończyła? | `ogorek_11_55.wav` | call after a departing friend, genuinely puzzled |
| 63 | Ogórek C | Po stracie prowincji | Nazwisko! Dobra, już cię pamiętam. | `ogorek_11_63.wav` | bark the first word, then abruptly recognize an old acquaintance |
| 65 | Ogórek C | Po wygranej rundzie | Ładnie. Chujowo, ale ładnie. | `ogorek_11_65.wav` | tipsy approval, reconsider, settle for approval again |
| 67 | Ogórek C | Początek meczu | Co to za mordy niewyspane? | `ogorek_11_67.wav` | cheerfully hoarse, amused by the faces around him |
| 47 | Wąsalski B | Po zwycięstwie w kampanii | Kurwa, skąd oni was biorą? | `wasalski_11_47.wav` | quiet disbelief, slowly surveying his opponents |
| 56 | Wąsalski B | Po wyprzedzeniu rywala | Wolniej, kurwa, bo się spocisz. | `wasalski_11_56.wav` | unhurried fake concern, bone dry |
| 72 | Wąsalski B | Rywal trafia sam siebie | Ty byłeś badany przed przyjęciem? | `wasalski_11_72.wav` | a sincere medical question, slight creak at the end |
| 85 | Wąsalski B | Rywal popełnia błąd | O, następny po studiach. | `wasalski_11_85.wav` | instant recognition, bitter under the breath |
| 43 | Guzik C | Po zwycięstwie w kampanii | Kto wam pozwolił mieć własne zdanie? | `guzik_11_43.wav` | fast managerial reprimand, stress permission |
| 52 | Guzik C | Rywal trafia sam siebie | Zabrać mu broń, zanim się przyzwyczai. | `guzik_11_52.wav` | quick practical instruction to an assistant, discreet urgency |
| 84 | Guzik C | Po wykryciu kłamstwa | Ty jesteś głupi czy po znajomości? | `guzik_11_84.wav` | friendly confidential inquiry, two equally plausible options |
| T | Trąba B | Po zwycięstwie w kampanii | Wypierdalać malować trawę na zielono! | `traba_11_t.wav` | single drill command from the chest, absolute conviction, sharp ending |
| 46 | Trąba B | Po staranowaniu rywala | Nie umiesz stać? To będziesz leżał. | `traba_11_46.wav` | two clipped commands, second one final |
| 54 | Trąba B | Początek kolejnego biegu | Jak skończycie, to zaczniecie od nowa. | `traba_11_54.wav` | one breath, cheerful cruelty, bark the last two words |
| 62 | Trąba B | Początek rundy | W domu też tak stoisz jak pizda? | `traba_11_62.wav` | address one recruit directly, hoarse and impatient |
| 53 | Kapeć C | Po przegranej rundzie | Panowie, ja pierdolę, panowie... | `kapec_11_53.wav` | sigh between the two addresses, exhausted after decades in command |
| 58 | Kapeć C | Po trafieniu przez rywala | Jeszcze jeden taki i idę na rentę. | `kapec_11_58.wav` | flat mutter, too tired to be angry |
| 88 | Kapeć C | Po stracie prowincji | Kurwa, człowiek na pięć minut wyjdzie. | `kapec_11_88.wav` | come back to a mess, voice trails off in resignation |
| 36 | Halinka B | Przed startem | Alkomat się zepsuł. Można zaczynać. | `narrator_11_36.wav` | routine equipment report, tiny pause, brisk permission |
| 37 | Halinka B | Po trafieniu lidera | A taki był z siebie zadowolony. | `narrator_11_37.wav` | almost sympathetic, faint satisfaction on the last word |
| 38 | Halinka B | Apel medalowy | Żony proszę usiąść. Obie. | `narrator_11_38.wav` | polite seating instruction, a beat, quiet clarification |
| 39 | Halinka B | Przed rajdem z Ogórkiem | Pan Ogórek odda kluczyki. | `narrator_11_39.wav` | firmly single him out, familiar request, expect instant compliance |
| 40 | Halinka B | Po wojnie | Kto zajebał mikrofon? A, mam. | `narrator_11_40.wav` | irritated private search, sudden casual relief, no microphone noises |
| 91 | Halinka B | Przed rundą | Panowie, ja wszystko słyszę. | `narrator_11_91.wav` | soft but pointed warning over the desk, stress everything |
| 92 | Halinka B | Przed apelem | Ktoś zostawił zęby na stołówce. | `narrator_11_92.wav` | routine lost property announcement, no surprise |
| 93 | Halinka B | Przerwa na mapie | Pan generał ma telefon. Żona. Zła. | `narrator_11_93.wav` | formal call, two short increasingly grave updates |
| 94 | Halinka B | Apel przy pomniku | Proszę nie sikać za pomnikiem. | `narrator_11_94.wav` | polite reminder repeated many times, no indignation |
| 95 | Halinka B | Przerwa na mapie z Ogórkiem | Pan Ogórek znowu śpi w radiowozie. | `narrator_11_95.wav` | matter of fact incident report, slight emphasis on again |
| 96 | Halinka B | Przerwa na mapie | Ktoś mi podpierdolił zszywacz. | `narrator_11_96.wav` | private complaint to a colleague, genuinely irritated, mic left open |
| 97 | Halinka B | Początek kampanii | W poniedziałek kontrola. Schować ludzi. | `narrator_11_97.wav` | businesslike reminder followed by a quiet practical order |
| 98 | Halinka B | Końcówka meczu | Dość tego. Ja mam autobus za osiem. | `narrator_11_98.wav` | patience runs out, quicken the second sentence |
| 99 | Halinka B | Przed wręczeniem medalu | Panie generale, rozporek. | `narrator_11_99.wav` | discreet aside to one man, lower the voice on the final word |
| 100 | Halinka B | Przed rozpoczęciem kampanii | Kurwa mać. Czy to już nadaje? | `narrator_11_100.wav` | private exasperation under the breath, sudden worried question, stop abruptly |
