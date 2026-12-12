function textValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

// Cerem un decalaj explicit pentru a nu depinde de fusul orar al calculatorului.
function timpInMilisecunde(timestamp) {
  const format = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
  if (typeof timestamp !== 'string' || !format.test(timestamp)) {
    return NaN;
  }

  // Date.parse poate muta o zi inexistenta in luna urmatoare.
  const data = timestamp.slice(0, 10);
  const timp = Date.parse(timestamp);
  if (!Number.isFinite(timp) || new Date(data).toISOString().slice(0, 10) !== data) {
    return NaN;
  }
  return timp;
}

export function detecteazaFrecventa(avize, configuratie = {}) {
  const { minimAvize = 3, intervalMinute = 10 } = configuratie;
  if (!Number.isInteger(minimAvize) || minimAvize < 1) {
    throw new RangeError('minimAvize trebuie să fie un întreg pozitiv.');
  }
  if (!Number.isFinite(intervalMinute) || intervalMinute <= 0) {
    throw new RangeError('intervalMinute trebuie să fie un număr finit pozitiv.');
  }
  const intervalMaxim = intervalMinute * 60_000;

  const avizePeVehicul = new Map();
  for (const aviz of avize) {
    if (!aviz || !textValid(aviz.recordId) || !textValid(aviz.permitId) || !textValid(aviz.vehicleId)) {
      continue;
    }
    const timp = timpInMilisecunde(aviz.timestamp);
    if (!Number.isFinite(timp)) {
      continue;
    }

    if (!avizePeVehicul.has(aviz.vehicleId)) {
      avizePeVehicul.set(aviz.vehicleId, []);
    }
    avizePeVehicul.get(aviz.vehicleId).push({ aviz, timp });
  }

  const anomalii = [];
  for (const [vehicul, grupa] of avizePeVehicul) {
    grupa.sort((primul, alDoilea) => primul.timp - alDoilea.timp);
    const aparitiiPeCod = new Map();
    let stanga = 0;
    let urmatorDeSemnalat = 0;

    for (let dreapta = 0; dreapta < grupa.length; dreapta++) {
      const ultimul = grupa[dreapta];
      const cod = ultimul.aviz.permitId;
      const aparitii = aparitiiPeCod.get(cod) ?? 0;
      aparitiiPeCod.set(cod, aparitii + 1);

      // Numaram impreuna toate avizele emise in acelasi moment.
      if (grupa[dreapta + 1]?.timp === ultimul.timp) {
        continue;
      }

      while (ultimul.timp - grupa[stanga].timp > intervalMaxim) {
        const codExpirat = grupa[stanga].aviz.permitId;
        const ramase = aparitiiPeCod.get(codExpirat) - 1;
        if (ramase === 0) {
          aparitiiPeCod.delete(codExpirat);
        } else {
          aparitiiPeCod.set(codExpirat, ramase);
        }
        stanga++;
      }

      const numarCoduri = aparitiiPeCod.size;
      if (numarCoduri < minimAvize) {
        continue;
      }

      const primul = grupa[stanga];
      const durataMinute = (ultimul.timp - primul.timp) / 60_000;
      const explicatie = `Pentru vehiculul ${vehicul}, numărul de coduri distincte de aviz în cel mult ${intervalMinute} minute este ${numarCoduri}.`;

      // Sarim peste avizele deja semnalate si peste cele iesite din fereastra.
      urmatorDeSemnalat = Math.max(urmatorDeSemnalat, stanga);
      while (urmatorDeSemnalat <= dreapta) {
        const aviz = grupa[urmatorDeSemnalat].aviz;
        anomalii.push({
          recordId: aviz.recordId,
          permitId: aviz.permitId,
          type: 'FREQUENCY',
          explanation: explicatie,
          evidence: {
            vehicleId: vehicul,
            permitCount: numarCoduri,
            intervalMinutes: durataMinute,
            windowStart: primul.aviz.timestamp,
            windowEnd: ultimul.aviz.timestamp,
          },
        });
        urmatorDeSemnalat++;
      }
    }
  }
  return anomalii;
}
