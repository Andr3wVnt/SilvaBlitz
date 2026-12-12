# SilvaBlitz

**Detect. Analyse. Protect.**

Echipa **Blitz** · ZebraHack IV 2026 · Tema A — Avize suspecte

SilvaBlitz este un proiect de monitorizare a transporturilor de lemn. Scopul său este să ajute utilizatorii să prioritizeze avizele care merită verificate și să înțeleagă motivul fiecărei semnalări.

## Stadiul dezvoltării

| Stare | Ce există |
| --- | --- |
| Disponibil pe `main` | Șablonul web al competiției, cu pagina de start, stiluri și script demonstrativ. |
| Disponibil pe `backend` | Structura celor șase module, propunerea de contract intern și testele de import. |
| În așteptare | Explorarea API-ului și confirmarea câmpurilor disponibile. |
| Planificat | Toate cele patru detectoare, Isolation Forest, scorul hibrid, dashboardul, istoricul și harta. |

## Problema și soluția propusă

Un aviz poate părea obișnuit privit izolat. Compararea lui cu alte avize poate evidenția un cod repetat sau mai multe transporturi într-un interval scurt. Verificarea manuală a acestor relații devine dificilă pe loturi mari.

SilvaBlitz va combina reguli deterministe cu Machine Learning nesupravegheat. Inspectorii și analiștii vor putea porni de la avizele cu risc ridicat și consulta datele care au determinat scorul. Operatorii de transport vor putea urmări tipare din propriul istoric. O semnalare va indica necesitatea unei verificări, fără a stabili existența unei încălcări.

## Analiza planificată

| Detector | Ce va verifica |
| --- | --- |
| Volume Detection | Volumul declarat în m³ în raport cu pragurile configurate. |
| Duplicate Detection | Repetarea codului unui aviz, păstrând toate înregistrările pentru comparație. |
| Frequency Detection | Numărul de transporturi ale unui vehicul sau operator într-o fereastră de timp. |
| Night Activity Detection | Încadrarea orei locale a transportului în intervalul nocturn configurat. |

### Isolation Forest și scorul hibrid

Modelul **Isolation Forest** va căuta combinații neobișnuite de caracteristici fără a necesita exemple etichetate. Înregistrările pe care modelul le izolează în mai puțini pași, în medie, vor primi un semnal de anomalie mai puternic.

Motorul de risc va combina semnalul ML cu rezultatele regulilor. Pentru fiecare aviz, explicația va separa contribuția modelului de regulile declanșate și va afișa valorile observate și pragurile aplicate. Caracteristicile modelului, ponderile și pragurile urmează să fie validate.

### Dashboard interactiv

- Statistici despre transporturi și distribuția anomaliilor pe tipuri.
- Filtre după perioadă, vehicul, operator și tipul semnalării.
- Istoric pe vehicul sau operator, cu acces la avizele și explicațiile asociate.
- Vizualizare geografică dacă sursa oferă coordonate sau localizări utilizabile.

## Arhitectură și tehnologii

Aplicația este proiectată să ruleze integral în browser, cu HTML, CSS și JavaScript ES Modules. Fluxul propus permite rularea regulilor independent de modelul ML.

```text
Date din API → Validare și normalizare
                   ├── Reguli deterministe ──┐
                   └── Isolation Forest ─────┤
                                             ↓
                                 Scor hibrid și explicații
                                             ↓
                              Dashboard, istoric și hartă
```

Node.js și `node:test` sunt folosite pentru testele locale ale modulelor Backend. Publicarea pe GitHub Pages va folosi fișierele statice din rădăcina ramurii `main`.

## Echipa Blitz și ramurile repository-ului

| Ramură | Responsabilitate |
| --- | --- |
| `main` | Întreaga echipă — integrare, verificarea versiunii publice și documentație generală. |
| `backend` | Backend — normalizare, detectoare, motor de risc, explicații, istoric și statistici. |
| `ml` | Machine Learning — selecția caracteristicilor, Isolation Forest și evaluarea scorului de anomalie. |
| `frontend` | Frontend — dashboard, filtre, vizualizări și interacțiunea cu utilizatorul. |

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
