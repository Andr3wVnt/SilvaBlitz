import test from 'node:test';
import assert from 'node:assert/strict';
import { detecteazaDuplicate } from '../../js/backend/duplicates.js';

function aviz(id, cod, vehicul = 'v1', operator = 'op1') {
  return { recordId: id, permitId: cod, vehicleId: vehicul, operatorId: operator };
}

test('Intrarea goală produce un tablou gol', () => {
  assert.deepEqual(detecteazaDuplicate([]), []);
});

test('Codurile unice nu produc anomalii', () => {
  assert.deepEqual(detecteazaDuplicate([aviz('r1', 'A'), aviz('r2', 'B')]), []);
});

test('Fiecare apariție a codului repetat produce o anomalie completă', () => {
  const rezultat = detecteazaDuplicate([aviz('r1', 'A'), aviz('r2', 'A')]);
  assert.deepEqual(rezultat, ['r1', 'r2'].map(id => ({
    recordId: id,
    permitId: 'A',
    type: 'DUPLICATE',
    explanation: 'Codul A apare în 2 înregistrări.',
    evidence: { occurrenceCount: 2, distinctVehicleCount: 1, distinctOperatorCount: 1 },
  })));
});

test('Grupurile intercalate au statistici separate', () => {
  const rezultat = detecteazaDuplicate([
    aviz('1', 'A'), aviz('2', 'B'), aviz('3', 'C'),
    aviz('4', 'B'), aviz('5', 'A'), aviz('6', 'B'),
  ]);
  assert.deepEqual(rezultat.map(a => [a.recordId, a.permitId, a.evidence.occurrenceCount]).sort(), [
    ['1', 'A', 2], ['2', 'B', 3], ['4', 'B', 3], ['5', 'A', 2], ['6', 'B', 3],
  ]);
});

test('Codurile absente sau invalide sunt ignorate', () => {
  const avize = [{ recordId: '1' }, { recordId: '2' }];
  for (const cod of [null, '', '  ', 123, false]) {
    avize.push(aviz(String(avize.length + 1), cod), aviz(String(avize.length + 2), cod));
  }
  assert.deepEqual(detecteazaDuplicate(avize), []);
});

test('Un aviz fără recordId valid nu contribuie la grup', () => {
  assert.deepEqual(detecteazaDuplicate([aviz(' ', 'A'), aviz('1', 'A')]), []);
});

test('Se numără separat vehiculele și operatorii distincți cu identificatori valizi', () => {
  const rezultat = detecteazaDuplicate([
    aviz('1', 'A'), aviz('2', 'A', 'v2', 'op2'),
    aviz('3', 'A', 'v1', 'op3'), aviz('4', 'A', null, ' '),
  ]);
  assert.equal(rezultat.length, 4);
  for (const anomalie of rezultat) {
    assert.deepEqual(anomalie.evidence, {
      occurrenceCount: 4, distinctVehicleCount: 2, distinctOperatorCount: 3,
    });
  }
});

test('Același cod este detectat în zile diferite', () => {
  const rezultat = detecteazaDuplicate([
    { ...aviz('1', 'A'), timestamp: '2026-12-10T09:00:00+02:00' },
    { ...aviz('2', 'A'), timestamp: '2026-12-11T09:00:00+02:00' },
  ]);
  assert.deepEqual(rezultat.map(a => a.recordId), ['1', '2']);
});

test('Detectorul păstrează ordinea și conținutul intrării', () => {
  const avize = Object.freeze([aviz('1', 'B'), aviz('2', 'A'), aviz('3', 'B')].map(Object.freeze));
  const copie = structuredClone(avize);
  detecteazaDuplicate(avize);
  assert.deepEqual(avize, copie);
});
