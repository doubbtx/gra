/**
 * Pytania do fałszywek. W miejsce `____` wchodzi prawda, a obok niej zmyślone odpowiedzi graczy.
 * `fakes` zmyślają boty, a gdy ktoś nic nie wpisze, dokłada je pani Halinka. `also` to inne dobre odpowiedzi, które gracz mógłby wpisać.
 */
export type Lie = { q: string; truth: string; also?: readonly string[]; fakes: readonly string[] };

const lie = (q: string, truth: string, fakes: string, also = ''): Lie => ({ q, truth, fakes: fakes.split(', '), also: also ? also.split(', ') : [] });

export const LIES: readonly Lie[] = [
  // Wojsko.
  lie('W 1932 roku australijskie wojsko ruszyło z karabinami maszynowymi na ____. I przegrało.', 'emu', 'króliki, kangury, owce, szarańczę, dzikie psy, krokodyle, nietoperze, pelikany', 'strusie emu'),
  lie('Niedźwiedź Wojtek dosłużył się w polskim wojsku stopnia ____.', 'kaprala', 'sierżanta, majora, szeregowego, pułkownika, chorążego, kucharza, plutonowego, generała'),
  lie('Pingwin z zoo w Edynburgu ma w norweskiej armii stopień ____.', 'generała majora', 'kaprala, admirała, kapitana, szeregowego, sierżanta, chorążego, porucznika, marszałka', 'generała'),
  lie('W 1739 roku Anglicy zaczęli z Hiszpanią wojnę o ____ kapitana Jenkinsa.', 'ucho', 'żonę, perukę, beczkę, kapelusz, konia, nogę, długi, papugę'),
  lie('Wojnę Modeny z Bolonią z 1325 roku nazywa się wojną o ____.', 'wiadro', 'spaghetti, dzwon, świnię, most, posag, kiełbasę, studnię, kapelusz', 'kubeł'),
  lie('W 1969 roku Salwador i Honduras zaczęły się bić po ____.', 'meczu', 'weselu, pijaku, konkursie piosenki, wyborach miss, kradzieży krowy, pogrzebie, balu, walce kogutów', 'meczu piłkarskim, meczu piłki nożnej'),
  lie('W czasie II wojny Amerykanie chcieli zrzucać na wroga bomby przyczepione do ____.', 'nietoperzy', 'gołębi, balonów, szczurów, krów, delfinów, komarów, kotów, kaczek'),
  lie('W latach sześćdziesiątych CIA próbowała zrobić szpiega z ____. W środku był mikrofon.', 'kota', 'gołębia, pudla, manekina, bałwana, papugi, kaktusa, żółwia, wiewiórki'),
  lie('Brytyjczycy zastanawiali się, czy nie ogrzewać miny atomowej żywymi ____.', 'kurczakami', 'szczurami, rekrutami, owcami, krowami, kotami, pszczołami, królikami, listonoszami', 'kurami, kurczętami'),
  lie('Podczas wojny Anglicy rozgłaszali, że ich piloci widzą w nocy, bo jedzą ____.', 'marchewkę', 'szpinak, wątróbkę, śledzie, cebulę, kocie oczy, czekoladę, jagody, tran', 'marchew, marchewki'),
  lie('Radzieckie psy uczono podczas wojny wbiegać pod ____.', 'czołgi', 'łóżka generałów, namioty, pociągi, stoły, mosty, samoloty, kuchnie polowe, spadochrony'),
  lie('Amerykański oddział duchów oszukiwał Niemców nadmuchiwanymi ____.', 'czołgami', 'generałami, balonami, krowami, domami, żołnierzami, mostami, kobietami, delfinami'),
  lie('Pod koniec I wojny światowej Francuzi zaczęli budować fałszywy ____, żeby zmylić lotników.', 'paryż', 'berlin, ocean, zamek, most, front, las, dworzec, wersal'),
  lie('Na początku I wojny światowej Francuzi szli do ataku w czerwonych ____.', 'spodniach', 'pelerynach, kapciach, beretach, rękawiczkach, szalikach, skarpetach, kaloszach, fartuchach', 'portkach'),
  lie('W 2007 roku szwajcarskie wojsko pomyliło drogę i najechało ____.', 'liechtenstein', 'austrię, zoo, fabrykę czekolady, włochy, wesele, watykan, francję, pole namiotowe'),
  lie('W Tanzanii uczy się szukać min ____.', 'szczury', 'świnie, małpy, kury, mrówki, słonie, żyrafy, hieny, turystów'),
  lie('Marynarka wojenna USA szkoli do szukania min ____.', 'delfiny', 'rekiny, foki, ośmiornice, wydry, pingwiny, karpie, kraby, mewy'),
  lie('Brytyjski oficer Jack Churchill szedł na Niemców z mieczem, dudami i ____.', 'łukiem', 'teściową, parasolem, termosem herbaty, psem, siekierą, tarczą, procą, kosą'),
  lie('Podobno austriacka armia pobiła się pod Karansebes sama ze sobą o ____.', 'wódkę', 'kobietę, kolejkę do kuchni, żołd, konia, kiełbasę, karty, hymn, latrynę', 'alkohol, sznapsa, gorzałę'),
  lie('Podobno Napoleona pogoniło kiedyś na polowaniu stado ____.', 'królików', 'gęsi, dzików, owiec, kóz, bażantów, kucyków, wiewiórek, indyków'),
  // Zwierzęta.
  lie('Narodowym zwierzęciem Szkocji jest ____.', 'jednorożec', 'owca, potwór z loch ness, borsuk, kucyk, bóbr, lis, łosoś, wydra'),
  lie('W Szwajcarii nie wolno trzymać tylko jednej ____.', 'świnki morskiej', 'krowy, żony, złotówki, papugi, kury, skarpety, kozy, skrzynki piwa', 'świnki'),
  lie('Kupa wombata ma kształt ____.', 'sześcianu', 'gwiazdki, pierścionka, bumerangu, serca, australii, grzybka, sznurka, piramidy', 'kostki'),
  lie('Słoń, w przeciwieństwie do większości ssaków, nie umie ____.', 'skakać', 'pływać, kichać, spać, siadać, ziewać, chodzić tyłem, płakać, gwizdać'),
  lie('Krewetka ma serce w ____.', 'głowie', 'ogonie, nodze, plecach, wąsach, brzuchu, oku, skorupce, gardle'),
  lie('Motyl czuje smak ____.', 'nogami', 'skrzydłami, brzuchem, oczami, ogonem, czułkami, plecami, kolanami, uszami', 'odnóżami, stopami'),
  lie('Koala ma odciski palców prawie takie same jak ____.', 'człowiek', 'kangur, niedźwiedź, kot, szop, bóbr, kominiarz, małpa w zoo, żaba', 'ludzie'),
  lie('Oko strusia jest większe od jego ____.', 'mózgu', 'serca, jajka, stopy, dzioba, żołądka, pisklęcia, głowy, kolana'),
  lie('Pierwszymi pasażerami balonu w 1783 roku były owca, kaczka i ____.', 'kogut', 'biskup, pies, świnia, król, osioł, małpa, żona wynalazcy, gęś'),
  lie('W 1386 roku we Francji osądzono i powieszono ____.', 'świnię', 'kucharza, psa, kota, wronę, pomnik, krowę, kominiarza, konia', 'maciorę'),
  lie('Holenderska policja uczyła łapać drony ____.', 'orły', 'psy, rybaków, bociany, wiewiórki, gołębie, sokoły, strażaków, małpy'),
  lie('Pierwszymi zwierzętami wysłanymi w kosmos były ____.', 'muszki owocowe', 'szczury, psy, ślimaki, małpy, mrówki, żółwie, koty, karaluchy', 'muchy, muszki'),
  lie('Po angielsku świnka morska to świnka z ____.', 'gwinei', 'holandii, morza, portugalii, klatki, afryki, piekła, chin, peru'),
  // Historia, w której nikt nie był trzeźwy.
  lie('Rzymianie prali ubrania w ____.', 'moczu', 'winie, occie, piasku, oliwie, mleku, popiele, tybrze, piwie', 'siuśkach, sikach'),
  lie('W starożytnym Egipcie po śmierci kota domownicy golili sobie ____.', 'brwi', 'głowę, brodę, plecy, nogi, pachy, psa, wąsy, sąsiada'),
  lie('Francuski król Karol VI bał się, że jest zrobiony ze ____.', 'szkła', 'słomy, złota, sera, śniegu, świec, siana, skóry, stali'),
  lie('W XVII wieku Holendrzy płacili równowartość domu za jedną cebulkę ____.', 'tulipana', 'czosnku, hiacynta, cebuli, narcyza, lilii, krokusa, dyni, konopi'),
  lie('W 1518 roku w Strasburgu wybuchła zaraza ____.', 'tańca', 'śmiechu, czkawki, kichania, śpiewu, spania, plucia, drapania, uczciwości', 'tańczenia'),
  lie('W 1962 roku w Tanganice wybuchła epidemia ____.', 'śmiechu', 'tańca, czkawki, płaczu, ziewania, nudy, małżeństw, szczekania, lenistwa'),
  lie('W 1919 roku ulice Bostonu zalała fala ____.', 'melasy', 'piwa, mleka, zupy, farby, ketchupu, żab, oleju, kawy'),
  lie('W 1814 roku ulicę w Londynie zalała fala ____.', 'piwa', 'herbaty, mleka, ginu, błota, atramentu, szczurów, zupy rybnej, farby'),
  lie('Około 1834 roku w Ameryce ketchup sprzedawano jako ____.', 'lekarstwo', 'farbę, szampon, krem do butów, sok, truciznę na myszy, sztuczną krew, klej, perfumy', 'lek'),
  lie('Wynalazca Coca-Coli był z zawodu ____.', 'aptekarzem', 'kucharzem, księdzem, hydraulikiem, dentystą, barmanem, grabarzem, górnikiem, piekarzem', 'farmaceutą'),
  lie('Pierwszy amerykański budzik z 1787 roku dzwonił tylko o ____.', 'czwartej rano', 'północy, piątej rano, szóstej rano, pierwszej w nocy, świcie, siódmej, zachodzie słońca, trzeciej w nocy', 'czwartej'),
  lie('Pierwsza kamera internetowa pokazywała ____.', 'dzbanek z kawą', 'psa prezesa, akwarium, parking, drzwi do toalety, kota, lodówkę, śpiącego studenta, okno', 'kawę, ekspres do kawy, dzbanek kawy, czajnik'),
  lie('Marchewka, zanim zrobiła się pomarańczowa, była najczęściej ____.', 'fioletowa', 'zielona, biała, czarna, niebieska, różowa, okrągła, trująca, włochata', 'purpurowa'),
  // Języki.
  lie('Nasza sałatka jarzynowa to po hiszpańsku sałatka ____.', 'rosyjska', 'polska, pijacka, imieninowa, klasztorna, biedna, turecka, wojskowa, niedzielna', 'ruska'),
  lie('„Rękawiczka” to po niemiecku dosłownie „____ na rękę”.', 'but', 'worek, kapelusz, płaszcz, dom, skarpeta, garnek, parasol, futerał'),
  lie('Nazwa pandy znaczy po chińsku „niedźwiedzi ____”.', 'kot', 'mnich, leń, szwagier, brzuch, bambus, książę, kucharz, pies'),
  lie('Gdy Czech mówi, że chleb jest „čerstvý”, to znaczy, że jest ____.', 'świeży', 'spleśniały, czarny, za drogi, z kminkiem, słodki, ukradziony, spalony, krojony'),
  lie('Czeskie słowo „záchod” to po polsku ____.', 'toaleta', 'zachód słońca, obiad, schody, pogrzeb, piwnica, wycieczka, knajpa, szafa', 'kibel, ubikacja, wc, wychodek, klozet'),
  lie('Rosyjskie słowo „diwan” to po polsku ____.', 'kanapa', 'zasłona, dyrektor, sufit, pijak, koc, balkon, słoń, wanna', 'sofa, tapczan, wersalka'),
  // Świat.
  lie('Hawajską pizzę wymyślono w ____.', 'kanadzie', 'hawajach, polsce, niemczech, japonii, więzieniu, grecji, meksyku, szpitalu'),
  lie('Jedzeniem, które na świecie kradnie się najczęściej, jest ____.', 'ser', 'czekolada, kiełbasa, kawior, masło, chleb, parówka, banan, miód'),
  lie('W Singapurze nie kupisz w sklepie ____.', 'gumy do żucia', 'piwa, wykałaczek, czosnku, parasola, klapek, maku, baloników, petard', 'gumy'),
  lie('W Tajlandii grozi kara za nadepnięcie na ____.', 'pieniądze', 'mrówkę, cień mnicha, ryż, gazetę, chodnik, cudze buty, trawnik, kota', 'banknot, monetę'),
  lie('Na Islandii zmieniano przebieg dróg z powodu ____.', 'elfów', 'owiec, duchów, maskonurów, trolli, gejzerów, wielorybów, pijanych kierowców, foczek', 'elfy'),
  lie('Duńczyka, który w dwudzieste piąte urodziny nie ma ____, koledzy obsypują cynamonem.', 'żony', 'brody, pracy, roweru, domu, samochodu, dziecka, spodni, długów', 'męża, pary, dziewczyny'),
  lie('W hiszpańskim Buñol tysiące ludzi raz w roku rzucają w siebie ____.', 'pomidorami', 'jajkami, szynką, pomarańczami, butami, mąką, rybami, oliwkami, paellą'),
  lie('W Anglii co roku ludzie zbiegają na złamanie karku ze wzgórza za ____.', 'serem', 'beczką piwa, świnią, oponą, listonoszem, królową, jajkiem, kapeluszem, psem'),
  lie('W Finlandii odbywają się mistrzostwa świata w noszeniu ____.', 'żon', 'reniferów, choinek, sauny, bali drewna, teściowych, kamieni, skrzynek piwa, rowerów', 'żony, kobiet'),
  lie('Na Księżycu grano w ____.', 'golfa', 'karty, tenisa, bierki, piłkę, szachy, berka, bule, kręgle'),
  lie('W 1965 roku astronauta John Young przemycił na statek kosmiczny ____.', 'kanapkę', 'psa, piersiówkę, karty, ogórka, harmonijkę, zdjęcie teściowej, papierosy, szczura', 'kanapkę z wołowiną'),
];
