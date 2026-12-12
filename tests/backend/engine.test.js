import test from 'node:test';
import assert from 'node:assert/strict';
import { analizeazaAvize } from '../../js/backend/engine.js';

const primul = {
  recordId: 'r1', permitId: 'A', vehicleId: 'v1', operatorId: 'op1',
  timestamp: '2026-12-10T12:00+02:00', volume: 1, transportType: 'auto',
};
const alDoilea = { ...primul, recordId: 'r2', permitId: 'B', timestamp: '2026-12-10T12:15+02:00', volume: 2 };

test('Lista goala produce liste goale si contoare zero', () => {
  assert.deepEqual(analizeazaAvize([]), {
    anomalii: [],
    avizeSuspecte: [],
    statistici: {
      totalInregistrari: 0, totalSuspecte: 0, totalAnomalii: 0,
      anomaliiPeTip: { DUPLICATE: 0, VOLUME: 0, FREQUENCY: 0, NIGHT: 0 },
    },
  });
});

test('Avizele normale intra doar in totalul inregistrarilor', () => {
  const rezultat = analizeazaAvize([primul, alDoilea]);
  assert.deepEqual(rezultat.anomalii, []);
  assert.deepEqual(rezultat.avizeSuspecte, []);
  assert.equal(rezultat.statistici.totalInregistrari, 2);
  assert.equal(rezultat.statistici.totalSuspecte, 0);
});

test('Pastreaza separat ambele aparitii ale unui cod din zile diferite', () => {
  const copie = { ...primul, recordId: 'r3', timestamp: '2026-12-11T12:00+02:00' };
  const rezultat = analizeazaAvize([copie, alDoilea, primul]);
  assert.deepEqual(rezultat.statistici, {
    totalInregistrari: 3, totalSuspecte: 2, totalAnomalii: 2,
    anomaliiPeTip: { DUPLICATE: 2, VOLUME: 0, FREQUENCY: 0, NIGHT: 0 },
  });
  assert.deepEqual(rezultat.avizeSuspecte.map(grup => grup.aviz), [copie, primul]);
  for (const grup of rezultat.avizeSuspecte) {
    assert.equal(grup.anomalii.length, 1);
    assert.equal(grup.anomalii[0].recordId, grup.aviz.recordId);
    assert.deepEqual(grup.anomalii[0].evidence, {
      occurrenceCount: 2, distinctVehicleCount: 1, distinctOperatorCount: 1,
    });
  }
});

test('Transmite configuratia fiecarei reguli si pastreaza toate semnalarile pe inregistrare', () => {
  const mare = { ...primul, recordId: 'r3', vehicleId: 'v2', volume: 3 };
  const rezultat = analizeazaAvize([primul, alDoilea, mare], {
    volume: { esantionMinim: 3, multiplicatorIQR: 0 },
    frecventa: { minimAvize: 2, intervalMinute: 15 },
    noapte: { oraInceput: 12, oraSfarsit: 13, minimAvize: 2 },
  });
  assert.deepEqual(rezultat.statistici, {
    totalInregistrari: 3, totalSuspecte: 3, totalAnomalii: 7,
    anomaliiPeTip: { DUPLICATE: 2, VOLUME: 1, FREQUENCY: 2, NIGHT: 2 },
  });
  const [a, b, c] = rezultat.avizeSuspecte;
  assert.equal(a.aviz, primul);
  assert.equal(b.aviz, alDoilea);
  assert.equal(c.aviz, mare);
  assert.deepEqual(a.anomalii.map(x => x.type), ['DUPLICATE', 'FREQUENCY', 'NIGHT']);
  assert.deepEqual(b.anomalii.map(x => x.type), ['FREQUENCY', 'NIGHT']);
  assert.deepEqual(c.anomalii.map(x => x.type), ['DUPLICATE', 'VOLUME']);
  assert.equal(c.anomalii[1].evidence.threshold, 2.5);
  assert.equal(rezultat.anomalii.length, 7);
  for (const { aviz, anomalii } of rezultat.avizeSuspecte) {
    for (const anomalie of anomalii) {
      assert.equal(anomalie.recordId, aviz.recordId);
      assert.ok(rezultat.anomalii.includes(anomalie));
      assert.ok(anomalie.explanation);
      assert.ok(anomalie.evidence);
    }
  }
});
