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

## Anomalie

Toate câmpurile sunt obligatorii.

| Câmp | Tip | Semnificație |
| --- | --- | --- |
| `recordId` | string | Identificatorul înregistrării semnalate. |
| `permitId` | string | Codul avizului din aceeași înregistrare. |
| `type` | string | Unul dintre cele patru coduri din tabelul de mai jos. |
| `explanation` | string | Motivul semnalării, formulat în română. |
| `evidence` | obiect JSON | Date verificabile care susțin explicația, inclusiv valorile observate și, dacă se aplică, criteriul configurat. |

## Interfețe

| Funcție | Tip rezultat în fiecare anomalie | Date necesare pe lângă identificatorii avizului |
| --- | --- | --- |
| `detecteazaVolume(avize, configuratie)` | `VOLUME` | Volumul și eventualele câmpuri cerute de regulă. |
| `detecteazaDuplicate(avize)` | `DUPLICATE` | Pentru statistici se folosesc valorile valide din `vehicleId` și `operatorId`. |
| `detecteazaFrecventa(avize, configuratie)` | `FREQUENCY` | Ora și data, plus identificatorul de grupare ales prin configurație. |
| `detecteazaActivitateNocturna(avize, configuratie)` | `NIGHT` | Ora și data locală. |

- `avize` este un tablou de obiecte Aviz. Fiecare funcție întoarce un tablou nou de obiecte Anomalie, câte unul pentru fiecare înregistrare semnalată de regulă. Pentru intrare goală sau fără semnalări, rezultatul este `[]`.
- `configuratie` este un obiect cu parametrii regulii. Dacă lipsesc parametri necesari, propunem o eroare explicită de configurare. Nu presupunem praguri implicite.
- Pentru date incomplete, detectorul omite doar înregistrările cărora le lipsește o valoare necesară verificării sau rezultatului. Valorile absente, `null`, textele goale și valorile invalide nu se înlocuiesc cu zero. Zero numeric nu înseamnă valoare lipsă. Câmpurile opționale pot lipsi.
- Detectoarele nu modifică ordinea, conținutul sau obiectele interne ale intrărilor, inclusiv configurația. Funcționează independent de modelul ML.

## Dovezi pentru `DUPLICATE`

Detectorul compară exact codurile din toate zilele selectate. Omite înregistrările în care `recordId` sau `permitId` lipsește, are alt tip decât șir sau este gol după eliminarea spațiilor de la capete. Pentru fiecare cod repetat, semnalează toate aparițiile valide, inclusiv prima.

| Câmp din `evidence` | Semnificație |
| --- | --- |
| `occurrenceCount` | Numărul de înregistrări din grup, cel puțin 2. |
| `distinctVehicleCount` | Numărul de identificatori `vehicleId` distincți și valizi. |
| `distinctOperatorCount` | Numărul de identificatori `operatorId` distincți și valizi. |

Toate cele trei valori sunt numere întregi. Identificatorii de vehicul și operator se validează la fel ca identificatorii avizului. O valoare invalidă se omite doar din statistica respectivă, care poate fi zero.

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

Rămân de stabilit maparea sursei, generarea identificatorilor interni, parametrii celorlalte reguli și structura dovezilor pentru acestea.
