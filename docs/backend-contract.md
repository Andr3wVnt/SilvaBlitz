# Contracte interne Backend · SilvaBlitz

Propunere pentru datele normalizate și rezultatele detectoarelor. Câmpurile nu descriu schema oficială a API-ului. Exemplele sunt fictive.

## Aviz

| Câmp | Tip propus | Semnificație |
| --- | --- | --- |
| `recordId` | string | Identificator intern unic pentru fiecare înregistrare, atribuit independent de `permitId`. |
| `permitId` | string | Cod oficial al avizului. Se poate repeta. |
| `vehicleId` | string | Identificatorul vehiculului. |
| `operatorId` | string | Identificatorul operatorului. |
| `timestamp` | string | Data și ora locală în România (`Europe/Bucharest`), în format ISO 8601 cu decalaj UTC explicit. |
| `volume` | number | Volum transportat în m³, exprimat printr-un număr finit. |
| `transportType` | string | Categoria transportului. |
| `origin` | string, opțional | Informații despre proveniență. |
| `status` | string, opțional | Starea avizului. |

Normalizarea trebuie să asigure identificatori `recordId` formați din șiruri nevide și unici înainte de analiză. Se păstrează toate înregistrările, inclusiv cele identice în rest. Pentru gruparea după `permitId`, un `Map` poate asocia fiecărui cod o listă de înregistrări. Un `Set` poate verifica unicitatea identificatorilor interni.

## De la export la Backend

Pentru exporturile zilnice, folosiți `sortByTime(exporturi.flatMap(normalizeDay)).map(toBackendAviz)` înainte de `analizeazaAvize()`. Primele două funcții sunt în `preprocessing.js`, iar adaptorul în `js/integration.js`. Identificatorul `zi:rand` se formează înainte de sortare. Lipsa uneia dintre componente sau repetarea identificatorului în zi ori în selecție produce o eroare. Codurile de aviz repetate se păstrează.

Documentația disponibilă nu confirmă fusul sursei. Presupunem că `data_emitere` în format `YYYY-MM-DDTHH:mm:ss` reprezintă ora locală în `Europe/Bucharest`. Păstrăm textul original și ora locală pentru ML. Verificăm offsetul cu `Intl`, iar `ts` este `Date.parse(timestamp)` în milisecunde. Respingem orele inexistente primăvara. Pentru ora repetată toamna alegem prima apariție (+03:00), deoarece exportul nu distinge cele două instante.

Adaptorul copiază valorile fără conversii. Identificatorii lipsă și volumele invalide rămân ca în export, iar fiecare detector aplică propriile validări.

## Anomalie

Toate câmpurile sunt obligatorii.

| Câmp | Tip | Semnificație |
| --- | --- | --- |
| `recordId` | string | Identificatorul înregistrării semnalate. |
| `permitId` | string | Codul avizului din aceeași înregistrare. |
| `type` | string | Unul dintre cele patru coduri din tabel sau `ML` în analiza combinată. |
| `explanation` | string | Motivul semnalării, formulat în română. |
| `evidence` | obiect JSON | Date verificabile care susțin explicația, inclusiv valorile observate și, dacă se aplică, criteriul configurat. |

## Interfețe

| Funcție | Tip rezultat în fiecare anomalie | Date necesare pe lângă identificatorii avizului |
| --- | --- | --- |
| `detecteazaVolume(avize, configuratie)` | `VOLUME` | `volume` și `transportType`. |
| `detecteazaDuplicate(avize)` | `DUPLICATE` | Pentru statistici se folosesc valorile valide din `vehicleId` și `operatorId`. |
| `detecteazaFrecventa(avize, configuratie)` | `FREQUENCY` | `vehicleId` și `timestamp`. |
| `detecteazaActivitateNocturna(avize, configuratie)` | `NIGHT` | `vehicleId` și `timestamp`. |

- `avize` este un tablou de obiecte Aviz. Fiecare funcție întoarce un tablou nou de obiecte Anomalie, câte unul pentru fiecare înregistrare semnalată de regulă. Pentru intrare goală sau fără semnalări, rezultatul este `[]`.
- `configuratie` este un obiect cu parametrii regulii. Dacă lipsesc parametri necesari, propunem o eroare explicită de configurare. Pentru volume, frecvență și activitate nocturnă, parametrii sunt opționali.
- Pentru date incomplete, detectorul omite doar înregistrările cărora le lipsește o valoare necesară verificării sau rezultatului. Valorile absente, `null`, textele goale și valorile invalide nu se înlocuiesc cu zero. Zero numeric nu înseamnă valoare lipsă. Câmpurile opționale pot lipsi.
- Detectoarele nu modifică ordinea, conținutul sau obiectele interne ale intrărilor, inclusiv configurația. Funcționează independent de modelul ML.

## Motorul de analiză

`js/backend/engine.js` exportă `analizeazaAvize(avize, configuratie = {})`. Apelăm funcția o singură dată cu toate zilele selectate. Fiecare aviz normalizat trebuie să aibă un `recordId` unic în selecție. Codul `permitId` se poate repeta.

Motorul transmite `configuratie.volume`, `configuratie.frecventa` și `configuratie.noapte` detectoarelor respective. Fiecare folosește valorile implicite pentru parametrii omiși. Detectorul de duplicate nu are parametri de configurare. Erorile de configurare se propagă la apelant.

Structura rezultatului, în notație de tipuri TypeScript, este următoarea.

```ts
{
  anomalii: Anomalie[],
  avizeSuspecte: { aviz: Aviz, anomalii: Anomalie[] }[],
  statistici: {
    totalInregistrari: number,
    totalSuspecte: number,
    totalAnomalii: number,
    anomaliiPeTip: { DUPLICATE: number, VOLUME: number, FREQUENCY: number, NIGHT: number }
  }
}
```

Lista `anomalii` reunește rezultatele în ordinea DUPLICATE, VOLUME, FREQUENCY, NIGHT. Motorul folosește intern un `Map` cu cheia `recordId`. În `avizeSuspecte`, fiecare înregistrare semnalată apare o singură dată, în ordinea intrării. Grupul păstrează referința la avizul original și la aceleași obiecte Anomalie din lista completă, inclusiv `explanation` și `evidence`.

`totalInregistrari` este lungimea intrării, `totalSuspecte` este lungimea listei de avize suspecte, iar `totalAnomalii` este lungimea listei complete de anomalii. Fiecare contor din `anomaliiPeTip` numără semnalările de acel tip, inclusiv fiecare apariție a unui cod repetat. Pentru intrare goală ambele liste sunt goale și toate contoarele sunt zero.

## Analiza combinată

În `js/integration.js`, apelăm `await runAnalysis(sortByTime(exporturi.flatMap(normalizeDay)), configuratie)`. Opțiunile `volume`, `frecventa` și `noapte` rămân cele ale motorului. `ml` configurează Isolation Forest, iar `ponderi` stabilește punctajele.

Rezultatul păstrează `avize` în forma normalizată. Listele `anomalii`, `avizeSuspecte` și `clasamentRisc` includ și semnalările exclusiv ML. Gruparea folosește doar `recordId`. În grupuri și în clasament, `aviz` este înregistrarea normalizată originală. Pentru tipul `ML`, `evidence` păstrează scorul modelului (`mlScore`), gravitatea (`mlGravitate`), pragul (`threshold`) și explicațiile (`motive`), separat de scorul final.

În `statistici`, `anomaliiPeTip` include și `ML`. Contoarele `totalBackend`, `totalML`, `ambele`, `doarBackend` și `doarML` numără înregistrări distincte. Dacă ML eșuează, lista `avertismente` explică eroarea, iar statisticile și clasamentul includ doar rezultatele regulilor.

## Scorul de risc

`js/backend/risk.js` exportă `calculeazaRisc(avizeSuspecte, configuratie = {})`. Funcția primește lista motorului de analiză și întoarce o listă nouă de obiecte `{ aviz, anomalii, scor, nivelRisc, punctePeTip }`, în ordine descrescătoare după scor. La egalitate păstrează ordinea inițială. Păstrează referințele la aviz și la lista completă de anomalii, inclusiv explicațiile și dovezile. Nu modifică intrările.

Ponderile implicite sunt provizorii. Putem înlocui individual valorile din `{ DUPLICATE: 40, FREQUENCY: 35, VOLUME: 30, NIGHT: 15, ML: 20 }`. Fiecare pondere trebuie să fie un număr finit și nenegativ, altfel funcția aruncă `RangeError`.

```js
const { avizeSuspecte } = analizeazaAvize(avize);
const rezultate = calculeazaRisc(avizeSuspecte, { NIGHT: 10 });
```

`punctePeTip` conține contribuția fiecărui tip prezent o singură dată, înainte de plafonare. De exemplu, cu ponderile implicite, două semnalări de duplicat și una de volum dau `{ DUPLICATE: 40, VOLUME: 30 }`, un scor de 70 și nivelul `HIGH`.

| Scor | `nivelRisc` |
| --- | --- |
| 0 | NONE |
| Peste 0 și sub 40 | LOW |
| De la 40 până sub 70 | MEDIUM |
| De la 70 la 100 inclusiv | HIGH |

Tipurile necunoscute nu primesc puncte. Limităm suma la 100. Scorul ajută la prioritizarea verificărilor și nu reprezintă o probabilitate de fraudă.

## Configurație și dovezi pentru `VOLUME`

`detecteazaVolume(avize, { multiplicatorIQR: 1.5, esantionMinim: 20 })` ilustrează valorile implicite. Multiplicatorul trebuie să fie finit și nenegativ, iar minimul provizoriu de observații valide pe categorie trebuie să fie un întreg pozitiv. O valoare invalidă produce `RangeError`.

Detectorul cere șiruri nevide după eliminarea spațiilor marginale pentru `recordId`, `permitId` și `transportType`. Păstrează valorile originale și grupează după categoria exactă. Acceptă numai volume numerice finite și nenegative. Omite categoriile sub minim sau cu IQR zero, pentru a evita semnalarea variațiilor minore când quartilele coincid.

| Câmp din `evidence` | Semnificație |
| --- | --- |
| `volume` | Volumul observat în m³, strict mai mare decât pragul. |
| `transportType` | Categoria analizată. |
| `threshold` | Prag statistic în m³, calculat ca `q3 + multiplicatorIQR * iqr`. |
| `q1`, `q3` | Quartile în m³, interpolate liniar la pozițiile `(n - 1) * p` în seria ordonată de la indicele zero, pentru p = 0,25 și 0,75. |
| `iqr` | Diferența `q3 - q1` în m³. |
| `sampleSize` | Numărul n de avize valide din categorie, inclusiv avizul analizat. |

Pragul descrie eșantionul selectat și nu stabilește capacitatea fizică sau limita oficială de transport.

## Dovezi pentru `DUPLICATE`

Detectorul compară exact codurile din toate zilele selectate. Omite înregistrările în care `recordId` sau `permitId` lipsește, are alt tip decât șir sau este gol după eliminarea spațiilor de la capete. Pentru fiecare cod repetat, semnalează toate aparițiile valide, inclusiv prima.

| Câmp din `evidence` | Semnificație |
| --- | --- |
| `occurrenceCount` | Numărul de înregistrări din grup, cel puțin 2. |
| `distinctVehicleCount` | Numărul de identificatori `vehicleId` distincți și valizi. |
| `distinctOperatorCount` | Numărul de identificatori `operatorId` distincți și valizi. |

Toate cele trei valori sunt numere întregi. Identificatorii de vehicul și operator se validează la fel ca identificatorii avizului. O valoare invalidă se omite doar din statistica respectivă, care poate fi zero.

## Configurație și dovezi pentru `FREQUENCY`

În `detecteazaFrecventa(avize, { minimAvize: 3, intervalMinute: 10 })` sunt ilustrate valorile implicite. `minimAvize` este un întreg pozitiv, iar `intervalMinute` este un număr finit pozitiv. Un prag invalid produce `RangeError`.

Detectorul compară exact identificatorii și omite înregistrările în care `recordId`, `permitId` sau `vehicleId` nu este un șir nevid după eliminarea spațiilor marginale. Omite datele invalide și orele fără decalaj explicit. Calculează timpul scurs folosind decalajul din fiecare marcaj ISO 8601 (inclusiv `Z` pentru UTC), indiferent de fusul orar al calculatorului sau de schimbarea zilei.

Pentru fiecare vehicul, fereastra include ambele capete. Fiecare cod contribuie o singură dată la prag, dar toate aparițiile sale din fereastră sunt semnalate. Fiecare înregistrare primește o singură anomalie, cu dovezile primei ferestre care o include și atinge pragul.

| Câmp din `evidence` | Semnificație |
| --- | --- |
| `vehicleId` | Vehiculul analizat. |
| `permitCount` | Numărul de coduri distincte din fereastră. |
| `intervalMinutes` | Durata observată în minute, fără rotunjire, cel mult `intervalMinute`. |
| `windowStart`, `windowEnd` | Marcajele temporale originale ale primei și ultimei înregistrări din fereastră. |

## Configurație și dovezi pentru `NIGHT`

Valorile implicite sunt `{ oraInceput: 22, oraSfarsit: 6, minimAvize: 3 }`. Orele trebuie să fie întregi, diferite, între 0 și 23, iar `minimAvize` trebuie să fie un întreg pozitiv. O valoare invalidă produce `RangeError`.

Validăm identificatorii și marcajele temporale ca la `FREQUENCY`. Convertim ora în `Europe/Bucharest`, includem începutul intervalului și excludem sfârșitul. Dacă intervalul trece peste miezul nopții, avizele de dinaintea orei de sfârșit aparțin zilei precedente.

Pentru fiecare vehicul și noapte numărăm codurile distincte. La atingerea pragului semnalăm toate înregistrările grupului, inclusiv cele cu același cod, o singură dată pe `recordId`.

| Câmp din `evidence` | Semnificație |
| --- | --- |
| `vehicleId` | Vehiculul analizat. |
| `nightDate` | Data locală la care începe intervalul, în format AAAA-LL-ZZ. |
| `permitCount` | Numărul de coduri distincte din grup. |
| `startHour`, `endHour` | Orele configurate pentru începutul și sfârșitul intervalului. |
| `minPermits` | Pragul configurat pentru numărul de coduri distincte. |

## Exemplu cu două înregistrări și un singur cod

```js
const avize = [
  { recordId: "r1", permitId: "AV-X", vehicleId: "v1", operatorId: "op1",
    timestamp: "2026-12-10T09:00:00+02:00", volume: 8.5, transportType: "exemplu" },
  { recordId: "r2", permitId: "AV-X", vehicleId: "v1", operatorId: "op1",
    timestamp: "2026-12-10T09:00:00+02:00", volume: 8.5, transportType: "exemplu" }
];

// Rezultatul apelului detecteazaDuplicate(avize).
const anomalii = [
  { recordId: "r1", permitId: "AV-X", type: "DUPLICATE",
    explanation: "Codul AV-X apare în 2 înregistrări.",
    evidence: { occurrenceCount: 2, distinctVehicleCount: 1, distinctOperatorCount: 1 } },
  { recordId: "r2", permitId: "AV-X", type: "DUPLICATE",
    explanation: "Codul AV-X apare în 2 înregistrări.",
    evidence: { occurrenceCount: 2, distinctVehicleCount: 1, distinctOperatorCount: 1 } }
];
```
