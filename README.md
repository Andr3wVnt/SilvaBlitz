# SilvaBlitz

**Detect. Analyse. Protect.**

Echipa **Blitz** · ZebraHack IV 2026 · Tema A — Avize suspecte

SilvaBlitz este un proiect de monitorizare a transporturilor de lemn. Scopul său este să ajute utilizatorii să prioritizeze avizele care merită verificate și să înțeleagă motivul fiecărei semnalări.

## Structura proiectului

- `index.html`, `css/style.css` și `js/main.js` formează interfața. Deschideți pagina printr-un server HTTP static pornit din rădăcina proiectului.
- `js/frontend/` afișează indicatori, grafice, alerte și istoricul din selecția curentă. Harta prezintă România fără poziții individuale ale avizelor.
- `js/backend/` conține cele patru detectoare, motorul de analiză și calculul riscului.
- [Contractul Backend](docs/backend-contract.md) descrie datele de intrare, pragurile și dovezile fiecărei semnalări.
- `npm test` rulează testele din `tests/backend/` și `tests/integration/`. Pentru măsurători pe date sintetice, rulați `node benchmarks/backend.js` din rădăcina proiectului.
- `api.js` și `preprocessing.js` încarcă și normalizează exporturile zilnice. Clientul citește `ZEBRAHACK_KEY` din mediul Node.js. Păstrați cheia în afara codului public.
- `js/integration.js` adaptează avizele normalizate pentru regulile Backend. Presupunem că orele fără offset din export sunt locale în România.
- `features.js`, `baselines.json` și `isolation_forest.js` furnizează opt caracteristici și predicții Isolation Forest. `lab/scripts/` conține scripturile Python de explorare, iar `lab/data/` conține exporturile de lucru. Verificați permisiunea de redistribuire înainte de publicare.

## Analiza avizelor

`analizeazaAvize()` grupează după `recordId` semnalările pentru coduri duplicate, volume atipice pe tip de transport, frecvență ridicată și activitate nocturnă. `calculeazaRisc()` punctează fiecare tip o singură dată și sortează avizele după scorul plafonat la 100. O alertă indică o prioritate de verificare și nu dovedește o încălcare.

În `js/integration.js`, `await runAnalysis(avize)` aplică regulile și Isolation Forest pe toate avizele normalizate. Reunește semnalările după `recordId`, inclusiv avizele găsite doar de model. O semnalare ML adaugă implicit 20 de puncte. Dacă analiza ML eșuează, rezultatul include un avertisment și clasamentul bazat pe reguli. `toFrontendRecords()` păstrează toate avizele pentru indicatori și istoric.

Pentru testare locală, rulați `python3 -m http.server 8765 --bind 127.0.0.1` din rădăcina proiectului și deschideți [aplicația](http://127.0.0.1:8765/). Lista zilelor provine din listarea HTTP a directorului `lab/data/`. Prima zi este preselectată. Folosiți Ctrl sau ⌘ pentru mai multe zile. `js/analysis-worker.js` normalizează exporturile, sortează avizele cronologic și analizează selecția împreună pentru a găsi și duplicate între zile. Modul Demo folosește separat exemple fictive. Interfața nu apelează API-ul live. Nu publicați exporturile locale.

Licență [MIT](LICENSE) · Copyright (c) 2026 Andrei Vintila

## ZebraHack 4.0

This repository contains our project for ZebraHack 4.0, the 2026 Web Technologies hackathon at the Faculty of Automatic Control and Computer Science, POLITEHNICA Bucharest.

## General requirements

- Follow the [2026 hackathon rules](https://zebrahack.iqnox.tech/#rules). Build your project during the event using HTML, CSS, and JavaScript that run directly in the browser.
- Keep `index.html` in the repository root. Use relative paths for your own pages and assets, such as `./css/style.css`. GitHub Pages publishes the root of `main`, and project sites are served under a repository path.
- Commit and push your project code to `main` in the private repository assigned to your team. Push at least one commit with your team’s work by **14:00 Bucharest time on 12 December 2026**.
- Submit the project code and your presentation by **16:30 Bucharest time**. Use the [presentation template](https://docs.google.com/presentation/d/1_JyaQUhv9oeySpEV9UPM7QELQRSa0VLMQxFsiGzIDGs) if helpful. To keep slides off the public demo site, share the Google Slides link in a private repository issue or commit the PowerPoint file to a separate branch. Make sure organizers can open the slides.
- In [Manage your team](https://zebrahack.iqnox.tech/team/), open **Project submission**. Select your challenge, use **Open published website** to verify pages, navigation, and key features, and confirm the checklist. Choose live presentation or GitHub review, then save by **16:30**. Teams that choose GitHub review receive feedback in their repository and earn 20 course points. Live presentation is required for hackathon ranking.

The demo site is public. Treat files published from `main` as public.
