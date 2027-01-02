# Cyrk garnizonowy, Łap pałki i Olimpiada · etap 24

Trzy nowe minigry. Autor: „dawaj i od razu, jak trzeba, to zamówienia na animacje i dźwięki”. To komplet ich nagrań: **196 plików**, w tym 161 odgłosów, 3 tła i 32 kwestie Halinki. Jak pracować, mówi [PROMPT.md](PROMPT.md).

## Jak to ma brzmieć

- Kanciasta kreskówka z polskiego wojska. Prawdziwe, ciężkie, trochę zepsute przedmioty nagrane z bliska. Bez elektroniki, mowy, muzyki i filmowych efektów.
- To gry na wyczucie chwili i refleks, więc każde uderzenie i każdy sygnał zaczyna się w pierwszych 5 ms.
- **Nagrania mają wybrzmieć same.** Jeśli dźwięk wyszedł dłuższy i ładny, zostaw go, zamiast ucinać.
- Warianty to ten sam przedmiot o tej samej głośności, lekko inny w barwie. Najtaniej zrobić je jednym nagraniem z przerwami i pociąć.
- Odgłosy są mono, a tła stereo. Pętla (`_loop`) zamyka się bez kliknięcia. Sprawdź ją, puszczając trzy razy pod rząd. Wysokość i prędkość zmienia gra, więc w środku ma być równa.
- Werbel, gwizdek, brawa, westchnienie zachwytu, jęki generałów i śmiech już są. Nie nagrywaj ich drugi raz.

## Cyrk garnizonowy (35)

Namiot w paski. Szeregowy w bokserkach w serduszka kręci się przypięty do koła, a generałowie rzucają w nie nożami, jak najbliżej niego. Rzutów jest kilka na sekundę, więc ogony mają być krótkie. Zwykłe wbicie, wbicie tuż przy nim i odbicie od cudzego noża muszą się różnić tak, żeby było je słychać bez patrzenia.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `cyrk_wheel_loop.wav` | 3–4, pętla | Koło się kręci. Prędkość zmienia gra | big old wooden wheel turning on a dry iron axle, slow creak repeating evenly and a light wooden ratchet ticking, constant speed, seamless loop |
| `cyrk_throw_1.wav` do `_3` | 0,2–0,35 | Ktoś rzuca nożem | heavy throwing knife leaving a gloved hand, fast spinning whirr, sleeve snap |
| `cyrk_stick_1.wav` do `_4` | 0,2–0,35 | Nóż wbija się w deskę | throwing knife sticking deep into a thick wooden board, hard dry thock and the blade humming for a moment |
| `cyrk_near_1.wav` do `_2` | 0,35–0,55 | Nóż wbija się tuż przy szeregowym | throwing knife sticking into wood right next to an ear, sharp thock, blade wobbling with a bright quivering twang |
| `cyrk_jewels_1.wav` do `_2` | 0,6–0,9 | Nóż wbija się między nogi | throwing knife hitting wood very low, deep hollow thock, long comic wobbling twang, cloth ripping a little |
| `cyrk_clash_1.wav` do `_3` | 0,25–0,45 | Nóż odbija się od cudzego noża | two throwing knives clashing, short bright steel clang, one of them spinning away |
| `cyrk_fall_1.wav` do `_2` | 0,3–0,5 | Odbity nóż spada na trociny | steel knife dropping flat into sawdust, one dull clink on a hidden plank |
| `cyrk_split_1.wav` do `_2` | 0,4–0,6 | Nóż wybija cudzy z deski i zajmuje jego miejsce | throwing knife smashing into the handle of another knife, wood splitting, steel clang, the old knife flying off, new one sticking firmly |
| `cyrk_ouch_1.wav` do `_3` | 0,5–0,9 | Nóż trafia w szeregowego | knife hitting a fat uniform with a wet cartoon thud, right after it a young man yelping in a high offended voice, no words |
| `cyrk_flinch_1.wav` do `_3` | 0,3–0,6 | Szeregowy boi się, gdy nóż wbije się tuż obok | young man sucking in air through clenched teeth and whimpering quietly, no words |
| `cyrk_apple_1.wav` do `_2` | 0,3–0,5 | Nóż przebija jabłko w zębach | knife going through a big crisp apple, loud juicy crunch and a few drops |
| `cyrk_bite_1.wav` | 0,3–0,5 | Szeregowy dostaje w zęby następne jabłko | apple pushed between teeth, one crisp bite and a muffled protest, no words |
| `cyrk_balloon_1.wav` do `_2` | 0,15–0,3 | Nóż przebija balonik | rubber balloon popped by a knife, tight dry bang, rubber flapping |
| `cyrk_turn_1.wav` do `_2` | 0,4–0,7 | Koło zawraca | big wooden wheel stopped by a brake and pulled the other way, long groan, chain jerk |
| `cyrk_jerk_1.wav` do `_2` | 0,25–0,45 | Koło się zacina albo rusza | wooden wheel slipping off a stuck gear tooth, one hard clunk and a shudder |
| `cyrk_reload_1.wav` | 0,15–0,25 | Masz w dłoni następny nóż | throwing knife pulled quickly from a leather belt, short steel slide |

## Łap pałki (30)

Nad każdym generałem jest metalowy łuk, a na nim na magnesach wisi sześć pałek żandarmerii. Spadają bez ostrzeżenia i trzeba je złapać w locie. Liczą się ułamki sekundy, więc kliknięcie puszczającego magnesu ma być krótkie, czyste i zawsze takie samo.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `palki_drop_1.wav` do `_3` | 0,08–0,16 | Magnes puszcza pałkę. **Najważniejszy dźwięk w tej grze:** mówi, że coś leci, i z której strony | small electromagnet letting go of a steel cap, single clean click, very sharp start, no tail |
| `palki_twitch_1.wav` do `_3` | 0,15–0,3 | Zmyłka: pałka drgnęła, ale wisi dalej | hanging rubber baton jerking on its magnet, tiny metal rattle, clearly softer and duller than a release click |
| `palki_catch_1.wav` do `_4` | 0,12–0,25 | Pałka złapana | thick rubber police baton slapped into a leather glove, short dry smack |
| `palki_high_1.wav` do `_2` | 0,18–0,3 | Złapana wysoko, zaraz po tym, jak spadła | baton snatched out of the air at once, crisp leather smack with a fast whip of air before it |
| `palki_low_1.wav` do `_2` | 0,25–0,4 | Złapana tuż nad ziemią | baton caught at the last moment, knuckles scraping a metal floor, glove creaking |
| `palki_miss_1.wav` do `_3` | 0,15–0,3 | Dłoń łapie powietrze | leather glove closing on nothing, quick swish and an empty finger clap |
| `palki_floor_1.wav` do `_4` | 0,4–0,7 | Pałka spada na podest | heavy rubber baton landing on a hollow metal stage, bouncing twice and rolling |
| `palki_grenade_1.wav` do `_2` | 0,15–0,3 | Zamiast pałki spada granat | iron grenade released from a magnet, lower and heavier click with a pin jingling |
| `palki_blast_1.wav` do `_2` | 0,6–1,0 | Ktoś złapał granat | cartoon grenade going off in both hands, tight thick thump, soot, buttons raining on a metal stage |
| `palki_rack_1.wav` do `_2` | 0,8–1,2 | Na łuk wjeżdża następny komplet pałek | six steel capped batons snapping onto magnets one after another along an arch, quick even row of clacks, motor hum under it |
| `palki_full_1.wav` | 0,8–1,3 | Komplet: złapane wszystkie sześć | bundle of rubber batons slammed proudly on a metal counter, big brass desk bell struck once |
| `palki_head_1.wav` do `_2` | 0,3–0,5 | Pałka spada generałowi na głowę | rubber baton bonking a hat with a skull under it, soft hollow thump, medals jingling |

## Olimpiada (96)

Dwanaście sportów, na partię losują się trzy. Poważne zawody na biednym garnizonowym stadionie, a zawodnicy są grubi i mają za ciasne stroje. W pływaniu, ze wstążką i w szermierce gra się w rytm albo na sygnał, więc tam początek dźwięku jest najważniejszy.

### Wspólne (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_gun_1.wav` do `_2` | 0,5–0,9 | Start | starting pistol fired in a small stadium, dry flat crack, short slap echo from a concrete stand |
| `olimp_suit_1.wav` do `_2` | 0,6–1,0 | Generałowie mają już na sobie stroje | fat man squeezed into tight sports clothes, lycra stretched to its limit and snapping back, one seam popping |
| `olimp_board_1.wav` do `_2` | 0,5–0,9 | Tablica z wynikami po konkurencji | old mechanical scoreboard flipping all its numbers, row of metal flaps, last one sticks and drops |
| `olimp_aww_1.wav` do `_2` | 0,9–1,5 | Trybuny żałują, gdy komuś nie wyszło | crowd of two hundred bored soldiers going aww together, disappointed, no words |

### Sto metrów (7)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_step_1.wav` do `_4` | 0,1–0,2 | Krok | heavy man sprinting in thin running shoes on a cinder track, one quick gritty step |
| `olimp_stumble_1.wav` do `_2` | 0,4–0,7 | Pomylił nogi | heavy runner tripping over his own shoes, two scrambling slides on cinders, arms flapping |
| `olimp_tape_1.wav` | 0,4–0,7 | Meta | paper finish tape torn by a big belly, flutter |

### Chód sportowy (6)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_waddle_1.wav` do `_4` | 0,12–0,22 | Krok. Ma być śmieszny | race walker in squeaky leather shoes, one short rubbing squeak and a heel click |
| `olimp_card_1.wav` do `_2` | 0,5–0,8 | Sędzia daje kartkę | referee whistle blown once sharply, plastic card whipped out of a pocket |

### Jeździectwo: generał w stroju konia (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_hoof_1.wav` do `_4` | 0,1–0,2 | Krok | two halves of a coconut knocked together once on hard soil, hollow clop |
| `olimp_neigh_1.wav` do `_2` | 0,7–1,2 | Skok przez przeszkodę | middle aged man badly imitating a horse neighing, completely serious |
| `olimp_rail_1.wav` do `_2` | 0,5–0,8 | Strąca drążek | wooden jumping pole knocked off its cups, rolling on grass |

### Skok o tyczce (9)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_plant_1.wav` do `_2` | 0,3–0,5 | Tyczka wchodzi w dołek | long metal antenna pole rammed into a steel box at full run, hard clank, hands sliding |
| `olimp_bend_loop.wav` | 2–3, pętla | Tyczka się gnie. Wysokość zmienia gra | long pole bending under a very heavy man, steady rising creak held at one level, seamless loop |
| `olimp_fling_1.wav` do `_2` | 0,4–0,7 | Tyczka go wyrzuca | bent pole springing straight, deep boing and a heavy body whooshing upwards |
| `olimp_bar_1.wav` do `_2` | 0,4–0,7 | Strąca poprzeczkę | thin aluminium bar knocked off two stands, ringing on the ground |
| `olimp_mat_1.wav` do `_2` | 0,5–0,8 | Spada na materace | huge man dropped on a pile of old army mattresses, deep puff, springs twanging, dust |

### Rzut kotłem (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_whirl_loop.wav` | 2–3, pętla | Kręci się z kotłem. Prędkość zmienia gra | heavy iron pot swung round and round on a chain, deep rhythmic whoosh with chain links rattling, constant speed, seamless loop |
| `olimp_gain_1.wav` do `_2` | 0,2–0,35 | Dobry obrót | leather boot pivoting hard on a concrete circle, chain snapping tight |
| `olimp_letgo_1.wav` do `_2` | 0,4–0,7 | Wypuszcza kocioł | iron pot on a chain released at full swing, chain whipping away, whoosh fading into the distance |
| `olimp_pot_1.wav` do `_2` | 0,7–1,1 | Kocioł ląduje | big iron pot full of pea soup crashing into a meadow, hollow bong, thick splash, lid spinning |
| `olimp_cage_1.wav` | 0,6–0,9 | Kocioł trafia w siatkę | iron pot on a chain hitting a wire safety cage, whole net shaking and jingling |

### Podnoszenie ciężarów (6)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_bar_up_1.wav` do `_2` | 0,4–0,7 | Sztanga idzie nad głowę | loaded barbell heaved off the floor and locked overhead, plates clanking together, belt leather creaking |
| `olimp_sway_loop.wav` | 2–3, pętla | Utrzymuje sztangę. Im bardziej się przechyla, tym głośniej | overloaded barbell swaying overhead, steel bar groaning and plates ticking, constant level, seamless loop |
| `olimp_drop_1.wav` do `_2` | 0,6–1,0 | Upuszcza | loaded barbell dropped from overhead on a wooden platform, massive boom, plates rattling, planks jumping |
| `olimp_lock_1.wav` | 0,4–0,7 | Zaliczone | three wooden knocks of a judge hammer and a single bulb switched on, clean and final |

### Kolarstwo na składakach (5)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_pedal_loop.wav` | 2–3, pętla | Pedałuje. Prędkość zmienia gra | tiny rusty folding bicycle pedalled by a very heavy man, chain clicking, saddle spring squeaking once per turn, constant speed, seamless loop |
| `olimp_bell_1.wav` do `_2` | 0,3–0,6 | Mija rywala | cheap bicycle bell rung twice, slightly broken |
| `olimp_chain_1.wav` do `_2` | 0,4–0,7 | Zły rytm: łańcuch spada | bicycle chain slipping off its cog, metal grinding, pedals spinning free |

### Skoki narciarskie (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_inrun_loop.wav` | 2–3, pętla | Jedzie po rozbiegu. Prędkość zmienia gra | two wooden skis running down an icy track, hissing scrape with a light rattle, constant speed, seamless loop |
| `olimp_takeoff_1.wav` do `_2` | 0,35–0,6 | Wybicie z progu | ski jumper pushing off the edge, last clack of the skis and sudden open wind |
| `olimp_flight_loop.wav` | 3–4, pętla | Leci | strong cold wind rushing past ears and a flapping tight suit, constant level, seamless loop |
| `olimp_land_1.wav` do `_2` | 0,4–0,7 | Ładne lądowanie | two skis landing one after another on packed wet snow, firm double slap, long smooth slide |
| `olimp_crash_1.wav` do `_2` | 0,9–1,5 | Upadek | heavy ski jumper tumbling down a slope, skis clattering apart, snow spraying, one ski sliding on alone |

### Pływanie (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_stroke_1.wav` do `_3` | 0,25–0,4 | Ruch ręką w porę | strong clean swimming stroke, one arm cutting the water, deep smooth pull |
| `olimp_splash_1.wav` do `_2` | 0,3–0,5 | Ruch nie w porę | flat hand slapping the water, messy splash, man spluttering, no words |
| `olimp_duck_1.wav` do `_2` | 0,2–0,35 | Gumowa kaczka na pasie | rubber duck squeezed once |
| `olimp_wall_1.wav` | 0,4–0,6 | Dopłynął | wet hand slapping a tiled pool wall, water sloshing over the edge |

### Skoki do wody (8)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_board_up_1.wav` do `_2` | 0,4–0,7 | Wybicie z trampoliny | diving board bent hard by a very heavy man and springing back, deep wooden twang rattling to a stop |
| `olimp_tuck_loop.wav` | 1,5–2,5, pętla | Kręci salta. Prędkość zmienia gra | round body spinning fast in the air, soft fluttering whoosh turning evenly, constant speed, seamless loop |
| `olimp_entry_1.wav` do `_2` | 0,5–0,8 | Wpada pionowo | perfect dive into a pool, tight short plop and a hiss of small bubbles |
| `olimp_flop_1.wav` do `_3` | 0,7–1,1 | Wpada brzuchem | enormous belly flop, loud wet slap like a side of beef, wave hitting the tiles |

### Gimnastyka ze wstążką (6)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_ribbon_l_1.wav` do `_2` | 0,2–0,35 | Machnięcie w lewo | long silk ribbon cracked to one side, low soft swish with a small snap |
| `olimp_ribbon_r_1.wav` do `_2` | 0,2–0,35 | Machnięcie w prawo. Ma być wyraźnie jaśniejsze niż w lewo | long silk ribbon cracked to one side, high light swish with a small snap |
| `olimp_tangle_1.wav` do `_2` | 0,4–0,7 | Wstążka się zaplątała | silk ribbon wrapping round a fat man, cloth whipping and tightening, one button flying off |

### Szermierka w durszlakach (9)

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `olimp_sign_l_1.wav` | 0,1–0,2 | Sygnał: w lewo | single low wooden clapper, very sharp start, no tail |
| `olimp_sign_r_1.wav` | 0,1–0,2 | Sygnał: w prawo. Ma być nie do pomylenia z lewym | single high brass bell tap, very sharp start, short tail |
| `olimp_lunge_1.wav` do `_3` | 0,25–0,4 | Trafienie | fencing lunge, shoe slapping the floor, thin blade bending against a quilted jacket |
| `olimp_parry_1.wav` do `_2` | 0,2–0,35 | Za późno albo nie w tę stronę | two thin fencing blades scraping and clicking apart |
| `olimp_colander_1.wav` do `_2` | 0,35–0,6 | Dostaje w durszlak na głowie | fencing blade bonking an aluminium colander worn on a head, tinny ringing bong |

## Tła (3)

| Plik | Sekundy | Gdzie | Prompt |
|---|---|---|---|
| `amb_circus.wav` | 25–35, pętla | Cyrk | big canvas circus tent at night with a few hundred soldiers on wooden benches, low murmur, canvas and ropes creaking softly, no music, no speech, no single loud event, seamless loop, stereo |
| `amb_stadium.wav` | 25–35, pętla | Olimpiada, konkurencje na stadionie | small run down garrison stadium on a summer afternoon, a few hundred bored people murmuring, flag ropes tapping a pole, light wind, no music, no speech, no single loud event, seamless loop, stereo |
| `amb_pool.wav` | 25–35, pętla | Olimpiada, konkurencje na basenie | old indoor swimming pool hall, water lapping in gutters, long tiled echo, ventilation hum, distant murmur of a small crowd, no speech, no single loud event, seamless loop, stereo |

## Halinka (32)

Ten sam głos co zawsze (Halinka B). Mówi jak w kadrach: bez emocji, bez podkreślania żartu.

| Plik | Kiedy | Tekst | Jak |
|---|---|---|---|
| `narrator_cyrk_1.wav` | Cyrk: początek | Cyrk przyjechał. A nie, to nasi. | glancing out of the window, corrects herself without any emotion |
| `narrator_cyrk_2.wav` | Cyrk: początek | Szeregowy zgłosił się na ochotnika. Jeszcze o tym nie wie. | reading from a list, tiny pause between the sentences |
| `narrator_cyrk_3.wav` | Cyrk: początek | Rzucamy obok szeregowego. Powtarzam: obok. | safety notice she has read too many times |
| `narrator_cyrk_4.wav` | Cyrk: początek | Kto trafi w szeregowego, ten pisze list do matki. | plain rule, not a joke |
| `narrator_cyrk-trafiony_1.wav` | Cyrk: ktoś trafił w szeregowego | Żyje. Można dalej. | checking quickly, already back to her papers |
| `narrator_cyrk-trafiony_2.wav` | Cyrk: ktoś trafił w szeregowego | To było ucho. Ma drugie. | calm inventory |
| `narrator_cyrk-trafiony_3.wav` | Cyrk: ktoś trafił w szeregowego | Proszę go nie dziurawić, jest na stanie. | mild complaint about equipment |
| `narrator_cyrk-final_1.wav` | Cyrk: ostatni numer | Ostatni numer. Wszystko liczy się podwójnie. Szeregowy też. | official, short pause before the last sentence |
| `narrator_palki_1.wav` | Łap pałki: początek | Pałki spadają same. Tym razem wystarczy je złapać. | routine instruction |
| `narrator_palki_2.wav` | Łap pałki: początek | Badanie refleksu. Kto wczoraj pił, ten zobaczy dwanaście. | clinical, no smile |
| `narrator_palki_3.wav` | Łap pałki: początek | Sprzęt pożyczyła żandarmeria. Liczą każdą sztukę. | slight warning |
| `narrator_palki-komplet_1.wav` | Łap pałki: ktoś złapał wszystkie sześć | Sześć na sześć. Proszę pokazać ręce. | suspicious, official |
| `narrator_palki-komplet_2.wav` | Łap pałki: ktoś złapał wszystkie sześć | Komplet. Żandarmeria prosi o zwrot. | passing on a message |
| `narrator_palki-ostatnia_1.wav` | Łap pałki: ostatnia seria | Ostatnia seria. Lecą po dwie, rąk nie dokładamy. | dry announcement |
| `narrator_olimpiada_1.wav` | Olimpiada: początek | Otwieram igrzyska. Dopingu nie badamy, bo nie ma czym. | grand first sentence, then plain truth |
| `narrator_olimpiada_2.wav` | Olimpiada: początek | Znicz zgasł dwa razy. Trzeci raz nie zapalam. | tired, final |
| `narrator_olimpiada_3.wav` | Olimpiada: początek | Liczy się udział. Tak mówią ci, co przegrali. | statement of fact |
| `narrator_olimpiada_4.wav` | Olimpiada: początek | Stroje są w szatni. Został tylko rozmiar dziecięcy. | practical information |
| `narrator_olimpiada-sprint_1.wav` | Olimpiada: sto metrów | Sto metrów. Ostatni zamiata bieżnię. | plain rule |
| `narrator_olimpiada-chod_1.wav` | Olimpiada: chód sportowy | Chód sportowy. Idziemy tak, jakby do toalety była kolejka. | instructive, completely serious |
| `narrator_olimpiada-konie_1.wav` | Olimpiada: jeździectwo | Jeździectwo. Koni nie przydzielono, radzimy sobie sami. | reading a supply refusal |
| `narrator_olimpiada-tyczka_1.wav` | Olimpiada: skok o tyczce | Skok o tyczce. Tyczka jest z anteny, więc dzisiaj bez telewizji. | mild regret |
| `narrator_olimpiada-kociol_1.wav` | Olimpiada: rzut kotłem | Rzut kotłem. Grochówkę proszę wcześniej wylać. | housekeeping reminder |
| `narrator_olimpiada-ciezary_1.wav` | Olimpiada: podnoszenie ciężarów | Podnoszenie ciężarów. Przepukliny zgłaszamy do piętnastej. | office hours |
| `narrator_olimpiada-rowery_1.wav` | Olimpiada: kolarstwo | Kolarstwo. Rowery są z komunii. Czyjej, nie wiem. | shrug in the voice |
| `narrator_olimpiada-narty_1.wav` | Olimpiada: skoki narciarskie | Skoki narciarskie. Śniegu nie ma, ale spadać można. | practical |
| `narrator_olimpiada-plywanie_1.wav` | Olimpiada: pływanie | Pływanie. Proszę nie pić, woda jest jeszcze po zeszłym turnusie. | hygiene notice |
| `narrator_olimpiada-woda_1.wav` | Olimpiada: skoki do wody | Skoki do wody. Najpierw sprawdzamy, czy jest woda. | safety rule learned the hard way |
| `narrator_olimpiada-wstazka_1.wav` | Olimpiada: gimnastyka ze wstążką | Gimnastyka ze wstążką. Kto się zaśmieje, ten jest następny. | flat threat |
| `narrator_olimpiada-szermierka_1.wav` | Olimpiada: szermierka | Szermierka. Masek nie ma, są durszlaki. | reading a delivery note |
| `narrator_olimpiada-koniec_1.wav` | Olimpiada: koniec | Koniec igrzysk. Medale proszę oddać, są na stanie. | end of working hours |
| `narrator_olimpiada-koniec_2.wav` | Olimpiada: koniec | Hymnu nie będzie. Wciągnęło kasetę. | technical announcement |

## Dla czatu od gry: co podmienić, gdy nagrania będą

Do tego czasu Cyrk i Łap pałki grają pożyczonymi dźwiękami, a Halinka otwiera je zwykłą zapowiedzią.

| Gdzie (`src/cyrk/ui/sound.ts`) | Dziś | Ma być |
|---|---|---|
| tło | `amb_fair` | `amb_circus` |
| koło, pętla | `szlaban_motor` | `cyrk_wheel_loop` |
| rzut | `whoosh_light` | `cyrk_throw` |
| zwykłe wbicie | `nail_deep` | `cyrk_stick` |
| wbicie za 5 punktów | `nail_deep` | `cyrk_near` i trochę później `cyrk_flinch` |
| klejnoty | `nail_deep`, `crowd_gasp` | `cyrk_jewels`, `crowd_gasp` |
| odbicie | `target_steel`, `gun_part_drop` | `cyrk_clash`, `cyrk_fall` |
| wybicie cudzego | `target_steel`, `nail_deep` | `cyrk_split` |
| w szeregowego | `gore_splat`, `nail_finger` | `cyrk_ouch` |
| jabłko i następne jabłko | `potato`, `cork_pop` | `cyrk_apple`, `cyrk_bite` |
| balonik | `cork_pop` | `cyrk_balloon` |
| zmiana kierunku i szarpnięcie | `szlaban_flip`, nic | `cyrk_turn`, `cyrk_jerk` |
| następny nóż w dłoni | nic | `cyrk_reload`, tylko własny |

| Gdzie (`src/palki/ui/sound.ts`) | Dziś | Ma być |
|---|---|---|
| magnes puszcza pałkę | `magnet_clink` | `palki_drop`, głośno i z właściwej strony |
| magnes puszcza granat | `magnet_clink` wolniej | `palki_grenade` |
| zmyłka | `dial_click` wolniej | `palki_twitch` |
| złapana | `pack_soft` | `palki_catch`, wysoko `palki_high`, przy ziemi `palki_low` |
| dłoń łapie powietrze | `whoosh_light`, `cue_empty` | `palki_miss` |
| spadła na podest | `gun_part_drop` | `palki_floor`, czasem najpierw `palki_head`, gdy generał stał pod spodem |
| wybuch w ręce | `blast` | `palki_blast` |
| nowa seria na łuku | sześć razy `magnet_catch` | `palki_rack` |
| komplet | `shift_bell` | `palki_full` |

Kwestie Halinki wpisać do `src/data/narrator.ts` jako `palki` (w `opening`), `palkiFull` (ktoś ma komplet, raz na serię) i `palkiEnd` (ostatnia seria).

Kwestie Halinki do Cyrku wpisać tam jako `cyrk` (w `opening`), `cyrkHit` (ktoś trafił w szeregowego przy Twoim kole, najwyżej raz na 20 sekund) i `cyrkEnd` (początek ostatniego numeru).
