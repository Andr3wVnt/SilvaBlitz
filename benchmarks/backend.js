import { performance } from 'node:perf_hooks';
import { analizeazaAvize } from '../js/backend/engine.js';
import { calculeazaRisc } from '../js/backend/risk.js';

function genereazaAviz(_, i) {
  const pozitie = i % 100;
  const grup = Math.floor(i / 100);
  // Primele trei avize din grup apar în aceeași noapte, pe același vehicul.
  const timestamp = [
    '2026-12-10T23:56:00+02:00',
    '2026-12-11T00:00:00+02:00',
    '2026-12-11T00:05:00+02:00',
  ][pozitie] ?? '2026-12-11T12:00:00+02:00';
  return {
    recordId: 'r' + i,
    permitId: 'p' + (pozitie === 3 ? i - 3 : i),
    vehicleId: pozitie < 3 ? 'noapte' + grup : 'zi' + i,
    operatorId: 'op' + (i % 500),
    timestamp,
    volume: pozitie === 0 ? 100 : 10 + (i * 7) % 13,
    transportType: 'tip' + (grup % 5),
  };
}

for (const n of [25000, 100000, 570000]) {
  const avize = Array.from({ length: n }, genereazaAviz);
  const durate = [];
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    const analiza = analizeazaAvize(avize);
    const clasament = calculeazaRisc(analiza.avizeSuspecte);
    durate.push(performance.now() - start);
    if (clasament.length !== n * 4 / 100 || analiza.statistici.totalAnomalii !== n * 9 / 100) {
      throw new Error('Număr neașteptat de avize suspecte sau anomalii');
    }
  }
  console.log(n, 'avize, durate (ms)', durate, 'mediana (ms)', durate.sort((a, b) => a - b)[1]);
}
