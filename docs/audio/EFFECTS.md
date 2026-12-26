# Odgłosy, otoczenie i muzyka

Lista wszystkich dźwięków poza głosami. Zasady pracy są w [PROMPT.md](PROMPT.md), głosy w [VOICES.md](VOICES.md), a wszystkie nazwy plików naraz w [files.csv](files.csv).

Etap 1 to 157 plików i on wystarczy, żeby gra brzmiała. Etap 2 to 31 plików, Etap 3 (muzyka) to 3.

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

Bijatyka na pięści i krzesła na balu oficerskim. Co 15 sekund czapki przeskakują na inne głowy, a gracz razem z czapką.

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

Magazyn, w którym obok gracza pracują kopie jego poprzednich zmian. Ta gra jest w budowie, więc dźwięki mogą poczekać.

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
