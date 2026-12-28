# Odgłosy, otoczenie i muzyka

Lista wszystkich dźwięków poza głosami. Zasady pracy są w [PROMPT.md](PROMPT.md), głosy w [VOICES.md](VOICES.md), a wszystkie nazwy plików naraz w [files.csv](files.csv).

Nagrania z etapów 1–10 są dostarczone. Bieżące zamówienie efektów jest na końcu w etapie 12.

## Jak to ma brzmieć

- Kanciasta kreskówka z polskiego wojska. Wszystko jest stare, ciężkie i trochę zepsute: garnki, deski, mundury, blacha.
- Prawdziwe przedmioty nagrane z bliska, a nie elektronika i nie dźwięki z filmu wojennego.
- Uderzenia śmieszą, a nie bolą. Bez krzyków, krwi i kości.
- Wersje tego samego dźwięku różnią się lekko, żeby ucho nie słyszało kopii, ale mają tę samą głośność i ten sam przedmiot.
- Uderzenie zaczyna się od razu, najwyżej 5 ms po początku pliku. Inaczej dźwięk spóźnia się za obrazem.
- Bez pogłosu, bo dodaje go gra. Wyjątkiem są dźwięki, przy których prompt sam mówi o echu.
- Pętle muszą się zamykać bez kliknięcia i bez słyszalnego szwu. Sprawdź je, puszczając trzy razy pod rząd.

## Kroki

Jeden plik to jeden krok jedną nogą. Kroki powtarzają się bez przerwy, więc mają być krótkie, ciche i bez wyraźnej melodii.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `step_yard_1.wav` do `_6` | 0,15–0,3 | 1 | Jeden nabój: plac jednostki | single footstep of a heavy man in army boots on gritty concrete slabs, dry, close, soft low thump with a little grit |
| `step_snow_1.wav` do `_6` | 0,2–0,35 | 1 | Tor pułapek: ubity śnieg | single footstep of a heavy man in army boots on packed snow, crunchy squeak, dry, close |
| `step_parquet_1.wav` do `_6` | 0,15–0,3 | 1 | Zamiana: parkiet w sali balowej | single footstep of a heavy man in leather army boots on old wooden parquet, slight creak, dry, close |
| `step_concrete_1.wav` do `_6` | 0,15–0,3 | 2 | Pętla: hala magazynu | single footstep of army boots on smooth warehouse concrete floor, dry, close, no echo |
| `step_slippers_1.wav` do `_4` | 0,15–0,3 | 2 | Kapeć chodzi w kapciach, wszędzie | single lazy step in soft felt house slippers, quiet shuffle and flap, funny, dry, close |

## Ciało i ruch

Uderzenia mają śmieszyć, a nie boleć: worek ziemniaków i garnek, żadnych łamanych kości ani krwi.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `body_thud_1.wav` do `_4` | 0,2–0,5 | 1 | Zderzenie dwóch generałów, pchnięcie, trafienie | two heavy men in thick uniforms bumping into each other, dull padded thud like a sack of potatoes, comedic, no bones |
| `helmet_bonk_1.wav` do `_4` | 0,3–0,7 | 1 | Trafienie w głowę, zablokowany cios | comedic hollow metal bonk, wooden spoon hitting an empty army cooking pot, short ring |
| `body_fall_1.wav` do `_4` | 0,4–0,8 | 1 | Generał pada na ziemię | heavy man in full uniform falls flat on the ground, soft thump, medals and belt buckle jingle, comedic |
| `whoosh_light_1.wav` do `_3` | 0,15–0,3 | 1 | Zamach ręką, pchnięcie | quick light arm swing whoosh, cloth sleeve, dry |
| `whoosh_heavy_1.wav` do `_3` | 0,3–0,6 | 1 | Szarża, unik, rzut krzesłem | big heavy body rushing past, deep whoosh with flapping coat, dry |
| `jump_1.wav` do `_3` | 0,2–0,4 | 1 | Skok na torze | heavy man jumps, short cloth rustle and boot push-off, tiny springy feel, no voice |
| `land_1.wav` do `_3` | 0,2–0,4 | 1 | Lądowanie po skoku | heavy man lands on both boots in packed snow, soft low thump with crunch, medals jingle |
| `effort_1.wav` do `_4` | 0,2–0,5 | 2 | Wysiłek bez słów, wspólny dla wszystkich | middle-aged heavy man short grunt of effort, mouth closed, not painful, slightly comedic, dry close mic |

## Jeden nabój

Strzelanka na placu jednostki. W całej grze jest po jednym naboju na osobę, więc strzał to wielkie wydarzenie.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `shot_1.wav` do `_3` | 0,8–1,5 | 1 | Własny strzał | single gunshot of an old wide-barrel blunderbuss, first person, punchy crack with deep round body, satisfying, short natural tail outdoors |
| `shot_far_1.wav` do `_3` | 0,8–1,5 | 1 | Cudzy strzał z daleka | single old blunderbuss gunshot heard from 60 meters away across a barracks yard, dull thump with short outdoor echo |
| `ricochet_1.wav` do `_4` | 0,3–0,8 | 1 | Nabój odbija się od muru | bullet ricochet off concrete, classic western pyiing whine, short, slightly comedic |
| `gun_empty_1.wav` do `_2` | 0,1–0,2 | 1 | Spust, a naboju nie ma | dry metallic click of an empty old blunderbuss lock, disappointing, very close |
| `bullet_load_1.wav` do `_3` | 0,3–0,5 | 1 | Podniesiony nabój wchodzi do lufy | single fat cartridge slides into an old gun chamber and the metal lock snaps shut, crisp two-part metal clack, close |
| `bullet_drop_1.wav` do `_3` | 0,3–0,8 | 2 | Nabój spada na ziemię | single brass cartridge drops on concrete, bounces twice and rolls, close |
| `hat_pick_1.wav` do `_3` | 0,2–0,3 | 1 | Czapka ląduje na stosie na głowie | soft felt military cap plopped on top of a stack of hats, light satisfying pat, rising feeling, close |
| `hats_fall_1.wav` do `_3` | 0,5–1 | 1 | Ktoś strąca cały stos czapek | stack of several felt and leather hats tumbles to the ground one after another, soft pats, one metal helmet clank at the end, comedic |

## Tor pułapek

Jedni biegną przez zimowy poligon, a drudzy odpalają im z wieży pułapki pod nogami. Pułapek się nie stawia i nie ma już drutu, więc `build_*`, `build_no_*` i `wire_twang_*` nie są potrzebne. Kocioł nie jeździ, tylko huśta się na dźwigu.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `whistle_1.wav` do `_2` | 0,5–0,9 | 1 | Start biegu | drill sergeant blows a pea whistle, one short sharp blast, outdoors, dry |
| `build_1.wav` do `_3` | 0,4–0,8 | 1 | Pułapka postawiona | two quick hammer hits on a wooden stake in frozen ground, close |
| `build_no_1.wav` do `_2` | 0,2–0,4 | 1 | Tu nie wolno postawić | short dull wooden knock with a tiny negative buzz, polite refusal, not harsh |
| `mine_blast_1.wav` do `_3` | 1–2 | 1 | Wybuch miny | cartoonish landmine explosion in snow, deep boom, snow and dirt raining down, no screams, short tail |
| `mine_fly_1.wav` do `_2` | 0,5–1 | 1 | Trafiony leci w górę | comedic slide whistle style rising whoosh of a heavy man flying up in the air, no voice |
| `wire_twang_1.wav` do `_3` | 0,5–0,9 | 1 | Zaplątanie w drut kolczasty | barbed wire twangs like loose guitar strings and catches on cloth, metallic, comedic |
| `cloth_rip_1.wav` do `_3` | 0,3–0,6 | 1 | Drze się mundur | thick wool trousers rip along the seam, short, comedic, close |
| `ice_slip_1.wav` do `_3` | 0,4–0,8 | 1 | Poślizg na lodzie | boots lose grip and scrape fast across ice, frantic squeaky slide, no voice |
| `kettle_bong_1.wav` do `_3` | 0,8–1,5 | 1 | Uderzenie rozpędzoną kuchnią polową | huge army soup kettle on wheels hits a man, deep comedic gong with sloshing soup inside, ringing tail |
| `kettle_roll_loop.wav` | 4–6, pętla | 1 | Kuchnia polowa jeździ po torze | old iron field kitchen rolling on small squeaky wheels over packed snow, rattling lid, seamless loop |
| `ditch_slide_1.wav` do `_3` | 0,4–0,7 | 1 | Zjazd do rowu | heavy man slides down icy wooden planks into a ditch, scraping, no voice |
| `ditch_land_1.wav` do `_3` | 0,4–0,7 | 1 | Dno rowu | heavy man lands in deep snow at the bottom of a ditch, muffled whump, bits of ice falling |
| `finish_1.wav` do `_2` | 0,4–0,8 | 1 | Ktoś dobiega do mety | one ring of a small brass canteen bell, cheerful, close |

## Zamiana

Bijatyka na balu oficerskim, w której zamienia się ciałami. Dźwięki broni są w Etapie 4.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `punch_1.wav` do `_5` | 0,15–0,35 | 1 | Cios trafia | comedic punch with a leather glove into a padded wool uniform, short slap and low thump, no bones |
| `fall_parquet_1.wav` do `_3` | 0,4–0,8 | 1 | Nokaut, ciało na parkiecie | heavy man in full uniform falls flat on old wooden parquet, hollow boom of floorboards, medals jingle |
| `chair_lift_1.wav` do `_2` | 0,2–0,4 | 1 | Podniesienie krzesła | wooden chair legs scrape parquet and chair is grabbed, short, close |
| `chair_crash_1.wav` do `_4` | 0,5–1 | 1 | Krzesło rozpada się na kimś | wooden banquet chair smashes to pieces on impact, dry cracking planks scattering on parquet, comedic |
| `heal_1.wav` do `_2` | 0,3–0,6 | 1 | Wraca serce zdrowia | warm short positive chime, one soft glass clink like a small toast |
| `swap_1.wav` do `_2` | 1–1,4 | 1 | Zamiana: czapki lecą nad salą | magical comedic swap, several hats whirl up through the air with rising swirl, short held breath at the top |
| `swap_land_1.wav` do `_2` | 0,3–0,6 | 1 | Zamiana: czapki lądują na głowach | several felt hats land on heads almost at once, soft double pat with a low magical thump |

## Pętla

Magazyn, w którym obok gracza pracują kopie jego poprzednich zmian. Dwa brakujące dźwięki są w Etapie 4.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `crate_pick_1.wav` do `_3` | 0,2–0,5 | 2 | Podniesienie skrzyni | heavy wooden ammunition crate lifted from concrete, rope handles creak, close |
| `crate_drop_1.wav` do `_4` | 0,3–0,6 | 2 | Skrzynia na palecie | heavy wooden ammunition crate dropped on a wooden pallet, solid thump, contents rattle |
| `delivery_1.wav` do `_2` | 1–2 | 2 | Przyjeżdża dostawa | metal warehouse shutter rattles up and a load of crates slides in, short |
| `shift_bell.wav` | 1–1,5 | 2 | Początek i koniec zmiany | old factory shift bell rings once, mechanical, dry |
| `rewind_1.wav` do `_2` | 0,8–1,3 | 2 | Kopie wracają na początek | cassette tape rewinding fast, squeaky chatter, ends with a clunk of the button |

## Mapa prowincji

Między grami patrzymy na makietę na drewnianym stole: figurki, płotki i skrzynki.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `map_take_1.wav` do `_4` | 0,2–0,5 | 1 | Figurka staje na prowincji | solid wooden game piece placed firmly on a wooden table map, satisfying knock, close |
| `map_fence_1.wav` do `_3` | 0,4–0,8 | 1 | Rozwalony płotek | small wooden picket fence snaps, three thin planks crack one after another, close, miniature |
| `map_block_1.wav` do `_2` | 0,3–0,7 | 1 | Atak odbity blachą | wooden piece hits a thin sheet of metal, wobbly comedic clang, miniature, close |
| `map_trap_1.wav` do `_2` | 0,3–0,7 | 1 | Pułapka na mapie | mousetrap snaps shut on a wooden table, small object falls down a hole, comedic, close |
| `map_item_1.wav` do `_3` | 0,3–0,6 | 1 | Zdobyty przedmiot | small wooden box opens and a trinket is taken out, pleasant light clink, close |
| `reel_tick_1.wav` do `_4` | 0,03–0,08 | 1 | Bęben losuje grę | single tick of a small wooden prize wheel flapper, very short, close |
| `reel_stop.wav` | 0,5–0,9 | 1 | Gra wylosowana | prize wheel stops with one final heavier click and a tiny bright bell |

## Ekrany i sygnały

Słychać je najczęściej, więc mają być miękkie i nienachalne. Zamiast elektroniki prawdziwe przedmioty z koszar i sekretariatu.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `ui_tap_1.wav` do `_3` | 0,03–0,1 | 1 | Klik w przycisk | soft click of an old bakelite switch, very short, quiet, close |
| `ui_open.wav` | 0,2–0,4 | 1 | Otwarcie ekranu albo pauza | cardboard office folder opened on a desk, short, soft |
| `tick_1.wav` do `_2` | 0,05–0,12 | 1 | Odliczanie sekund | single dry tick of a large wall clock, close |
| `tick_last.wav` | 0,1–0,2 | 1 | Ostatnia sekunda | single brighter tick of a wall clock with a small bell overtone, slightly urgent |
| `stamp_1.wav` do `_3` | 0,2–0,4 | 1 | Przyznane punkty i wyniki | rubber office stamp slammed on paper on a wooden desk, satisfying, close |
| `jingle_start.wav` | 1–1,8 | 1 | Początek gry | very short pompous fanfare by a tired small military brass band, slightly out of tune, four notes, original melody |
| `jingle_round.wav` | 0,7–1,2 | 1 | Koniec rundy | two-note closing phrase by a tired small military brass band, slightly out of tune, original melody |
| `jingle_win.wav` | 2–3 | 1 | Wygrana | short triumphant fanfare by a small military brass band trying too hard, one trumpet cracks on the last note, cymbal, original melody |
| `jingle_lose.wav` | 1,5–2,5 | 1 | Ostatnie miejsce | sad short phrase on a lone tuba and muted trumpet, comedic failure, original melody |

## Szczekaczka narratorki

Dźwięki głośnika wokół komunikatów. Sam głos narratorki nagraj czysto.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `pa_on_1.wav` do `_2` | 0,3–0,6 | 1 | Przed komunikatem | old loudspeaker microphone switched on, click, faint hum and a very tiny feedback squeak |
| `pa_off_1.wav` do `_2` | 0,2–0,4 | 1 | Po komunikacie | old loudspeaker microphone switched off, soft click and hum stops |
| `pa_chime.wav` | 1–1,5 | 2 | Przed ważnym komunikatem | three-note railway station chime on an old worn speaker, slightly out of tune, original melody |

## Otoczenie

Tło, które gra cały czas. Stereo, ciche, bez nagłych dźwięków, bo po trzeciej pętli każdy wystający odgłos zaczyna drażnić.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `amb_yard_loop.wav` | 40–60, pętla | 1 | Jeden nabój: plac jednostki | quiet provincial army barracks yard at dusk, light wind, distant crow, far away generator hum, flag rope tapping a pole now and then, seamless loop |
| `amb_snow_loop.wav` | 40–60, pętla | 1 | Tor pułapek: zimowy las | winter wind in a snowy pine forest, soft and steady, tent canvas flapping gently far away, seamless loop |
| `amb_ball_loop.wav` | 40–60, pętla | 1 | Zamiana: sala balowa | large old ballroom at night, soft room tone, chandelier crystals faintly tinkling, muffled party behind a closed door, no music, no clear words, seamless loop |
| `amb_store_loop.wav` | 40–60, pętla | 2 | Pętla: magazyn | large cold warehouse, fluorescent lamp buzz, distant fan, far drip of water, seamless loop |
| `amb_map_loop.wav` | 40–60, pętla | 1 | Mapa i menu: pokój sztabu | small army staff office at night, slow wall clock, electric kettle far away, faint old radio static without words, seamless loop |

## Muzyka

Tylko jeśli Twoje narzędzie umie muzykę i licencja na to pozwala. Melodie mają być całkiem nowe, bez wzorowania się na znanych marszach i piosenkach.

| Pliki | Sekundy | Etap | Kiedy | Prompt |
|---|---|---|---|---|
| `music_menu_loop.wav` | 60–90, pętla | 3 | Menu i mapa | lazy comedic military march for tuba, clarinet, snare and a tired trumpet, small provincial brass band, 92 bpm, original melody, instrumental, seamless loop |
| `music_ball_loop.wav` | 60–90, pętla | 3 | Zamiana | slightly drunk fast waltz for accordion, upright bass and violin, 168 bpm, original melody, instrumental, seamless loop |
| `music_results.wav` | 15–25 | 3 | Wyniki całej kampanii | pompous ending march by a small brass band, slowly falling apart at the end, original melody, instrumental |

## Etap 4: drugie zamówienie (nagrane)

To doszło do gry, gdy powstawały pierwsze nagrania. Razem 133 pliki, same odgłosy, bez głosów i bez muzyki. Zasady są te same co wyżej: prawdziwe przedmioty, suche nagranie, uderzenie od pierwszej chwili, mono.

### Rajd

Wyścig wojskowych pojazdów z driftem i strzelaniem. Silniki i pisk opon to pętle: gra sama je przyspiesza i zwalnia, więc mają mieć równe obroty, bez dodawania gazu i bez zmiany biegów.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `engine_jeep_loop.wav` | 2–4, pętla | Łazik jedzie | small old army jeep petrol engine at steady medium revs, loose rattling bonnet, slightly comedic, constant pitch, seamless loop |
| `engine_truck_loop.wav` | 2–4, pętla | Holownik i wyrzutnia | heavy old army truck diesel engine at steady medium revs, deep clatter, constant pitch, seamless loop |
| `engine_bike_loop.wav` | 2–4, pętla | Motocykl z koszem | old single cylinder army motorcycle with sidecar at steady medium revs, putt-putt, constant pitch, seamless loop |
| `engine_kitchen_loop.wav` | 2–4, pętla | Kuchnia polowa | tiny wheezing engine pulling a field kitchen, pots and ladles rattling, steady revs, comedic, constant pitch, seamless loop |
| `engine_tank_loop.wav` | 2–4, pętla | Czołg | old tank engine with squeaking steel tracks at steady speed, deep and heavy, constant pitch, seamless loop |
| `tyre_squeal_loop.wav` | 1,5–3, pętla | Drift | rubber tyres sliding sideways on dry asphalt, steady squeal without a start or an end, constant pitch, seamless loop |
| `car_crash_1.wav` do `_4` | 0,3–0,7 | Pojazd wpada na bandę albo na rywala | heavy metal vehicle bumps into another one, dull metal crunch, loose parts rattle, comedic, no glass, no voices |
| `car_land_1.wav` do `_2` | 0,3–0,6 | Pojazd spada po hopce | heavy army vehicle lands on all wheels after a jump, suspension squeaks, tools rattle in the back |
| `rifle_1.wav` do `_4` | 0,15–0,35 | Karabinek łazika, pojedynczy strzał z serii | single light machine gun shot mounted on a vehicle, short dry snap, no echo |
| `rocket_1.wav` do `_2` | 0,6–1,1 | Start rakiety | small old rocket launches from a truck, spark, fizz and rising whoosh, comedic |
| `blast_1.wav` do `_3` | 0,8–1,5 | Wybuch rakiety albo pocisku | cartoonish explosion on a dirt road, deep boom, gravel raining down, no screams, short tail |
| `hook_1.wav` do `_2` | 0,4–0,8 | Holownik strzela hakiem | heavy hook shot from a winch, steel cable unwinding fast with a rattle |
| `hook_hit_1.wav` do `_2` | 0,2–0,5 | Hak łapie pojazd | heavy steel hook clanks onto a car body and the cable snaps tight |
| `potato_1.wav` do `_3` | 0,15–0,35 | Kartofel trafia w pojazd | raw potato hits a metal car door at high speed, wet thud with a small metal knock, comedic |
| `soup_splash_1.wav` do `_3` | 0,3–0,7 | Grochówka ląduje na drodze | big ladle of thick pea soup splashes on a road, wet and heavy, comedic |
| `cannon_1.wav` do `_3` | 0,8–1,5 | Armata czołgu i działo | big old field cannon fires nearby, very deep punchy boom with metal recoil clank, short outdoor tail |
| `shell_whistle_1.wav` do `_2` | 0,8–1,1 | Pocisk z działa zaraz spadnie | falling artillery shell whistle, pitch going down, ends abruptly without an explosion, comedic |
| `wheel_off_1.wav` do `_2` | 0,8–1,5 | Odpada koło albo gąsienica | car wheel breaks off with a metal snap, bounces and rolls away wobbling on the road, comedic |
| `gun_broken_1.wav` do `_2` | 0,3–0,7 | Popsuta broń | mounted gun jams, spring pops out, sad metal clunk, comedic |
| `repair_1.wav` do `_2` | 0,5–0,9 | Naprawa w punkcie przy trasie | pneumatic wrench tightens wheel nuts, two short bursts, one satisfied metal tap at the end |
| `engine_choke_1.wav` do `_2` | 0,5–0,9 | Zapchany silnik | engine coughs three times and almost stalls, comedic, close |
| `wreck_1.wav` do `_2` | 1,2–2,2 | Pojazd rozpada się na kawałki | army vehicle falls apart completely, boom, then hood, wheels and pots land one after another, last hubcap spins down, comedic |

### Zamiana: bronie

Zamiana jest przerabiana. Zamiast pięści i krzeseł każdy ma jedną z sześciu broni, a ciałem zamienia się, rzucając w kogoś czapką. Stare `chair_lift_*` i `heal_*` nie będą potrzebne, reszta zostaje.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `pan_hit_1.wav` do `_4` | 0,4–0,9 | Patelnia trafia w głowę | cast iron frying pan hits a head in a cap, big round comedic gong, short ring |
| `sabre_swing_1.wav` do `_3` | 0,15–0,3 | Cięcie szablą | thin parade sabre cuts the air, light fast metallic swish |
| `sabre_hit_1.wav` do `_3` | 0,2–0,4 | Szabla trafia | blunt parade sabre slaps a thick wool uniform, medals jingle, buttons fall on parquet, no blood sounds |
| `halberd_hit_1.wav` do `_3` | 0,25–0,5 | Halabarda trafia | long wooden pole weapon pokes a padded uniform hard, dull wooden knock and cloth thump, comedic |
| `hammer_slam_1.wav` do `_3` | 0,5–1 | Młot uderza w parkiet | huge sledgehammer slams into an old wooden ballroom floor, deep boom, planks crack, glasses clink far away |
| `bottle_shake_1.wav` do `_2` | 0,8–1 | Wstrząsanie szampana | champagne bottle shaken hard, liquid sloshing faster and faster, pressure building, ends before the pop |
| `cork_pop_1.wav` do `_3` | 0,3–0,8 | Korek strzela | champagne cork shoots out with a loud pop, foam sprays, comedic |
| `lid_block_1.wav` do `_4` | 0,3–0,7 | Pokrywa od kotła odbija cios | weapon bounces off a big metal pot lid used as a shield, bright clang with a short wobble, comedic |
| `hat_throw_1.wav` do `_3` | 0,3–0,6 | Rzut czapką | stiff military cap thrown like a frisbee, soft spinning whoosh, close |
| `hat_miss_1.wav` do `_2` | 0,2–0,5 | Czapka spada na parkiet | stiff military cap lands on parquet and slides a little, soft and disappointing |
| `table_break_1.wav` do `_2` | 0,7–1,3 | Ktoś wpada na zastawiony stół | heavy man crashes onto a set banquet table, wood cracks, plates and cutlery scatter, comedic |
| `window_out_1.wav` do `_2` | 0,7–1,4 | Ktoś wylatuje przez okno | heavy man flies out through an already broken window, last pieces of glass fall, distant thump in bushes outside, no voice |
| `pit_out_1.wav` do `_2` | 0,8–1,5 | Ktoś wpada do orkiestry | heavy man falls into an orchestra pit, bass drum, cymbal crash and one surprised tuba note, comedic, no voice |

### Tor pułapek: nowe pułapki

Pułapki odpala się z wieży, a na koniec wszyscy, którzy na niej siedzą, muszą uciekać.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `detonator_1.wav` do `_2` | 0,15–0,35 | Odpalenie pułapki z wieży | old field detonator handle pushed down, two-part metal click, close |
| `trap_alarm_1.wav` do `_2` | 0,4–0,6 | Pułapka zaraz zadziała | old army buzzer, three very short beeps, warning, slightly rusty |
| `trapdoor_1.wav` do `_2` | 0,3–0,6 | Otwiera się zapadnia | heavy wooden trapdoor falls open on squeaky hinges, hollow bang |
| `ice_freeze_1.wav` do `_2` | 0,4–0,8 | Tor zamarza | water freezing very fast, crackling ice spreading across the ground |
| `kettle_swing_1.wav` do `_2` | 0,5–0,9 | Kocioł przelatuje nad torem | big iron kettle swinging on a chain, low whoosh and chain creak |
| `log_roll_1.wav` do `_3` | 0,6–1,2 | Bal spada i toczy się | heavy wooden log drops on snow and rolls past, deep rumble |
| `bridge_break_1.wav` do `_2` | 0,6–1,2 | Most się wali | small wooden bridge collapses, planks crack and fall into a snowy gap, no voices |
| `storm_horn.wav` | 1–1,6 | Pierwszy na mecie zaczyna szturm na wieżę | tired army bugle plays a short attack call, slightly out of tune, original melody |

### Defilada

„Kto tu jest człowiekiem”: kolumna rekrutów maszeruje i robi to, co każe trąbka. Każda komenda musi być do poznania z zamkniętymi oczami.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `march_1.wav` do `_4` | 0,15–0,35 | Krok całej kolumny | single step of forty soldiers marching in sync on concrete, one tight heavy stomp, dry |
| `call_left.wav` | 0,3–0,6 | Komenda: w lewo | army bugle, two notes going down, short, dry, original melody |
| `call_right.wav` | 0,3–0,6 | Komenda: w prawo | army bugle, two notes going up, short, dry, original melody |
| `call_up.wav` | 0,4–0,7 | Komenda: do góry | army bugle, three notes going up high, short, dry, original melody |
| `call_down.wav` | 0,4–0,7 | Komenda: w dół | army bugle, three notes going down low, short, dry, original melody |
| `call_trick.wav` | 0,3–0,5 | Zmyłka: tej komendy się nie wykonuje | rude low buzzer, two short honks, clearly not a bugle |
| `hiccup_1.wav` do `_3` | 0,12–0,3 | Czkawka rekruta | one short comedic hiccup of a man with his mouth closed, no words |

### Pętla: przeszkadzanie

Reszta dźwięków Pętli już jest.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `crate_steal_1.wav` do `_2` | 0,3–0,6 | Skrzynia znika z cudzej palety | wooden ammunition crate dragged quickly off a stack of crates, sneaky scrape |
| `cardboard_fall_1.wav` do `_3` | 0,3–0,6 | Kopia z tektury przewraca się | life-size cardboard man slaps flat onto concrete, light hollow flap, comedic |

### Jeden nabój: magnes

Magnes na sznurku ze sklepu: nabój sam przyskakuje, ale magnes zdradza, gdzie się jest.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `magnet_clink_1.wav` do `_3` | 0,1–0,3 | Magnes dynda przy każdym kroku | small horseshoe magnet on a string tapping a metal belt buckle, light clink, close |
| `magnet_catch_1.wav` do `_2` | 0,15–0,35 | Nabój przyskakuje do magnesu | brass cartridge snaps onto a magnet, quick satisfying metal click |

### Mapa: sklepy i medale

Między grami kupuje się rzeczy w kiosku, kantynie i magazynie, a na koniec wojny jest apel z medalami.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `shop_open_1.wav` do `_2` | 0,4–0,8 | Otwiera się sklep | small wooden kiosk shutter slides up, one tiny counter bell |
| `coins_1.wav` do `_3` | 0,2–0,5 | Zakup | a few old coins dropped on a wooden counter and swept away, close |
| `tummy_1.wav` do `_3` | 0,5–1 | Zepsuta grochówka: gracz stoi i nie może się ruszyć | loud comedic stomach rumble after bad pea soup, no voice, no toilet sounds |
| `medal_1.wav` do `_3` | 0,2–0,5 | Medal przypięty do munduru | small metal medal pinned hard onto a thick wool uniform, thump and light jingle, close |
| `medal_gold.wav` | 0,8–1,4 | Złoty medal | heavier medal pinned to a uniform, then one proud bright bell note |
| `drum_roll.wav` | 1,5–2,5 | Tuż przed medalem | tired military snare drum roll that ends with one hit, slightly uneven, comedic |

## Etap 5: Zawody snajperskie i Dyktando (nagrany)

Dwie nowe minigry. Strzelnica to łąka o zachodzie słońca, a dyktando pisze się na starych maszynach w kancelarii.

### Zawody snajperskie

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `sniper_shot_1.wav` do `_3` | 1,2–2 | Własny strzał | heavy bolt-action sniper rifle fired in an open meadow, sharp crack and long natural echo rolling over a distant forest |
| `sniper_shot_far_1.wav` do `_3` | 0,8–1,4 | Strzał kogoś obok | bolt-action rifle fired ten metres to the side in an open meadow, duller, short echo |
| `sniper_bolt_1.wav` do `_2` | 0,9–1,3 | Przeładowanie | slow heavy bolt action cycled by hand, open, brass casing drops into dry grass, close, bolt closed |
| `breath_hold_1.wav` do `_2` | 0,4–0,7 | Wstrzymanie oddechu | tired middle-aged man takes a quick breath in through the nose and holds it, no voice |
| `breath_out_1.wav` do `_2` | 0,5–0,9 | Koniec wstrzymania | tired middle-aged man lets his breath out after holding it, relieved, no voice |
| `target_steel_1.wav` do `_3` | 0,6–1,2 | Trafiona blaszana tarcza | rifle bullet hits a hanging steel plate far away in a meadow, clean ringing ping, slightly delayed echo |
| `target_pot_1.wav` do `_2` | 0,6–1,1 | Trafiony garnek | rifle bullet knocks an enamel cooking pot off a fence post, clank and tumble in grass, distant |
| `target_gnome_1.wav` do `_2` | 0,5–0,9 | Trafiony krasnal | rifle bullet shatters a ceramic garden gnome, comedic brittle crack and falling pieces, distant |
| `target_gold.wav` | 1–1,8 | Trafiony złoty krasnal | hollow golden statuette hit by a bullet, big proud bell-like ring, comedic, distant |
| `target_dummy_1.wav` do `_2` | 0,3–0,6 | Trafiona kukła | rifle bullet hits a straw-filled army dummy, dry thump and rustle, distant |
| `smoke_barrel.wav` | 2–3 | Beczka z dymem | steel barrel punctured by a bullet, clang and long strong hiss of thick smoke escaping |
| `cow_bell.wav` | 1,5–2,5 | Dzwon, który sprowadza krowy | old village bell on a pole hit by a bullet, one loud clear strike, meadow echo |
| `cow_1.wav` do `_3` | 0,9–1,8 | Krowa wchodzi w lunetę | single bored real dairy cow moo in a meadow, medium distance, comedic timing |
| `amb_meadow.wav` | 25–35 | Tło: łąka | calm summer meadow at sunset, light wind in tall grass, crickets, very distant village dog, seamless loop, stereo |
| `wind_gust_1.wav` do `_2` | 1,5–2,5 | Wiatr się zmienia | single gust of wind sweeping across tall dry grass from one side to the other, soft |

### Dyktando

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `typewriter_1.wav` do `_5` | 0,06–0,15 | Uderzenie w klawisz | single key strike of an old heavy mechanical typewriter, close, dry |
| `typewriter_return_1.wav` do `_2` | 0,5–0,9 | Wysłane słowo | old mechanical typewriter carriage return, ratchet slide and small bell |
| `typewriter_jam_1.wav` do `_2` | 0,4–0,8 | Błąd: maszyna się zacięła | old typewriter typebars jam together, crunchy metallic clack and stuck key rattling, comedic |
| `typewriter_fix.wav` | 0,3–0,6 | Maszyna znów działa | jammed typewriter released with one hard slap of a palm, metal parts fall back in place |
| `ink_splat_1.wav` do `_2` | 0,3–0,6 | Kleks na kartce | big wet ink blot splashing onto paper, comedic thick splat |
| `paper_pull_1.wav` do `_2` | 0,3–0,6 | Nowa kartka | sheet of paper pulled fast out of a typewriter roller, ratchet purr |
| `amb_office.wav` | 25–35 | Tło: kancelaria | old military office, buzzing fluorescent lamp, wall clock ticking, quiet radiator, seamless loop, stereo |

## Etap 6: osiem minigier (nagrane)

158 plików. W Załodze czołgi rozjeżdżają ogródki działkowe między blokami, Egzamin odbywa się w auli akademii, Enigma w betonowym schronie, a Przemyt w hali odpraw na granicy. Zawody snajperskie dostają nową broń, a na końcu są trzy minigry, które dopiero powstają: Składanie broni, VIP i Warsztat.

### Załoga

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `tank_cannon_1.wav` do `_3` | 0,8–1,5 | Własny strzał | light tank cannon fired from right above your head, huge dry punch, turret rattles, short echo between apartment blocks |
| `tank_shell_push_1.wav` do `_3` | 0,2–0,4 | Jeden klawisz przy ładowaniu | heavy brass artillery shell shoved one step into a steel breech, short clunk, close |
| `tank_breech_1.wav` do `_2` | 0,5–0,8 | Działo nabite | tank gun breech block slams shut and locks, satisfying heavy steel clack |
| `tank_shell_drop_1.wav` do `_2` | 0,6–1 | Pomyłka: pocisk spada na podłogę | heavy brass shell slips and falls on a steel tank floor, bounces twice and rolls, comedic |
| `tank_hit_1.wav` do `_3` | 0,6–1 | Trafiony czołg gubi blachę | shell hits an old tank, steel plate torn off and clattering on the ground |
| `tank_wreck_1.wav` do `_2` | 1,8–2,8 | Rozbity czołg | old tank blows apart, big comedic explosion, turret lands with a bang, small parts keep falling |
| `fence_crush_1.wav` do `_3` | 0,4–0,8 | Rozjechany płot | wooden picket fence of an allotment garden crushed by tank tracks, dry planks snapping |
| `greenhouse_crush_1.wav` do `_2` | 0,9–1,5 | Rozjechany foliak albo szklarnia | small garden greenhouse crushed by a tank, glass panes shatter and metal frame bends |
| `pool_crush_1.wav` do `_2` | 0,8–1,4 | Rozjechany basenik | inflatable garden pool run over by a tank, loud pop and a wave of water splashing out, comedic |
| `amb_allotment.wav` | 25–35 | Tło: ogródki działkowe | sunny Polish allotment gardens next to apartment blocks, sparrows, distant lawn mower, faint radio behind a shed, seamless loop, stereo |

### Egzamin na generała

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `exam_right_1.wav` do `_2` | 0,4–0,8 | Dobra odpowiedź | old school desk bell struck once, clean and proud, slightly comedic |
| `exam_wrong_1.wav` do `_2` | 0,4–0,8 | Zła odpowiedź | soaking wet blackboard sponge slaps a man in the face, comedic, no voice |
| `exam_card_1.wav` do `_2` | 0,2–0,5 | Ktoś podnosi kartkę z podpowiedzią | stiff cardboard sign raised quickly, flap and wooden stick creak |
| `exam_stamp_1.wav` do `_2` | 0,3–0,5 | Oddana odpowiedź | heavy office rubber stamp hits a paper on a wooden desk |
| `amb_exam_hall.wav` | 25–35 | Tło: aula | large old military academy hall, wall clock ticking, wooden benches creaking, someone clears his throat far away, seamless loop, stereo |

### Przemyt

Przeróbka: każdy pakuje walizkę i chowa w niej butelki, a potem walizki jadą po kolei przez rentgen i kto pierwszy, ten robi kontrolę.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `pack_hard_1.wav` do `_3` | 0,2–0,4 | Do walizki trafia coś twardego | hard household object dropped into an open leather suitcase, dull knock against the lining, close |
| `pack_soft_1.wav` do `_2` | 0,2–0,4 | Do walizki trafia coś miękkiego | rolled clothes pushed into an open leather suitcase, soft thump and cloth rustle, close |
| `pack_bottle_1.wav` do `_2` | 0,3–0,5 | Schowana butelka | full glass bottle carefully hidden between things in a suitcase, soft clink and a small slosh, close |
| `xray_scan_1.wav` do `_2` | 0,8–1,2 | Walizka wjeżdża w rentgen | old airport x-ray scanner hums louder as a suitcase passes through, rubber curtain flaps, ends with one tired beep |
| `control_bell_1.wav` do `_2` | 0,5–0,9 | Ktoś woła kontrolę | big red button slapped with an open palm, harsh short customs alarm bell, comedic |
| `bottles_found_1.wav` do `_2` | 0,8–1,3 | W walizce był bimber | three glass bottles pulled out of a suitcase one after another and put down on a metal table, triumphant clinks |
| `case_close_1.wav` do `_2` | 0,4–0,7 | Spakowana walizka | old leather suitcase slammed shut, two brass latches click |
| `belt_start_1.wav` | 1,4–1,8 | Taśma rusza | old airport conveyor belt starts with a jerk, rubber squeak, rolls for a second and stops |
| `case_rattle_1.wav` do `_3` | 0,6–1 | Walizka podskakuje na taśmie | glass bottles clinking inside a closed leather suitcase, suspicious, comedic |
| `case_open_1.wav` do `_2` | 0,4–0,7 | Otwarta walizka | suitcase latches snap open and the lid is thrown back |
| `glove_spring_1.wav` do `_2` | 0,5–0,9 | W walizce nie było butelek: kontroler dostaje rękawicą | big metal spring releases, boxing glove smacks a face, spring keeps wobbling, comedic, no voice |
| `customs_stamp_1.wav` do `_2` | 0,3–0,6 | Walizka przepuszczona | heavy customs rubber stamp slammed twice on a passport |
| `amb_customs.wav` | 25–35 | Tło: hala odpraw | small border customs hall at night, buzzing fluorescent lights, distant idling old cars, someone shuffles papers, seamless loop, stereo |

### Enigma

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `enigma_key_1.wav` do `_3` | 0,1–0,2 | Wciśnięty klawisz | single heavy key pressed on an old cipher machine, deep mechanical clack, close |
| `enigma_rotor_1.wav` do `_2` | 1,2–1,8 | Po własnej próbie: kręcą się wirniki | three brass cipher rotors spin up, click past each other and stop one after another |
| `enigma_report_1.wav` do `_3` | 0,4–0,7 | Rywal nadaje próbę | old telegraph prints one short line on paper tape a few metres away in a concrete room |
| `enigma_crack_1.wav` | 1,2–1,8 | Ktoś złamał szyfr | cipher machine clunks open, all lamps light up at once with an electric hum, one proud bell |
| `enigma_nose_1.wav` do `_2` | 0,6–1 | Wychodzi kłamstwo: rośnie nos | wooden puppet nose grows fast with a creaking rubbery stretch, small pop at the end, comedic, no voice |
| `enigma_smoke_1.wav` do `_2` | 0,7–1,1 | Maszyna dymi w twarz temu, kto uwierzył | overheated machine burps a big puff of black smoke, sizzling, comedic, no voice |
| `amb_bunker.wav` | 25–35 | Tło: schron szyfrantów | underground concrete bunker with cipher machines, low ventilation hum, distant morse code, a dripping pipe, seamless loop, stereo |

### Zawody snajperskie: nowa broń

Co partię jest inna broń. Zwykły karabin już ma swoje dźwięki, tu są cztery pozostałe.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `sniper_old_shot_1.wav` do `_2` | 0,9–1,6 | Strzał: dziadek z 1891 | very old worn bolt-action rifle fired in an open meadow, big round boom with a loose metallic rattle right after, long soft echo |
| `sniper_air_shot_1.wav` do `_2` | 0,2–0,4 | Strzał: wiatrówka z festynu | cheap fairground air rifle shot, dry little pop of compressed air and a spring twang, close |
| `sniper_air_reload_1.wav` | 0,3–0,5 | Przeładowanie wiatrówki | air rifle barrel broken open and snapped shut again, light click-clack, close |
| `sniper_heavy_shot_1.wav` do `_2` | 1,3–2 | Strzał: przeciwpancerna | huge anti-tank rifle fired in an open meadow, massive dry blast, grass shaken by the shockwave, long rolling echo |
| `sniper_heavy_reload_1.wav` | 1,5–2,2 | Przeładowanie przeciwpancernej | very heavy rifle bolt pulled with effort, big casing falls in the grass, huge cartridge pushed in, bolt slams shut |
| `sniper_crooked_shot_1.wav` do `_2` | 0,8–1,4 | Strzał: broń z przetargu | badly made cheap rifle fired outdoors, thin crack, squeaky wobbling barrel and something small falling off, comedic |
| `target_cart_loop.wav` | 4–6, pętla | Cel jeździ na wózku | small wooden cart with a target rolling on a rusty rail in a meadow, medium distance, regular squeak, seamless loop |

### Składanie broni

Wszyscy siedzą przy okrągłym stole w magazynie broni i składają broń z rozsypanych części. Kto skończy, ten strzela.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `gun_part_pick_1.wav` do `_3` | 0,15–0,3 | Podniesiona część | small steel gun part picked up from a canvas sheet on a wooden table, short clink, close |
| `gun_part_drop_1.wav` do `_2` | 0,2–0,4 | Odłożona część | small steel gun part dropped back on a canvas sheet on a wooden table, dull clink, close |
| `gun_screw_1.wav` do `_3` | 0,15–0,3 | Jeden obrót śruby | one quick turn of a screwdriver on a stiff steel screw, short ratcheting squeak, close |
| `gun_spring_1.wav` do `_2` | 0,3–0,6 | Wciśnięta sprężyna | stiff steel spring pressed down slowly and locked, rising creak and a click, close |
| `gun_spring_fly_1.wav` do `_2` | 0,6–1 | Sprężyna leci w twarz | strong spring slips and shoots out, comedic boing, hits something soft and lands on a table, no voice |
| `gun_slide_1.wav` do `_2` | 0,3–0,5 | Zasunięty zamek | steel rifle bolt slides home and locks, crisp clack, close |
| `gun_fist_1.wav` do `_3` | 0,2–0,4 | Kolba dobita pięścią | fist hammers a wooden rifle stock onto a steel frame, solid knock, table shakes, close |
| `gun_wrong_1.wav` do `_2` | 0,2–0,4 | Część nie pasuje | two steel parts scrape against each other and refuse to fit, short ugly metallic grind, close |
| `gun_done_1.wav` do `_2` | 0,6–1 | Broń gotowa i nabita | finished old gun snapped together, one cartridge slides in and the lock closes, proud heavy clack, close |
| `table_slam_1.wav` do `_2` | 0,5–0,9 | Walnięcie w stół: części się mieszają | big fist slams a wooden table, dozens of small steel parts jump and scatter with a clatter |
| `table_shot_1.wav` do `_3` | 0,7–1,2 | Strzał nad stołem | single old pistol shot in a low brick storage room, loud and round, very short ring, a hanging lamp rattles |
| `gun_burst_1.wav` do `_2` | 0,9–1,5 | Broń wybucha w rękach | badly assembled gun bursts apart when fired, comedic bang, springs and screws rain down on a wooden table, no voice |
| `lamp_off_1.wav` | 0,4–0,8 | Gaśnie światło | old hanging tin lamp switched off with a heavy lever, buzz dies down |
| `amb_armory.wav` | 25–35 | Tło: magazyn broni | low brick army storage room at night, one buzzing hanging lamp, slow drip, faint clink of steel parts, seamless loop, stereo |

### VIP

Minister idzie przez tłum przeciąć wstęgę na nowym rondzie. Jedni chcą mu wsadzić tort w twarz, drudzy go pilnują.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `cake_out_1.wav` do `_2` | 0,4–0,7 | Ktoś wyjmuje tort | cardboard cake box flicked open under a coat, soft rustle, suspicious, close |
| `cake_throw_1.wav` do `_2` | 0,3–0,5 | Rzucony tort | big cream cake thrown by hand, wet wobbling whoosh, comedic |
| `cake_splat_1.wav` do `_3` | 0,4–0,8 | Tort trafia | big cream cake splats on a face, thick wet slap, blobs of cream falling on the pavement, comedic, no voice |
| `guard_tackle_1.wav` do `_2` | 0,5–0,9 | Ochroniarz kogoś powala | heavy man in a suit tackles another man to the pavement, cloth, soft thud, shoes scraping, comedic, no voice |
| `guard_radio_1.wav` do `_3` | 0,2–0,5 | Trzask słuchawki ochroniarza | short crackle and click of a cheap security earpiece radio, no words, very close |
| `crowd_gasp_1.wav` do `_2` | 0,8–1,4 | Tłum wzdycha | outdoor crowd of about a hundred people gasps in surprise at once, no words |
| `crowd_laugh_1.wav` do `_2` | 1,2–2 | Minister ma tort na twarzy | outdoor crowd of about a hundred people bursts out laughing for a moment, no words |
| `ribbon_cut_1.wav` | 0,6–1 | Przecięta wstęga | huge ceremonial scissors cut a wide silk ribbon, slow metallic snip, ribbon falls |
| `minister_brass_1.wav` | 2–3 | Minister wchodzi | tired small-town brass band plays a short pompous original fanfare, slightly out of tune, outdoors |
| `amb_square.wav` | 25–35 | Tło: tłum na rondzie | busy outdoor ceremony on a new roundabout, murmuring crowd without clear words, flags flapping, distant cars, seamless loop, stereo |

### Warsztat

Hala remontowa. Każdemu brakuje innych części w pojeździe, więc szuka ich na stercie złomu albo kradnie sąsiadowi.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `scrap_dig_1.wav` do `_3` | 0,4–0,8 | Szukanie w stercie złomu | hands digging through a pile of scrap metal, car parts shifting and clanking, close |
| `part_heavy_1.wav` do `_2` | 0,3–0,6 | Podniesiona ciężka część | heavy car part lifted from a concrete floor with a metallic scrape, close |
| `part_small_1.wav` do `_2` | 0,1–0,3 | Podniesiona śrubka | single steel bolt picked up from a tin tray, tiny clink, close |
| `part_fit_1.wav` do `_2` | 0,3–0,6 | Część wskoczyła na miejsce | car engine part pushed into place, solid clunk and click, close |
| `wrench_turn_1.wav` do `_3` | 0,2–0,4 | Dokręcanie kluczem | one pull of a ratchet wrench on a car bolt, quick clicking, close |
| `piston_hit_1.wav` do `_2` | 0,3–0,5 | Tłok wbity młotkiem | rubber mallet hits a piston into an engine block, dull heavy knock with short ring |
| `wires_spark_1.wav` do `_2` | 0,2–0,5 | Źle połączone kable | two car wires touch, short electric spark and fizz, comedic |
| `part_steal_1.wav` do `_2` | 0,4–0,7 | Ktoś wykręca cudzą część | car part quietly unscrewed and pulled out in a hurry, sneaky squeak and clunk |
| `wrench_bonk_1.wav` do `_2` | 0,3–0,6 | Klucz ląduje na złodzieju | big wrench bonks a helmeted head, comedic hollow clang, something heavy drops on the floor, no voice |
| `crank_turn_1.wav` do `_2` | 0,5–0,8 | Kręcenie korbą | old truck engine cranked by hand, one heavy turn, coughs but does not start |
| `engine_alive_1.wav` do `_2` | 1,5–2,5 | Silnik odpalił | old army truck engine coughs, bangs once from the exhaust and starts running proudly |
| `garage_gate_1.wav` | 1,2–2 | Ktoś wyjeżdża z hali | truck crashes through a wooden garage gate and drives away, planks falling, comedic |
| `amb_garage.wav` | 25–35 | Tło: hala remontowa | large army repair hall, distant hammering, humming compressor, chain hoist creaking, rain on a tin roof, seamless loop, stereo |

## Etap 7: trzy minigry i mapa (nagrane)

Te same zasady co wyżej. Gdy pliku jeszcze nie ma, gra używa podobnego z wcześniejszych etapów, więc można oddawać po kawałku, najlepiej w tej kolejności.

### Desant

Generałowie skaczą ze skrzydła samolotu do oprysków i czekają ze spadochronem do ostatniej chwili.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `plane_jump_1.wav` do `_2` | 0,6–1 | Skok ze skrzydła | fat man in heavy boots jumps off a biplane wing in flight, boots scrape on canvas, then a rush of wind |
| `chute_open_1.wav` do `_3` | 0,7–1,2 | Otwiera się spadochron | old canvas parachute snatched open by the wind, flutter, one huge soft whump, straps creak |
| `chute_yank_1.wav` do `_2` | 0,4–0,7 | Ktoś szarpie cudzą linkę | ripcord of somebody else's parachute yanked hard, metal ring and a zip of rope |
| `can_grab_1.wav` do `_2` | 0,2–0,4 | Złapana puszka gulaszu | tin can of stew caught in one hand in mid-air, short bright clank |
| `chute_land_1.wav` do `_2` | 0,5–0,9 | Miękkie lądowanie | heavy man with a parachute lands on dry grass, two stumbling steps, canvas settles |
| `ground_hole_1.wav` do `_2` | 0,8–1,4 | Bez spadochronu: dziura w ziemi | very heavy cartoon body hits a dry field from high up and digs a hole, deep thud, clods of earth raining down, comedic, no voice |
| `plane_fly_loop.wav` | 5–8, pętla | Samolot przed skokiem | old radial engine crop duster biplane in level flight, heard from the wing, steady drone and wind, seamless loop |
| `amb_sky.wav` | 25–35 | Tło: spadanie | high altitude wind around a falling person, soft and wide, no gusts, seamless loop, stereo |

### Przetarg

Magazyn wojskowy. Magazynier z młotkiem sprzedaje zabite deskami skrzynie, a generałowie podnoszą tabliczki.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `gavel_1.wav` do `_3` | 0,3–0,6 | Młotek zaczyna i kończy licytację | wooden auction gavel hits a wooden block once in a warehouse, dry and firm |
| `paddle_up_1.wav` do `_2` | 0,15–0,3 | Ktoś podnosi tabliczkę | small wooden paddle raised quickly, short light swish |
| `paddle_down_1.wav` do `_2` | 0,2–0,4 | Ktoś odpada | small wooden paddle put down on a cloth covered table, resigned light knock |
| `price_tick_1.wav` do `_2` | 0,05–0,1 | Cena rośnie | single click of an old mechanical counter wheel, tiny and dry, close |
| `boot_throw_1.wav` do `_2` | 0,3–0,6 | Rzucony but | heavy army boot thrown across a room, tumbling whoosh with flapping laces |
| `boot_hit_1.wav` do `_2` | 0,4–0,7 | But trafia w głowę | heavy army boot bounces off a head and falls on a table, comedic hollow bonk, no voice |
| `whisper_1.wav` do `_3` | 0,5–0,9 | Ktoś coś szepcze | short secretive whisper between two old men, no recognisable words, very close |
| `crate_nails_1.wav` do `_2` | 0,7–1,2 | Skrzynia zaraz się otworzy | nailed wooden crate shaking and creaking, nails popping one after another |
| `crate_burst_1.wav` do `_2` | 0,5–0,9 | Wieko odskakuje | wooden crate lid bursts off and flies away, planks clatter on concrete |
| `profit_1.wav` | 0,8–1,3 | Dobry zakup | old cash register opens with a proud bell and a handful of coins |
| `loss_1.wav` | 0,8–1,3 | Zły zakup | sad deflating toy trombone played badly by a storeman, two falling notes, comedic |
| `amb_depot.wav` | 25–35 | Tło: magazyn | large army warehouse, about ten men murmuring without clear words, chairs creaking, distant forklift, seamless loop, stereo |

### Kapral patrzy

Noc na placu. Generałowie skradają się z koszar do sklepu, a kapral czyta gazetę i co chwilę się odwraca.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `corporal_grunt_1.wav` do `_4` | 0,4–0,7 | Kapral zaraz się odwróci albo tylko udaje | suspicious middle-aged corporal clears his throat and grunts once, no words, quiet yard at night |
| `torch_on_1.wav` do `_2` | 0,2–0,4 | Kapral świeci latarką | big metal army torch switched on, heavy click with a low electric hum |
| `paper_back_1.wav` do `_2` | 0,4–0,7 | Kapral wraca do gazety | large newspaper unfolded and shaken straight, content |
| `whistle_caught_1.wav` do `_3` | 0,5–0,9 | Ktoś wpadł | corporal blows a pea whistle, short, angry and very close, slight echo between barracks |
| `bucket_clang_1.wav` do `_3` | 0,7–1,2 | Kopnięte wiadro | empty tin bucket kicked across cobblestones at night, loud clang, rolling and wobbling to a stop |
| `bottles_run_1.wav` do `_3` | 0,3–0,5 | Bieg ze skrzynką butelek | crate of full glass bottles jolts with one running step, short bright rattle, close |
| `bottles_set_1.wav` do `_2` | 0,4–0,7 | Skrzynka postawiona | crate of full glass bottles set down on wooden floor boards, clink and thump |
| `skid_1.wav` do `_2` | 0,4–0,7 | Hamowanie butami | leather soles skid to a stop on gritty concrete, comedic, ends in a freeze |
| `pushup_1.wav` do `_3` | 0,3–0,6 | Pompka za karę | fat man does one push-up on floor boards, boards creak, strained breath, no words |
| `amb_night.wav` | 25–35 | Tło: nocny plac | quiet barracks yard at night, crickets, buzzing neon sign, distant dog, snoring behind a window, seamless loop, stereo |

### Mapa, apel i dopisane rzeczy

To, co dziś gra pożyczonymi dźwiękami.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `map_build_1.wav` do `_2` | 0,6–1,1 | Budowa na mapie | toy building put together on a wooden board in two quick hammer knocks, tiny, close |
| `map_march_1.wav` do `_2` | 0,7–1,2 | Wojsko rusza na mapie | column of tiny toy soldiers marching on a wooden map, light quick steps |
| `map_battle_1.wav` do `_3` | 0,8–1,4 | Bitwa na mapie | tiny toy battle on a table, pops of small cannons and falling tin soldiers, comedic |
| `coat_swap_1.wav` do `_2` | 0,4–0,8 | VIP: zamiana ubrań | two people quickly swap coats and hats, cloth rustle, hurried, close |
| `podium_thud_1.wav` do `_2` | 0,4–0,7 | Apel: kolejna warstwa podium | crate stamped into place under a podium, solid wooden thud, small dust |

## Etap 9: gęsi, Chowany, stół sztabu i apel (nagrane)

To wszystko jest już w grze i gra pożyczonymi dźwiękami albo cicho, więc po Etapie 7 ten słychać najbardziej. 87 plików. Te same zasady co wyżej.

### Desant: gęsi

Klucze gęsi lecą przez niebo, a kto na nie spadnie, ma gęś na plecach.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `goose_honk_1.wav` do `_4` | 0,3–0,7 | Gęś się drze, z bliska | one annoyed goose honks once or twice in flight, very close, natural bird, comedic timing, outdoors, no wind noise |
| `goose_flock_1.wav` do `_2` | 1,5–2,5 | Klucz gęsi nadlatuje | flock of about eight geese honking over each other, coming closer fast from below and passing by, high open sky |
| `goose_grab_1.wav` do `_2` | 0,6–1 | Gęś wczepia się w plecy | big goose slams into the back of a man in a thick uniform, frantic wing flaps, claws on cloth, one furious honk |
| `goose_peck_1.wav` do `_3` | 0,2–0,4 | Gęś dziobie puszkę | goose beak pecks a tin can twice, quick tinny taps, very close |
| `goose_off_1.wav` do `_2` | 0,5–0,9 | Gęś strącona | goose shaken off, offended squawk and heavy wing flaps getting further away, a few feathers |
| `chute_goose_1.wav` do `_2` | 0,8–1,3 | Spadochron otwiera się z gęsią w linkach | canvas parachute tries to open with a goose tangled in the lines, two failed flutters, a squawk, then one late soft whump |

### Chowany w graty

Magazyn pełen gratów. Jedna osoba szuka ze śrutówką, a reszta udaje beczki, worki i kible.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `prop_change_1.wav` do `_3` | 0,3–0,6 | Generał zmienia się w grat | fat man squeezes himself into a barrel very quickly, cloth, wood and one cork-like pop, comedic, no voice |
| `prop_out_1.wav` do `_2` | 0,3–0,6 | Znaleziony wyskakuje z grata | fat man pops out of a barrel like a cork, wooden rattle and a jingle of medals, comedic, no voice |
| `cheeky_whistle_1.wav` do `_4` | 0,4–0,7 | Schowany gwiżdże na szukającego | man whistles two cheeky notes through his teeth, up and then down, mocking, dry, close, indoors, not a melody |
| `hide_sneeze_1.wav` do `_3` | 0,3–0,6 | Schowany nie wytrzymał: kichnięcie | middle-aged man fails to hold a sneeze inside a wooden crate, muffled and short, comedic |
| `hide_giggle_1.wav` do `_3` | 0,5–0,9 | Schowany nie wytrzymał: chichot | old man giggles through his nose while trying to be quiet inside a barrel, muffled, no words |
| `hide_fart_1.wav` do `_3` | 0,3–0,7 | Schowany nie wytrzymał: gazy | short embarrassed fart inside a metal milk churn, hollow little echo, comedic, not disgusting |
| `pellet_shot_1.wav` do `_2` | 0,6–1 | Strzał ze śrutówki | old double-barrelled shotgun fired inside a warehouse, fat boom, pellets rattling on tin behind it |
| `gun_jam_1.wav` do `_2` | 0,9–1,5 | Śrutówka się zacięła | old shotgun jams, two angry metal clacks, a slap with an open hand, then it finally snaps shut |
| `junk_kick_1.wav` do `_3` | 0,3–0,5 | Kopnięty grat | army boot kicks a wooden barrel, hollow wooden knock, the barrel rocks and settles |
| `toilet_break_1.wav` do `_2` | 0,6–1,1 | Rozbity kibel | porcelain toilet bowl hit by pellets shatters on a concrete floor, big ceramic pieces, one last ring of the lid |
| `sack_burst_1.wav` do `_2` | 0,5–0,9 | Rozerwany worek kartofli | potato sack torn open, thirty potatoes tumble and roll on concrete |
| `bust_break_1.wav` | 0,6–1,1 | Rozbite popiersie | plaster bust of a general cracks and falls in heavy chunks, dust settles, solemn and silly at once |
| `depot_door_1.wav` | 1,2–2 | Szukający wchodzi do magazynu | heavy sliding steel warehouse door rumbles open and stops with a boom, ominous, indoor echo |

### Stół sztabu: mapa, menu i przejścia

Cała gra leży na drewnianym stole w sztabie: makieta, zdjęcia, telefon, kartki z rozkazami. Dźwięki mają być małe i bliskie, bo słychać je co chwilę.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `photo_snap_1.wav` do `_2` | 0,3–0,6 | Koniec minigry: gra zamienia się w zdjęcie | old press camera shutter with a flash bulb pop and a tiny fizz, close |
| `photo_drop_1.wav` do `_3` | 0,15–0,3 | Zdjęcie spada na stół | stiff photographic print lands flat on a wooden table, light papery slap |
| `photo_open_1.wav` do `_2` | 0,4–0,6 | Zdjęcie rośnie i zamienia się w minigrę | photograph pulled off a table and rushing towards the listener, paper flutter growing into an airy whoosh |
| `card_turn_1.wav` do `_2` | 0,15–0,3 | Karta odwrócona na drugą stronę | thick cardboard card flipped over on a wooden table, one crisp snap |
| `order_paper_1.wav` do `_3` | 0,2–0,4 | Rozkaz położony na stole | sheet of thick paper slapped on a wooden table and a pencil tick, confident |
| `table_glide_1.wav` do `_2` | 0,3–0,5 | Kamera przesuwa się nad stołem | something heavy slides smoothly over a felt covered table, soft low swish, small wooden pieces tremble |
| `stand_turn_1.wav` do `_2` | 0,25–0,45 | Zmiana generała na cokole | small wooden turntable spins half a turn and clicks into place, a toy soldier wobbles on it |
| `phone_pick_1.wav` | 0,5–0,9 | Telefon: granie ze znajomymi | heavy bakelite telephone gives half a ring and the handset is lifted, close, 1970s office |
| `curtain_shut_1.wav` | 0,25–0,45 | Zasuwa się kotara przebieralni | heavy velvet curtain pulled shut fast on brass rings, dense swish with a rattle |
| `curtain_open_1.wav` | 0,3–0,5 | Kotara się rozsuwa | heavy velvet curtain pulled open fast on brass rings, rattle first and then a swish |
| `ready_stamp_1.wav` do `_2` | 0,25–0,45 | Pieczątka „Gotowe” w pokoju | big wooden rubber stamp slammed on a sheet of paper on a wooden desk, very satisfying single thump |

### Podium i apel z medalami

Sala apelowa na koniec wojny. Medal zjeżdża na łańcuchu i wali w pierś, kapsle na pocieszenie odbijają się od czapek, a zwycięzca spada na stos w czołgu.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `podium_land_1.wav` do `_3` | 0,3–0,6 | Generał spada na podium | heavy man in full uniform jumps down onto a hollow wooden box and lands on both feet, solid thump, medals jingle |
| `crowd_cheer_1.wav` do `_3` | 1,5–2,5 | Brawa na podium i na apelu | about eight tired soldiers clap and cheer in a small hall, half-hearted at first and then honest, no recognisable words |
| `medal_chain_1.wav` do `_2` | 0,8–1,2 | Wielki medal zjeżdża spod sufitu | huge brass medal lowered fast on a rattling chain, ratchet clicks, sudden stop, the chain sways and creaks |
| `medal_slam_1.wav` do `_2` | 0,5–0,9 | Złoty medal wali w pierś | huge brass medal slams into the chest of a fat man in a thick uniform, padded thump, then a proud ringing tail |
| `cap_drop_1.wav` do `_3` | 0,7–1,1 | Kapsel na pocieszenie | tin beer bottle cap falls on a hat, bounces once with a cheap little tick, then is pinned to thick wool cloth, pathetic |
| `hall_dark_1.wav` | 0,6–1 | Gasną światła w sali | big hall lights switched off all at once with a heavy lever, deep clunk, electric hum dies |
| `tank_fall_1.wav` | 0,5–0,8 | Czołg spada, jeszcze w powietrzu | something enormous falls from the ceiling, short descending whistle with loose metal rattling, ends right before the impact |
| `tank_crash_1.wav` do `_2` | 1–1,6 | Czołg ląduje na stosie skrzyń | small army tank drops onto a tall stack of wooden crates, gigantic crunch, springs squeak twice, one bolt rolls away, comedic |
| `tank_party_1.wav` | 0,9–1,4 | Lufa pluje konfetti | tank cannon fires a load of paper confetti, dull boom with a silly party horn hidden inside, paper raining down |
| `hats_up_1.wav` | 1,2–2 | Wszyscy rzucają czapkami | eight soldiers throw their caps up at once, one short cheer without words, then caps landing one after another |
| `amb_hall.wav` | 25–35 | Tło: sala apelowa | small provincial military hall before a ceremony, quiet shuffling and coughing, humming microphone speaker, wooden floor creaks, seamless loop, stereo |

## Etap 10: następne trzy minigry (nagrane)

Tych minigier jeszcze nie ma, dopiero powstaną. 58 plików. To dźwięki, które będą potrzebne na pewno. Reszta dojdzie, gdy minigry będą gotowe.

### Kłamca

Karty przy jednym stole w kantynie po godzinach. Kto dał się złapać na kłamstwie, pociąga za spust.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `card_place_1.wav` do `_3` | 0,15–0,3 | Zakryta karta położona na stół | worn playing card placed face down on a wooden table with two fingers, sly and quiet |
| `card_flip_1.wav` do `_2` | 0,2–0,35 | Karta odkryta | worn playing card flipped face up on a wooden table, sharp snap |
| `card_deal_1.wav` do `_2` | 0,6–1 | Rozdanie kart | five worn cards dealt quickly one after another on a wooden table |
| `liar_slam_1.wav` do `_3` | 0,4–0,7 | „Sprawdzam”: dłoń wali w stół | open palm slams on a wooden table, glasses and cutlery jump and jingle |
| `revolver_spin_1.wav` do `_2` | 0,7–1,1 | Obrót bębna rewolweru | old revolver cylinder spun by thumb, fast ratchet slowing down, then snapped shut, very close |
| `revolver_cock_1.wav` do `_2` | 0,3–0,5 | Odciągnięty kurek | old revolver hammer pulled back slowly, two heavy clicks, very close, tense |
| `revolver_click_1.wav` do `_3` | 0,2–0,4 | Pusta komora | revolver trigger pulled on an empty chamber, single dry click, very close |
| `relief_1.wav` do `_3` | 0,5–0,9 | Ulga po pustej komorze | heavy middle-aged man lets out a long held breath, almost a laugh, no words |
| `amb_canteen.wav` | 25–35 | Tło: kantyna w nocy | empty army canteen at night, humming fridge, one buzzing lamp, clock, rain on the window, seamless loop, stereo |

### Rozbrajanie bomby

Każdy ma przed sobą taką samą bombę i instrukcję. Za rozbrojony kawałek można komuś przyspieszyć zegar.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `wire_cut_1.wav` do `_3` | 0,2–0,35 | Przecięty kabel | thick insulated wire cut with old pliers, firm snip and a tiny spring back, very close |
| `dial_click_1.wav` do `_3` | 0,1–0,2 | Pokrętło o jeden ząbek | stiff bakelite dial turned by one notch, dry click, very close |
| `button_push_1.wav` do `_2` | 0,2–0,35 | Wciśnięty guzik | big red industrial button pushed down and released, heavy spring, very close |
| `page_turn_1.wav` do `_3` | 0,25–0,45 | Następna strona instrukcji | greasy page of a thin military manual turned quickly |
| `part_safe_1.wav` do `_2` | 0,6–1 | Kawałek rozbrojony | small steel hatch springs open, relieved little bell, a cog stops turning |
| `part_wrong_1.wav` do `_2` | 0,6–1 | Błąd | angry electric buzzer inside a tin box, sparks fizz, short |
| `clock_push_1.wav` do `_2` | 0,6–1 | Ktoś przyspieszył ci zegar | clock spring wound up fast with a big key and the ticking suddenly runs faster, mean |
| `bomb_tick_loop.wav` | 4–6, pętla | Zegar bomby | cheap alarm clock ticking inside a steel case, two ticks per second, perfectly even, close, seamless loop |
| `bomb_blast_1.wav` do `_2` | 1–1,6 | Bomba wybucha | comedic bomb goes off on a desk, fat boom, papers flying, soot settles, one last cog rolls away and falls, no voice |

### Dwupłatowce

Walka powietrzna nad poligonem w starych samolotach z płótna i drutu.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `biplane_loop.wav` | 2–4, pętla | Silnik dwupłatowca | old rotary engine of a small biplane heard from the cockpit, brisk even popping, constant pitch, seamless loop |
| `biplane_cough_1.wav` do `_2` | 0,5–0,9 | Trafiony silnik kaszle | old aircraft engine coughs three times and spits, does not stop |
| `plane_gun_1.wav` do `_3` | 0,3–0,5 | Krótka seria z karabinu | short burst of four rounds from an old mounted machine gun, close, dry, wooden frame rattles with it |
| `canvas_hit_1.wav` do `_4` | 0,15–0,3 | Kula przebija płótno | bullet punches through tight canvas of a wing, short drum-like pop with a rip |
| `wing_crack_1.wav` do `_2` | 0,4–0,7 | Skrzydło trzeszczy | wooden wing spar cracks under load, wires twang, warning sound |
| `wing_off_1.wav` do `_2` | 0,8–1,3 | Skrzydło odpada | wooden wing of a biplane breaks off, big crack, canvas tears away and flutters into the distance |
| `plane_dive_loop.wav` | 2–4, pętla | Samolot spada | small damaged biplane in a steep dive, howling wind in the wires, constant pitch, seamless loop |
| `plane_crash_1.wav` do `_2` | 1–1,6 | Samolot wbija się w ziemię | small wooden biplane crashes into a dry field, crunch of wood and canvas, wheel rolls away, comedic, no voice |

## Etap 12. Efekty do dogrania

48 plików WAV, 23 rodzaje efektów. Każda nazwa w tabeli oznacza osobne ujęcie. Warianty powinny się lekko różnić barwą i zachować podobną głośność.

Nagrania mono, PCM 48 kHz, 24 lub 16 bitów. Szczyt najwyżej −1,5 dB. Bez mowy, muzyki, pogłosu, sztucznej panoramy i dźwięków tła. Uderzenia zaczynają się w pierwszych 5 ms. Stare wojskowe sprzęty, blacha, drewno i płótno. Wszystkie efekty są jednorazowe. Sprawdź każdy wariant osobno, a pojedyncze strzały również w serii co 100 ms. Oddaj wyłącznie pojedyncze ujęcia.

### Dwupłatowce

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `plane_single_1.wav` `plane_single_2.wav` `plane_single_3.wav` `plane_single_4.wav` | 0,10–0,16 | Pojedynczy strzał własnego karabinu | Exactly ONE close dry report from a vintage mounted machine gun, short bolt tick and wooden vibration fused into the attack. No burst, no second shot, no tail. Must work at ten shots per second. |
| `plane_near_1.wav` `plane_near_2.wav` `plane_near_3.wav` | 0,12–0,28 | Pocisk mija kabinę | One very close bullet passing the open cockpit, sharp air snap with a short falling zip, no gunshot or impact. Keep centred for game panning. |
| `plane_pass_1.wav` `plane_pass_2.wav` | 0,8–1,3 | Wrogi samolot przelatuje tuż obok | Open cockpit perspective, another old radial engine sweeps close past with a natural pitch drop and a brief propeller rush, fast fade, no gunfire. |
| `plane_ram_1.wav` `plane_ram_2.wav` | 0,35–0,65 | Zderzenie w powietrzu | Two light wooden wing frames collide, hollow knock and brief scrape of struts with tension wires rattling. No ground impact or explosion. |
| `plane_jam_1.wav` `plane_jam_2.wav` | 0,24–0,42 | Przegrzany karabin się zacina | Hot machine gun stops abruptly, bolt sticks halfway with two uneven hard metal clacks, tiny hot hiss, no shots. |
| `plane_cool_1.wav` | 0,35–0,55 | Karabin znów gotowy | Short cooling metal ticks dying away into one decisive bolt release click, clear ending, no gunfire. |
| `plane_roll_1.wav` `plane_roll_2.wav` | 0,4–0,56 | Beczka | Sudden air pressure surge at the cockpit rim, taut rigging briefly sings and slackens, no continuous engine. |
| `flour_bag_1.wav` `flour_bag_2.wav` | 0,18–0,32 | Podniesienie worka mąki | Heavy canvas flour sack caught in arms, muffled soft thump, weave creaks and fine powder shifts. |
| `flour_drop_1.wav` `flour_drop_2.wav` | 0,28–0,5 | Wysypanie mąki za samolot | Canvas sack snaps open and a stream of dry flour is pulled away by fast air, close flutter followed by a soft rush. |
| `flour_blind_1.wav` `flour_blind_2.wav` | 0,3–0,55 | Mąka zasłania widok | Dry powder hits pilot goggles in a soft sudden puff followed by a grainy dust fall, no wet splat. |
| `plane_fix_1.wav` `plane_fix_2.wav` | 0,32–0,55 | Naprawa nad pasem | Quick ratchet chatter and a solid wooden brace snapping back into its fitting, short satisfied clunk. |

### Rozbrajanie bomby

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `bomb_done_1.wav` `bomb_done_2.wav` | 0,5–0,8 | Cała bomba rozbrojona | Mechanical timer stops with a decisive brake clack, spring unwinds and a single small brass bell rings briefly. Clear success, no ticking or alarm. |
| `bomb_latch_1.wav` `bomb_latch_2.wav` | 0,15–0,3 | Zamknięcie rozbrojonego modułu | Small sheet metal panel snaps shut, two little catches engage in quick succession, dry and compact. No bell. |
| `bomb_fuse_1.wav` | 0,15–0,3 | Bezpiecznik chroni przed błędem | Small electrical fuse pops, brief filament fizz followed by a thin glass tick, no blast. |
| `bomb_lever_1.wav` `bomb_lever_2.wav` | 0,16–0,32 | Przestawienie dźwigni | Stiff old toggle lever pulled through a metal detent, spring snaps over centre into a heavy stop. |

### Portret pamięciowy

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `portrait_done_1.wav` `portrait_done_2.wav` | 0,25–0,45 | Oddanie portretu | Stiff paper portrait slid briskly across a desk, quick slap of the sheet and a clipboard clamp. |
| `portrait_swap_1.wav` `portrait_swap_2.wav` | 0,18–0,32 | Podmiana części portretu | Small cardboard cutout peeled away and another tapped into place, quick papery double flick. |

### Przetarg

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `boot_miss_1.wav` `boot_miss_2.wav` | 0,3–0,55 | But chybia i spada | An empty army boot hits a hard floor heel first, flops onto its side and skids, loose lace eyelets rattle. |

### Rajd

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `rally_mortar_1.wav` `rally_mortar_2.wav` | 0,25–0,45 | Wystrzał z moździerza | Hollow low pressure thump from a short mortar tube mounted on a rattling vehicle, short metallic ring, no flight whistle or explosion. |

### Załoga

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `tank_boost_1.wav` `tank_boost_2.wav` | 0,45–0,7 | Przyspieszenie czołgu | Heavy tank transmission kicks into gear, short diesel surge and rapid tread clatter, one accent over a running engine. |

### Zamiana

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `rack_take_1.wav` `rack_take_2.wav` | 0,12–0,24 | Zdjęcie broni ze stojaka | Object yanked from a wooden weapon rack, short wood scrape and bare metal hooks rattling, light and quick. |

### Składanie broni

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `gun_turn_1.wav` `gun_turn_2.wav` | 0,08–0,16 | Obrót części broni | Small machined steel component turned between fingers against an oily work mat, tiny scrape and precise mechanical tick. |

### Zawody snajperskie

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `range_dirt_1.wav` `range_dirt_2.wav` `range_dirt_3.wav` | 0,14–0,3 | Pudło, kula trafia w ziemię | Single projectile striking dry soil at the shooting range, dull dirt pop and a few grains scattering, no shot or ricochet. |

## Etap 13. Nadgenerałowie i Ostatni gwóźdź

85 plików WAV, 38 rodzajów efektów. **Wstrzymane: na razie nic z tego nie nagrywaj.** Autor powiedział, że nagrań nie będzie. Każdy wariant nagraj osobno. Zachowaj podobną głośność i lekko różnicuj barwę.

Wszystkie odgłosy są jednorazowe. Mono PCM 48 kHz, 24 lub 16 bitów, szczyt najwyżej −1,5 dB. Bez głosów, muzyki, pogłosu, sztucznej panoramy i tła. Uderzenia i sygnał puszczenia gwoździa zaczynają się w pierwszych 5 ms. Sprawdź każdy plik osobno, a ciosy i przebicia ścian także w serii co 100 ms.

W Nadgenerałach jest piętnaście mocy, spisanych w `src/heroes/data/powers.ts`. W Ostatnim gwoździu stuk puszczenia musi być rozpoznawalny na głośniku telefonu. Odtwórz go dopiero wraz z widocznym puszczeniem. Przy zwodzie słychać tylko szuranie.

### Nadgenerałowie

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `hero_pick_1.wav` `hero_pick_2.wav` | 0,15–0,28 | Wybór mocy | Stiff illustrated card snapped down, tiny spring latch catching. |
| `hero_takeoff_1.wav` `hero_takeoff_2.wav` | 0,2–0,4 | Start do lotu | Short rising rush of air with a heavy canvas curtain snapping taut. |
| `hero_punch_1.wav` `hero_punch_2.wav` `hero_punch_3.wav` | 0,09–0,18 | Zwykły cios w locie | Single close glove smack with a crisp wind edge, light and compact. |
| `hero_heavy_1.wav` `hero_heavy_2.wav` `hero_heavy_3.wav` | 0,25–0,45 | Ciężki cios | One exaggerated boxing impact, sharp crack over a low chest thump and a short air burst. |
| `hero_wall_1.wav` `hero_wall_2.wav` `hero_wall_3.wav` | 0,3–0,55 | Przebicie ściany | One body punching through a thin brick wall, sharp masonry break and brief grit shower. |
| `hero_out_1.wav` `hero_out_2.wav` | 0,4–0,7 | Wylot za horyzont | Fast receding air whistle thinning to a tiny distant squeak. |
| `hero_return_1.wav` `hero_return_2.wav` | 0,3–0,5 | Powrót z nieba | Steep falling air whistle ending in a firm two-boot pavement impact. |
| `hero_laser_1.wav` `hero_laser_2.wav` | 0,25–0,45 | Laser z oczu | Short twin electrical beam discharge with a hot sizzling edge and an abrupt cutoff. |
| `hero_fist_1.wav` `hero_fist_2.wav` | 0,18–0,32 | Powiększenie pięści | Leather glove stretching rapidly with a deep rubber creak and a tight seam pop. |
| `hero_clap_1.wav` `hero_clap_2.wav` | 0,35–0,6 | Klaśnięcie z falą | One huge palm clap followed by an expanding gust lifting loose roof tiles. |
| `hero_speed_1.wav` `hero_speed_2.wav` | 0,3–0,5 | Seria dziesięciu ciosów | One rapid flurry of ten tiny alternating glove taps, light and tightly grouped. |
| `hero_jump_1.wav` `hero_jump_2.wav` | 0,12–0,24 | Skok za plecy | Short inward vacuum gulp followed immediately by a bright air pop. |
| `hero_pull_1.wav` `hero_pull_2.wav` | 0,2–0,4 | Magnes przyciąga | Metallic vibration rising in pitch and converging into a tight clink. |
| `hero_push_1.wav` `hero_push_2.wav` | 0,2–0,4 | Magnes odpycha | Sharp metallic clink expanding into a falling vibrating buzz. |
| `hero_rewind_1.wav` `hero_rewind_2.wav` | 0,25–0,45 | Cofnięcie w czasie | Short whoosh played backwards, swelling up and stopping dead with a small tape click. |
| `hero_hide_1.wav` `hero_hide_2.wav` | 0,2–0,38 | Zniknięcie pod peleryną | Soft fabric swish dissolving into a thin breath of air. |
| `hero_steal_1.wav` `hero_steal_2.wav` | 0,22–0,4 | Kradzież mocy | Fabric snatch and a quick rubbery suck, ending in a small greedy pop. |
| `hero_throw_1.wav` `hero_throw_2.wav` | 0,3–0,5 | Wyrwanie kawału domu | Chunk of brick wall wrenched loose with a gritty crack, then a heavy arm swing through the air. |
| `hero_smash_1.wav` `hero_smash_2.wav` | 0,3–0,55 | Rzucony kawał domu trafia | Block of masonry slamming down and bursting, dull thud under a short spray of rubble. |
| `hero_ball_1.wav` `hero_ball_2.wav` | 0,35–0,6 | Żywa kula, start | Old cannon thump launching something soft, followed by a fast fluttering cloth whoosh. |
| `hero_arms_1.wav` `hero_arms_2.wav` | 0,25–0,45 | Gumowe ręce łapią | Long rubber band stretched far, creaking upward, ending in two soft glove slaps. |
| `hero_snap_1.wav` `hero_snap_2.wav` | 0,18–0,32 | Gumowe ręce puszczają | Thick rubber band released, sharp slingshot twang and a short whoosh. |
| `hero_grow_1.wav` `hero_grow_2.wav` | 0,4–0,7 | Kolos rośnie | Tight leather and seams stretching bigger and bigger, low creak rising, one button popping off. |
| `hero_twins_1.wav` `hero_twins_2.wav` | 0,2–0,36 | Rozdwojenie | Two quick hollow rubber pops of slightly different sizes, close together. |
| `hero_twin_pop_1.wav` `hero_twin_pop_2.wav` | 0,1–0,2 | Kopia pęka | Small balloon popping dry, with a tiny flap of rubber. |
| `hero_regrow_1.wav` `hero_regrow_2.wav` | 0,22–0,4 | Urwanie własnej ręki | Cartoon joint pulled out with a juicy rubber pop and a short tear of sleeve cloth. |

### Ostatni gwóźdź

| Nazwy plików | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `nail_set_1.wav` `nail_set_2.wav` `nail_set_3.wav` | 0,12–0,23 | Ustawienie gwoździa | Steel nail tip planted on a hollow pine lid with a tiny metallic wobble. |
| `nail_release_1.wav` `nail_release_2.wav` `nail_release_3.wav` | 0,06–0,11 | Puszczenie gwoździa | Single crisp high steel tick as a fingernail slips off a nail shaft, no lead-in. |
| `nail_feint_1.wav` `nail_feint_2.wav` | 0,12–0,2 | Udawane puszczenie | Quiet dry fingertip rubbing against wood, no metallic tick or sharp transient. |
| `nail_shallow_1.wav` `nail_shallow_2.wav` `nail_shallow_3.wav` | 0,1–0,2 | Płytkie wbicie | Small hammer glancing off a steel nail head, thin bright ping with little wood resonance. |
| `nail_deep_1.wav` `nail_deep_2.wav` `nail_deep_3.wav` | 0,14–0,26 | Głębokie wbicie | Hammer driving a nail deep into pine, short steel attack over a solid woody thunk. |
| `nail_finger_1.wav` `nail_finger_2.wav` | 0,12–0,25 | Za wcześnie, trafienie w palce | Comically muffled glove slap with a soft rubber squeak, no steel. |
| `nail_bent_1.wav` `nail_bent_2.wav` | 0,18–0,32 | Pierwszy cios w krzywy gwóźdź | Single off-centre hammer hit with a short twanging bent steel tail. |
| `nail_screw_1.wav` `nail_screw_2.wav` | 0,14–0,26 | Uderzenie w śrubę | Hammer skidding across a slotted screw head, sharp scratch and loose metal chatter. |
| `nail_knock_1.wav` `nail_knock_2.wav` | 0,35–0,55 | Pukanie od środka | Two muffled knuckle knocks from beneath a hollow pine lid, uneven spacing. |
| `nail_rise_1.wav` `nail_rise_2.wav` `nail_rise_3.wav` | 0,18–0,34 | Wypychanie gwoździa | Steel shank squealing upwards through dry wood fibres with a small release pop. |
| `nail_slipper_1.wav` `nail_slipper_2.wav` `nail_slipper_3.wav` | 0,1–0,22 | Cios kapciem | Floppy felt slipper slapping a wooden lid, papery and weak. |
| `nail_elbow_1.wav` `nail_elbow_2.wav` | 0,12–0,24 | Trącenie łokciem | Two uniform sleeves bumping, fabric scuff over a dull padded knock. |
