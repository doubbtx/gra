# Artyleria na ślepo · etap 23

Minigra jest zrobiona od nowa i gra dziś odgłosami pożyczonymi z Golfa armatniego, mapy i okrętu. To komplet jej własnych nagrań: **86 plików**, w tym 73 odgłosy, 1 tło i 12 kwestii Halinki. Jak pracować, mówi [PROMPT.md](PROMPT.md).

Autor: „chyba za dużo podpowiedzi w artylerii jest i zrób zamówienie od razu na dźwięki”.

## O co chodzi w tej grze

Noc. Każdy generał stoi sam przy swoim dziale i nikogo nie widzi. Gdy ktoś strzela, na horyzoncie błyska, a huk przychodzi później: jedna sekunda to jedna kratka mapy. Gra nie pokazuje żadnych liczników, więc **gra się słuchem**. Kto trafił, wychodzi dopiero na końcu, gdy cała bitwa leci jeszcze raz na mapie.

## Jak to ma brzmieć

- Ciepła letnia noc, szerokie, puste pole i ciężkie, stare żelazo. Kanciasta kreskówka z polskiego wojska, a nie film wojenny: bez karabinów, krzyków, muzyki i elektroniki.
- Cisza jest tu tak samo ważna jak huk. Nagrania mają czyste tło, bez szumu, świerszczy i wiatru, bo te są w osobnym tle.
- **Nagrania mają wybrzmieć same.** Długości są dłuższe niż w etapie 22, żeby nic nie trzeba było ucinać ani szybko wygaszać. Jeśli dźwięk wyszedł dłuższy i ładny, zostaw go.
- Warianty to ten sam przedmiot o tej samej głośności, lekko inny w barwie. Najtaniej zrobić je jednym nagraniem z przerwami i pociąć.
- Odgłosy są mono, a tło stereo. Pętla zamyka się bez kliknięcia. Sprawdź ją, puszczając trzy razy pod rząd. Wysokość i prędkość zmienia gra, więc w środku ma być równa.
- Gwizdek, odliczanie i jęki generałów już są. Nie nagrywaj ich drugi raz.

## Huki (17)

Najważniejsza część zamówienia. Gracz zamyka oczy i liczy sekundy od błysku do huku, a po barwie ma poznać, czy to blisko, czy daleko. Dlatego **każdy huk zaczyna się od razu, w pierwszych 5 ms**, także ten daleki, a echo niesie się dopiero potem. Petarda gra tym samym nagraniem co działo, inaczej nikt by się nie nabrał, więc nie rób jej osobno.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_boom_near_1.wav` do `_4` | 1,2–2,0 | Cudzy strzał z 1–2 kratek | large field cannon fired a hundred and fifty metres away at night, sharp crack with a heavy chest thump, short echo off a forest edge |
| `fog_boom_mid_1.wav` do `_4` | 1,6–2,6 | Cudzy strzał z 3–5 kratek | large field cannon fired half a kilometre away at night, round heavy thud with a clear sudden start, soft echo rolling away over wet fields |
| `fog_boom_far_1.wav` do `_4` | 2,2–3,6 | Cudzy strzał z 6 kratek i dalej | large field cannon fired two kilometres away at night, dull deep thump with a clear start, long low roll like thunder behind hills, no high frequencies |
| `fog_shot_1.wav` do `_3` | 1,4–2,4 | Własny strzał | old iron field cannon fired right next to the listener, enormous dry blast, barrel ringing, wheels jumping on soil, echo coming back from the forest |
| `fog_cracker_1.wav` do `_2` | 0,6–1,0 | Rzut petardą | match struck, short fuse spitting, heavy paper firecracker thrown away with a sleeve swish, fading into the distance, no explosion |

## Pociski (13)

Gracz nigdy nie ma się dowiedzieć, czy trafił. Dlatego wybuch po jego własnym strzale (`fog_land_far`) brzmi zawsze tak samo: bez blachy, drewna i krzyku, po których dałoby się to poznać.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_whistle_1.wav` do `_3` | 1,0 | Cudzy pocisk leci prosto na Ciebie. To jedyne ostrzeżenie | artillery shell falling straight at the listener, thin whistle getting louder and lower for exactly one second, cut off at its loudest point, no explosion |
| `fog_land_1.wav` do `_4` | 1,0–1,8 | Pocisk spada obok | artillery shell hitting soft ground a few metres away, tight thick blast, fountain of earth, clods raining down on canvas and sandbags |
| `fog_land_far_1.wav` do `_3` | 0,9–1,6 | Własny pocisk spada gdzieś daleko | artillery shell landing far away in a field at night, one dull muffled thump in soft soil, short tail, completely neutral, no metal and no wood |
| `fog_wreck_1.wav` do `_3` | 2,0–3,2 | Twoje działo wylatuje w powietrze | field cannon blown to pieces, tight blast, planks and bolts flying, heavy barrel clanging down, one loose wheel rolling away and falling over in the grass |

## Działo w rękach (12)

Działo jest stare, ciężkie i trochę zepsute. Dwie korby muszą się od siebie różnić, bo gracz kręci nimi naraz. Ładowanie trwa 5,2 sekundy i składa się z trzech nagrań po kolei: łuska, pocisk, zamek. Po zamku ma być słychać „gotowe”.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_crank_loop.wav` | 2–4, pętla | Korba w bok. Prędkość zmienia gra | big iron hand crank turning a heavy gun carriage sideways, worn gear teeth clicking evenly, dry axle, constant speed, seamless loop |
| `fog_lift_loop.wav` | 2–4, pętla | Korba w górę i w dół. Prędkość zmienia gra | small brass hand wheel raising a cannon barrel, fine quick ratchet ticks and a thin screw thread squeaking, constant speed, seamless loop |
| `fog_settle_1.wav` do `_2` | 0,25–0,45 | Lufa stanęła tam, gdzie celujesz | heavy cannon barrel settling into its cradle, one solid iron clack, tiny rattle |
| `fog_eject_1.wav` do `_2` | 0,7–1,1 | Zaraz po strzale: zamek się otwiera | cannon breech pulled open, hot brass shell case sliding out and ringing on a wooden crate, faint hiss of smoke |
| `fog_shove_1.wav` do `_2` | 0,7–1,1 | W połowie ładowania: pocisk idzie do lufy | heavy artillery shell lifted with a grunt of wood and leather, pushed into an iron barrel with a rammer, long scrape and a stop, no voice |
| `fog_shut_1.wav` do `_2` | 0,4–0,7 | Koniec ładowania: można strzelać | cannon breech slammed shut and locked with a lever, two firm iron clunks, the second one brighter, clearly ready |
| `fog_dry_1.wav` do `_2` | 0,2–0,4 | Kliknięcie, gdy działo nie jest załadowane | cannon firing lever pulled on an empty gun, small flat click and a loose spring |

## Pchanie (8)

Pchanie słychać u sąsiadów, więc głośne i ciche mają się wyraźnie różnić.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_push_loop.wav` | 2–4, pętla | Pchasz działo, głośno | fat general pushing a heavy field gun over grass, big wooden wheels bumping, dry axle creaking loudly once per turn, constant speed, seamless loop, no voice |
| `fog_soft_loop.wav` | 2–4, pętla | Pchasz po cichu, z Shiftem | heavy field gun tiptoed over grass with blankets wrapped round its wheels, soft padded rolling, cloth rubbing, hardly any creak, constant speed, seamless loop |
| `fog_creak_1.wav` do `_4` | 0,6–1,1 | Ktoś niedaleko pcha swoje działo | dry wooden axle of a gun creaking once somewhere in the dark twenty metres away, slow and guilty, silence around it |
| `fog_nest_1.wav` do `_2` | 0,5–0,9 | Działo wjeżdża na nowe stanowisko | heavy gun rolling down into a sandbag nest, two wheels dropping one after another, trail thudding into soil |

## Szeregowy i telefon (10)

Kto długo nie strzela, temu szeregowy kicha i zdradza miejsce. Kto przestał odbierać telefon, ten właśnie dostał.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_sniff_1.wav` do `_2` | 1,6–2,6 | Cztery sekundy przed kichnięciem: strzel, zanim będzie za późno | young man desperately holding back a sneeze, three short rising breaths, nose rubbed with a sleeve, unresolved, no words |
| `fog_sneeze_1.wav` do `_3` | 1,0–1,8 | Kichnął. Słyszy go cała mapa | ridiculously huge sneeze of a young man echoing over a silent night field, tin helmet falling off, dogs starting to bark far away, no words |
| `fog_phone_1.wav` do `_2` | 1,6–2,4 | Ktoś nie odbiera, czyli ktoś dostał | old field telephone with a hand cranked bell ringing twice, receiver lifted, dry crackle and a dead line |
| `fog_gun_1.wav` do `_2` | 1,8–2,8 | Dostajesz nowe działo | two soldiers rolling a fresh cannon into a sandbag nest, wheels, chain and brake, crate of shells dropped next to it, no voices |
| `fog_cease_1.wav` | 2,0–3,0 | Koniec strzelania | hand cranked siren far across a valley running slowly down to silence, last echo, crickets coming back |

## Odtajnione akta (13)

Na końcu cała bitwa leci jeszcze raz na mapie, przez 15 sekund. Kilka strzałów może paść naraz, więc ołówek jest krótki i cichy, a pieczątka mocna.

| Pliki | Sekundy | Kiedy | Prompt |
|---|---|---|---|
| `fog_files_1.wav` | 1,4–2,2 | Teczka ląduje na biurku i się otwiera | thick cardboard folder slapped on a desk, string untied, stack of old paper opened, desk lamp clicked on |
| `fog_tape_loop.wav` | 3–4, pętla | Powtórka leci | old reel tape recorder fast forwarding, steady light ticking and soft motor hum, constant speed, seamless loop, no voices on the tape |
| `fog_pencil_1.wav` do `_4` | 0,25–0,5 | Na mapie rysuje się kolejny strzał | sharp pencil drawing one quick curved line on a paper map spread on a wooden desk |
| `fog_cross_1.wav` do `_3` | 0,35–0,6 | Ktoś dostał: czerwony krzyżyk | thick red pencil making two hard crossing strokes on paper, desk shaking a little |
| `fog_mine_1.wav` do `_2` | 0,5–0,9 | To Twoje trafienie | big rubber stamp slammed on paper, small bright desk bell struck right after it, satisfying |
| `fog_got_1.wav` do `_2` | 0,5–0,9 | Tu trafili Ciebie | big rubber stamp pressed down heavily, sheet of paper torn off a pad and crumpled, sour |

## Tło (1)

Ciche, równe i bez jednego głośnego zdarzenia, bo w tej grze każdy nagły dźwięk coś znaczy.

| Plik | Sekundy | Gdzie | Prompt |
|---|---|---|---|
| `amb_guns.wav` | 25–35, pętla | Całe pole w nocy | wide open field on a warm summer night, crickets, one frog pond far to the left, light wind in tall grass, distant forest, no guns, no dogs, no single loud event, seamless loop, stereo |

## Halinka (12)

Ten sam głos co zawsze (Halinka B). Mówi jak w kadrach: bez emocji, bez podkreślania żartu.

| Plik | Kiedy | Tekst | Jak |
|---|---|---|---|
| `narrator_artyleria_1.wav` | Artyleria: początek | Noc, nic nie widać. Czyli strzelamy jak zawsze. | routine morning notice, no irony at all |
| `narrator_artyleria_2.wav` | Artyleria: początek | Gdzie stoi wróg, nie wiadomo. Gdzie nasi, tym bardziej. Proszę strzelać. | reading an order she has stopped questioning |
| `narrator_artyleria_3.wav` | Artyleria: początek | Mapy są sprzed wojny. Nie powiem której. | dry warning, tiny pause between the sentences |
| `narrator_artyleria_4.wav` | Artyleria: początek | Kto, kurwa, zgasił światło? A, noc. To zaczynamy. | first sentence off guard and private, then instantly official |
| `narrator_artyleria-cisza_1.wav` | Artyleria: ktoś nie odbiera | Nie odbiera. Pewnie je. | mild, covering the receiver with her hand |
| `narrator_artyleria-cisza_2.wav` | Artyleria: ktoś nie odbiera | Stanowisko milczy. Wpisuję urlop. | writing it down while she speaks |
| `narrator_artyleria-cisza_3.wav` | Artyleria: ktoś nie odbiera | Sygnał jest. Stanowiska nie ma. | plain technical statement |
| `narrator_artyleria-katar_1.wav` | Artyleria: komuś kichnął szeregowy | Na zdrowie. Współrzędne zapisane. | polite first, then immediately practical |
| `narrator_artyleria-katar_2.wav` | Artyleria: komuś kichnął szeregowy | Ktoś kichnął. Proszę nie dziękować, tylko uciekać. | helpful, unhurried |
| `narrator_artyleria-koniec_1.wav` | Artyleria: koniec strzelania | Przerwać ogień. Kto żyje, niech oddzwoni. | end of working hours, already packing her bag |
| `narrator_artyleria-akta_1.wav` | Artyleria: odtajnione akta | Odtajniamy akta. Proszę nie patrzeć na kolegów. | formal, untying the folder |
| `narrator_artyleria-akta_2.wav` | Artyleria: odtajnione akta | Zaraz wyjdzie, kto w kogo. Skargi przyjmuję w poniedziałek. | bored, she has heard all the complaints |

## Dla czatu od gry

Gdy nagrania będą na gałęzi `dzwieki`, podmień nazwy w `src/fog/ui/sound.ts`. Dziś grają tam:

| Dziś | Ma być |
|---|---|
| `golf_far` przy `ears.fresh` | `fog_boom_near`, `_mid` albo `_far`, według `mark.d` |
| `tank_cannon`, `golf_shell` | `fog_shot`, `fog_cracker` |
| `shell_whistle`, `map_shell_hit` i `mine_blast`, `tank_wreck` | `fog_whistle`, `fog_land` i `fog_land_far`, `fog_wreck` |
| `golf_crank` | `fog_crank_loop` i `fog_lift_loop`, osobno dla każdej korby, a przy pchaniu `fog_push_loop` albo `fog_soft_loop` |
| `tank_shell_push`, `tank_breech` | `fog_eject`, `fog_shove` i `fog_shut` po kolei, a `fog_settle`, `fog_dry` i `fog_nest` dochodzą |
| `sub_creak`, `hide_sneeze`, `cue_danger` | `fog_creak`, `fog_sneeze`, `fog_sniff` |
| `room_lost`, `phone_pick`, `map_report` | `fog_phone`, `fog_gun`, `fog_cease` |
| `paper_pull`, `map_shell_hit`, `stamp`, `ready_stamp` w aktach | `fog_files`, `fog_tape_loop`, `fog_pencil`, `fog_cross`, `fog_mine`, `fog_got` |
| `amb_night` | `amb_guns` |

Halinka dostaje cztery nowe chwile w `src/data/narrator.ts`: cisza, katar, koniec i akta. Cisza i katar powinny być w `CASUAL`, bo zdarzają się często.
