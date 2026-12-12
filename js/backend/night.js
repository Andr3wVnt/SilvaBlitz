const formatLocal = new Intl.DateTimeFormat('ro-RO', {
  timeZone: 'Europe/Bucharest',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
});

function textValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

function dataNoptii(timestamp, oraInceput, oraSfarsit) {
  const formatISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
  if (typeof timestamp !== 'string' || !formatISO.test(timestamp)) {
    return null;
  }

  // Date.parse poate muta o zi inexistenta in luna urmatoare.
  const timp = Date.parse(timestamp);
  const data = timestamp.slice(0, 10);
  if (!Number.isFinite(timp) || timestamp.slice(11, 13) === '24') {
    return null;
  }
  if (new Date(data).toISOString().slice(0, 10) !== data) {
    return null;
  }

  const local = {};
  for (const parte of formatLocal.formatToParts(timp)) {
    local[parte.type] = parte.value;
  }
  const ora = Number(local.hour);
  const zi = `${local.year}-${local.month}-${local.day}`;
  if (oraInceput < oraSfarsit) {
    if (ora >= oraInceput && ora < oraSfarsit) {
      return zi;
    }
    return null;
  }
  if (ora >= oraInceput) {
    return zi;
  }
  if (ora < oraSfarsit) {
    // Dupa miezul noptii folosim ziua in care a inceput noaptea.
    const ieri = new Date(zi);
    ieri.setUTCDate(ieri.getUTCDate() - 1);
    return ieri.toISOString().slice(0, 10);
  }
  return null;
}

export function detecteazaActivitateNocturna(avize, configuratie = {}) {
  const { oraInceput = 22, oraSfarsit = 6, minimAvize = 3 } = configuratie;
  for (const ora of [oraInceput, oraSfarsit]) {
    if (!Number.isInteger(ora) || ora < 0 || ora > 23) {
      throw new RangeError('Orele trebuie sa fie intregi intre 0 si 23.');
    }
  }
  if (oraInceput === oraSfarsit) {
    throw new RangeError('Orele de inceput si sfarsit trebuie sa difere.');
  }
  if (!Number.isInteger(minimAvize) || minimAvize < 1) {
    throw new RangeError('minimAvize trebuie sa fie un intreg pozitiv.');
  }

  const grupuri = new Map();
  const inregistrariVazute = new Set();
  for (const aviz of avize) {
    if (!aviz || !textValid(aviz.recordId) || !textValid(aviz.permitId) || !textValid(aviz.vehicleId)) {
      continue;
    }
    const noapte = dataNoptii(aviz.timestamp, oraInceput, oraSfarsit);
    if (!noapte || inregistrariVazute.has(aviz.recordId)) {
      continue;
    }
    inregistrariVazute.add(aviz.recordId);

    const cheie = noapte + ':' + aviz.vehicleId;
    if (!grupuri.has(cheie)) {
      grupuri.set(cheie, { noapte, avize: [], coduri: new Set() });
    }
    const grup = grupuri.get(cheie);
    grup.avize.push(aviz);
    grup.coduri.add(aviz.permitId);
  }

  const anomalii = [];
  for (const grup of grupuri.values()) {
    const numarCoduri = grup.coduri.size;
    if (numarCoduri < minimAvize) {
      continue;
    }
    // Numaram codurile distincte, dar semnalam toate inregistrarile grupului.
    for (const aviz of grup.avize) {
      anomalii.push({
        recordId: aviz.recordId,
        permitId: aviz.permitId,
        type: 'NIGHT',
        explanation: `În noaptea de ${grup.noapte}, pentru vehiculul ${aviz.vehicleId} s-au înregistrat ${numarCoduri} coduri distincte de aviz.`,
        evidence: {
          vehicleId: aviz.vehicleId, nightDate: grup.noapte, permitCount: numarCoduri,
          startHour: oraInceput, endHour: oraSfarsit, minPermits: minimAvize,
        },
      });
    }
  }
  return anomalii;
}
