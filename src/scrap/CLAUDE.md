# Wojna złomów

Każdy składa auto z tych samych osiemnastu kafelków (po trzy na podwozie, silnik, przód, boki, dach i tył), a potem wszyscy wjeżdżają na złomowisko. Dwie bitwy, a między nimi wymiana dwóch części. Ostatni w tabeli wymienia trzy i ma na to dłużej. Części jest razem 41, więc co partię na kafelkach leży co innego. Wszystko jest w metrach: `x` na wschód, `y` na północ. Fazy: `build` → `ready` → `fight` → `rest` → znowu `build` … → `over`.

- **Części** są w `data/parts.ts`, a liczby w `data/rules.ts`. Nowa część potrzebuje wpisu tam, odgałęzienia w `sim/scrap.ts` i `sim/bots.ts`, bryły w `ui/gears.ts` (podwozie w `ui/cars.ts`) i testu. Numer miejsca (`CHASSIS`, `FRONT`, `ROOF`, `REAR`, `ENGINE`, `SIDES`) to też indeks w `car` i `parts`, a na ekranie miejsca idą w kolejności `ORDER`.
- **Walec, kosy i kula na łańcuchu** biją samym dotykiem i są w `sim/contact.ts`. Kula jest na sztywnym ramieniu (`R.ball.arm`), bo na luźnym łańcuchu zwijała się do środka.
- **W locie** (`airAt`, `airUntil`) jest ten, kto wisi na magnesie, i ten, kto skoczył na sprężynie. Odróżnia ich `hop`.
- **Moździerz** używa listy `junk`, tej od złomu z dźwigu. Jego pociski mają ujemne `look`.
- **Połączenia** (`COMBOS`) nie mają własnych premii. Wynikają z tego, co części robią, a wstążka tylko je nazywa. Losowanie zawsze zostawia na kafelkach co najmniej dwa.
- **Blacha:** z przodu trafienia bolą o połowę mniej, z tyłu dużo mocniej. Trafienie psuje też część po tej stronie. Broń z przodu osłania silnik, a boki osłaniają dach: dopóki pierwsze się trzyma, drugie jest całe. Część, która padnie, odpada i daje punkt. Bez silnika jedzie się powoli.
- **Bak** (`bare`, `R.tank`): gdy odpadnie tył, zostaje czerwona beczułka, a cudze trafienie w nią boli cztery razy mocniej (jedno najwyżej 420). Ściana w bak nie boli bardziej. To nagroda za dobrą grę: wprawny gracz z piłą kończy kogoś w kilkanaście sekund, z działem w pół minuty, a kto strzela gdzie popadnie, temu zajmuje to dalej ponad minutę. Przy nazwisku świeci wtedy „bak!”.
- **Zgaszony silnik** (`stall`, `R.stall`): gasi go jedno cudze trafienie mocniejsze niż 75 albo prąd wyssany do zera. Auto toczy się siłą rozpędu, ale strzela dalej. Spacja zamiast broni z tyłu kręci wtedy korbą: trzy równe ruchy odpalają, a zły odbija korbę. Po 4,5 s silnik odpala sam, więc nikt nie utknie. Zdarza się 1,5 raza na auto i bitwę, a stoi się średnio 3,4 s.
- **Złomowisko:** cztery place w `data/yards.ts`, co bitwę inny. Powyżej ośmiu osób każdy ma większą wersję z dodatkowymi maszynami (numery 4–7). Sterty, maszyny, przyciski i beczki to liczby, więc nowy plac nie wymaga kodu, tylko wpisu tam i nastroju w `ui/moods.ts`. Test pilnuje, żeby nic na niczym nie stało i żeby pod każdy przycisk dało się podjechać.
- **Maszyny** (`sim/machines.ts`): zgniatarka, ruszt, kręcioła i elektromagnes. Uruchamia je czerwony przycisk: najechany, trafiony pociskiem albo przygnieciony złomem z dźwigu. Najpierw jest syrena (`warn`), potem maszyna działa (`on`), a potem odpoczywa (`wait`). Obrażenia liczą się temu, kto wcisnął. Kto wisi na magnesie (`airAt`, `airUntil`), ten nie jedzie i nic na ziemi go nie dotyka, ale może strzelać.
- **Beczki** wybuchają po trafieniu, od ognia i pod prasą, i zapalają sąsiednie.
- **Wygląd placu:** ziemia malowana na obrazku (`ui/ground.ts`), maszyny i przyciski (`ui/machines.ts`), a prasa, trybuny z widownią i okolica w `ui/yard.ts`. W garażu znika to, co zasłania auto (`blocks`).
- **Skręt w prawo jest dodatni**, a w scenie przód auta patrzy w stronę `+z`, więc po lewej ręce kierowcy jest dodatnie `x`.
- **Rozbity** (`how: 'wreck'`, potem `'crane'`) siada do dźwigu: `x` i `y` gracza to wtedy cień na placu, a nie auto.
- **Odwet** (`foe`): dobicie tego, kto ostatnio rozbił Ciebie, daje punkt więcej. Pamięta się to też w następnej bitwie.
- **Jedno zderzenie** boli najwyżej `ram.most`, a ściana `ram.wall`. Bez tego kolce z rozpędu zabierały całe auto naraz.
- **Czytelność** (`tags` w `ui/hud.ts` i wspólne `src/ui/duel.ts`): imię ma tylko ten na celowniku, ten, z kim się bijesz, i ten, na kim masz odwet. Dalej niż 24 m zostaje sam pasek życia. Czerwony pasek na dole znaczy „reaguj teraz” (`danger`), a papierowy tylko informuje (`trouble`). Cudze dalekie bójki sypią mniej iskier (`share` w `ui/bits.ts`).
- **Widok z kabiny** jest w `shoot` w `ui/world.ts`. Kamera siedzi w aucie (`EYE`), mysz obraca głowę względem maski, a gdy odpoczywa 1,3 s, głowa sama wraca do przodu. Własna broń z dachu stoi przy prawym ramieniu, silnik jest niższy, a broń z przodu wyżej, żeby było je widać zza maski. Lusterko to drugi obraz z kamery nad tyłem, rysowany co drugą klatkę.
- **Maska** odpada przy 60% życia, a od 30% auto dymi i pęka szyba. To tylko widok.
- **Dźwięki** to własne nagrania `scrap_…`. Silnik zależy od podwozia, a odgłos maszyny od najbliższej maszyny, bo stan zna tylko przyczynę `machine`.

## Co mówi autor

- 28 grudnia: „każdy tworzy swoje auto, fajne jakby duży wpływ to miało na przebieg, ale żeby był dobry balans, ale dobre combo dużo daje, potem jest sporą arena i bitwa stworzonych aut”.
- 1 stycznia: „w wojnie złomów chciałbym, żeby był widok z auta”. Później: „fajnie jakbyś poprawił jeszcze mapę z wyglądu i dodał do mapy jakieś pułapki, które można aktywować” (chodzi o złomowisko), „chciałbym trochę więcej konfiguracji auta”, „więcej broni też może być i podwozi, żeby za szybko się nie znudziło”.
- 1 stycznia, po graniu: „bardziej wytrzymałe wszystko, bo bitwa trwa parę sekund, i trochę bardziej czytelne”, „auta mogą mieć nawet więcej hp i więcej czasu”, a o 45 sekundach życia: „to i tak mało”. Dlatego auto żyje teraz około 80 s. Żeby partia nie trwała ośmiu minut, bitwy są dwie.
- 2 stycznia: „dodałbym może, że ma się te dużo hp, ale jak się dobrze zagra, to i tak idzie kogoś szybko rozjebać”. Stąd bak.

## Pomiar

`npm run sim:scrap -- --games 100 --players 8 --first hard`

Wypisuje, ile wygrywa pierwszy gracz, i siłę każdej części oraz połączenia (× po równo, ma być mniej więcej 0,75–1,35). Jeden przebieg kłamie o jedną piątą, więc porównuj średnią z trzech ziaren (`--seed`). Ostatnio (2 stycznia, z bakiem): lepszy gracz wygrywa 27–45% w osiem osób, bo w tłoku dużo zależy od tego, kto do kogo podjedzie. Bitwa trwa 95–103 s (bez baku 119–125 s), a korba tego nie zmieniła. Odstają Ciężarówka (0,68), Moździerz (0,72), Poduszkowiec (1,55), Szczypce (1,42), Narzędzia (1,41) i Diesel (1,43), ale z trzech ziaren po 60 partii to jeszcze mogą być wahania. Głupie strategie do `--first`: `still` stoi, `blind` nie celuje, `spam` używa wszystkiego naraz, `coward` ucieka, a `unarmed` jeździ bez broni. Wszystkie przegrywają.

Sprawdzone i szkodliwe dla botów: odjeżdżanie po uderzeniu, zachodzenie od tyłu i obracanie się w miejscu.
