// Ignoram identificatorii goi, dar pastram textul original pentru comparatii.
function identificatorValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

// Semnalam fiecare aviz al carui cod apare de cel putin doua ori.
export function detecteazaDuplicate(avize) {
  // Grupam dupa codul exact, indiferent de ziua transportului.
  const avizePeCod = new Map();
  for (const aviz of avize) {
    if (aviz === null || aviz === undefined) {
      continue;
    }
    if (!identificatorValid(aviz.permitId) || !identificatorValid(aviz.recordId)) {
      continue;
    }

    const codAviz = aviz.permitId;
    if (!avizePeCod.has(codAviz)) {
      avizePeCod.set(codAviz, []);
    }
    avizePeCod.get(codAviz).push(aviz);
  }

  const anomalii = [];
  for (const [codAviz, avizeCuAcelasiCod] of avizePeCod) {
    const numarAparitii = avizeCuAcelasiCod.length;
    if (numarAparitii < 2) {
      continue;
    }

    // Un Set numara fiecare identificator valid o singura data pe cod.
    const vehiculeDistincte = new Set();
    const operatoriDistincti = new Set();
    for (const aviz of avizeCuAcelasiCod) {
      if (identificatorValid(aviz.vehicleId)) {
        vehiculeDistincte.add(aviz.vehicleId);
      }
      if (identificatorValid(aviz.operatorId)) {
        operatoriDistincti.add(aviz.operatorId);
      }
    }

    // Includem aceleasi statistici in fiecare anomalie, inclusiv la prima aparitie.
    const explicatie = `Codul ${codAviz} apare în ${numarAparitii} înregistrări.`;
    for (const aviz of avizeCuAcelasiCod) {
      anomalii.push({
        recordId: aviz.recordId,
        permitId: codAviz,
        type: 'DUPLICATE',
        explanation: explicatie,
        evidence: {
          occurrenceCount: numarAparitii,
          distinctVehicleCount: vehiculeDistincte.size,
          distinctOperatorCount: operatoriDistincti.size,
        },
      });
    }
  }
  return anomalii;
}
