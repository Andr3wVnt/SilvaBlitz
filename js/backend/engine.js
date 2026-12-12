import { detecteazaDuplicate } from './duplicates.js';
import { detecteazaVolume } from './volume.js';
import { detecteazaFrecventa } from './frequency.js';
import { detecteazaActivitateNocturna } from './night.js';

export function analizeazaAvize(avize, configuratie = {}) {
  // Analizam toate zilele impreuna ca sa gasim si codurile repetate intre zile.
  const anomalii = detecteazaDuplicate(avize).concat(
    detecteazaVolume(avize, configuratie.volume),
    detecteazaFrecventa(avize, configuratie.frecventa),
    detecteazaActivitateNocturna(avize, configuratie.noapte),
  );

  const anomaliiPeTip = { DUPLICATE: 0, VOLUME: 0, FREQUENCY: 0, NIGHT: 0 };
  const anomaliiPeInregistrare = new Map();
  for (const anomalie of anomalii) {
    anomaliiPeTip[anomalie.type]++;
    if (!anomaliiPeInregistrare.has(anomalie.recordId)) {
      anomaliiPeInregistrare.set(anomalie.recordId, []);
    }
    anomaliiPeInregistrare.get(anomalie.recordId).push(anomalie);
  }

  // Pastram ordinea initiala si fiecare aparitie a aceluiasi cod de aviz.
  const avizeSuspecte = [];
  for (const aviz of avize) {
    const semnalari = anomaliiPeInregistrare.get(aviz?.recordId);
    if (semnalari) {
      avizeSuspecte.push({ aviz, anomalii: semnalari });
    }
  }

  return {
    anomalii,
    avizeSuspecte,
    statistici: {
      totalInregistrari: avize.length,
      totalSuspecte: avizeSuspecte.length,
      totalAnomalii: anomalii.length,
      anomaliiPeTip,
    },
  };
}
