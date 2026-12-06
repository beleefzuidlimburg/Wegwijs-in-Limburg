# Wegwijs in Limburg

Een app voor ouders van kinderen die extra ondersteuning nodig hebben op de basisschool, in het speciaal basisonderwijs of in het speciaal onderwijs in Limburg.

De app helpt ouders de weg te vinden: wie vraag ik wat, welke stappen zijn er, en waar vind ik hulp. De app stelt geen diagnose en geeft geen medisch advies.

## Hoe werkt de app?

- **Geen AI, geen server.** Alle adviezen, routes, vragen en brieven zijn vaste teksten in de app. De app laat de tekst zien die past bij wat de ouder kiest.
- **Gegevens blijven op de telefoon.** Er is geen account. Wat een ouder invult, gaat nergens naartoe. Met een pincode wordt alles op de telefoon versleuteld.
- **Werkt ook zonder internet**, nadat de app één keer geopend is.
- **Installeren op de telefoon:** open de website en kies "Zet op beginscherm" (iPhone: deelknop, dan "Zet op beginscherm". Android: menu met drie puntjes, dan "App installeren").

## Helemaal los en zelfstandig

Alles wat de app nodig heeft, staat in deze map: de teksten, de scholenlijst, de lettertypes en de plaatjes. De app gebruikt geen andere websites of diensten om te werken. Je hebt dus geen Claude, geen AI, geen server en geen database nodig. Alleen GitHub Pages om de bestanden gratis online te zetten.

De app staat online op: **https://beleefzuidlimburg.github.io/Wegwijs-in-Limburg/**

## De app online zetten met GitHub Pages (gratis)

1. Ga op GitHub naar deze repository.
2. Klik op **Settings** en daarna links op **Pages**.
3. Bij **Source** kies je **Deploy from a branch**.
4. Kies bij **Branch** voor **main** en de map **/ (root)**. Klik op **Save**.
5. Wacht een paar minuten. Bovenaan staat dan het adres, bijvoorbeeld `https://beleefzuidlimburg.github.io/Wegwijs-in-Limburg/`.

Gratis GitHub Pages werkt alleen als de repository **Public** is. Dat kan veilig: in de code staan geen gegevens van ouders of kinderen, en geen wachtwoorden.

De app moet via **https** draaien (GitHub Pages doet dat vanzelf). Anders werkt de pincode-versleuteling niet.

## Teksten aanpassen

Je kunt dit gewoon op de GitHub-website doen: open een bestand, klik op het potloodje, pas aan en klik op **Commit changes**.

| Wat wil je aanpassen? | Bestand |
| --- | --- |
| Routes, organisaties, telefoonnummers van steunpunten, tips, vragen voor een gesprek, aanhef van de brief, trainingen | `js/teksten.js` |
| Alle andere teksten op de schermen (bijvoorbeeld Mijn rechten, Onderzoeken uitgelegd, de brief zelf) | `js/app.js`: zoek met Ctrl+F op een stukje van de zin |
| De lijst met scholen | `js/scholen.js` |
| Kleuren en lettertypes | `css/app.css` |
| Het icoon | de map `icons` |

Let goed op bij het aanpassen:

- Verander alleen de tekst **tussen de aanhalingstekens** `"..."`.
- Laat de tekens `"` `,` `[` `]` `{` `}` staan. Eén vergeten teken en de app start niet meer.
- Gebruik je een aanhalingsteken in je tekst? Gebruik dan liever `'` of `“ ”`.

**Na elke aanpassing:** open `sw.js` en verhoog het nummer bij `VERSIE` (bijvoorbeeld van `wegwijs-v1` naar `wegwijs-v2`). Anders blijven telefoons die de app al hebben de oude versie zien.

Test daarna de website op je telefoon. Doet de app het niet meer? Ga in GitHub naar **History** van het bestand en zet de vorige versie terug.

## Online houden

Je hoeft niets te doen om de app online te houden. GitHub Pages blijft gratis werken zolang deze repository bestaat en **Public** blijft. Elke aanpassing die je op de website van GitHub opslaat (Commit changes) staat na een paar minuten vanzelf online.

Elk jaar even nakijken: de bedragen en regels bij Kosten & regelzaken, en de telefoonnummers en websites van de steunpunten.

## Nog te doen voordat ouders de app gebruiken

- Teksten met het label "Nog niet nagekeken door een deskundige" laten nakijken.
- Telefoonnummers en websites van de steunpunten nog een keer controleren.

## Bronnen

- Scholen: DUO open data (alle schoolvestigingen basisonderwijs, speciaal basisonderwijs en speciaal onderwijs in Limburg).
- Steunpunten: websites van de samenwerkingsverbanden passend onderwijs.
- Lettertypes: Atkinson Hyperlegible en Lexend (SIL Open Font License), meegeleverd in de map `fonts`.
- Icoon: eigen tekening van Wegwijs in Limburg.

## Copyright

© 2026 T B. Alle rechten voorbehouden.

De code en teksten van deze app mogen niet zonder toestemming worden overgenomen, aangepast of verspreid. De lettertypes vallen onder hun eigen vrije licentie (SIL Open Font License).
