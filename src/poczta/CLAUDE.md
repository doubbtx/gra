# Poczta wojskowa

Jedna wspólna taśma z paczkami z domu. Kto pierwszy kliknie, ten ma. W środku jest kiełbasa, butelka i gotówka, ale też bomba, gęś i rachunek. Dwie minuty. Połączenie dwóch pomysłów: Poczty, która podobała się autorowi, i taśmy do łapania dobrych rzeczy z Pummel Party.

- **Pokusa jest na taśmie:** pierwsza połowa to paczki zamknięte i +2 za wzięcie w ciemno, a za prześwietlarką widać wszystko, tylko że dobre są już rozebrane. `RULES.scan` mówi, gdzie stoi.
- **Nie trzeba zgadywać.** Większość paczek ma coś na wierzchu: lont to dynamit, trzonek to granat, budzik to bomba zegarowa. Każda udaje coś dobrego (`LOOKS`). Im dalej w partii, tym więcej zupełnie gładkich (`plain`).
- **Jeden klika pierwszy.** Łapa leci 9 ticków, a kto się spóźni, dostaje wiekiem po palcach i traci 44. Kto pierwszy, rozstrzyga serwer.
- **Serduszko „od mamy”:** prawy przycisk przed prześwietlarką. Kto się na nie nabierze i weźmie bombę, oddaje 6 punktów temu, kto przykleił. Nie widać kto, dopóki nie wybuchnie.
- **Seria:** od czterech dobrych z rzędu razy 2, od dziesięciu razy 3. Gaśnie po 6 sekundach albo na paskudztwie.
- **Ostatnia dostawa:** na 20 sekund przed końcem taśma staje, rusza w drugą stronę i wszystko liczy się podwójnie.
- Długa ręka to osobny model (`armModel`), bo rozciągnięte ramię generała robi się grube.
- Od siedmiu i od dwunastu osób paczki jadą w czterech i pięciu rzędach.

## Pomiar

`npm run sim:poczta -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 53%, w 4 osoby 55%, w 16 osób 48%. Na partię jedzie około 450 paczek. Rękawice sapera (bomba nie kasuje serii) podnoszą wygrane z 13% do 23%. Głupie strategie: `masher` łapie wszystko i `idle` są ostatnie, `patient` bierze tylko prześwietlone i wygrywa 1%, `blind` bierze tylko w ciemno (13%), a `honest` nigdy nie przykleja serduszek (17%, więc serduszka to żart, a nie konieczność).
