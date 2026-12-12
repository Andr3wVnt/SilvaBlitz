# Backend SilvaBlitz

Echipa Blitz · ZebraHack 4.0, 2026 · Tema A — Avize suspecte

Analizăm avizele de transport al lemnului pentru a găsi coduri repetate, volume neobișnuit de mari, activitate nocturnă și avize emise la intervale scurte pentru același vehicul. Am ales module JavaScript ca să putem rula analiza direct în browser, fără un server dedicat. Folosim Node.js și npm pentru testele locale.

## Structura proiectului

```text
.
├── benchmarks/backend.js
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
│   ├── integration.test.js
│   ├── module.test.js
│   ├── night.test.js
│   ├── risk.test.js
│   └── volume.test.js
└── package.json
```

## Module Backend

În estimările de timp, n este numărul de avize primite de fiecare modul.

### `duplicates.js`

- Semnalează toate aparițiile unui cod repetat, inclusiv în zile diferite.
- Grupează avizele după `permitId` într-un `Map` și numără vehiculele și operatorii distincți cu două colecții `Set`.
- Timp mediu O(n).

### `volume.js`

- Caută volume neobișnuit de mari pentru fiecare tip de transport.
- Grupează avizele într-un `Map` și sortează separat volumele fiecărui grup.
- Implicit, semnalează volumele peste Q3 + 1,5 × IQR. Omite grupurile cu mai puțin de 20 de avize valide sau cu IQR zero.
- Timp O(n log n).

### `frequency.js`

- Semnalează implicit cel puțin 3 coduri distincte în 10 minute pentru același vehicul.
- Grupează avizele după vehicul într-un `Map` și le sortează cronologic.
- Deplasează o fereastră de timp și ține evidența aparițiilor fiecărui cod într-un al doilea `Map`.
- Timp O(n log n).

### `night.js`

- Semnalează implicit vehiculele cu cel puțin 3 coduri distincte între 22:00 și 06:00, ora României.
- Grupează avizele după vehicul și noapte într-un `Map`. Avizele de după miezul nopții, până la 06:00 exclusiv, aparțin serii precedente.
- Numără codurile distincte din fiecare grup cu un `Set`.
- Timp mediu O(n).

### `engine.js`

- Aplică cele patru reguli tuturor zilelor selectate împreună.
- Grupează anomaliile după `recordId` într-un `Map` și le numără pe tipuri.
- Returnează anomaliile, avizele suspecte în ordinea inițială și statisticile.
- Timp O(n log n), inclusiv sortările din detectoare.

### `risk.js`

- Calculează scorul fiecărui aviz suspect și stabilește nivelul de risc.
- Folosește un `Set` ca să adune ponderea fiecărui tip de anomalie o singură dată. Limitează scorul la 100.
- Sortează o listă nouă descrescător după scor. La egalitate păstrează ordinea inițială.
- Timp O(n log n) pentru avizele suspecte.

## Teste și performanță

Am rulat `npm test` din rădăcina proiectului. **53/53 de teste au trecut**, inclusiv testul de integrare.

Am măsurat analiza și sortarea după risc pe date sintetice cu `node benchmarks/backend.js`. Mediana a trei rulări în Node.js 18.19.1, fără generarea datelor, a fost de **156 ms** pentru 25.000 de avize, **527 ms** pentru 100.000 și **3,62 s** pentru 570.000. Urmează validarea pe date reale și testarea în browser.

## Plan de lucru

- **I.6** — Explorarea API-ului și normalizarea datelor.
- **II — Finalizată.** Cele patru reguli, motorul de analiză, scorul de risc și testele.
- **III** — Integrarea datelor, istoricului, modelului ML și interfeței. Explicarea contribuțiilor la scorul hibrid, optimizare și teste finale.
- **IV** — Reunirea ramurilor, publicarea pe GitHub Pages, documentația și pregătirea demonstrației pentru juriu.

Licență [MIT](LICENSE) · Copyright (c) 2026 Andrei Vintila

## Predare și publicare la ZebraHack 4.0

Pentru hackathonul de Tehnologii Web 2026 al Facultății de Automatică și Calculatoare, POLITEHNICA București, urmăm [regulamentul competiției](https://zebrahack.iqnox.tech/#rules). Dezvoltăm proiectul în timpul evenimentului, în HTML, CSS și JavaScript care rulează direct în browser.

GitHub Pages publică rădăcina ramurii `main` sub calea proiectului. Păstrăm `index.html` în rădăcină și folosim căi relative pentru pagini și resurse, de exemplu `./styles/main.css`. Toate fișierele publicate sunt accesibile public.

Termenele din 12 decembrie 2026 sunt în ora Bucureștiului.

- **14:00** — Trimitem prin push cel puțin un commit cu munca echipei pe `main` în depozitul privat atribuit echipei.
- **16:30** — Predăm codul pe `main` și prezentarea. Putem folosi [șablonul organizatorilor](https://docs.google.com/presentation/d/1_JyaQUhv9oeySpEV9UPM7QELQRSa0VLMQxFsiGzIDGs). Pentru a păstra prezentarea în afara site-ului public, punem linkul Google Slides într-un issue din depozitul privat sau fișierul PowerPoint pe o ramură separată. Verificăm accesul organizatorilor.
- **Tot până la 16:30** — În [Manage your team](https://zebrahack.iqnox.tech/team/) deschidem **Project submission**, alegem tema și verificăm paginile, navigarea și funcțiile principale prin **Open published website**. Confirmăm lista de verificare, alegem modul de evaluare și salvăm. Prezentarea live este obligatorie pentru clasamentul hackathonului. Evaluarea pe GitHub oferă feedback în depozit și 20 de puncte la curs.
