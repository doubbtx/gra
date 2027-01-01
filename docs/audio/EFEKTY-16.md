# Efekty, tła i muzyka · etapy 16, 17, 18 i 21

Wszystko, czego brakuje grze poza głosami: 684 pliki. Głosy są w [GLOSY-19.md](GLOSY-19.md), a zasady pracy w [PROMPT.md](PROMPT.md).

| Etap | Co | Plików |
|---|---|---|
| 16 | Odgłosy, które gra dziś pożycza albo których nie ma | 373 |
| 17 | Dwie nowe minigry | 136 |
| 18 | Mapa, pokój, menu i wspólne sygnały | 153 |
| 21 | Muzyka | 22 |

## Jak to ma brzmieć

- Kanciasta kreskówka z polskiego wojska. Wszystko jest stare, ciężkie i trochę zepsute: garnki, deski, mundury, blacha.
- Prawdziwe przedmioty nagrane z bliska. Bez elektroniki, bez dźwięków z filmu wojennego, bez mowy, krzyków i muzyki w tle.
- Mono, 48 kHz, szczyt najwyżej −1,5 dB. Uderzenie zaczyna się w pierwszych 5 ms. Pogłos dodaje gra. Tła i muzyka są stereo.
- Warianty to ten sam przedmiot o tej samej głośności, lekko inny w barwie. Kilka wariantów najtaniej zrobić jednym nagraniem z przerwami i pociąć.
- Pętla (`_loop` i tła) musi się zamykać bez kliknięcia. Sprawdź ją, puszczając trzy razy pod rząd. Obroty silników i wysokość zmienia gra, więc w środku mają być równe.
- Brutalne są tylko wykończenia w Nadgenerałach. Tam ma być mokro i głupio, a nie realistycznie.

## Etap 16. Odgłosy, które gra dziś pożycza albo których nie ma

### Golf armatni (56)

Generał wsiada do armaty i strzela sobą do dołka. Ciało jest miękkie i ciężkie, ma medale i płaszcz. Armata stara, na drewnianej lawecie.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `golf_crank_loop.wav` | 2–4, pętla | Obracanie lufy | hand crank turning an old bronze cannon on a wooden carriage, steady wooden creak and iron ratchet clicks, constant speed, seamless loop |
| `golf_fuse_1.wav` do `_2` | 0,5–0,8 | Przytrzymany strzał, lont | short rope fuse fizzing into a cannon touch hole, dry sparkling hiss that speeds up and stops dead |
| `golf_fire_1.wav` do `_3` | 0,7–1,1 | Własny wystrzał z armaty | old bronze cannon firing something big and soft, round hollow boom, then a heavy coat flapping away into the distance |
| `golf_far_1.wav` do `_2` | 0,5–0,9 | Cudzy wystrzał z daleka | old cannon thump heard from across a field, dull and round, tiny flutter of cloth after it |
| `golf_flight_loop.wav` | 3–4, pętla | Lot nad polem | strong air rushing past a flying heavy man, coat tails and medals flapping fast, no engine, constant, seamless loop |
| `golf_umbrella_1.wav` do `_2` | 0,25–0,45 | Parasol w locie | big old black umbrella snapping open in strong wind, wire ribs click, canvas pulls tight with a whump |
| `golf_shut_1.wav` | 0,2–0,35 | Parasol pęka albo się składa | umbrella turned inside out by wind, wire ribs popping, wet canvas flap |
| `golf_turf_1.wav` do `_4` | 0,35–0,6 | Lądowanie na trawie | heavy uniformed man ploughs into soft turf, low earthy thud, grass tearing, medals jingling once |
| `golf_roll_1.wav` do `_2` | 0,5–0,9 | Turlanie się po trawie | round heavy body rolling a few turns over grass, soft uneven thumps, buttons and medals rattling, slowing down |
| `golf_cup_1.wav` do `_2` | 0,5–0,8 | Wpada do dołka | heavy body dropping feet first into a narrow earth hole, hollow plop, flag pole rattling around its socket |
| `golf_ace_1.wav` | 0,9–1,4 | Trafienie za pierwszym strzałem | hollow plop into a hole, flag pole rattling, then a small brass ship bell struck twice, bright and proud |
| `golf_mud_1.wav` do `_2` | 0,4–0,7 | Lądowanie w błocie | heavy man belly flops into deep mud, fat wet slap, slow sucking bubble at the end |
| `golf_stuck_1.wav` do `_2` | 0,3–0,5 | Armata grzęźnie w błocie | iron cannon wheel sinking into thick mud, wet squelch and a tired wooden creak |
| `golf_out_1.wav` do `_2` | 0,5–0,8 | Wypada poza pole | body crashing through a wooden fence and into bushes, one plank cracks, twigs snap, leaves settle |
| `golf_wall_1.wav` do `_2` | 0,5–0,9 | Uderza w mur | big soft body hitting a brick wall flat, padded slap, then a slow squeaky slide down the bricks |
| `golf_roof_1.wav` do `_2` | 0,7–1,1 | Zjeżdża z dachu | body sliding down clay roof tiles, rattling clatter getting faster, one tile slips off at the end |
| `golf_gate_1.wav` do `_2` | 0,4–0,7 | Zamknięta brama | heavy body bouncing off a closed iron gate, big ringing clang, loose bolt rattling |
| `golf_sail_1.wav` do `_2` | 0,35–0,6 | Łopata wiatraka | large wooden windmill sail batting a heavy body away, broad plank smack with a swinging whoosh |
| `golf_mill_loop.wav` | 3–4, pętla | Wiatrak na polu | old wooden windmill turning slowly, regular creak of the shaft and soft canvas swish, seamless loop |
| `golf_train_loop.wav` | 3–4, pętla | Jadąca kolejka | tiny narrow gauge steam train passing at constant distance, quick light chuffs and wheel clicks, seamless loop |
| `golf_train_1.wav` do `_2` | 0,5–0,8 | Uderza w pociąg | short angry steam whistle peep cut off by a heavy body thudding against a small iron locomotive |
| `golf_hay_1.wav` do `_2` | 0,35–0,6 | Odbicie od siana | body bouncing off a big haystack, dry crunchy whump, straw springing back |
| `golf_cow_1.wav` do `_2` | 0,5–0,9 | Odbicie od krowy | soft fat thud against a cow's side followed by one short offended moo, small bell clank |
| `golf_ice_1.wav` do `_2` | 0,5–0,8 | Ślizg po lodzie | heavy body sliding on its stomach over smooth ice, long squeaky glide, light crackle |
| `golf_flip_1.wav` do `_2` | 0,4–0,65 | Odwrócenie cudzej armaty | wooden cannon carriage knocked round on its squeaky axle, half a turn, ending in a heavy clunk |
| `golf_flag_1.wav` do `_2` | 0,5–0,8 | Flaga zmienia miejsce | flag pole yanked out of the ground with an earthy pop, canvas flutter, then rammed back into turf |
| `golf_shell_1.wav` do `_2` | 0,25–0,45 | Ostrzał lecących | small mortar tube thump from behind a bush, hollow and short, no whistle |
| `golf_flak_1.wav` do `_3` | 0,35–0,6 | Pocisk pęka obok lecącego | flak shell bursting close in the air, dry puffy crack, a few light fragments whizzing away |
| `golf_power_1.wav` do `_2` | 0,12–0,2 | Obręcz w najlepszym miejscu | one clear small brass click, like a tape measure stopping at the right mark |

### Wojna złomów: warsztat i jazda (20)

Auta ze złomu. Wszystko jest stare, blaszane i przykręcone na słowo honoru. Silniki to pętle o stałych obrotach, bo obroty zmienia gra.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `scrap_part_1.wav` do `_3` | 0,25–0,45 | Wybrana część przykręcona | heavy scrap metal part slammed onto a car frame, two quick ratchet clicks, solid clunk |
| `scrap_swap_1.wav` do `_2` | 0,2–0,35 | Zmiana wyboru części | metal part dragged off a steel workbench and another one set down, short clank |
| `scrap_ready_1.wav` do `_2` | 0,4–0,7 | Auto gotowe | car bonnet slammed shut and slapped twice with an open hand, tin body shivers |
| `scrap_truck_loop.wav` | 2–4, pętla | Silnik ciężarówki | old army truck diesel at medium revs, heavy knocking, loose tailgate rattle, constant pitch, seamless loop |
| `scrap_tracks_loop.wav` | 2–4, pętla | Silnik na gąsienicach | small tracked vehicle, low diesel drone with steady clanking of steel tracks, constant pitch, seamless loop |
| `scrap_hover_loop.wav` | 2–4, pętla | Poduszkowiec | home made hovercraft, big fan blowing under a flapping rubber skirt, hollow roar, constant pitch, seamless loop |
| `scrap_tractor_loop.wav` | 2–4, pętla | Traktor | old one cylinder farm tractor, slow separate popping strokes, tin exhaust flap clicking, constant speed, seamless loop |
| `scrap_roller_loop.wav` | 2–4, pętla | Walec | road roller, very low slow diesel and a heavy steel drum grinding gravel, constant pitch, seamless loop |
| `scrap_race_loop.wav` | 2–4, pętla | Silnik wyścigowy | tuned racing engine without exhaust pipe, hoarse high snarl, constant pitch, seamless loop |
| `scrap_electric_loop.wav` | 2–4, pętla | Silnik elektryczny | milk float electric motor under load, clean whine with a worn bearing, constant pitch, seamless loop |
| `scrap_moonshine_1.wav` do `_2` | 0,4–0,7 | Silnik na bimber czka | engine running on home made alcohol hiccups, wet cough, loud backfire pop and a small burp of flame |
| `scrap_horn_1.wav` do `_3` | 0,3–0,7 | Klakson | broken old car horn, sour brassy honk that dies halfway |
| `scrap_skid_loop.wav` | 2–3, pętla | Poślizg na żwirze i blasze | worn tyres sliding over gravel and bits of scrap metal, steady rasp, constant level, seamless loop |

### Wojna złomów: bronie (79)

Każda broń ma być do poznania z zamkniętymi oczami. Pętla gra, dopóki broń działa.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `scrap_saw_loop.wav` | 2–4, pętla | Piła kręci się | big circular saw blade spinning free on a car front, singing steel whirr, constant pitch, seamless loop |
| `scrap_saw_cut_1.wav` do `_3` | 0,3–0,6 | Piła tnie blachę | circular saw biting into car sheet metal, harsh bright shriek with sparks spraying, abrupt end |
| `scrap_spikes_1.wav` do `_2` | 0,3–0,5 | Kolce wbijają się w auto | several thick steel spikes punching through a tin car door at once, sharp crunch and a dull stop |
| `scrap_wedge_1.wav` do `_2` | 0,35–0,6 | Klin podważa auto | steel ramp scraping under a car and flipping it up, grinding slide ending with a springy lift |
| `scrap_flame_loop.wav` | 2–4, pętla | Miotacz ognia | close flamethrower jet burning steadily, deep fluttering roar, hissing nozzle, constant, seamless loop |
| `scrap_flame_on_1.wav` do `_2` | 0,25–0,4 | Zapłon miotacza | gas nozzle clicks twice and lights with a heavy fwoomp |
| `scrap_zap_1.wav` do `_3` | 0,3–0,55 | Paralizator | huge cattle prod discharge, fat electric crack, short angry buzz, metal hull twitching |
| `scrap_wet_zap_1.wav` do `_2` | 0,4–0,7 | Paralizator trafia w mokrego | big electric discharge into a soaked car, loud crack, sizzling steam and water spitting |
| `scrap_drill_loop.wav` | 2–4, pętla | Wiertło kręci się | large industrial drill turning slowly under load, grinding screw rhythm, constant pitch, seamless loop |
| `scrap_drill_bite_1.wav` do `_2` | 0,3–0,6 | Wiertło wchodzi głębiej | drill breaking through one more layer of thick steel, groan, then a sudden crunchy lurch |
| `scrap_fist_1.wav` do `_2` | 0,3–0,5 | Pięść na sprężynie strzela | giant coil spring released with a deep twang, big leather boxing glove shooting forward |
| `scrap_fist_hit_1.wav` do `_2` | 0,35–0,6 | Pięść trafia | massive leather boxing glove hitting a tin car, deep padded boom with the whole body ringing |
| `scrap_claws_1.wav` do `_2` | 0,3–0,5 | Szczypce łapią | hydraulic steel jaws snapping shut on a car body, hiss and a hard crunch, metal creaking |
| `scrap_cannon_1.wav` do `_3` | 0,5–0,9 | Działo na dachu | small old tank gun fired from a car roof, hard round bang, recoil clank, shell case dropping |
| `scrap_gun_1.wav` do `_4` | 0,1–0,18 | Jeden strzał karabinu | one single dry shot of a rattling roof machine gun, short bolt clack, no tail |
| `scrap_gun_low_1.wav` do `_2` | 0,2–0,35 | Zabrakło prądu | weapon motor winding down, two weak clicks, disappointed whirr |
| `scrap_water_loop.wav` | 2–4, pętla | Armatka wodna | fire engine water cannon at full pressure, dense roaring jet with pump hum, constant, seamless loop |
| `scrap_water_hit_1.wav` do `_2` | 0,3–0,5 | Woda zalewa auto | hard water jet slapping a tin car door, loud splash and drumming |
| `scrap_magnet_loop.wav` | 2–4, pętla | Magnes działa | huge electromagnet humming low with small loose screws trembling on steel, constant, seamless loop |
| `scrap_harpoon_1.wav` do `_2` | 0,3–0,5 | Wystrzał harpuna | harpoon gun fired with compressed air, sharp pop, steel rope whipping off a reel |
| `scrap_harpoon_hit_1.wav` do `_2` | 0,25–0,45 | Harpun wbity | harpoon punching into a car door with a hard thunk, steel rope snapping tight |
| `scrap_rope_1.wav` do `_2` | 0,3–0,5 | Lina pęka | tight steel rope snapping, high metallic twang and a whipping end |
| `scrap_mortar_1.wav` do `_2` | 0,35–0,6 | Moździerz strzela | fat mortar tube on a car roof, hollow deep thump, springs squeaking |
| `scrap_coil_1.wav` do `_3` | 0,4–0,7 | Piorun z cewki | tesla coil bolt jumping through three cars, three fast crackling snaps, last one the biggest |
| `scrap_coil_loop.wav` | 2–4, pętla | Cewka się ładuje | tesla coil idling, nervous low buzz with tiny irregular sparks, constant, seamless loop |
| `scrap_soup_1.wav` do `_2` | 0,35–0,6 | Kocioł strzela grochówką | heavy pot lid clanging open and a thick load of pea soup thrown out, wet gulp |
| `scrap_soup_hit_1.wav` do `_2` | 0,4–0,7 | Grochówka na szybie | bucket of thick pea soup splattering on a windscreen, heavy wet slap, peas pattering on tin |
| `scrap_oil_1.wav` do `_2` | 0,4–0,7 | Wylany olej | drum of thick oil glugging out onto gravel, two fat gulps and a slippery spread |
| `scrap_rocket_1.wav` do `_2` | 0,6–1,0 | Rakieta z tyłu | home made rocket booster igniting behind a car, tearing whoosh with rattling bolts, fading |
| `scrap_mine_1.wav` do `_2` | 0,25–0,45 | Mina zostaje na ziemi | heavy metal disc dropped on gravel, clank and one small arming click |
| `scrap_smoke_1.wav` do `_2` | 0,5–0,9 | Zasłona dymna | smoke canister popping open, thick rushing hiss that softens into a cloud |
| `scrap_spring_1.wav` do `_2` | 0,35–0,6 | Auto wyskakuje na sprężynie | giant suspension springs launching a whole car, deep boing with rattling tin |
| `scrap_slam_1.wav` do `_2` | 0,5–0,8 | Auto spada na auto | whole car falling flat onto another car, enormous tin crunch, glass and hubcaps jumping |
| `scrap_chain_loop.wav` | 2–4, pętla | Kula wlecze się na łańcuchu | heavy iron ball dragged by a chain over gravel, steady scrape and chain clinks, seamless loop |
| `scrap_ball_1.wav` do `_2` | 0,35–0,6 | Kula trafia | iron wrecking ball hitting a car side, deep boom, door caving in, chain rattle |
| `scrap_fix_1.wav` do `_2` | 0,5–0,8 | Narzędzia naprawiają | three fast hammer taps, ratchet burst and a part snapping back in place, satisfied clunk |
| `scrap_blades_1.wav` do `_2` | 0,25–0,45 | Kosy na kołach tną | scythe blades on wheel hubs slashing along a passing car, fast row of sharp metal scrapes |
| `scrap_bounce_1.wav` do `_2` | 0,25–0,4 | Odbicie od opon | car bouncing off a wall of old tyres, fat rubber boing, slightly hollow |
| `scrap_foam_1.wav` do `_2` | 0,4–0,7 | Gaśnica | fire extinguisher blast, thick dry whoosh and flames choking out |
| `scrap_basket_1.wav` do `_2` | 0,25–0,4 | Kosz zbiera złom | scrap pieces clattering into a wire basket, quick cheerful rattle |

### Wojna złomów: plac i zniszczenia (38)

Im większy huk, tym krótszy ogon, bo naraz jeździ nawet szesnaście aut.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `scrap_button_1.wav` | 0,2–0,35 | Czerwony przycisk maszyny | big red industrial button punched with a fist, heavy spring clunk |
| `scrap_alarm_1.wav` do `_2` | 0,6–1,0 | Maszyna zaraz ruszy | old factory warning buzzer, two hoarse short bursts |
| `scrap_press_1.wav` do `_2` | 0,7–1,1 | Zgniatarka uderza | hydraulic car crusher slamming down, deep hiss, colossal crunch of steel, short settling creak |
| `scrap_grill_loop.wav` | 2–4, pętla | Rozgrzany ruszt | large red hot iron grate, low gas roar with crackling grease, constant, seamless loop |
| `scrap_beam_loop.wav` | 2–4, pętla | Kręcioła się obraca | long steel girder spinning on a rusty motor, heavy repeated whoosh with a grinding bearing, seamless loop |
| `scrap_beam_1.wav` do `_2` | 0,4–0,7 | Kręcioła trafia auto | spinning steel girder sweeping a car away, deep clang and a flying tin body |
| `scrap_lift_loop.wav` | 2–4, pętla | Elektromagnes trzyma auto | big yard crane magnet, strong transformer hum, hanging car creaking and swinging, seamless loop |
| `scrap_lift_drop_1.wav` do `_2` | 0,7–1,1 | Elektromagnes puszcza auto | magnet switch clunks off, short falling whistle of a car, massive flat crash |
| `scrap_barrel_1.wav` do `_2` | 0,6–1,0 | Beczka wybucha | petrol barrel exploding, tight punchy bang with a fire burst, barrel lid clanging down later |
| `scrap_bump_1.wav` do `_4` | 0,2–0,35 | Lekkie zderzenie | two tin cars nudging each other, short dull clunk with a loose panel rattle |
| `scrap_crash_1.wav` do `_4` | 0,45–0,8 | Mocne zderzenie | two scrap cars ramming at full speed, big crunchy metal hit, glass tinkle and a bouncing bolt |
| `scrap_tear_1.wav` do `_4` | 0,35–0,6 | Część się odrywa | bolted car part ripped off, tearing sheet metal shriek, part clattering away |
| `scrap_flip_1.wav` do `_2` | 0,7–1,1 | Auto ląduje na dachu | car rolling over and landing on its roof, creaking turn, flat tin crash, wheels spinning free |
| `scrap_wreck_1.wav` do `_3` | 0,8–1,3 | Auto zniszczone | scrap car falling apart completely, engine cough, short blast, doors, wheels and springs dropping one by one |
| `scrap_ignite_1.wav` do `_2` | 0,35–0,6 | Kałuża oleju się zapala | oil puddle catching fire, wide soft fwoomp spreading across the ground |
| `scrap_burn_loop.wav` | 3–5, pętla | Auto płonie | burning car close by, crackling fire, popping paint and hissing rubber, constant, seamless loop |
| `scrap_low_loop.wav` | 2–3, pętla | Twoje auto ledwo żyje | dying engine warning inside a cabin, loose belt squeal and a tired rhythmic knocking, seamless loop |
| `scrap_squeeze_1.wav` do `_2` | 1,0–1,6 | Ściany złomowiska się zsuwają | huge steel press walls starting to move, long rusty groan and a deep clunk of chains |
| `scrap_squeeze_loop.wav` | 3–5, pętla | Ściany jadą | massive steel walls sliding slowly inwards, deep rumble with regular chain links, seamless loop |

### Nadgenerałowie: walka (55)

Dziesięć ton brawury w tanich pelerynach. Ciosy są przesadzone jak w kreskówce o superbohaterach, ale suche i krótkie.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `hero_swing_1.wav` do `_3` | 0,12–0,22 | Zwykły zamach | fast fist cutting the air, tight crisp whoosh with a cape edge |
| `hero_swing_heavy_1.wav` do `_2` | 0,3–0,5 | Mocny zamach | huge slow haymaker wind up and swing, deep pressure whoosh, glove leather creaking |
| `hero_charge_loop.wav` | 2–3, pętla | Ładowanie mocnego ciosu | fist trembling with strain, rising leather creak held steady, low air pressure rumble, seamless loop |
| `hero_charged_1.wav` | 0,15–0,3 | Cios naładowany do końca | knuckles cracking once, sharp and close, tiny shockwave puff |
| `hero_dash_1.wav` do `_3` | 0,2–0,35 | Zryw | body breaking into sudden flight, cape cracking like a whip, short sonic pop |
| `hero_seize_1.wav` do `_2` | 0,2–0,35 | Chwyt za mundur | two big gloves grabbing thick uniform cloth and medals, hard jerk |
| `hero_free_1.wav` do `_2` | 0,2–0,35 | Wyrwanie się z chwytu | uniform cloth ripped out of a grip, buttons popping off, quick slap |
| `hero_hurl_1.wav` do `_2` | 0,45–0,7 | Rzut przeciwnikiem | heavy man swung around and thrown, rising swinging whoosh and a cape flutter leaving fast |
| `hero_clash_1.wav` do `_3` | 0,5–0,9 | Dwie pięści się spotykają | two gigantic fists colliding in the air, hard crack and a round shockwave rolling out, windows rattling |
| `hero_counter_1.wav` do `_2` | 0,3–0,5 | Blok albo kontra | open palm catching a heavy punch, tight leather slap and a low thump, sudden silence |
| `hero_bowl_1.wav` do `_2` | 0,35–0,6 | Lecący zbija kogoś z nóg | flying body bowling over another man, two padded thuds and a helmet knock |
| `hero_through_1.wav` do `_3` | 0,45–0,8 | Przebicie na wylot przez dom | man smashed through a whole brick house, two quick walls breaking and furniture crashing between them |
| `hero_collapse_1.wav` do `_2` | 1,0–1,8 | Dom się zawala | old tenement house collapsing, cracking beams, sliding bricks, long dust fall, tight ending |
| `hero_chunk_1.wav` do `_4` | 0,3–0,55 | Odpada kawał domu | chunk of plaster and bricks breaking off a facade and hitting the street |
| `hero_glass_1.wav` do `_2` | 0,35–0,6 | Szyby pękają | row of apartment windows bursting from a shockwave, bright tinkle, short |
| `hero_car_1.wav` do `_2` | 0,5–0,9 | Auto zgniecione | small old car crushed by a flying body, tin crunch, alarm chirping once and dying |
| `hero_crater_1.wav` do `_3` | 0,5–0,9 | Wbicie w ziemię | man slammed into a street leaving a crater, massive low thump, paving stones jumping and settling |
| `hero_recover_1.wav` do `_2` | 0,3–0,5 | Zatrzymanie się w locie | flying body braking hard in the air, reversed rushing wind and a snap of a cape |
| `hero_soup_1.wav` do `_2` | 0,4–0,7 | Wypita grochówka leczy | quick huge gulps from a metal bowl, bowl slammed down, satisfied breath without voice |
| `hero_revenge_1.wav` | 0,5–0,8 | Odegrany na tym, kto Cię zabił | bell hammer struck once on a helmet, dark and pleased, short |
| `hero_giant_step_1.wav` do `_3` | 0,35–0,6 | Krok Kolosa | one footstep of a giant in army boots on a street, deep thud, manhole cover rattling |
| `hero_ground_1.wav` do `_2` | 0,3–0,5 | Zwykłe lądowanie | flying man landing on rooftop tiles with both boots, firm thump, cape settling |
| `hero_flight_loop.wav` | 3–4, pętla | Lot | wind rushing past a man flying at medium speed, cape fluttering steadily, seamless loop |
| `hero_fast_loop.wav` | 3–4, pętla | Szybki lot | very fast flight, dense tearing wind and hard cape flapping, seamless loop |
| `hero_fall_loop.wav` | 3–4, pętla | Spadanie bez kontroli | tumbling fall from high up, wobbling whistling air, coat slapping around, seamless loop |
| `hero_beam_loop.wav` | 2–3, pętla | Laser z oczu świeci | twin hot energy beams burning steadily, dense sizzling buzz, constant pitch, seamless loop |
| `hero_cannonball_loop.wav` | 2–3, pętla | Żywa kula leci | round heavy body spinning through the air very fast, fluttering whirr, seamless loop |
| `hero_last_1.wav` | 0,8–1,3 | Zostało Ci mało siły | two slow muffled heartbeats under a ringing ear tone, close, inside the head |

### Nadgenerałowie: wykończenia (56)

Przesadnie krwawa kreskówka. Ma być mokro, głupio i obrzydliwie śmiesznie, a nie realistycznie. Rób to z arbuza, selera, mokrej szmaty i gumowej rękawicy. Nigdy głosów ani krzyku. Gra sama składa z tych kawałków całe wykończenie, więc każdy ma być osobny i zaczynać się od razu.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `gore_through_1.wav` do `_3` | 0,2–0,35 | Pięść wychodzi plecami | fist punched straight through a watermelon, hollow crack and wet burst |
| `gore_out_1.wav` do `_2` | 0,3–0,5 | Ręka wyjęta z dziury | arm pulled slowly out of a pumpkin, long sucking squelch ending in a plop |
| `gore_pop_1.wav` do `_3` | 0,2–0,35 | Głowa pęka | ripe melon bursting between two palms, tight pop with juicy spray |
| `gore_splat_1.wav` do `_4` | 0,2–0,4 | Coś mokrego ląduje | handful of wet tomatoes thrown on pavement, fat splat with small drips |
| `gore_rip_1.wav` do `_3` | 0,3–0,5 | Oderwanie kawałka | uniform sleeve and something rubbery torn off together, cloth rip over a stretchy wet snap |
| `gore_snap_1.wav` do `_3` | 0,1–0,2 | Trzask na kolanie | thick bunch of celery snapped in half, dry and loud |
| `gore_press_1.wav` do `_2` | 0,4–0,7 | Zgniecenie | large cabbage squashed flat by a boot, crunch turning into mush |
| `gore_flat_1.wav` do `_2` | 0,3–0,5 | Zostaje placek | thick wet pancake slapped on stone, edges flapping |
| `gore_heart_1.wav` do `_2` | 0,3–0,5 | Wyrwane serce | rubber plunger pulled off wet tiles, deep suction pop |
| `gore_beat_1.wav` do `_2` | 0,5–0,8 | Serce w ręku zwalnia | two small wet squeezes of a rubber ball in a fist, second one weaker |
| `gore_moustache_1.wav` do `_2` | 0,4–0,6 | Wąsy naciągane i oderwane | thick elastic bristles stretched with a rising creak, then sharp plaster rip |
| `gore_stretch_1.wav` do `_2` | 0,5–0,8 | Gumowe ręce rozciągają | thick rubber glove stretched further and further, squeaky strain, held at the limit |
| `gore_split_1.wav` do `_2` | 0,35–0,6 | Rozerwanie na pół | big loaf of bread and a wet towel torn in half at once, short and final |
| `gore_hammer_1.wav` do `_3` | 0,2–0,35 | Wbijanie jak pal | huge fist hammering a post into wet ground, deep mallet thud with a squelch |
| `gore_drip_1.wav` do `_2` | 0,6–1,0 | Chwila ciszy, kapie | three thick drops falling into a puddle, uneven, very close |
| `gore_sizzle_1.wav` do `_2` | 0,5–0,8 | Laser: pusty mundur | hot iron pressed on wet cloth, hissing steam, then an empty uniform falling in a heap |
| `gore_spin_1.wav` do `_2` | 0,8–1,2 | Rzut za nogi jak młotem | heavy body swung round and round by the legs, whooshes getting faster, released |
| `gore_shape_1.wav` do `_2` | 0,5–0,8 | Dziura w ścianie w kształcie generała | body punched cleanly through plaster, crisp break, a last small brick falling out late |
| `gore_carpet_1.wav` do `_2` | 0,6–0,9 | Żywa kula zwija go jak dywan | heavy rug rolled up very fast over a wooden floor, thumping, ending in a dusty slap |
| `gore_slices_1.wav` do `_2` | 0,6–1,0 | Prędkość: rozjeżdża się w plastry | one thin blade swish, short pause, then several wet slices sliding apart and plopping down |
| `gore_burst_1.wav` do `_2` | 0,3–0,5 | Skok do środka: pęka jak balon | big water balloon bursting from inside, pop and a heavy splash |
| `gore_buttons_1.wav` do `_2` | 0,5–0,8 | Magnes wyrywa guziki i medale | many buttons, medals and a set of dentures ripped off cloth and flying to a magnet, rattling clinks |
| `gore_rain_1.wav` do `_2` | 0,5–0,8 | To wszystko wraca w niego | handful of metal buttons and medals shot into a mattress, fast burst of dull hits |
| `gore_neck_1.wav` do `_2` | 0,5–0,9 | Głowa robi dwa obroty | stiff wooden ratchet turned two full rounds, cracking clicks, tiny squeak at the end |
| `gore_wave_1.wav` | 0,5–0,8 | Urwana ręka macha na pożegnanie | empty rubber glove flapped left and right three times, silly and polite |

### Zamach na ministra (37)

Rynek małego miasta. Ludzie mówią cicho, więc bez zrozumiałych słów.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `vip_car_1.wav` | 1,6–2,4 | Limuzyna podjeżdża | old black state limousine rolling up on cobblestones, soft brakes, heavy door opened |
| `vip_gun_out_1.wav` do `_2` | 0,35–0,6 | Broń wyjęta spod gazety | folded newspaper pulled aside and a pistol cocked quietly, two small clicks |
| `vip_gun_in_1.wav` | 0,3–0,5 | Broń schowana | pistol slipped into a coat pocket, newspaper folded again quickly |
| `vip_scope_1.wav` do `_2` | 0,2–0,35 | Snajper przykłada oko | rifle stock settling on a window sill, scope ring clicking one step |
| `vip_shot_1.wav` do `_3` | 0,5–0,8 | Strzał z pistoletu na rynku | old service pistol fired on a market square, dry crack with a short slap from the house walls |
| `vip_papers_1.wav` do `_2` | 0,3–0,5 | Ochrona sprawdza dokumenty | small identity booklet snapped open, one page turned, snapped shut |
| `vip_clean_1.wav` do `_2` | 0,25–0,4 | Dokumenty w porządku | booklet stamped lightly and slapped back into a hand |
| `vip_grab_1.wav` do `_2` | 0,4–0,7 | Zamachowiec złapany | two heavy men pinning a third on cobblestones, cloth scuffle, knee thud |
| `vip_cuffs_1.wav` do `_2` | 0,35–0,55 | Kajdanki | old steel handcuffs closing, two fast ratchet rows and a click |
| `vip_wrong_1.wav` do `_2` | 0,5–0,8 | Zatrzymany niewinny | shopping bag dropped, apples rolling over cobblestones |
| `vip_lid_1.wav` do `_2` | 0,6–1,0 | Klapa studzienki | heavy iron manhole cover dragged open over stone, hollow shaft underneath |
| `vip_double_1.wav` do `_2` | 0,7–1,1 | Wychodzi sobowtór | man climbing out of a manhole, two dusting slaps on a coat, small brooch pinned on |
| `vip_shield_1.wav` do `_2` | 0,35–0,6 | Ochroniarz zasłania ministra | big man jumping in front of a bullet, thick vest thump, medal clink |
| `vip_case_1.wav` do `_2` | 0,35–0,55 | Walizka z bombą postawiona | heavy leather briefcase set down on stone, hidden clock starting to tick twice |
| `vip_defuse_1.wav` do `_2` | 0,4–0,7 | Walizka rozbrojona | briefcase latches opened, one wire snipped, ticking stops |
| `vip_blast_1.wav` do `_2` | 0,8–1,3 | Walizka wybucha | sharp explosion on a cobbled square, papers, cream cake and pigeons flying, short tail |
| `vip_panic_1.wav` do `_2` | 1,2–2,0 | Tłum wpada w panikę | crowd on a square starting to run, many shoes, gasps without words, a dropped umbrella |
| `vip_panic_loop.wav` | 4–6, pętla | Tłum biega | frightened crowd running around a market square, shoes and breathless murmurs without words, seamless loop |
| `vip_wanted_1.wav` do `_2` | 0,4–0,7 | Nowy ślad w liście gończym | paper poster slapped on a wall with a wet brush, edge smoothed by hand |
| `vip_full_1.wav` | 0,3–0,5 | To okno jest zajęte | window handle rattled from outside, locked, one annoyed knock |

### Brakujące odgłosy w starszych minigrach (32)

Chwile, które dziś są nieme albo grają odgłosem z innej minigry.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `corporal_feint_1.wav` do `_2` | 0,4–0,7 | Kapral udaje, że się odwraca | big man's boots turning half way on gravel, pause, leather belt creak, turning back |
| `crew_seats_1.wav` do `_2` | 0,6–1,0 | Zmiana miejsc w czołgu | two heavy men swapping places inside a tank, hatch clank, boots on steel, seat springs |
| `plane_spawn_1.wav` do `_2` | 0,7–1,1 | Nowy samolot wchodzi do walki | old biplane engine catching on the third try and rising, propeller whirling up |
| `plane_smoke_1.wav` do `_2` | 0,7–1,1 | Samolot spada w dymie | dying radial engine coughing three times, wind whistle rising, no crash |
| `swap_shaky_1.wav` do `_2` | 0,4–0,7 | Zaraz nastąpi zamiana ciał | hats trembling on heads, felt rustle and two nervous medal jingles |
| `swap_up_1.wav` do `_2` | 0,35–0,6 | Ktoś wstaje z podłogi | heavy man getting up from creaking parquet, knee crack, uniform brushed once |
| `garage_rush_1.wav` do `_2` | 0,7–1,1 | Pierwszy pojazd wyjechał, zostało 20 sekund | old truck roaring out of a garage, tools falling off a shelf behind it |
| `garage_loot_1.wav` do `_2` | 0,3–0,5 | Ukradziona część jest już u złodzieja | greasy metal part shoved under a coat, small guilty clink |
| `smuggle_slot_1.wav` do `_3` | 0,15–0,3 | Rzecz wciśnięta do walizki | object pressed into a packed suitcase, clothes squeezed, lid bump |
| `liar_nap_1.wav` do `_2` | 0,5–0,8 | Gracz zasnął i przepada mu kolejka | heavy forehead dropping on a card table, glasses jump, one short snore without voice |
| `loot_out_1.wav` do `_3` | 0,35–0,6 | Chowany: łup leci przez okno | canvas bag thrown out of an open window, flutter, soft landing in bushes outside |
| `loot_clink_1.wav` do `_4` | 0,2–0,35 | Chowany: łup brzęczy pod płaszczem | few bottles and tins knocking together under a coat while walking, muffled |
| `loot_take_1.wav` do `_3` | 0,2–0,35 | Chowany: podniesiony łup | tin and bottle quickly grabbed from a wooden shelf, small scrape |
| `portrait_wrong_1.wav` | 0,3–0,5 | Portret: część nie pasuje | paper nose slapped on a board and peeled off again, limp flap |

## Etap 17. Dwie nowe minigry

### Okręt podwodny (66)

Nowa minigra, właśnie powstaje. Każdy ma jeden ciasny przedział, woda się leje, a pompuje się ją do sąsiada. Wszystko jest żelazne, mokre i naprawiane kapciem.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `sub_leak_1.wav` do `_3` | 0,4–0,7 | W kadłubie pęka dziura | rivet shooting out of a steel hull and a hard water jet bursting in |
| `sub_leak_loop.wav` | 3–4, pętla | Woda leje się z dziury | strong water jet spraying into a small iron room, steady splashing, seamless loop |
| `sub_patch_1.wav` do `_3` | 0,25–0,45 | Dziura zatkana kapciem | wet felt slipper slapped into a hole under water pressure, squelch, spray choked off |
| `sub_bread_1.wav` do `_2` | 0,25–0,45 | Dziura zatkana chlebem | soft bread loaf stuffed into a wet hole with a fist, doughy squash |
| `sub_medal_1.wav` do `_2` | 0,25–0,45 | Dziura zatkana orderem | metal medal hammered over a hole with two quick hits, drip stops |
| `sub_patch_bad_1.wav` do `_2` | 0,5–0,8 | Prowizorka zaraz puści | wet patch trembling under pressure, squeaking and spitting small drops |
| `sub_patch_off_1.wav` do `_2` | 0,35–0,6 | Prowizorka wypada | plug shot out of a hull like a cork, slap on the opposite wall, water jet back |
| `sub_pump_1.wav` do `_4` | 0,3–0,5 | Dobry ruch pompą | old hand pump lever pulled down fully, iron clunk and a fat gulp of water moving through a pipe |
| `sub_pump_bad_1.wav` do `_2` | 0,3–0,5 | Ruch nie w rytmie | hand pump sucking air, dry wheeze and a loose iron rattle |
| `sub_pump_hot_1.wav` do `_2` | 0,5–0,8 | Pompa się przegrzewa | overheated hand pump hissing steam, seized lever squeal |
| `sub_pipe_loop.wav` | 2–4, pętla | Woda płynie rurą do sąsiada | water rushing through a thick iron pipe on a wall, hollow gurgle, constant, seamless loop |
| `sub_pipe_fight_loop.wav` | 2–4, pętla | Dwie pompy przeciw sobie | iron pipe shaking under pressure from both ends, groaning, knocking and gurgling, seamless loop |
| `sub_backflow_1.wav` do `_2` | 0,5–0,8 | Woda wraca do tego, kto pompował | pressure knocked back through a pipe, heavy water hammer bang and a big splash at the end |
| `sub_valve_1.wav` do `_2` | 0,4–0,65 | Zakręcony zawór | rusty wheel valve spun shut, squeaky turns ending in a hard stop |
| `sub_valve_open_1.wav` | 0,35–0,6 | Zawór znów otwarty | rusty wheel valve loosening with a clank and water sighing through |
| `sub_step_1.wav` do `_4` | 0,2–0,35 | Krok w płytkiej wodzie | single step of an army boot in ankle deep water on a steel floor, small splash |
| `sub_wade_1.wav` do `_4` | 0,3–0,5 | Krok w głębokiej wodzie | one slow stride of a heavy man in waist deep water, thick sloshing |
| `sub_high_1.wav` do `_2` | 0,6–1,0 | Woda sięga szyi | water lapping against a low steel ceiling, air pocket gurgling, close |
| `sub_creak_1.wav` do `_4` | 0,8–1,5 | Okręt trzeszczy | submarine hull groaning under pressure, long deep metal moan, one pop |
| `sub_sonar_1.wav` do `_2` | 0,9–1,5 | Sonar: zaraz bomba | single old sonar ping, clean and lonely, short natural decay |
| `sub_drop_1.wav` do `_2` | 0,7–1,1 | Bomba głębinowa opada | heavy metal drum sinking through water, slow bubbling tumble, getting closer |
| `sub_charge_1.wav` do `_3` | 0,8–1,4 | Bomba głębinowa wybucha | underwater explosion next to a steel hull, deep muffled boom, whole room rattling, dishes and bolts |
| `sub_alarm_1.wav` | 0,8–1,4 | Woda prawie pod sufitem | old submarine klaxon, one hoarse dive call, cut short |
| `sub_launch_1.wav` do `_2` | 0,7–1,1 | Wylot wyrzutnią torped | torpedo tube firing something big and soft, compressed air blast, water swallowing it, bubbles |
| `sub_suit_loop.wav` | 3–5, pętla | Oddech w skafandrze | slow breathing valve of an old brass diving helmet, mechanical hiss and bubbles, no voice, seamless loop |
| `sub_swim_1.wav` do `_3` | 0,35–0,6 | Ruch w wodzie na zewnątrz | heavy diver pushing forward under water, soft whoosh and a trail of bubbles |
| `sub_drill_loop.wav` | 2–4, pętla | Wiercenie dziury z zewnątrz | hand drill grinding through a steel hull, heard under water, dull buzzing with bubbles, seamless loop |
| `sub_drill_done_1.wav` do `_2` | 0,4–0,7 | Dziura przewiercona | drill breaking through a hull, sudden crunch, air screaming out in bubbles |
| `sub_drown_1.wav` do `_2` | 0,8–1,3 | Przedział zalany | last air bubble leaving a flooded room, big gurgle closing into silence, no voice |
| `sub_safe_1.wav` do `_2` | 0,5–0,8 | Przedział suchy na koniec | last water sucked out through a floor drain, comic slurp and a dry pop |
| `sub_round_1.wav` | 0,9–1,5 | Nowa runda, zanurzenie | ballast tanks filling, rushing air and water, one iron hatch slammed and wheel spun |

### Na pełnej petardzie (70)

Nowa minigra, następna w kolejce. Zjazd z góry na wojskowych wózkach bez hamulców, ze skakaniem między fotelami.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `cart_push_1.wav` do `_2` | 0,5–0,9 | Start z górki | heavy wooden army cart pushed over the edge of a hill, two running steps, wheels starting to rumble |
| `cart_roll_loop.wav` | 2–4, pętla | Wózek jedzie po drodze | wooden army cart with iron wheels rolling fast on a dirt road, steady rumble and light rattle, constant speed, seamless loop |
| `cart_fast_loop.wav` | 2–4, pętla | Wózek jedzie za szybko | wooden cart at crazy speed, wheels screaming, loose boards and bolts shaking, constant speed, seamless loop |
| `cart_stone_loop.wav` | 2–4, pętla | Wózek na bruku | iron cart wheels hammering over cobblestones, fast hard rattle, constant speed, seamless loop |
| `cart_turn_1.wav` do `_3` | 0,35–0,6 | Skręt | heavy cart leaning into a turn, wheel rims squealing on stones, wood creaking |
| `cart_ramp_1.wav` do `_2` | 0,35–0,6 | Wjazd na rampę | cart wheels thundering up a short wooden ramp, last plank springing |
| `cart_air_1.wav` do `_2` | 0,4–0,7 | Wózek w powietrzu | cart flying through the air, wheels spinning free with a light whirr, wind, loose chain jingling |
| `cart_land_1.wav` do `_3` | 0,4–0,7 | Lądowanie wózka | cart dropping back onto a road, heavy wooden crash, springs, all four wheels bouncing |
| `cart_bump_1.wav` do `_4` | 0,2–0,4 | Zderzenie wózków | two wooden carts banging sides, hollow knock, iron rims scraping |
| `cart_eject_1.wav` do `_3` | 0,3–0,5 | Wyskok z fotela | seat spring firing a heavy man into the air, big twang and a flapping coat |
| `cart_seat_1.wav` do `_3` | 0,3–0,5 | Lądowanie w cudzym fotelu | heavy man dropping into a worn leather seat, springs squeaking, dust puff |
| `cart_steal_1.wav` do `_2` | 0,3–0,55 | Przejęcie wózka | brake lever yanked, hands grabbing a wooden wheel, seat spring squeak, quick and cheeky |
| `cart_kick_1.wav` do `_2` | 0,3–0,5 | Spór o ten sam fotel, wypchnięty | boot pushing a fat man off a leather seat, slide, cloth flap leaving |
| `cart_midair_1.wav` do `_2` | 0,3–0,5 | Dwóch zderza się w locie | two flying heavy men colliding chest to chest, padded smack, medals jingling |
| `helmet_fall_1.wav` do `_2` | 0,35–0,6 | Po pudle ląduje na hełmie | heavy man landing on his steel helmet on a road, hollow bonk and a skid starting |
| `helmet_slide_loop.wav` | 2–4, pętla | Ślizg na hełmie | steel helmet sliding fast on asphalt with a heavy man on top, bright grinding scrape, sparks, constant, seamless loop |
| `helmet_grab_1.wav` do `_2` | 0,3–0,5 | Złapany wózek w biegu | hand slapping onto a passing wooden cart rail, body jerked along, boots dragging |
| `cart_wreck_1.wav` do `_3` | 0,7–1,1 | Wózek się rozpada | wooden cart hitting an obstacle and exploding into planks, wheels rolling away separately |
| `cart_empty_1.wav` do `_2` | 0,5–0,8 | Pusty wózek z bocznego zjazdu | empty light cart rattling in from a side road, loose and hollow |
| `barrier_down_1.wav` do `_2` | 0,5–0,8 | Szlaban opada | railway barrier dropping fast, small warning bell twice, wooden arm bouncing on its rest |
| `barrier_break_1.wav` do `_2` | 0,35–0,6 | Szlaban złamany | wooden railway barrier snapped by a speeding cart, dry crack, splinters |
| `cart_truck_1.wav` do `_2` | 0,4–0,7 | Lądowanie na dachu ciężarówki | body and cart wheels landing on a canvas truck roof, drum like thump, metal hoops ringing |
| `cart_truck_horn_1.wav` do `_2` | 0,6–1,0 | Ciężarówka trąbi | big old truck horn passing by, offended low honk with a falling pitch |
| `cart_train_1.wav` do `_2` | 0,8–1,3 | Pociąg na przejeździe | steam train crossing right in front, violent whistle and heavy wheels rushing by, short |
| `cart_stall_1.wav` do `_2` | 0,5–0,8 | Przez stragan z kapustą | cart ploughing through a market stall, planks, cabbages bouncing, canvas tearing |
| `cart_hens_1.wav` do `_2` | 0,6–1,0 | Przez kurnik | cart bursting through a hen house, thin boards, panicked hens, feathers |
| `cart_fence_1.wav` do `_2` | 0,35–0,6 | Przez płot | wooden fence pickets snapped one after another by a speeding cart, fast rattling cracks |
| `cart_petard_1.wav` do `_3` | 0,35–0,6 | Petarda wybucha za wózkiem | big firecracker exploding behind a cart, dry sharp bang with a cardboard flutter |
| `cart_boost_1.wav` do `_2` | 0,6–1,0 | Rozpęd z petardy | bundle of firecrackers pushing a cart forward, rapid bangs and a rising wheel rumble |
| `cart_fuse_1.wav` | 0,5–0,8 | Zapalony lont | match struck on a boot and a fast hissing fuse |
| `cart_brake_1.wav` do `_2` | 0,4–0,7 | Hamulec zostaje w ręku | rusty brake lever pulled, long squeal, then the lever snaps off |
| `cart_crowd_1.wav` do `_2` | 0,8–1,3 | Przejazd obok kibiców | small village crowd cheering as a cart flies past, quick approach and departure, no words |
| `cart_finish_1.wav` do `_2` | 0,7–1,1 | Meta | cart tearing through a paper finish ribbon, cow bells shaken, wheels fading |
| `cart_hay_1.wav` | 0,6–1,0 | Zatrzymanie w stogu za metą | cart crashing into a huge haystack, soft crunchy stop, one wheel still spinning |

## Etap 18. Mapa, pokój, menu i wspólne sygnały

### Wielka wojna: stół sztabu (59)

Mapa to drewniany stół z figurkami. Nic tu nie jest wielkie: żołnierze są z drewna, czołgi z blachy, a ostrzał to stuknięcie w blat.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `map_pick_1.wav` do `_3` | 0,1–0,18 | Podniesiony oddział | small wooden soldier figure lifted from a table, tiny scrape |
| `map_drop_1.wav` do `_3` | 0,12–0,22 | Oddział odstawiony | small wooden soldier figure set down firmly on a paper map over wood |
| `map_tank_go_1.wav` do `_2` | 0,5–0,8 | Czołg rusza po stole | tin toy tank rolling over a wooden table, small ratchet wheels |
| `map_recruits_1.wav` do `_2` | 0,5–0,8 | Rekruci | handful of wooden soldiers set in a row on a table, quick even taps |
| `map_tank_new_1.wav` do `_2` | 0,5–0,8 | Nowy czołg | tin toy tank wound up with a key and put down heavily |
| `map_factory_1.wav` do `_2` | 0,6–1,0 | Zbudowana fabryka | small wooden model building placed on a table, little steam whistle toot |
| `map_barracks_1.wav` do `_2` | 0,5–0,8 | Zbudowane koszary | small wooden barracks model placed down, tiny flag unfolded, two taps |
| `map_battery_1.wav` do `_2` | 0,5–0,8 | Zbudowana bateria | small brass cannon model rolled into position, wheel squeak and clack |
| `map_fort_1.wav` do `_2` | 0,5–0,8 | Zbudowane fortyfikacje | row of little stone blocks stacked quickly on a wooden table, last one clicks in |
| `map_fort_fall_1.wav` do `_2` | 0,5–0,8 | Fortyfikacje rozwalone | little stone block wall knocked over on a table, blocks rolling |
| `map_shell_1.wav` do `_2` | 0,35–0,6 | Bateria strzela | toy brass cannon popping a cork, small smoky thump |
| `map_shell_hit_1.wav` do `_2` | 0,3–0,5 | Pocisk spada na stół | heavy cork ball hitting a table among wooden figures, several fall over |
| `map_fight_1.wav` do `_3` | 0,6–1,0 | Bitwa oddziałów | two groups of wooden soldiers pushed into each other, clattering knocks, tin scrape |
| `map_fallen_1.wav` do `_3` | 0,3–0,5 | Oddział pada | few wooden figures tipping over one after another on a table |
| `map_own_1.wav` do `_2` | 0,45–0,7 | Zdobyta prowincja | small metal flag stuck into a wooden table, firm stab and quiver |
| `map_lost_1.wav` do `_2` | 0,45–0,7 | Stracona prowincja | small flag pulled out of wood and dropped, sad little roll |
| `map_spy_1.wav` do `_2` | 0,6–1,0 | Wysłany szpieg | door opened a crack, two soft slipper steps, door closed carefully |
| `map_report_1.wav` do `_2` | 0,5–0,8 | Raport szpiega | morse key tapped five times, dry mechanical clicks without any beeps, paper strip torn off |
| `map_fog_1.wav` do `_2` | 0,6–1,0 | Mgła odsłania kawałek mapy | thin cloth drawn off a table, soft sweep, brass lamp clicking on |
| `map_order_1.wav` do `_3` | 0,25–0,45 | Rozkaz dopisany | fountain pen scratching one short line, paper slid aside |
| `map_undo_1.wav` do `_2` | 0,25–0,45 | Rozkaz cofnięty | paper crumpled once and tossed into a tin bin |
| `map_orders_done_1.wav` do `_2` | 0,45–0,7 | Rozkazy oddane | folded order slapped on a table and stamped |
| `map_wait_1.wav` | 0,5–0,8 | Ktoś jeszcze myśli | fingers drumming impatiently on a wooden table, one short run |
| `map_reveal_1.wav` | 0,8–1,3 | Wszystkie rozkazy naraz na stół | sheaf of papers dropped on a table, curtain ring slide, brief hush |
| `map_money_1.wav` do `_2` | 0,45–0,7 | Wypłata po minigrze | several coins counted quickly onto a wooden table, neat stack at the end |
| `map_upkeep_1.wav` | 0,45–0,7 | Żołd zabiera pieniądze | coins swept off a table into a leather pouch |
| `map_poor_1.wav` do `_2` | 0,25–0,45 | Nie stać Cię | empty tin cash box opened and shut, one lonely coin |
| `map_task_1.wav` | 0,7–1,1 | Wykonane tajne zadanie | sealed envelope ripped open, stamp, two coins dropped on it |
| `map_lead_1.wav` | 0,6–1,0 | Nowy prowadzący na mapie | brass crown shaped paperweight moved and put down with weight |
| `map_last_round_1.wav` | 1,0–1,6 | Ostatnia runda wojny | big old wall clock striking once, low and final, staff room |

### Pokój, menu i ekrany (41)

Te odgłosy słychać najczęściej w całej grze, więc mają być krótkie, suche i przyjemne.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `ui_ok_1.wav` do `_3` | 0,06–0,12 | Przycisk „dalej” | solid wooden drawer button pressed, warm short click |
| `ui_back_1.wav` do `_2` | 0,06–0,12 | Wstecz | same wooden button released, softer and lower |
| `ui_switch_1.wav` do `_2` | 0,08–0,15 | Przełącznik tak albo nie | old bakelite light switch flicked |
| `ui_slide_1.wav` do `_3` | 0,04–0,08 | Suwak, liczba graczy | one soft tick of a wooden abacus bead |
| `ui_no_1.wav` do `_2` | 0,15–0,28 | Tego nie można | dull double knock on a closed wooden drawer |
| `ui_type_1.wav` do `_4` | 0,04–0,09 | Wpisywanie nicku | single light key of a small portable typewriter |
| `ui_card_1.wav` do `_3` | 0,2–0,35 | Karta minigry się odsłania | thick cardboard card flipped on felt |
| `room_make_1.wav` | 0,6–1,0 | Pokój założony | key turned in an old door, door opened, room light switched on |
| `room_join_1.wav` do `_3` | 0,45–0,75 | Ktoś wchodzi do pokoju | wooden door opened, two boot steps, chair pulled out |
| `room_leave_1.wav` do `_2` | 0,45–0,75 | Ktoś wychodzi | chair pushed back, two boot steps, door shut |
| `room_lost_1.wav` | 0,6–0,9 | Komuś zerwało połączenie | telephone line going dead, crackle and one loose plug click |
| `room_back_1.wav` | 0,5–0,8 | Wrócił do gry | telephone plug pushed back in, short crackle, line alive |
| `room_ready_1.wav` do `_2` | 0,25–0,45 | Ktoś jest gotowy | boot heels clicked together, medal jingle |
| `room_unready_1.wav` | 0,25–0,45 | Jednak nie jest gotowy | boot sliding back on a floor, tired creak of leather |
| `room_start_1.wav` | 0,9–1,4 | Gospodarz zaczyna wojnę | heavy double doors opened, chairs moving, brass bell hit once |
| `room_copy_1.wav` | 0,15–0,3 | Skopiowany link do pokoju | carbon paper pulled quickly from between two sheets |
| `gest_salute_1.wav` do `_2` | 0,25–0,45 | Gest: salut | stiff sleeve snapping up, fingers tapping a cap visor |
| `gest_laugh_1.wav` do `_2` | 0,5–0,9 | Gest: śmiech | hand slapping a thigh twice and a belt buckle jumping, no voice |
| `gest_clap_1.wav` do `_2` | 0,8–1,3 | Gest: oklaski | one man clapping slowly in leather gloves, four claps |
| `gest_yawn_1.wav` | 0,8–1,3 | Gest: ziewanie | long tired stretch, chair creak, joints popping, no voice |
| `gest_hat_1.wav` do `_2` | 0,6–1,0 | Gest: rzut czapką | felt cap thrown up with a twirl, soft landing |

### Wspólne sygnały w każdej minigrze (35)

Sygnał ma powiedzieć jedną rzecz i zniknąć. Dobre są jasne i idą w górę, złe są matowe i idą w dół.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `cue_turn_1.wav` do `_2` | 0,25–0,4 | Twoja kolej | small brass desk bell tapped once, clean and friendly |
| `cue_point_1.wav` do `_4` | 0,12–0,22 | Punkt dla Ciebie | single coin flipped onto a wooden counter, bright, each take a little higher |
| `cue_big_1.wav` do `_2` | 0,4–0,65 | Dużo punktów naraz | small stack of coins slammed on a counter, bright rattle |
| `cue_minus_1.wav` do `_3` | 0,2–0,35 | Strata punktów | coin dropped down a metal drain, falling pitch |
| `cue_hurt_1.wav` do `_3` | 0,15–0,28 | Oberwał gracz | dull close punch on a padded jacket, slight ear pressure |
| `cue_kill_1.wav` do `_3` | 0,2–0,35 | Gracz kogoś załatwił | heavy rubber stamp slammed on a file, decisive |
| `cue_dead_1.wav` do `_2` | 0,6–1,0 | Gracz odpada | deep muffled thud, medal rolling away on a floor and falling flat |
| `cue_back_1.wav` do `_2` | 0,45–0,7 | Gracz wraca do gry | jacket buttoned in one quick pull, boots stamped twice |
| `cue_lead_1.wav` | 0,5–0,8 | Wychodzisz na prowadzenie | two rising hits on brass shell cases, proud and short |
| `cue_lead_lost_1.wav` | 0,5–0,8 | Tracisz prowadzenie | two falling hits on brass shell cases, second one dull |
| `cue_danger_1.wav` do `_2` | 0,35–0,6 | Zaraz stanie Ci się krzywda | two fast low knocks on a hollow metal door, urgent |
| `cue_item_1.wav` do `_2` | 0,2–0,35 | Podniesiona rzecz | small leather pouch grabbed, buckle click |
| `cue_empty_1.wav` do `_2` | 0,15–0,28 | Nie masz czego użyć | empty tin lunch box tapped with a knuckle |
| `cue_ready_1.wav` do `_2` | 0,2–0,35 | Umiejętność znów gotowa | spring latch catching, bright and small |
| `cue_row_1.wav` do `_3` | 0,15–0,25 | Następne miejsce w wynikach | wooden name plate hung on a hook |
| `cue_first_1.wav` | 0,8–1,3 | Pierwsze miejsce w wynikach | heavy brass plate slammed on a board, short proud ring, hats thrown |

### Podsumowanie wieczoru (9)

Kartka po apelu. Generałowie siedzą przy stole i liczą, kto komu ile jest winien.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `evening_open_1.wav` | 0,7–1,1 | Kartka wjeżdża na stół | large paper sheet unrolled on a table, glasses placed on two corners |
| `evening_row_1.wav` do `_3` | 0,2–0,35 | Kolejny wiersz | pencil line drawn along a ruler, quick |
| `evening_feat_1.wav` do `_3` | 0,35–0,6 | Kolejny wyczyn | brass drawing pin pressed through a photograph into a cork board |
| `evening_crown_1.wav` | 0,9–1,4 | Zwycięzca wojny | bottle crown cap prised off, glass filled, two glasses clinked |
| `evening_again_1.wav` | 0,7–1,1 | Gramy jeszcze raz | table cleared with one sweep of an arm, cards and medals falling, fresh paper slapped down |

### Tła (9)

Tło jest ciche i równe, bez mowy, muzyki i pojedynczych głośnych zdarzeń. Stereo.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `amb_golf.wav` | 25–35, pętla | Golf armatni | wide open field on a windy day, grass, distant windmill creak, one faraway lark, seamless loop, stereo |
| `amb_scrapyard.wav` | 25–35, pętla | Wojna złomów | big scrapyard, wind through empty car bodies, loose tin sheet, far crane hum, seamless loop, stereo |
| `amb_city.wav` | 25–35, pętla | Nadgenerałowie | old town heard from above the rooftops, soft wind, faint trams and pigeons, seamless loop, stereo |
| `amb_undertaker.wav` | 25–35, pętla | Ostatni gwóźdź | small carpenter's workshop at night, slow wall clock, wood settling, candle flicker, seamless loop, stereo |
| `amb_submarine.wav` | 25–35, pętla | Okręt podwodny | inside an old submarine, low electric hum, dripping water, distant hull creaks, seamless loop, stereo |
| `amb_hill.wav` | 25–35, pętla | Na pełnej petardzie | hilltop village road, steady wind, far cow bells, flapping bunting, seamless loop, stereo |
| `amb_room.wav` | 25–35, pętla | Pokój przed grą | small officers' club before a party, quiet stove, rain on a window, chairs creaking now and then, no voices, seamless loop, stereo |
| `amb_rooftop.wav` | 25–35, pętla | Zamiana: dach koszar | flat barracks roof at night, wind, humming antenna, distant dog, seamless loop, stereo |
| `amb_station.wav` | 25–35, pętla | Jeden nabój: Dworzec | abandoned railway station hall, draught, flapping timetable, far shunting engine, seamless loop, stereo |

## Etap 21. Muzyka

Zrób najpierw jeden utwór i pokaż autorowi, a resztę po jego „ok”. Gra jest darmowa i bez reklam, więc plan Creator wystarczy na licencję. Gdyby miała zarabiać, trzeba to sprawdzić od nowa.

### Muzyka (14)

Jedna orkiestra na całą grę: mała, garnizonowa, trochę fałszuje, ale gra serio. Melodie całkiem nowe, bez wzorowania się na znanych marszach, piosenkach i muzyce z filmów. Wszystko instrumentalne. Gra puszcza muzykę cicho pod spodem, więc bez nagłych skoków głośności.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `music_war_loop.wav` | 80–100, pętla | Wielka wojna: wydawanie rozkazów | sly tactical march for pizzicato strings, bassoon, soft snare with brushes and muted tuba, 84 bpm, scheming generals around a table, original melody, instrumental, seamless loop |
| `music_battle_loop.wav` | 50–70, pętla | Wielka wojna: wszystkie ruchy naraz | same scheming small brass band suddenly marching, snare, trombones and piccolo, 126 bpm, comic tension, original melody, instrumental, seamless loop |
| `music_last_loop.wav` | 60–80, pętla | Wielka wojna: ostatnia runda | faster darker brass march with timpani and a nervous clarinet, 132 bpm, everything at stake, original melody, instrumental, seamless loop |
| `music_lobby_loop.wav` | 70–90, pętla | Pokój przed grą | lazy officers' club foxtrot for accordion, muted trumpet, double bass and brushes, 100 bpm, warm and slightly out of tune, original melody, instrumental, seamless loop |
| `music_chase_loop.wav` | 70–90, pętla | Rajd, Na pełnej petardzie, Dwupłatowce | breakneck village brass band polka with frantic clarinet, tuba and snare, 160 bpm, about to fall apart but never does, original melody, instrumental, seamless loop |
| `music_fight_loop.wav` | 70–90, pętla | Jeden nabój, Wojna złomów | heavy stomping brass and distorted tuba over junk percussion, oil drums and chains, 118 bpm, mean and funny, original melody, instrumental, seamless loop |
| `music_hero_loop.wav` | 70–90, pętla | Nadgenerałowie | pompous superhero overture played by a cheap garrison brass band, big drums, heroic trombones slightly off, 138 bpm, original melody, instrumental, seamless loop |
| `music_sneak_loop.wav` | 70–90, pętla | Kapral patrzy, Chowany, Zamach, Przemyt | tiptoe night music for bassoon, pizzicato strings, woodblock and a shy muted trumpet, 92 bpm, long pauses, original melody, instrumental, seamless loop |
| `music_table_loop.wav` | 70–90, pętla | Kłamca, Przetarg, Egzamin, Ostatni gwóźdź | smoky back room tango for accordion, violin and upright piano with one dead key, 112 bpm, everyone is lying, original melody, instrumental, seamless loop |
| `music_work_loop.wav` | 70–90, pętla | Warsztat, Składanie broni, Pętla, Rozbrajanie bomby, Enigma, Dyktando | ticking mechanical groove for xylophone, plucked bass, typewriter and wrench percussion, 124 bpm, hurried office worker energy, original melody, instrumental, seamless loop |
| `music_field_loop.wav` | 70–90, pętla | Golf armatni, Desant, Zawody snajperskie, Załoga | sunny comic picnic march for whistling, tuba, banjo and light snare, 104 bpm, nothing can go wrong, original melody, instrumental, seamless loop |
| `music_water_loop.wav` | 70–90, pętla | Okręt podwodny | wobbly sea shanty for accordion, tuba, marimba and a leaking pump rhythm, 116 bpm, slowly sinking but cheerful, original melody, instrumental, seamless loop |
| `music_medals.wav` | 60–80 | Apel z medalami | ceremonial medal march for a small brass band, dignified opening, grows with each section, one cracked trumpet note, ends on a big final chord, original melody, instrumental |
| `music_evening_loop.wav` | 70–90, pętla | Podsumowanie wieczoru | last waltz at four in the morning for tired accordion, clarinet and soft double bass, 88 bpm, tender and drunk, original melody, instrumental, seamless loop |

### Krótkie sygnały orkiestry (8)

Ta sama garnizonowa orkiestra. Krótko, z wyraźnym końcem, bez długiego ogona.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `jingle_war_1.wav` | 2,5–4 | Początek wojny | small brass band fanfare that starts proud and ends with one wrong note |
| `jingle_second_1.wav` | 1,2–2 | Drugie i trzecie miejsce | short polite brass phrase, almost a victory, tuba shrugs at the end |
| `jingle_last_1.wav` | 1,2–2 | Ostatnie miejsce | tired trombone slide downwards and one single bass drum hit |
| `jingle_final_1.wav` | 1,5–2,5 | Ostatnia runda albo ostatni dołek | snare roll with two rising low brass hits, tense, cut off |
| `jingle_steal_1.wav` | 0,8–1,4 | Ktoś wyszedł na prowadzenie na mapie | cheeky clarinet run up with a cymbal choke |
| `jingle_sub_1.wav` | 1,5–2,5 | Karta: Okręt podwodny | two bars of a wobbly sea shanty for accordion and tuba ending in a bubble like marimba roll |
| `jingle_cart_1.wav` | 1,5–2,5 | Karta: Na pełnej petardzie | two bars of frantic polka for clarinet and tuba ending in a firecracker snare hit |
| `jingle_night_1.wav` | 1,5–2,5 | Koniec wieczoru | soft accordion chord, double bass note and a sleepy clarinet sigh |
