/* =====================================================================
   Wegwijs in Limburg: VASTE TEKSTEN EN GEGEVENS
   Hier pas je routes, organisaties, telefoonnummers, tips en vragen aan.
   Let op: laat de tekens " , [ ] { } staan. Verander alleen de tekst
   tussen de aanhalingstekens. Daarna de pagina opnieuw laden.
   Andere teksten op de schermen staan in js/app.js (zoek op een zin).
   ===================================================================== */

/* ---------- Steunpunten per samenwerkingsverband (telefoon, mail, website) ---------- */
const SWV = {
  PO3101:{r:"noord",name:"Noord-Limburg",area:"Venlo, Venray, Horst aan de Maas, Peel en Maas, Beesel, Bergen, Gennep, Mook en Middelaar",tel:"06 42 09 05 35",mail:"noordlimburg@swvpo.nl",url:"https://www.swvpo.nl/ouder-en-jeugdsteunpunt/"},
  PO3102:{r:"midden",name:"Midden-Limburg",area:"Roermond, Roerdalen, Leudal, Maasgouw, Echt-Susteren",tel:"0475 256 580",hours:"maandag tot en met donderdag, 8.30 tot 14.30 uur",mail:"ojs@swvpo3102ml.nl",url:"https://pomiddenlimburg.nl/ouder-en-jeugdsteunpunt/"},
  PO3103:{r:"midden",name:"Weert en Nederweert",area:"Weert, Nederweert",tel:"06 218 19 868",hours:"maandag tot en met donderdag",mail:"OJS@swvpo3103.nl",url:"https://swvpo3103.nl/ouder-en-jeugdsteunpunt/"},
  PO3104:{r:"zuid",name:"Westelijke Mijnstreek",area:"Sittard-Geleen, Stein, Beek, deel van Beekdaelen",form:"https://www.swvpowestelijkemijnstreek.nl/formulier/15/Contactformulier-Ouder--en-Jeugdsteunpunt-",url:"https://www.swvpowestelijkemijnstreek.nl/contentMenu/-3/Informatie-voor-Ouders"},
  PO3105:{r:"zuid",name:"Maastricht en Heuvelland",area:"Maastricht, Meerssen, Valkenburg, Eijsden-Margraten, Gulpen-Wittem, Vaals",form:"https://www.swvpo-mh.nl/formulier/16/Contactformulier-Ouder--en-Jeugdsteunpunt-",url:"https://www.swvpo-mh.nl/contentMenu/-3/Informatie-voor-Ouders"},
  PO3106:{r:"zuid",name:"Parkstad",area:"Heerlen, Kerkrade, Landgraaf, Brunssum, Simpelveld, Voerendaal, deel van Beekdaelen",form:"https://www.swvpassendonderwijsheerlen.nl/formulier/17/Contactformulier-Ouder--en-Jeugdsteunpunt-",url:"https://www.swvpassendonderwijsheerlen.nl/contentMenu/-3/Informatie-voor-Ouders"}
};

/* ---------- Namen van de regio's ---------- */
const REG = {noord:"Noord-Limburg",midden:"Midden-Limburg",zuid:"Zuid-Limburg"};

/* ---------- De knoppen op het startscherm: [sleutel, titel, uitleg, kleur 1-6, plaatje] ---------- */
const CATS = [
  ["gedrag","Gedrag & emoties","Boosheid, druk gedrag, overprikkeling, angst",1,'<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V7a3 3 0 0 0-3-3z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0"/><path d="M9 10h-.5M15 10h.5M9 14H8M15 14h1"/>'],
  ["praten","Praten & communicatie","Niet praten, taal, communicatie, contact",2,'<path d="M4 12a8 7 0 1 1 3.5 5.8L4 19l1-3.5A6.7 6.7 0 0 1 4 12z"/>'],
  ["leren","Leren & school","Lezen, rekenen, concentratie, schooluitval",3,'<path d="M3 5.5C5.5 4.5 8.5 4.5 12 6.5v13c-3.5-2-6.5-2-9-1z"/><path d="M21 5.5c-2.5-1-5.5-1-9 1v13c3.5-2 6.5-2 9-1z"/>'],
  ["geenhulp","Ik krijg geen hulp","Vastlopen, doorverwezen worden, geen antwoord",4,'<path d="M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.8C20 15.4 12 20 12 20z"/><path d="M8.5 12.5l2.5-2.5 2 2 2.5-2.5"/>'],
  ["onderzoek","Onderzoeken & diagnoses","Tests, uitslagen, ADHD, autisme, dyslexie",5,'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h.01M12 11h4M9 15h.01M12 15h4"/>'],
  ["geld","Kosten & regelzaken","Wie betaalt wat? Verzekering, gemeente, vervoer",6,'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5a4 4 0 1 0 0 7"/><path d="M7 11h6M7 13.5h6"/>']
];

/* ---------- Wie is wie: elke organisatie in een route. sleutel: [naam, wat doen ze, wanneer ga je erheen] ---------- */
const ORG = {
  leerkracht:["Leerkracht","Je eerste aanspreekpunt op school. Ziet je kind elke dag in de klas en kijkt eerst wat hij of zij zelf kan doen.","Altijd als eerste stap op school."],
  ib:["Intern begeleider","Regelt extra hulp op school. Meestal schakelt de leerkracht de intern begeleider in als dat echt nodig is. Je mag er ook zelf om vragen.","Als de leerkracht en jij samen niet genoeg kunnen doen."],
  directeur:["Directeur of schoolbestuur","Is eindverantwoordelijk voor de hulp op school.","Als je met leerkracht en intern begeleider niet verder komt."],
  poh:["Praktijkondersteuner bij de huisarts","Een paar gesprekken voor je kind, vaak zonder lange wachtlijst. Niet elke huisarts heeft er een.","Als je kind somber, angstig of vaak boos is en wil praten."],
  psy:["Psycholoog","Voor meer hulp. Je hebt een verwijzing nodig. Voor kinderen betaalt de gemeente.","Als gesprekken bij de praktijkondersteuner niet genoeg zijn."],
  huisarts:["Huisarts","Kijkt naar de gezondheid van je kind en kan doorverwijzen.","Bij zorgen over gezondheid, gehoor, slaap of na een operatie of ziekte."],
  ergo:["Ergotherapeut","Helpt bij schrijven, knippen, aankleden en bij omgaan met prikkels. Zelf bellen kan. Basisverzekering: 10 uur per jaar.","Als dagelijkse dingen of drukte en geluid veel moeite kosten."],
  logo:["Logopedist","Helpt bij spreken, taal, slikken en stem.","Als praten of taal anders gaat dan je verwacht. Vaak zonder verwijzing."],
  jgz:["Jeugdgezondheidszorg van de GGD","Tot 4 jaar het consultatiebureau, daarna de jeugdarts en jeugdverpleegkundige van de GGD. Gratis. Kijkt naar groei en ontwikkeling.","Als je wilt dat iemand naar de hele ontwikkeling kijkt. Ze werken vaak samen met school."],
  wijk:["Wijkteam of gemeente","Regelt hulp thuis, zoals opvoedhulp of jeugdhulp.","Als het vooral thuis zwaar is, of je hulp naast school nodig hebt."],
  onderzoeker:["Wie het onderzoek deed","De psycholoog, orthopedagoog of arts die het verslag schreef.","Als je de uitslag niet snapt of wilt weten wat school ermee moet."],
  swv:["Samenwerkingsverband passend onderwijs","Regelt samen met de scholen in jouw regio de extra hulp. Beslist ook of je kind naar speciaal basisonderwijs of speciaal onderwijs mag.","Als de school meer hulp nodig heeft dan ze zelf kan geven."],
  ojs:["Ouder- en jeugdsteunpunt","Gratis en hoort niet bij de school. Luistert, denkt mee en kan mee naar een gesprek.","Je mag altijd bellen, ook al vroeg."],
  consulent:["Onderwijsconsulent","Gratis en landelijk. Een van de laatste stappen. Helpt als je de stappen hiervoor hebt gezet, en jij en school er samen echt niet uitkomen.","Als gesprekken met leerkracht, intern begeleider en steunpunt niet hebben geholpen."],
  klacht:["Klacht of geschil","Klachtenregeling van de school, of de landelijke geschillencommissie.","Als laatste stap, als niets anders werkt."]
};

/* ---------- Routes: welke stappen bij welke knop horen, in deze volgorde ---------- */
const ROUTES = {
  gedrag:["leerkracht","ib","jgz","huisarts","ergo","poh","psy","wijk","ojs","swv","consulent"],
  praten:["leerkracht","huisarts","logo","jgz","ib","swv","ojs","consulent"],
  leren:["leerkracht","ib","jgz","swv","ojs","consulent"],
  geenhulp:["leerkracht","ib","directeur","ojs","swv","consulent","klacht"],
  onderzoek:["onderzoeker","huisarts","psy","leerkracht","ib","ojs","swv"]
};

/* ---------- Keuzes bij "Welke hulp is al gevraagd?" ---------- */
const ASKED = [["leerkracht","Leerkracht"],["ib","Intern begeleider"],["directeur","Directeur"],["huisarts","Huisarts"],["logo","Logopedist"],["jgz","Jeugdgezondheidszorg"],["wijk","Wijkteam"],["ojs","Steunpunt"],["niemand","Nog niemand"]];

/* ---------- Keuzes bij "Sinds wanneer?" ---------- */
const SINCE = ["Minder dan 3 maanden","3 tot 12 maanden","Langer dan een jaar","Weet ik niet"];

/* ---------- Soorten in het dossier ---------- */
const TYPES = {gesprek:"Gesprek",afspraak:"Afspraak",onderzoek:"Onderzoek of gebeurtenis",document:"Document",thuis:"Thuis gezien"};
const TCLS = {gesprek:"gesprek",afspraak:"afspraak",onderzoek:"uitslag",document:"zorg",thuis:"thuis"};

/* ---------- Stand van een aanvraag ---------- */
const STL = {wacht:"Wacht op antwoord",loopt:"Loopt",klaar:"Klaar",nee:"Afgewezen"};

/* ---------- Dagcheck: delen van de dag ---------- */
const DPARTS=[["o","Ochtend","Opstaan, ontbijt, naar school"],["s","School","Hoe ging het op school?"],["a","Avond","Eten, spelen, naar bed"]];

/* ---------- Dagcheck: hoe ging het ---------- */
const MOODS=[["goed","Goed"],["gaat","Gaat wel"],["lastig","Moeilijk"]];

/* ---------- Datum waarop de informatie is nagekeken ---------- */
const CHECKED_ON="1 december 2026";

/* ---------- Tips (elke dag een andere) ---------- */
const TIPS=[
 "Je doet het goed. Dat je dit uitzoekt, laat zien hoeveel je om je kind geeft.",
 "Zeg vandaag één ding dat je kind goed deed. Een compliment doet veel.",
 "Je hoeft niet alles in één keer te regelen. Eén stap per week is genoeg.",
 "Neem ook tijd voor jezelf. Een rustige ouder geeft een kind rust.",
 "Hulp vragen is sterk. Je hoeft het niet alleen te doen.",
 "Doe vandaag iets leuks samen, zonder dat het moet. Tien minuten is al fijn.",
 "Schrijf na een gesprek meteen op wat er is afgesproken. Dan hoef je het niet te onthouden.",
 "Een moeilijke dag is geen moeilijke week. Morgen is een nieuwe dag.",
 "Vertel je kind wat er gaat gebeuren. Duidelijkheid geeft rust.",
 "Jij kent je kind het best. Jouw blik is belangrijk in elk gesprek.",
 "Je mag iemand meenemen naar een gesprek. Dat mag altijd.",
 "Kijk eens terug bij Sterke kanten. Wat gaat er al beter dan een maand geleden?",
 "Loopt je kind vast en lukt praten niet? Doe even iets anders samen: tekenen, puzzelen of naar buiten."
];

/* ---------- Voorbeelden bij "Waar is je kind sterk in?" ---------- */
/* ---------- Vrije tijd: wat vindt je kind leuk? (keuzes) ---------- */
const LEUK_SUG=["Voetbal","Zwemmen","Dansen","Turnen","Judo","Paardrijden","Fietsen","Scouting","Muziek maken","Zingen","Toneel","Tekenen","Knutselen","Bouwen","Koken","Lezen","Dieren","Buiten spelen","Natuur","Spelletjes"];
const STRONG_SUG=["Behulpzaam","Grappig","Creatief","Doorzetter","Lief voor dieren","Goed in bouwen","Sportief","Muzikaal","Eerlijk","Nieuwsgierig","Zorgzaam","Goed in tekenen"];

/* ---------- Trainingen voor je kind ---------- */
const TRAIN=[
  ["Rots en Water","weerbaarheid",["gedrag"],"Een training met spel en bewegen. Kinderen leren stevig te staan, als een rots. En ze leren mee te bewegen en te praten, als water.","Kinderen die snel boos worden, gepest worden, of zich klein maken.","Je kind leert grenzen aangeven, rustig blijven en voor zichzelf opkomen."],
  ["Assertiever worden","weerbaarheid",["gedrag","praten"],"Een training om te leren zeggen wat je wilt en wat je niet wilt, op een rustige manier.","Kinderen die stil zijn, snel ja zeggen, of niet durven te vragen.","Je kind oefent met zinnen als: stop, dat wil ik niet. Of: mag ik iets vragen?"],
  ["Sociale vaardigheden","samen",["gedrag","praten"],"In een klein groepje oefenen hoe je met anderen omgaat: samen spelen, beurten nemen, een ruzie oplossen.","Kinderen die moeilijk vriendjes maken of vaak botsen.","Je kind oefent in kleine stappen. Ouders krijgen vaak tips voor thuis."],
  ["Faalangst","gevoel",["leren","gedrag"],"Een training voor kinderen die heel bang zijn om fouten te maken.","Kinderen die dichtklappen bij toetsen of opdrachten niet durven te beginnen.","Je kind leert anders naar fouten kijken en zich te ontspannen."],
  ["Omgaan met boosheid","gevoel",["gedrag"],"Leren merken dat je boos wordt, en wat je dan kunt doen.","Kinderen die vaak ontploffen, thuis of op school.","Je kind leert signalen herkennen en een plan maken voor als het misgaat."],
  ["Omgaan met angst of somberheid","gevoel",["gedrag"],"Een training voor kinderen die veel piekeren, bang of verdrietig zijn.","Kinderen die buikpijn hebben voor school of veel zorgen hebben.","Je kind leert gedachten en gevoelens te herkennen en kleine stappen te zetten."]
];

/* ---------- Leeftijden ---------- */
const AGES=[["0-4","Jonger dan 4"],["4-8","4 tot 8 jaar"],["8-12","8 tot 12 jaar"],["12+","12 jaar of ouder"]];

/* ---------- Hoogbegaafdheid ---------- */
const HB=[
  // regio, naam, plaats, wat, status: ok = eigen website gecontroleerd, tip = nog niet nagekeken
  ["zuid","Senzai","Zuid-Limburg","Testen, groepstrainingen, begeleiding van kinderen en ouders, ook voor hoogsensitieve kinderen. Werkt ook met scholen.","tip"],
  ["zuid","La Luna","Maastricht","Verrijkingsklassen, coaching, ouderbegeleiding en trainingen voor scholen.","tip"],
  ["zuid","Annika Bessems","Cadier en Keer","Begeleiding van hoogbegaafde kinderen, gezinshulp en coaching.","tip"],
  ["zuid","Basisschool De Driesprong","Geleen","Genoemd als school met voltijds onderwijs voor hoogbegaafde kinderen. De school staat in de officiële scholenlijst; het aanbod zelf is nog niet nagekeken.","tip"],
  ["midden","Expertisecentrum HB|https://expertisecentrum-hb.nl","Herten (Roermond)","Werkt met jonge kinderen met een ontwikkelingsvoorsprong en met kinderen op de basisschool. Ook vroeg signaleren bij kleuters.","ok"],
  ["midden","2-act.nu|https://www.2-act.nu","Venlo, voor Noord- en Midden-Limburg","Begeleiding, groepen, onderzoek, en begeleiding van ouders en leerkrachten. Werkt voor jeugdhulp samen met gemeenten.","ok"],
  ["midden","Begaafd Inzicht","Midden- en Noord-Limburg","Ondersteuning bij hoogbegaafdheid en ontwikkelingsvoorsprong.","tip"],
  ["noord","Psychologenpraktijk10|https://www.psychologenpraktijk10.nl","Maasbree","Psychologenpraktijk met hoogbegaafdheid als specialisme: onderzoek en behandeling, bijvoorbeeld bij angst. Volgens de website enkele maanden wachttijd.","ok"],
  ["noord","Wil'skracht Expertisecentrum Hoogbegaafdheid","Maasbree","Onderzoek, behandeling en begeleiding bij (uitzonderlijke) hoogbegaafdheid.","tip"],
  ["noord","Hoogbegaafdenonderwijs Venray","Venray","Voltijds onderwijs voor hoogbegaafde kinderen, voor de regio. Website gevonden maar nog niet gelezen.","tip"],
  ["noord","Eigenwijzer coaching en training","Venray","Begeleiding van meer- en hoogbegaafde kinderen in Noord-Limburg. Website gevonden maar nog niet gelezen.","tip"]
];

/* ---------- Onderwerpen ---------- */
const TOPICS=[
  ["ADHD","Aandachtstekortstoornis met hyperactiviteit","Een kind kan de aandacht moeilijk ergens bij houden. Het beweegt veel en doet dingen snel, zonder na te denken.",
   "Snel afgeleid, niet stil kunnen zitten, door anderen heen praten, spullen kwijt, veel ruzie of boosheid.",
   ["Hoe gaat het met de aandacht en het stilzitten in de klas?","Wat helpt al in de klas, bijvoorbeeld een vaste plek of korte opdrachten?","Is het zinvol om dit verder te laten onderzoeken?"],
   "Denk je aan onderzoek? Bespreek het eerst met de leerkracht. Samen kijk je wat de volgende stap is.",["train","zorg"],
   {thuis:["Vaste tijden voor opstaan, eten en naar bed.","Eén korte opdracht tegelijk. Kijk je kind aan.","Een lijstje met plaatjes voor de ochtend of voor huiswerk.","Minder afleiding: telefoon weg, tafel leeg.","Even bewegen tussendoor helpt.","Zeg vaker wat goed gaat dan wat fout gaat."],
    bron:"Nederlands Jeugdinstituut (tips voor ouders)",
    lees:[["Thuisarts: ADHD bij kinderen","https://www.thuisarts.nl/adhd-bij-kinderen"],["Nederlands Jeugdinstituut: ADHD","https://www.nji.nl/adhd"],["Balans, vereniging voor ouders","https://balansdigitaal.nl"]]}],
  ["ADD","Aandachtstekort zonder hyperactiviteit","Lijkt op ADHD, maar zonder het drukke gedrag. Het kind is vooral dromerig en snel afgeleid.",
   "Wegdromen, opdrachten niet afmaken, traag op gang komen, stil en makkelijk over het hoofd gezien.",
   ["Ziet u dat mijn kind vaak wegdroomt of niet klaar komt?","Hoe kunnen we zorgen dat het niet ongemerkt achterraakt?","Is het zinvol om dit verder te laten onderzoeken?"],
   "Denk je aan onderzoek? Bespreek het eerst met de leerkracht. Samen kijk je wat de volgende stap is. ADD is een vorm van ADHD. Bij ADHD vind je tips voor thuis.",["zorg"]],
  ["Autisme","Autismespectrumstoornis","Een kind neemt de wereld anders waar. Contact met anderen, veranderingen en drukte kunnen moeilijk zijn.",
   "Moeite met veranderingen, snel overprikkeld, letterlijk opvatten, moeite met samen spelen, heel sterke interesses.",
   ["Hoe gaat het met samen spelen en met veranderingen?","Kan mijn kind een rustige plek of een dagschema krijgen?","Is het zinvol om dit verder te laten onderzoeken?"],
   "Denk je aan onderzoek? Bespreek het eerst met de leerkracht. Samen kijk je wat de volgende stap is. Heeft je kind veel last van prikkels, zoals geluid of drukte? Een ergotherapeut kan helpen. Die kun je zelf bellen.",["zorg","train"],
   {thuis:["Let op wat lastig is. Is je kind ineens bang of boos? Dan zit er vaak iets dwars.","Vertel op tijd wat er gaat veranderen, en wanneer.","Ook kleine veranderingen kunnen voor je kind groot zijn.","Een dagschema met plaatjes of een timer helpt.","Oordopjes of een koptelefoon helpen bij harde geluiden.","Bewegen helpt tegen spanning.","Vertel familie en school wat lastig is. Dan kunnen zij ook helpen."],
    bron:"Thuisarts (Mijn kind heeft autisme)",
    lees:[["Thuisarts: Mijn kind heeft autisme","https://www.thuisarts.nl/autisme/mijn-kind-heeft-autisme"],["Nederlands Jeugdinstituut: Autisme","https://www.nji.nl/autisme"],["Nederlandse Vereniging voor Autisme","https://www.autisme.nl"]]}],
  ["Dyslexie","Een ernstig probleem met lezen en spellen","Lezen en spellen blijven heel moeilijk, ook als het kind extra hulp krijgt. Het zegt niets over hoe slim een kind is.",
   "Heel langzaam lezen, veel fouten bij spellen, letters omdraaien, lezen niet leuk vinden.",
   ["Krijgt mijn kind al extra hulp bij lezen? Hoe vaak, en hoe lang al?","Hoe scoorde mijn kind bij de laatste drie leestoetsen?","Houdt de school een leerlingdossier bij over het lezen?","Komt mijn kind in aanmerking voor onderzoek dat de gemeente betaalt? Wanneer kunnen we dat samen aanvragen?"],
   "Bij ernstige dyslexie betaalt de gemeente het onderzoek en de behandeling, voor kinderen op de basisschool. Voorwaarde: de school laat met een leerlingdossier zien dat lezen heel ver achterblijft, ook na extra hulp. Hieronder lees je wanneer en hoe je onderzoek aanvraagt.",[],{dys:true,
    thuis:["Lees samen, of om de beurt een stukje.","Kies boeken over iets wat je kind leuk vindt.","Kies makkelijke boeken, die passen bij je kind.","Rustig lezen is beter dan snel raden.","Zeg wat al beter gaat. Vergelijk met vroeger, niet met andere kinderen.","Vraag de leerkracht welke oefeningen passen bij school."],
    bron:"Nederlands Jeugdinstituut (Als leren lezen lastig is)",
    lees:[["Nederlands Jeugdinstituut: Als leren lezen lastig is","https://www.nji.nl/kennis/ontwikkeling/kind-6-12-jaar-taal-als-leren-lezen-lastig-is"],["Balans, vereniging voor ouders","https://balansdigitaal.nl"]]}],
  ["Faalangst","Heel erg bang zijn om fouten te maken","Geen ziekte of diagnose, maar het kan een kind flink in de weg zitten.",
   "Buikpijn voor toetsen, niet durven te beginnen, alles perfect willen doen, dichtklappen.",
   ["Merkt u dat mijn kind bang is om fouten te maken?","Kan de school een faalangsttraining geven, of weet u waar dat kan?","Hoe kunnen we toetsen minder spannend maken?"],
   "Een training voor faalangst kan helpen. Soms via school, soms via het wijkteam. Helpt dat niet genoeg, praat dan met de jeugdverpleegkundige of huisarts.",["train"]],
  ["DCD","Motorische ontwikkelingsstoornis","Bewegen en het aansturen van het lichaam gaan veel moeilijker dan bij andere kinderen.",
   "Onhandig, vaak vallen of stoten, moeite met schrijven, knippen, fietsen, veters strikken of gym.",
   ["Hoe gaat schrijven en gym op school?","Kan mijn kind hulpmiddelen krijgen, zoals een laptop of meer tijd?","Kan de school meedenken over een kinderfysiotherapeut of ergotherapeut?"],
   "Een ergotherapeut helpt bij schrijven, knippen en aankleden. Een kinderfysiotherapeut helpt bij bewegen, zoals rennen, fietsen en evenwicht. Bij allebei kun je zelf bellen. Je kunt ook de jeugdarts van de GGD of de huisarts vragen om mee te kijken. Helpt de therapie na een paar maanden te weinig, of zijn er meer zorgen? Dan kan de huisarts of jeugdarts verwijzen naar een revalidatiecentrum of ziekenhuis. Daar onderzoekt een team je kind, onder leiding van een kinderrevalidatiearts. De zorgverzekering betaalt dit.",["zorg"]],
  ["TOS","Taalontwikkelingsstoornis","Een kind heeft veel moeite met praten en taal, terwijl het goed hoort en verder normaal ontwikkelt.",
   "Laat of weinig praten, korte zinnen, moeite met woorden vinden, anderen niet goed begrijpen, gefrustreerd raken.",
   ["Begrijpt mijn kind de uitleg in de klas?","Kan er een logopedist meekijken?","Wat doet de school als het praten achterblijft?"],
   "Een logopedist is vaak de eerste stap. Onderzoek naar een taalontwikkelingsstoornis gebeurt bij een audiologisch centrum, met een verwijzing van de huisarts of jeugdarts. Daarna kan school extra begeleiding krijgen.",["zorg"]],
  ["Trauma","Na een heftige gebeurtenis","Soms maakt een kind iets mee dat te groot is om te verwerken. Bijvoorbeeld een ongeluk, in het ziekenhuis liggen of iemand die overlijdt. Of een scheiding met veel ruzie, geweld, of vluchten uit een ander land. Het kind kan daarna anders worden.",
   "Slecht slapen of nachtmerries. Snel schrikken of bang zijn. Boos, of juist heel stil. Weer in bed plassen. Niet meer naar school willen.",
   ["Ziet u verandering bij mijn kind sinds die gebeurtenis?","Kan mijn kind op school bij iemand terecht als het even niet gaat?","Wie houdt contact met ons, zodat we elkaar op de hoogte houden?"],
   "Praat met de huisarts, de jeugdverpleegkundige of het wijkteam. Zij kunnen doorverwijzen naar een psycholoog die gespecialiseerd is in trauma bij kinderen. Voor kinderen betaalt de gemeente. Ging het om een misdrijf of een verkeersongeluk? Slachtofferhulp Nederland helpt gratis, ook kinderen en ouders: 0900 0101.",["zorg"],
   {step1:"Eerst rust en veiligheid, dan praten","step1t":"Je kind heeft vooral rust, voorspelbaarheid en een veilige volwassene nodig. Vertel de leerkracht of intern begeleider wat er is gebeurd, zodat school rekening kan houden met je kind. Je hoeft niet alles te vertellen.",
    urgent:true}]
];

/* ---------- Contactgegevens van organisaties ---------- */
const CONTACT={
  ggdzl:{tel:"088 880 50 00",telNote:"algemeen nummer",web:"https://www.ggdzl.nl/contact"},
  ggdln:{web:"https://www.ggdlimburgnoord.nl"},
  mee:{tel:"088 010 22 22",mail:"servicepunt@meezuidlimburg.nl",web:"https://www.meezuidlimburg.nl"},
  oo:{tel:"088 605 01 01",mail:"vraag@oudersenonderwijs.nl",web:"https://oudersenonderwijs.nl/contact/"},
  oc:{tel:"070 312 28 87",hours:"maandag tot en met vrijdag, 9.30 tot 11.30 en 14.00 tot 15.30 uur",web:"https://www.onderwijsconsulenten.nl/contact/"},
  vt:{tel:"0800 2000",hours:"gratis, dag en nacht, ook anoniem. Chatten kan via de website",web:"https://www.veiligthuis.nl/contact"},
  js:{tel:"088 555 10 00",web:"https://www.jeugdstem.nl/"},
  rvdk:{web:"https://www.kinderbescherming.nl/contact-en-adressen"},
  jl:{web:"https://www.juridischloket.nl/"},
  csg:{tel:"0800 0188",hours:"gratis en anoniem, dag en nacht. Chatten kan via de website",web:"https://centrumseksueelgeweld.nl"},
  blk:{web:"https://www.limburg.nl/onderwerpen/gezondheid/beweging-limburg/"},
  lg:{web:"https://www.leergeld.nl"},
  vp:{web:"https://www.villapinedo.nl"},
  kies:{web:"https://www.kiesvoorhetkind.nl"},
  ops:{web:"https://www.rijksoverheid.nl/onderwerpen/scheiden/vraag-en-antwoord/ouderschapsplan"},
  jfsc:{tel:"06 50 90 45 04",telNote:"ook WhatsApp",hours:"dinsdagochtend, woensdagmiddag en donderdagochtend",mail:"limburg@jeugdfondssportencultuur.nl",web:"https://www.jeugdfondssportencultuur.nl/limburg"},
  kec:{web:"https://www.kieseenclub.nl"},
  us:{web:"https://www.unieksporten.nl"},
  scout:{web:"https://www.scouting.nl"},
  kt:{tel:"0800 0432",hours:"voor kinderen, gratis, elke dag van 11.00 tot 21.00 uur. Ook chatten",web:"https://www.kindertelefoon.nl/"}
};

/* ---------- Gesprek voorbereiden: vragen per persoon ---------- */
const GQ = {
  leerkracht:["Hoe gaat het in de klas en in de pauze?","Wat ziet u dat ik thuis niet zie?","Wat kunnen we de komende weken allebei doen?","Wanneer praten we weer?"],
  ib:["Wat ziet u in de klas?","Welke extra hulp kan de school geven?","Wie doet wat, en vanaf wanneer?","Is een onderzoek nodig? Wie regelt dat?","Mag ik iemand van het steunpunt meenemen?"],
  directeur:["Wat kan de school nog doen?","Kan het samenwerkingsverband meekijken?","Wat als de school het niet zelf kan bieden?","Krijg ik de afspraken op papier?"],
  huisarts:["Kan het iets lichamelijks zijn, zoals gehoor?","Heeft u een praktijkondersteuner voor kinderen?","Moet mijn kind naar een logopedist of andere specialist?","Wat kan ik thuis bijhouden?","Mag ik uw advies delen met school?"]
};

/* ---------- Namen bij Gesprek voorbereiden ---------- */
const WHO = {leerkracht:"Leerkracht",ib:"Intern begeleider",directeur:"Directeur",huisarts:"Huisarts"};

/* ---------- Brief: aan wie, en de aanhef ---------- */
const TO = {school:["De leerkracht en intern begeleider","Beste juf of meester en intern begeleider,"],directeur:["De directeur","Beste directeur,"],swv:["Het samenwerkingsverband","Beste medewerker van het samenwerkingsverband,"]};
