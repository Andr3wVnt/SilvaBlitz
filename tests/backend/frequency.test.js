import test from 'node:test';
import assert from 'node:assert/strict';
import { detecteazaFrecventa } from '../../js/backend/frequency.js';

function aviz(id, ora, cod = id) {
  return { recordId: id, permitId: cod, vehicleId: 'v1', timestamp: `2026-12-10T${ora}+02:00` };
}

const primul = aviz('a', '09:00:00');
const alDoilea = aviz('b', '09:05:00');
const ultimul = aviz('c', '09:10:00');

test('Separă vehiculele și ignoră seriile prea scurte sau prea rare', () => {
  assert.deepEqual(detecteazaFrecventa([]), []);
  const altVehicul = { ...ultimul, vehicleId: 'v2' };
  const tarziu = aviz('d', '09:10:00.001');
  assert.deepEqual(detecteazaFrecventa([primul, alDoilea, altVehicul, tarziu]), []);
});

test('Include limita de zece minute și păstrează intrarea intactă', () => {
  const lista = Object.freeze([ultimul, primul, alDoilea].map(Object.freeze));
  const rezultat = detecteazaFrecventa(lista);
  assert.equal(rezultat.length, 3);
  for (const aviz of lista) {
    const anomalie = rezultat.find(element => element.recordId === aviz.recordId);
    assert.equal(anomalie.permitId, aviz.permitId);
    assert.equal(anomalie.type, 'FREQUENCY');
    assert.match(anomalie.explanation, /coduri distincte/);
    assert.deepEqual(anomalie.evidence, {
      vehicleId: 'v1', permitCount: 3, intervalMinutes: 10,
      windowStart: primul.timestamp, windowEnd: ultimul.timestamp,
    });
  }
});

test('Numără codul o dată și semnalează fiecare apariție din fereastră', () => {
  const copie = aviz('d', '09:03:00', 'a');
  const lista = [primul, copie, alDoilea];
  assert.deepEqual(detecteazaFrecventa(lista), []);
  const rezultat = detecteazaFrecventa([...lista, ultimul, aviz('e', '09:12:00', 'c')]);
  assert.deepEqual(rezultat.map(a => a.recordId), ['a', 'd', 'b', 'c', 'e']);
  assert.ok(rezultat.every(a => a.evidence.permitCount === 3));
});

test('Ferestrele suprapuse au dovezi proprii și nu repetă înregistrările', () => {
  const final = aviz('d', '09:15:00');
  const lista = [aviz('x', '08:30:00'), primul, alDoilea, ultimul, final, aviz('y', '09:30:00')];
  const rezultat = detecteazaFrecventa(lista);
  assert.deepEqual(rezultat.map(a => a.recordId), ['a', 'b', 'c', 'd']);
  assert.equal(rezultat[0].evidence.windowEnd, ultimul.timestamp);
  assert.equal(rezultat[3].evidence.windowStart, alDoilea.timestamp);
  assert.equal(rezultat[3].evidence.windowEnd, final.timestamp);
});

test('Calculează durata peste miezul nopții folosind decalajele explicite', () => {
  const ieri = { ...primul, timestamp: '2026-12-09T23:58:00+02:00' };
  const azi = aviz('b', '00:01:00');
  const final = { ...ultimul, timestamp: '2026-12-09T22:02:30Z' };
  const rezultat = detecteazaFrecventa([final, ieri, azi]);
  assert.equal(rezultat.length, 3);
  assert.equal(rezultat[0].evidence.intervalMinutes, 4.5);
});

test('Omite identificatorii invalizi, datele imposibile și orele fără decalaj', () => {
  const lista = [null, undefined, primul, alDoilea];
  for (const camp of ['recordId', 'permitId', 'vehicleId', 'timestamp']) {
    for (const valoare of [undefined, ' ', 42, null]) {
      lista.push({ ...ultimul, [camp]: valoare });
    }
  }
  lista.push({ ...ultimul, timestamp: '2026-12-10T09:10:00' });
  assert.deepEqual(detecteazaFrecventa(lista), []);
  for (const timestamp of ['invalid', '2026-02-30T09:00:00+02:00', '2026-12-10T24:00:00Z']) {
    assert.deepEqual(detecteazaFrecventa([{ ...primul, timestamp }], { minimAvize: 1 }), []);
  }
});

test('Ambele praguri sunt configurabile', () => {
  const lista = [primul, alDoilea];
  const configuratie = Object.freeze({ minimAvize: 2, intervalMinute: 5 });
  assert.equal(detecteazaFrecventa(lista, configuratie).length, 2);
  assert.deepEqual(detecteazaFrecventa(lista, { minimAvize: 2, intervalMinute: 4 }), []);
});

test('Respinge pragurile invalide', () => {
  for (const valoare of [0, -1, Infinity, NaN, '3']) {
    assert.throws(() => detecteazaFrecventa([], { minimAvize: valoare }), RangeError);
    assert.throws(() => detecteazaFrecventa([], { intervalMinute: valoare }), RangeError);
  }
  assert.throws(() => detecteazaFrecventa([], { minimAvize: 2.5 }), RangeError);
});

test('Dovezile includ toate codurile emise simultan', () => {
  const lista = ['a', 'b', 'c', 'd'].map(id => aviz(id, '09:00:00'));
  const rezultat = detecteazaFrecventa(lista);
  assert.equal(rezultat.length, 4);
  assert.ok(rezultat.every(a => a.evidence.permitCount === 4 && a.evidence.intervalMinutes === 0));
});
