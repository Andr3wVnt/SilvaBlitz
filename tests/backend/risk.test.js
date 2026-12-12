import test from 'node:test';
import assert from 'node:assert/strict';
import { calculeazaRisc } from '../../js/backend/risk.js';

function grup(recordId, ...tipuri) {
  return {
    aviz: { recordId, permitId: 'A' },
    anomalii: tipuri.map(type => ({ type, evidence: { recordId } })),
  };
}

test('Lista goala nu produce rezultate', () => {
  assert.deepEqual(calculeazaRisc([]), []);
});

test('Sorteaza descrescator si pastreaza intrarea si toate dovezile', () => {
  const intrare = [grup('a', 'NIGHT'), grup('b', 'DUPLICATE', 'DUPLICATE', 'VOLUME'), grup('c')];
  const copie = structuredClone(intrare);
  const rezultate = calculeazaRisc(intrare);
  assert.deepEqual(intrare, copie);
  assert.deepEqual(rezultate.map(r => [r.scor, r.nivelRisc]), [
    [70, 'HIGH'], [15, 'LOW'], [0, 'NONE'],
  ]);
  assert.equal(rezultate[0].aviz, intrare[1].aviz);
  assert.equal(rezultate[0].anomalii, intrare[1].anomalii);
  assert.deepEqual(rezultate[0].punctePeTip, { DUPLICATE: 40, VOLUME: 30 });
});

test('Limiteaza doar totalul la 100', () => {
  const [rezultat] = calculeazaRisc([grup('a', 'DUPLICATE', 'FREQUENCY', 'VOLUME', 'NIGHT')]);
  assert.equal(rezultat.scor, 100);
  assert.deepEqual(rezultat.punctePeTip, { DUPLICATE: 40, FREQUENCY: 35, VOLUME: 30, NIGHT: 15 });
});

test('Accepta ponderi partiale si zero si aplica pragurile exacte', () => {
  const configuratie = Object.freeze({ NIGHT: 0, FREQUENCY: 39 });
  const rezultate = calculeazaRisc([
    grup('a', 'FREQUENCY', 'VOLUME'), grup('b', 'DUPLICATE'), grup('c', 'FREQUENCY'), grup('d', 'NIGHT'),
  ], configuratie);
  assert.deepEqual(rezultate.map(r => [r.scor, r.nivelRisc]), [
    [69, 'MEDIUM'], [40, 'MEDIUM'], [39, 'LOW'], [0, 'NONE'],
  ]);
});

test('Respinge ponderile invalide', () => {
  for (const valoare of [-1, Infinity, NaN, '15']) {
    assert.throws(() => calculeazaRisc([], { NIGHT: valoare }), RangeError);
  }
});
