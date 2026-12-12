# SilvaBlitz Backend

**Blitz · ZebraHack IV 2026 · Tema A — Avize suspecte**

Departamentul Backend dezvoltă logica de analiză a avizelor de transport al lemnului. Aceasta va rula în browser, în JavaScript ES Modules. Node.js și npm servesc la testarea locală. Aplicația nu necesită un server de analiză.

**Stadiu** — Structura modulelor și propunerea de contract intern sunt pregătite. Cele șase module conțin doar comentarii și `export {}`. Explorarea API-ului, implementarea regulilor și calculul riscului sunt în așteptare.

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
│   └── module.test.js
├── package.json
└── README.md
```

## Responsabilități și algoritmi propuși

Backend va normaliza datele, va aplica reguli deterministe și va furniza interfeței anomalii explicabile, scoruri, istorice și statistici. Toate funcțiile de mai jos sunt planificate.

| Modul | Metodă propusă | Timp țintă |
| --- | --- | --- |
| `duplicates.js` | Duplicate Detection — gruparea după `permitId` într-un `Map`, cu păstrarea fiecărei înregistrări | O(n) în medie |
| `volume.js` | Volume Detection — compararea volumului în m³ cu pragurile configurate | O(n) |
| `frequency.js` | Frequency Detection — grupare pe vehicul sau operator, sortare cronologică și fereastră glisantă | O(n log n), O(n) pe date deja ordonate |
| `night.js` | Night Activity Detection — verificarea orei locale într-un interval configurabil care poate trece peste miezul nopții | O(n) |
| `engine.js` | Anomaly Engine — coordonarea detectoarelor și colectarea rezultatelor | Suma costurilor detectoarelor + O(a) |
| `risk.js` | Risk Engine — agregarea contribuțiilor pe înregistrare și explicarea scorului | O(n + a) în medie |

Estimările folosesc n avize și a anomalii, cu dovezi de dimensiune constantă. Enumerarea tuturor perechilor de duplicate ar putea produce un rezultat de dimensiune pătratică. Țintele nu au fost măsurate.

## Modele și interfețe

[Contractul intern](docs/backend-contract.md) include exemple fictive. Maparea la schema API rămâne deschisă.

| Model | Câmpuri |
| --- | --- |
| Aviz | `recordId` unic, `permitId` repetabil, `vehicleId`, `operatorId`, `timestamp` ISO 8601 cu decalaj explicit pentru Europe/Bucharest, `volume` finit în m³, `transportType`. Opțional, `origin` și `status`. |
| Anomalie | `recordId`, `permitId`, `type`, `explanation` în română și `evidence` cu valorile observate și criteriul aplicat. |

| Semnătură propusă | Tip de anomalie |
| --- | --- |
| `detecteazaDuplicate(avize)` | `DUPLICATE` |
| `detecteazaVolume(avize, configuratie)` | `VOLUME` |
| `detecteazaFrecventa(avize, configuratie)` | `FREQUENCY` |
| `detecteazaActivitateNocturna(avize, configuratie)` | `NIGHT` |

Fiecare detector va primi un tablou de avize și va întoarce un tablou nou, cu o anomalie pentru fiecare înregistrare semnalată sau `[]` dacă nu există rezultate.

## Principii de implementare

- Păstrăm datele, ordinea inițială și configurația intacte.
- Omitem o înregistrare doar pentru regulile care necesită câmpul absent sau invalid. Zero este o valoare validă.
- Raportăm explicit parametrii obligatorii lipsă. Pragurile și politica de semnalare a duplicatelor rămân de stabilit.
- Rulăm regulile independent de ML. La integrare, scorul hibrid va explica separat contribuțiile regulilor și ale modelului.

## Testare

Din rădăcina ramurii `backend`, cu Node.js și npm instalate, rulează suita și apoi fișierul individual pentru detalii.

```sh
npm test
node tests/backend/module.test.js
```

Pe Node.js v18.19.1, `npm test` a raportat 1 fișier trecut și 0 eșecuri. Rularea directă a confirmat **6/6 teste de import trecute**. Aceste verificări acoperă încărcarea modulelor. Corectitudinea algoritmilor și performanța rămân de testat.

## Roadmap

### Phase I — Initialization

- [x] I.1 — Project Identity
- [x] I.2 — Team & Departments
- [x] I.3 — Repository Setup
- [x] I.4 — Requirements Analysis
- [x] I.5 — System Architecture
- [ ] I.6 — API Exploration

### Phase II — Backend Development

- [x] II.1 — Core Initialization
- [x] II.2 — Data Models & Backend Interfaces
- [ ] II.3 — Duplicate Detection
- [ ] II.4 — Volume Anomaly Detection
- [ ] II.5 — Frequency Anomaly Detection
- [ ] II.6 — Night Activity Detection
- [ ] II.7 — Anomaly Engine
- [ ] II.8 — Risk Engine & Explainability
- [ ] II.9 — History & Statistics
- [ ] II.10 — Backend Testing

### Phase III — Integration

- [ ] III.1 — Data Integration
- [ ] III.2 — ML Integration
- [ ] III.3 — Hybrid Risk Engine
- [ ] III.4 — Frontend Integration
- [ ] III.5 — Performance Optimization
- [ ] III.6 — Final Testing

### Phase IV — Deployment & Presentation

- [ ] IV.1 — Git Branch Integration
- [ ] IV.2 — GitHub Pages Deployment
- [ ] IV.3 — Technical Documentation
- [ ] IV.4 — Jury Q&A Preparation
- [ ] IV.5 — Final Demonstration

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
