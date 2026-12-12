function identificatorValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

export function detecteazaDuplicate(avize) {
  const grupuri = new Map();
  for (const aviz of avize) {
    if (!identificatorValid(aviz?.permitId) || !identificatorValid(aviz.recordId)) continue;

    const cod = aviz.permitId;
    if (!grupuri.has(cod)) grupuri.set(cod, []);
    grupuri.get(cod).push(aviz);
  }

  const anomalii = [];
  for (const [cod, grup] of grupuri) {
    if (grup.length < 2) continue;

    const vehicule = new Set();
    const operatori = new Set();
    for (const aviz of grup) {
      if (identificatorValid(aviz.vehicleId)) vehicule.add(aviz.vehicleId);
      if (identificatorValid(aviz.operatorId)) operatori.add(aviz.operatorId);
    }

    const dovezi = {
      occurrenceCount: grup.length,
      distinctVehicleCount: vehicule.size,
      distinctOperatorCount: operatori.size,
    };
    const explicatie = `Codul ${cod} apare în ${grup.length} înregistrări.`;
    for (const aviz of grup) {
      anomalii.push({
        recordId: aviz.recordId,
        permitId: cod,
        type: 'DUPLICATE',
        explanation: explicatie,
        evidence: { ...dovezi },
      });
    }
  }
  return anomalii;
}
