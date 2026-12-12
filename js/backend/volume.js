function textValid(valoare) {
  return typeof valoare === 'string' && valoare.trim() !== '';
}

// Interpolăm liniar între vecinii poziției (n - 1) * p, cu indici de la zero.
function percentila(volume, p) {
  const pozitie = (volume.length - 1) * p;
  const indice = Math.floor(pozitie);
  const stanga = volume[indice];
  return stanga + (pozitie - indice) * (volume[Math.ceil(pozitie)] - stanga);
}

export function detecteazaVolume(avize, configuratie = {}) {
  const { multiplicatorIQR = 1.5, esantionMinim = 20 } = configuratie;
  if (!Number.isFinite(multiplicatorIQR) || multiplicatorIQR < 0) {
    throw new RangeError('multiplicatorIQR trebuie să fie un număr finit nenegativ.');
  }
  if (!Number.isInteger(esantionMinim) || esantionMinim < 1) {
    throw new RangeError('esantionMinim trebuie să fie un întreg pozitiv.');
  }

  const grupuri = new Map();
  for (const aviz of avize) {
    if (!textValid(aviz?.recordId) || !textValid(aviz.permitId)) continue;
    const categorie = aviz.transportType;
    if (!textValid(categorie) || !Number.isFinite(aviz.volume) || aviz.volume < 0) continue;

    if (!grupuri.has(categorie)) grupuri.set(categorie, []);
    grupuri.get(categorie).push(aviz);
  }

  const anomalii = [];
  for (const [categorie, grup] of grupuri) {
    if (grup.length < esantionMinim) continue;

    const volume = grup.map(aviz => aviz.volume).sort((a, b) => a - b);
    const q1 = percentila(volume, 0.25);
    const q3 = percentila(volume, 0.75);
    const iqr = q3 - q1;
    // Fără dispersie între quartile, evităm semnalarea oricărei mici creșteri.
    if (iqr === 0) continue;

    const prag = q3 + multiplicatorIQR * iqr;
    for (const aviz of grup) {
      if (aviz.volume <= prag) continue;
      anomalii.push({
        recordId: aviz.recordId,
        permitId: aviz.permitId,
        type: 'VOLUME',
        explanation: `Volumul de ${aviz.volume} m³ depășește pragul statistic estimat de ${prag} m³ pentru categoria ${categorie}.`,
        evidence: {
          volume: aviz.volume,
          transportType: categorie,
          threshold: prag,
          q1, q3, iqr,
          sampleSize: grup.length,
        },
      });
    }
  }
  return anomalii;
}
