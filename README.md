# Backend SilvaBlitz

Echipa Blitz · ZebraHack 4.0, 2026 · Tema A — Avize suspecte

Analizăm avizele de transport al lemnului pentru a găsi coduri repetate, volume neobișnuit de mari, activitate nocturnă și avize emise la intervale scurte pentru același vehicul. Am ales module JavaScript ca să putem rula analiza direct în browser, fără un server dedicat. Folosim Node.js și npm pentru testele locale.

## Structura proiectului

```text
.
├── docs/backend-contract.md
├── js/backend/
│   ├── duplicates.js
│   ├── volume.js
│   ├── frequency.js
│   ├── night.js
│   ├── engine.js
│   └── risk.js
├── tests/backend/
│   ├── duplicates.test.js
│   ├── engine.test.js
│   ├── frequency.test.js
│   ├── module.test.js
│   ├── night.test.js
│   ├── risk.test.js
│   └── volume.test.js
└── package.json
```

## Algoritmi implementați

Am implementat patru reguli independente de ML. Acestea păstrează avizele și configurația intacte. Fiecare regulă ignoră înregistrările cărora le lipsesc datele valide necesare și întoarce o listă de anomalii cu explicații și valori justificative (`evidence`). [Contractul intern](docs/backend-contract.md) conține exemple fictive. Urmează să stabilim corespondența cu datele din API.

### Coduri de aviz repetate

În `detecteazaDuplicate(avize)` grupăm avizele din toate zilele selectate într-un `Map`. Cheia este codul exact (`permitId`), iar valoarea este lista înregistrărilor cu acel cod. Astfel evităm să comparăm fiecare aviz cu toate celelalte.

Pentru fiecare cod cu cel puțin două apariții folosim două colecții `Set` ca să numărăm vehiculele și operatorii distincți. Ignorăm identificatorii lipsă sau invalizi la numărare. Generăm câte o anomalie `DUPLICATE` pentru fiecare înregistrare, inclusiv prima, cu numărul de apariții și cele două totaluri. Semnalăm codul chiar dacă vehiculul și operatorul sunt aceiași. Diferențele de scriere ale codului pot ascunde duplicate.

Pentru n avize, timpul mediu este O(n), iar memoria auxiliară este O(n).

### Volume neobișnuit de mari

În `detecteazaVolume(avize, configuratie)` grupăm avizele într-un `Map` după `transportType`, astfel încât fiecare tip de transport să aibă propriul prag. Acceptăm volume finite, inclusiv zero, și excludem valorile negative. Analizăm categoriile cu cel puțin `esantionMinim` avize valide (implicit 20, valoare provizorie).

Copiem volumele fiecărei categorii într-o listă și le sortăm crescător. Quartila inferioară (Q1) și cea superioară (Q3) delimitează jumătatea centrală a valorilor. Le calculăm la 25% și 75% din distanța dintre primul și ultimul indice. Dacă poziția cade între doi indici, folosim interpolarea liniară. De exemplu, la poziția 2,25 pornim de la volumul de la indicele 2 și adăugăm un sfert din diferența până la următorul volum.

```text
IQR = Q3 − Q1
prag = Q3 + multiplicatorIQR × IQR
```

IQR măsoară cât de răspândite sunt valorile din mijlocul listei. Am ales această metodă pentru ca valorile extreme să influențeze mai puțin pragul. Folosim implicit un multiplicator de 1,5. Generăm o anomalie `VOLUME` doar dacă volumul depășește strict pragul.

Când IQR este zero, omitem categoria pentru a evita alertele la creșteri mici. Putem rata astfel și valori extreme. Pragul depinde de avizele selectate și de vehiculele din categorie. O depășire merită verificată, dar nu stabilește o limită legală sau fizică și nu dovedește o încălcare.

Sortarea determină timpul total de O(n log n). Memoria auxiliară este O(n).

### Avize emise la intervale scurte

În `detecteazaFrecventa(avize, configuratie)` grupăm avizele după vehicul și le sortăm cronologic. Implicit, semnalăm cel puțin 3 coduri distincte în cel mult 10 minute. Putem schimba ambele praguri prin `minimAvize` și `intervalMinute`.

Deplasăm capetele ferestrei cu doi indici. Adăugăm fiecare aviz nou și eliminăm avizele prea vechi. Un `Map` ține evidența aparițiilor fiecărui cod. Când atingem pragul, generăm câte o anomalie `FREQUENCY` pentru toate înregistrările din fereastră încă nesemnalate, inclusiv duplicatele. Reținem unde am rămas ca să nu reparcurgem porțiunile comune. Sortarea determină timpul total de O(n log n), iar memoria auxiliară este O(n).

### Activitate nocturnă

În `detecteazaActivitateNocturna(avize, configuratie)` folosim ora României. Includem avizele de la 22:00 până la 06:00, fără ora 06:00. Cele emise după miezul nopții, înainte de 06:00, aparțin serii precedente.

Grupăm avizele într-un `Map` după vehicul și data serii. Un `Set` numără codurile distincte din fiecare grup. De la 3 coduri în sus, fiecare înregistrare din grup primește o singură anomalie `NIGHT`. Putem schimba `oraInceput`, `oraSfarsit` și `minimAvize`. Fără sortare, timpul mediu și memoria auxiliară sunt O(n).

### Motorul de analiză (II.7)

`analizeazaAvize(avize, configuratie = {})` aplică cele patru reguli tuturor zilelor selectate împreună. Returnează lista anomaliilor, avizele suspecte în ordinea inițială și statisticile pe tip de anomalie. Gruparea după `recordId` păstrează separat înregistrările cu același cod de aviz. [Contractul motorului](docs/backend-contract.md#motorul-de-analiză) descrie configurația și rezultatul.

### Scorul de risc (II.8)

`calculeazaRisc(avizeSuspecte)` ordonează avizele după prioritatea verificării, de la scorul cel mai mare la cel mai mic. Ponderile sunt provizorii și configurabile. Fiecare tip contribuie o singură dată pe înregistrare, cu 40 de puncte pentru `DUPLICATE`, 35 pentru `FREQUENCY`, 30 pentru `VOLUME` și 15 pentru `NIGHT`.

Scorul este limitat la 100 și nu reprezintă o probabilitate de fraudă. [Contractul scorului](docs/backend-contract.md#scorul-de-risc) descrie nivelurile și contribuțiile pe tip.

## Testare

Din rădăcina proiectului rulăm `npm test`. Testele acoperă importurile, motorul de analiză, scorul de risc și cele patru reguli, inclusiv ferestrele suprapuse, limitele de timp și trecerea peste miezul nopții.

După refactorizare, pentru 25.000 și 100.000 de avize, am măsurat 7,45 ms și 31,37 ms la duplicate, respectiv 3,74 ms și 22,87 ms la volume. Timpii sunt medianele a 30 de rulări locale după 6 rulări de încălzire, fără generarea datelor. Am alternat ordinea celor două versiuni la fiecare comparație.

Am folosit date sintetice cu două înregistrări pe cod pentru duplicate, respectiv cinci categorii și câte un volum extrem la fiecare 101 avize pentru volume. Nu am măsurat performanța pe date reale.

## Ce urmează

- **I.6** — Explorarea API-ului.
- **II.9–II.10** — Istoricul, statisticile și testarea backendului.
- **III** — Integrarea datelor, a modelului ML și a interfeței, explicarea separată a contribuțiilor la scorul hibrid, optimizare și teste finale.
- **IV** — Reunirea ramurilor, publicarea pe GitHub Pages, documentația tehnică, pregătirea întrebărilor juriului și demonstrația finală.

Licență [MIT](LICENSE) · Copyright (c) 2026 Andrei Vintila

## Predare și publicare la ZebraHack 4.0

Pentru hackathonul de Tehnologii Web 2026 al Facultății de Automatică și Calculatoare, POLITEHNICA București, urmăm [regulamentul competiției](https://zebrahack.iqnox.tech/#rules). Dezvoltăm proiectul în timpul evenimentului, în HTML, CSS și JavaScript care rulează direct în browser.

GitHub Pages publică rădăcina ramurii `main` sub calea proiectului. Păstrăm `index.html` în rădăcină și folosim căi relative pentru pagini și resurse, de exemplu `./styles/main.css`. Toate fișierele publicate sunt accesibile public.

Termenele din 12 decembrie 2026 sunt în ora Bucureștiului.

- **14:00** — Trimitem prin push cel puțin un commit cu munca echipei pe `main` în depozitul privat atribuit echipei.
- **16:30** — Predăm codul pe `main` și prezentarea. Putem folosi [șablonul organizatorilor](https://docs.google.com/presentation/d/1_JyaQUhv9oeySpEV9UPM7QELQRSa0VLMQxFsiGzIDGs). Pentru a păstra prezentarea în afara site-ului public, punem linkul Google Slides într-un issue din depozitul privat sau fișierul PowerPoint pe o ramură separată. Verificăm accesul organizatorilor.
- **Tot până la 16:30** — În [Manage your team](https://zebrahack.iqnox.tech/team/) deschidem **Project submission**, alegem tema și verificăm paginile, navigarea și funcțiile principale prin **Open published website**. Confirmăm lista de verificare, alegem modul de evaluare și salvăm. Prezentarea live este obligatorie pentru clasamentul hackathonului. Evaluarea pe GitHub oferă feedback în depozit și 20 de puncte la curs.
