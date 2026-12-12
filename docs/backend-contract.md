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

## Interfețe propuse

| Funcție | Tip rezultat în fiecare anomalie | Date necesare pe lângă identificatorii avizului |
| --- | --- | --- |
| `detecteazaVolume(avize, configuratie)` | `VOLUME` | Volumul și eventualele câmpuri cerute de regulă. |
| `detecteazaDuplicate(avize)` | `DUPLICATE` | Niciun câmp suplimentar pentru compararea codurilor. |
| `detecteazaFrecventa(avize, configuratie)` | `FREQUENCY` | Ora și data, plus identificatorul de grupare ales prin configurație. |
| `detecteazaActivitateNocturna(avize, configuratie)` | `NIGHT` | Ora și data locală. |

- `avize` este un tablou de obiecte Aviz. Fiecare funcție întoarce un tablou nou de obiecte Anomalie, câte unul pentru fiecare înregistrare semnalată de regulă. Pentru intrare goală sau fără semnalări, rezultatul este `[]`.
- `configuratie` este un obiect cu parametrii regulii. Dacă lipsesc parametri necesari, propunem o eroare explicită de configurare. Nu presupunem praguri implicite.
- Pentru date incomplete, detectorul omite doar înregistrările cărora le lipsește o valoare necesară verificării sau rezultatului. Valorile absente, `null`, textele goale și valorile invalide nu se înlocuiesc cu zero. Zero numeric nu înseamnă valoare lipsă. Câmpurile opționale pot lipsi.
- Detectoarele nu modifică ordinea, conținutul sau obiectele interne ale intrărilor, inclusiv configurația. Funcționează independent de modelul ML.

## Exemplu cu două înregistrări și un singur cod

```js
const avize = [
  { recordId: "r1", permitId: "AV-X", vehicleId: "v1", operatorId: "op1",
    timestamp: "2026-12-10T09:00:00+02:00", volume: 8.5, transportType: "exemplu" },
  { recordId: "r2", permitId: "AV-X", vehicleId: "v1", operatorId: "op1",
    timestamp: "2026-12-10T09:00:00+02:00", volume: 8.5, transportType: "exemplu" }
];

// Rezultat posibil pentru detecteazaDuplicate(avize) dacă se semnalează întreaga grupă.
const anomalii = [
  { recordId: "r1", permitId: "AV-X", type: "DUPLICATE",
    explanation: "Codul AV-X apare și în înregistrarea r2.", evidence: { alteInregistrari: ["r2"] } },
  { recordId: "r2", permitId: "AV-X", type: "DUPLICATE",
    explanation: "Codul AV-X apare și în înregistrarea r1.", evidence: { alteInregistrari: ["r1"] } }
];
```

Rămân de stabilit maparea sursei, generarea identificatorilor interni, parametrii regulilor, selecția înregistrărilor semnalate pentru duplicate și structura dovezilor pentru fiecare tip.
