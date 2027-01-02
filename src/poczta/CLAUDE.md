# Poczta wojskowa

Jedna wspólna taśma z paczkami z domu. Kto pierwszy kliknie, ten ma. W środku jest kiełbasa, butelka i gotówka, ale też bomba, gęś i rachunek. 75 sekund. Połączenie dwóch pomysłów: Poczty, która podobała się autorowi, i taśmy do łapania dobrych rzeczy z Pummel Party.

- **Pokusa jest na taśmie:** pierwsza połowa to paczki zamknięte i +2 za wzięcie w ciemno, a za prześwietlarką widać wszystko, tylko że dobre są już rozebrane. `RULES.scan` mówi, gdzie stoi.
- **Nie trzeba zgadywać.** Większość paczek ma coś na wierzchu: lont to dynamit, trzonek to granat, budzik to bomba zegarowa. Każda udaje coś dobrego (`LOOKS`). Im dalej w partii, tym więcej zupełnie gładkich (`plain`).
- **Jeden klika pierwszy.** Łapa leci 9 ticków, a kto się spóźni, dostaje wiekiem po palcach i traci 44. Kto pierwszy, rozstrzyga serwer.
- **Serduszko „od mamy”:** prawy przycisk przed prześwietlarką. Kto się na nie nabierze i weźmie bombę, oddaje 10 punktów temu, kto przykleił. Nie widać kto, dopóki nie wybuchnie.
- **Seria:** od czterech dobrych z rzędu razy 2, od dziesięciu razy 3. Gaśnie po 6 sekundach albo na paskudztwie.
- **Trzy zmiany po 25 sekund**, każda z dzwonkiem: spokojna, szybka i powrotna. W ostatniej taśma staje, rusza w drugą stronę i wszystko liczy się podwójnie. Prędkości są w `belt.paces`, na koniec 2,4 raza szybciej niż na początku. Autor: „trochę za długo trwa i może potem szybciej leci taśma”.
- **Paskudztwo boli:** bomba −10 i dziesiąta część punktów (`blast`), rachunek −6, gęś −4. Autor: „większe straty”.
- Długa ręka to osobny model (`armModel`), bo rozciągnięte ramię generała robi się grube.
- Od siedmiu i od dwunastu osób paczki jadą w czterech i pięciu rzędach.

## Pomiar

`npm run sim:poczta -- --games 200 --first hard`

2 stycznia, 8 osób, po równo 13%: lepszy wygrywa 73–80%, w 4 osoby 80%, w 16 osób 88%. Na partię jedzie około 330 paczek, a prowadzący przed ostatnią zmianą przegrywa co trzecią partię, w której gra ktoś wyraźnie lepszy, i co drugą, gdy wszyscy są równi. Rękawice sapera (bomba nie kasuje serii) podnoszą wygrane z 13% do 25%. Głupie strategie: `masher` łapie wszystko i kończy na minusie, `idle` jest ostatnie, `patient` bierze tylko prześwietlone (7–18%), `blind` tylko w ciemno (7–18%), a `honest` nigdy nie przykleja serduszek (12%).
