import test from 'node:test';
import assert from 'node:assert/strict';
import { detecteazaActivitateNocturna as detecteaza } from '../../js/backend/night.js';

function aviz(id, timestamp = '2026-12-31T22:00+02:00') {
  return { recordId: id, permitId: id, vehicleId: 'v1', timestamp };
}

const primul = aviz('a');
const miez = aviz('b', '2027-01-01T00:00+02:00');
const ultimul = aviz('c', '2027-01-01T05:59:59.999+02:00');

test('Include ora 22 și exclude ora 6 în noaptea dintre ani', () => {
  const lista = Object.freeze([miez, primul, ultimul, aviz('d', '2027-01-01T06:00+02:00'),
    aviz('e', '2026-12-31T21:59:59+02:00')].map(Object.freeze));
  const rezultat = detecteaza(lista);
  assert.deepEqual(rezultat.map(a => a.recordId), ['b', 'a', 'c']);
  for (const anomalie of rezultat) {
    assert.equal(anomalie.type, 'NIGHT');
    assert.equal(anomalie.permitId, anomalie.recordId);
    assert.match(anomalie.explanation, /coduri distincte/);
    assert.deepEqual(anomalie.evidence, {
      vehicleId: 'v1', nightDate: '2026-12-31', permitCount: 3,
      startHour: 22, endHour: 6, minPermits: 3,
    });
  }
});

test('Aplică ora de vară din România la marcajele UTC', () => {
  const lista = [aviz('a', '2026-07-01T19:00Z'), aviz('b', '2026-07-02T03:00Z')];
  assert.deepEqual(detecteaza(lista, { minimAvize: 1 }).map(a => a.recordId), ['a']);
});

test('Separă vehiculele și nopțile consecutive', () => {
  assert.deepEqual(detecteaza([]), []);
  assert.deepEqual(detecteaza([primul, miez, { ...ultimul, vehicleId: 'v2' },
    aviz('d', '2027-01-01T23:00+02:00')]), []);
});

test('Numără codul o dată și semnalează fiecare recordId o dată', () => {
  const lista = [primul, miez, { ...primul }, { ...primul, recordId: 'd' }];
  assert.deepEqual(detecteaza(lista), []);
  const rezultat = detecteaza([...lista, ultimul]);
  assert.deepEqual(rezultat.map(a => a.recordId), ['a', 'b', 'd', 'c']);
  assert.ok(rezultat.every(a => a.evidence.permitCount === 3));
});

test('Ignoră identificatorii și marcajele temporale invalide', () => {
  const lista = [null, {}, { ...primul, recordId: ' ' }, { ...primul, permitId: 1 },
    { ...primul, vehicleId: null }, aviz('b', '2026-02-30T23:00Z'),
    aviz('c', '2026-12-31T23:00'), aviz('d', '2026-12-31T24:00Z'), aviz('e', null)];
  assert.deepEqual(detecteaza(lista, { minimAvize: 1 }), []);
});

test('Aplică orele și pragul configurate', () => {
  const configuratie = Object.freeze({ oraInceput: 23, oraSfarsit: 7, minimAvize: 2 });
  const lista = [primul, miez, aviz('d', '2027-01-01T06:00+02:00')];
  assert.deepEqual(detecteaza(lista, configuratie).map(a => a.recordId), ['b', 'd']);
  assert.deepEqual(detecteaza(lista, { ...configuratie, oraInceput: 1 }), []);
});

test('Respinge configurațiile invalide', () => {
  for (const configuratie of [{ oraInceput: -1 }, { oraSfarsit: 24 }, { oraInceput: 6 },
    { oraSfarsit: 2.5 }, { minimAvize: 0 }, { minimAvize: '3' }]) {
    assert.throws(() => detecteaza([], configuratie), RangeError);
  }
});
