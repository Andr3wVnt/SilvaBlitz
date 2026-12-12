function textValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

function timpInMilisecunde(timestamp) {
  if (typeof timestamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(timestamp)) {
    return NaN;
  }

  // Cerem un fus orar explicit si respingem ora 24, pe care Date.parse o accepta.
  const fusOrar = timestamp.match(/Z$|[+-]\d{2}:\d{2}$/);
  if (!fusOrar || timestamp.slice(11, 13) === '24') {
    return NaN;
  }

  // Dupa minute pot urma secundele, eventual cu fractiuni de secunda.
  const secunde = timestamp.slice(16, fusOrar.index);
  if (secunde !== '' && !/^:\d{2}(\.\d+)?$/.test(secunde)) {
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
  let minimAvize = configuratie.minimAvize;
  let intervalMinute = configuratie.intervalMinute;
  if (minimAvize === undefined) {
    minimAvize = 3;
  }
  if (intervalMinute === undefined) {
    intervalMinute = 10;
  }

  if (!Number.isInteger(minimAvize) || minimAvize < 1) {
    throw new RangeError('minimAvize trebuie să fie un întreg pozitiv.');
  }
  if (!Number.isFinite(intervalMinute) || intervalMinute <= 0) {
    throw new RangeError('intervalMinute trebuie să fie un număr finit pozitiv.');
  }
  const intervalMaxim = intervalMinute * 60_000;

  // 1. Grupam avizele valide dupa vehicul.
  const avizePeVehicul = new Map();
  for (const aviz of avize) {
    if (!aviz || !textValid(aviz.recordId) || !textValid(aviz.permitId) || !textValid(aviz.vehicleId)) {
      continue;
    }
    const timp = timpInMilisecunde(aviz.timestamp);
    if (!Number.isFinite(timp)) {
      continue;
    }

    const codVehicul = aviz.vehicleId;
    if (!avizePeVehicul.has(codVehicul)) {
      avizePeVehicul.set(codVehicul, []);
    }
    const avizeVehicul = avizePeVehicul.get(codVehicul);
    avizeVehicul.push({ aviz: aviz, timp: timp });
  }

  const anomalii = [];
  for (const codVehicul of avizePeVehicul.keys()) {
    // 2. Sortam cronologic avizele vehiculului.
    const avizeVehicul = avizePeVehicul.get(codVehicul);
    avizeVehicul.sort(function (primul, alDoilea) {
      return primul.timp - alDoilea.timp;
    });

    // 3. Cautam intervalele suspecte folosind doi indici.
    const aparitiiPeCod = new Map();
    let indiceStanga = 0;
    let indiceUrmatorNesemnalat = 0;

    for (let indiceDreapta = 0; indiceDreapta < avizeVehicul.length; indiceDreapta++) {
      const ultimul = avizeVehicul[indiceDreapta];
      const timpCurent = ultimul.timp;
      const codAviz = ultimul.aviz.permitId;
      if (!aparitiiPeCod.has(codAviz)) {
        aparitiiPeCod.set(codAviz, 0);
      }
      const aparitii = aparitiiPeCod.get(codAviz);
      aparitiiPeCod.set(codAviz, aparitii + 1);

      // Verificam pragul abia dupa ce am inclus toate avizele emise simultan.
      const indiceUrmator = indiceDreapta + 1;
      if (indiceUrmator < avizeVehicul.length && avizeVehicul[indiceUrmator].timp === timpCurent) {
        continue;
      }

      let diferentaTimp = timpCurent - avizeVehicul[indiceStanga].timp;
      while (diferentaTimp > intervalMaxim) {
        const codExpirat = avizeVehicul[indiceStanga].aviz.permitId;
        const aparitiiRamase = aparitiiPeCod.get(codExpirat) - 1;
        if (aparitiiRamase === 0) {
          aparitiiPeCod.delete(codExpirat);
        } else {
          aparitiiPeCod.set(codExpirat, aparitiiRamase);
        }
        indiceStanga++;
        diferentaTimp = timpCurent - avizeVehicul[indiceStanga].timp;
      }

      const numarAvizeDistincte = aparitiiPeCod.size;
      if (numarAvizeDistincte < minimAvize) {
        continue;
      }

      // 4. Generam anomalii doar pentru avizele inca nesemnalate din interval.
      if (indiceUrmatorNesemnalat < indiceStanga) {
        indiceUrmatorNesemnalat = indiceStanga;
      }
      const primul = avizeVehicul[indiceStanga];
      const durataMinute = diferentaTimp / 60_000;
      const explicatie = `Pentru vehiculul ${codVehicul}, numărul de coduri distincte de aviz în cel mult ${intervalMinute} minute este ${numarAvizeDistincte}.`;

      while (indiceUrmatorNesemnalat <= indiceDreapta) {
        const aviz = avizeVehicul[indiceUrmatorNesemnalat].aviz;
        anomalii.push({
          recordId: aviz.recordId,
          permitId: aviz.permitId,
          type: 'FREQUENCY',
          explanation: explicatie,
          evidence: {
            vehicleId: codVehicul,
            permitCount: numarAvizeDistincte,
            intervalMinutes: durataMinute,
            windowStart: primul.aviz.timestamp,
            windowEnd: ultimul.aviz.timestamp,
          },
        });
        indiceUrmatorNesemnalat++;
      }
    }
  }
  return anomalii;
}
