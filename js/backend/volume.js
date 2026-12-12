// Respingem textele goale sau formate doar din spatii.
function textValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

// Calculam percentila pentru o proportie intre 0 si 1, pe volume deja sortate.
function percentila(volumeSortate, proportie) {
  const numarVolume = volumeSortate.length;
  const ultimulIndice = numarVolume - 1;
  const pozitie = ultimulIndice * proportie;
  const indiceStanga = Math.floor(pozitie);
  const indiceDreapta = Math.ceil(pozitie);

  // Partea fractionara arata cat avansam de la valoarea din stanga spre cea din dreapta.
  // La o pozitie intreaga, cei doi indici coincid.
  const parteFractionara = pozitie - indiceStanga;
  const volumStanga = volumeSortate[indiceStanga];
  const volumDreapta = volumeSortate[indiceDreapta];
  const diferenta = volumDreapta - volumStanga;
  const crestere = parteFractionara * diferenta;
  return volumStanga + crestere;
}

// Semnalam volumele care depasesc pragul calculat pentru tipul lor de transport.
export function detecteazaVolume(avize, configuratie = {}) {
  const { multiplicatorIQR = 1.5, esantionMinim = 20 } = configuratie;
  if (!Number.isFinite(multiplicatorIQR) || multiplicatorIQR < 0) {
    throw new RangeError('multiplicatorIQR trebuie să fie un număr finit nenegativ.');
  }
  if (!Number.isInteger(esantionMinim) || esantionMinim < 1) {
    throw new RangeError('esantionMinim trebuie să fie un întreg pozitiv.');
  }

  // Grupam avizele valide pentru a compara transporturi de acelasi tip.
  const avizePeCategorii = new Map();
  for (const aviz of avize) {
    if (aviz === null || aviz === undefined) {
      continue;
    }
    if (!textValid(aviz.recordId) || !textValid(aviz.permitId)) {
      continue;
    }

    const tipTransport = aviz.transportType;
    if (!textValid(tipTransport) || !Number.isFinite(aviz.volume) || aviz.volume < 0) {
      continue;
    }

    if (!avizePeCategorii.has(tipTransport)) {
      avizePeCategorii.set(tipTransport, []);
    }
    avizePeCategorii.get(tipTransport).push(aviz);
  }

  const anomalii = [];
  for (const [tipTransport, avizeCategorie] of avizePeCategorii) {
    const numarVolume = avizeCategorie.length;
    if (numarVolume < esantionMinim) {
      continue;
    }

    // Sortam separat valorile numerice pentru a pastra ordinea avizelor.
    const volumeSortate = [];
    for (const aviz of avizeCategorie) {
      volumeSortate.push(aviz.volume);
    }
    volumeSortate.sort((primulVolum, alDoileaVolum) => primulVolum - alDoileaVolum);

    // Intervalul dintre quartile acopera jumatatea centrala a valorilor.
    const quartilaInferioara = percentila(volumeSortate, 0.25);
    const quartilaSuperioara = percentila(volumeSortate, 0.75);
    const intervalInterquartil = quartilaSuperioara - quartilaInferioara;
    if (intervalInterquartil === 0) {
      // Cand quartilele coincid, chiar si o crestere mica ar declansa o alerta.
      continue;
    }

    const marja = multiplicatorIQR * intervalInterquartil;
    const pragVolum = quartilaSuperioara + marja;

    // Generam o anomalie doar pentru depasiri stricte ale pragului categoriei.
    for (const aviz of avizeCategorie) {
      if (aviz.volume <= pragVolum) {
        continue;
      }
      anomalii.push({
        recordId: aviz.recordId,
        permitId: aviz.permitId,
        type: 'VOLUME',
        explanation: `Volumul de ${aviz.volume} m³ depășește pragul statistic estimat de ${pragVolum} m³ pentru categoria ${tipTransport}.`,
        evidence: {
          volume: aviz.volume,
          transportType: tipTransport,
          threshold: pragVolum,
          q1: quartilaInferioara,
          q3: quartilaSuperioara,
          iqr: intervalInterquartil,
          sampleSize: numarVolume,
        },
      });
    }
  }
  return anomalii;
}
