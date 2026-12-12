# SilvaBlitz Backend

**Blitz · ZebraHack IV 2026 · Tema A — Avize suspecte**

Departamentul Backend dezvoltă logica de analiză a avizelor de transport al lemnului. Aceasta va rula în browser, în JavaScript ES Modules. Node.js și npm servesc la testarea locală. Aplicația nu necesită un server de analiză.

**Stadiu** — Faza II.4 este finalizată. Detectarea duplicatelor și a volumelor neobișnuite este implementată și testată.

## Structura actuală

```text
.
├── docs/
│   └── backend-contract.md
├── js/backend/
│   ├── duplicates.js
│   ├── engine.js
│   ├── frequency.js
│   ├── night.js
│   ├── risk.js
│   └── volume.js
├── tests/backend/
│   ├── duplicates.test.js
│   ├── module.test.js
│   └── volume.test.js
├── package.json
└── README.md
```

## Responsabilități și algoritmi

Backend va normaliza datele, va aplica reguli deterministe și va furniza interfeței anomalii explicabile, scoruri, istorice și statistici. Celelalte patru module sunt în faza de planificare.

| Modul | Metodă | Timp țintă |
| --- | --- | --- |
| `duplicates.js` | Duplicate Detection (implementat) — gruparea după `permitId` într-un `Map`, cu păstrarea fiecărei înregistrări | O(n) în medie |
| `volume.js` | Volume Anomaly Detection (implementat) — prag IQR pe categorie | O(n log n) |
| `frequency.js` | Frequency Detection — grupare pe vehicul sau operator, sortare cronologică și fereastră glisantă | O(n log n), O(n) pe date deja ordonate |
| `night.js` | Night Activity Detection — verificarea orei locale într-un interval configurabil care poate trece peste miezul nopții | O(n) |
| `engine.js` | Anomaly Engine — coordonarea detectoarelor și colectarea rezultatelor | Suma costurilor detectoarelor + O(a) |
| `risk.js` | Risk Engine — agregarea contribuțiilor pe înregistrare și explicarea scorului | O(n + a) în medie |

Estimările folosesc n avize și a anomalii, cu dovezi de dimensiune constantă.

### Detectarea duplicatelor

`detecteazaDuplicate(avize)` grupează avizele din toate zilele selectate după codul exact. Pentru fiecare grup cu cel puțin două apariții, două structuri `Set` numără vehiculele și operatorii distincți. Funcția calculează statisticile o singură dată pe grup și emite câte o anomalie pentru fiecare `recordId`. Fiecare anomalie conține doar cele trei valori statistice în `evidence`. Parcurgerile grupurilor însumează cel mult n înregistrări pe etapă, deci timpul mediu și spațiul auxiliar sunt O(n).

### Detectarea volumelor neobișnuite

`detecteazaVolume(avize, configuratie)` grupează avizele valide după `transportType` într-un `Map` și sortează separat volumele fiecărei categorii cu cel puțin `esantionMinim` observații (implicit 20, provizoriu). Quartilele Q1 și Q3 se obțin prin interpolare liniară la 25% și 75%. Detectorul calculează o singură dată pe categorie pragul `Q3 + multiplicatorIQR × (Q3 − Q1)` și semnalează doar depășirile stricte. Multiplicatorul implicit este 1,5. Sortarea domină timpul de calcul, O(n log n), iar spațiul auxiliar este O(n).

**Limite statistice** — Selecția avizelor și amestecul de vehicule diferite în aceeași categorie pot modifica pragul. Dacă Q1 și Q3 coincid, detectorul omite categoria pentru a evita alertele la variații minore. Astfel poate rata și valori extreme. O depășire justifică verificarea datelor, fără a stabili o limită oficială sau fizică de transport ori a demonstra o încălcare.

## Modele și interfețe

[Contractul intern](docs/backend-contract.md) include exemple fictive. Maparea la schema API rămâne deschisă.

| Model | Câmpuri |
| --- | --- |
| Aviz | `recordId` unic, `permitId` repetabil, `vehicleId`, `operatorId`, `timestamp` ISO 8601 cu decalaj explicit pentru Europe/Bucharest, `volume` finit în m³, `transportType`. Opțional, `origin` și `status`. |
| Anomalie | `recordId`, `permitId`, `type`, `explanation` în română și `evidence` cu valorile observate și criteriul aplicat. |

| Semnătură | Tip de anomalie |
| --- | --- |
| `detecteazaDuplicate(avize)` | `DUPLICATE` |
| `detecteazaVolume(avize, configuratie)` | `VOLUME` |
| `detecteazaFrecventa(avize, configuratie)` | `FREQUENCY` |
| `detecteazaActivitateNocturna(avize, configuratie)` | `NIGHT` |

Fiecare detector va primi un tablou de avize și va întoarce un tablou nou, cu o anomalie pentru fiecare înregistrare semnalată sau `[]` dacă nu există rezultate.

## Principii de implementare

- Păstrăm datele, ordinea inițială și configurația intacte.
- Omitem o înregistrare doar pentru regulile care necesită câmpul absent sau invalid. Zero este o valoare validă.
- Raportăm explicit parametrii obligatorii lipsă. Documentăm valorile implicite ale fiecărei reguli.
- Rulăm regulile independent de ML. La integrare, scorul hibrid va explica separat contribuțiile regulilor și ale modelului.

## Testare

Din rădăcina ramurii `backend`, rulează suita cu npm și fiecare fișier separat pentru detalii.

```sh
npm test
node tests/backend/duplicates.test.js
node tests/backend/module.test.js
node tests/backend/volume.test.js
```

Pe Node.js v18.19.1, `npm test` a trecut pentru toate cele trei fișiere. Rulările individuale au confirmat 27/27 teste, dintre care 12 pentru volume, 9 pentru duplicate și 6 pentru importuri.

Pentru volume, pe date sintetice cu cinci categorii și câte o valoare extremă la 101 avize, analiza a durat 7,00 ms pentru 25.000 de avize și 20,44 ms pentru 100.000. Valorile sunt medianele a cinci rulări locale după o rulare de încălzire, fără generarea datelor.

Pentru duplicate, pe date sintetice cu două înregistrări per cod, detectorul a generat 25.000 de anomalii în 15,66 ms și 100.000 în 37,59 ms. Timpii sunt medianele a cinci rulări locale după o rulare de încălzire, fără generarea datelor.

## Roadmap

| Fază | Finalizat | De făcut |
| --- | --- | --- |
| I — Initialization | I.1 — Project Identity<br>I.2 — Team & Departments<br>I.3 — Repository Setup<br>I.4 — Requirements Analysis<br>I.5 — System Architecture | I.6 — API Exploration |
| II — Backend Development | II.1 — Core Initialization<br>II.2 — Data Models & Backend Interfaces<br>II.3 — Duplicate Detection<br>II.4 — Volume Anomaly Detection | II.5 — Frequency Anomaly Detection<br>II.6 — Night Activity Detection<br>II.7 — Anomaly Engine<br>II.8 — Risk Engine & Explainability<br>II.9 — History & Statistics<br>II.10 — Backend Testing |
| III — Integration | — | III.1 — Data Integration<br>III.2 — ML Integration<br>III.3 — Hybrid Risk Engine<br>III.4 — Frontend Integration<br>III.5 — Performance Optimization<br>III.6 — Final Testing |
| IV — Deployment & Presentation | — | IV.1 — Git Branch Integration<br>IV.2 — GitHub Pages Deployment<br>IV.3 — Technical Documentation<br>IV.4 — Jury Q&A Preparation<br>IV.5 — Final Demonstration |

Licență [MIT](LICENSE) · Copyright (c) 2026 Andrei Vintila

## ZebraHack 4.0

This repository contains our project for ZebraHack 4.0, the 2026 Web Technologies hackathon at the Faculty of Automatic Control and Computer Science, POLITEHNICA Bucharest.

## General requirements

- Follow the [2026 hackathon rules](https://zebrahack.iqnox.tech/#rules). Build your project during the event using HTML, CSS, and JavaScript that run directly in the browser.
- Keep `index.html` in the repository root. Use relative paths for your own pages and assets, such as `./styles/main.css`. GitHub Pages publishes the root of `main`, and project sites are served under a repository path.
- Commit and push your project code to `main` in the private repository assigned to your team. Push at least one commit with your team’s work by **14:00 Bucharest time on 12 December 2026**.
- Submit the project code and your presentation by **16:30 Bucharest time**. Use the [presentation template](https://docs.google.com/presentation/d/1_JyaQUhv9oeySpEV9UPM7QELQRSa0VLMQxFsiGzIDGs) if helpful. To keep slides off the public demo site, share the Google Slides link in a private repository issue or commit the PowerPoint file to a separate branch. Make sure organizers can open the slides.
- In [Manage your team](https://zebrahack.iqnox.tech/team/), open **Project submission**. Select your challenge, use **Open published website** to verify pages, navigation, and key features, and confirm the checklist. Choose live presentation or GitHub review, then save by **16:30**. Teams that choose GitHub review receive feedback in their repository and earn 20 course points. Live presentation is required for hackathon ranking.

The demo site is public. Treat files published from `main` as public.
