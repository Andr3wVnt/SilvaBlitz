import test from 'node:test';
import assert from 'node:assert/strict';
import { analizeazaAvize } from '../../js/backend/engine.js';
import { calculeazaRisc } from '../../js/backend/risk.js';

test('Avize din două zile, de la date normalizate la clasamentul de risc', () => {
  const avize = Array.from({ length: 20 }, (_, i) => ({
    recordId: 'r' + i, permitId: 'p' + i, vehicleId: 'v' + i, operatorId: 'op',
    timestamp: '2026-12-10T12:00:00+02:00', volume: 10 + i % 5,
    transportType: 'lemn', origin: 'depozit',
  }));
  function avizNocturn(id, ora) {
    return { ...avize[0], recordId: id, permitId: id, vehicleId: 'camion',
      timestamp: '2026-12-' + ora + ':00+02:00' };
  }
  // Ordinea de intrare diferă de cea cronologică.
  avize.push(
    avizNocturn('B', '11T00:05'),
    { ...avizNocturn('X', '11T00:00'), permitId: 'p0', volume: 100 },
    avizNocturn('A', '10T23:55'),
    { ...avize[1], recordId: 'C', permitId: 'C', volume: 90 },
  );
  const originale = structuredClone(avize);
  const { anomalii, avizeSuspecte, statistici } = analizeazaAvize(avize);
  const clasament = calculeazaRisc(avizeSuspecte);

  assert.deepEqual(statistici, {
    totalInregistrari: 24, totalSuspecte: 5, totalAnomalii: 10,
    anomaliiPeTip: { DUPLICATE: 2, VOLUME: 2, FREQUENCY: 3, NIGHT: 3 },
  });
  assert.deepEqual(avizeSuspecte.map(({ aviz }) => aviz.recordId), ['r0', 'B', 'X', 'A', 'C']);
  assert.deepEqual(clasament.map(({ aviz, scor, nivelRisc }) => [aviz.recordId, scor, nivelRisc]), [
    ['X', 100, 'HIGH'], ['B', 50, 'MEDIUM'], ['A', 50, 'MEDIUM'],
    ['r0', 40, 'MEDIUM'], ['C', 30, 'LOW'],
  ]);
  assert.deepEqual(clasament[0].punctePeTip, { DUPLICATE: 40, VOLUME: 30, FREQUENCY: 35, NIGHT: 15 });
  assert.deepEqual(avize, originale);
  for (const rezultat of clasament) {
    const { aviz } = rezultat;
    assert.equal(aviz, avize.find(a => a.recordId === aviz.recordId));
    assert.equal(rezultat.anomalii, avizeSuspecte.find(g => g.aviz === aviz).anomalii);
    for (const anomalie of rezultat.anomalii) {
      assert.ok(anomalii.includes(anomalie));
      assert.equal(anomalie.recordId, aviz.recordId);
      assert.equal(anomalie.permitId, aviz.permitId);
    }
  }
});
