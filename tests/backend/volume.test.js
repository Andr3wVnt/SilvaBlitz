import test from 'node:test';
import assert from 'node:assert/strict';
import { detecteazaVolume } from '../../js/backend/volume.js';

function avize(volume, categorie = 'A') {
  return volume.map((volum, indice) => ({
    recordId: `${categorie}-${indice}`,
    permitId: `AV-${indice}`,
    transportType: categorie,
    volume: volum,
  }));
}

const serie = Array.from({ length: 19 }, (_, indice) => indice);
const configuratie = { esantionMinim: 5 };

test('Intrarea goală nu produce anomalii', () => {
  assert.deepEqual(detecteazaVolume([]), []);
});

test('Volumele obișnuite nu produc anomalii', () => {
  assert.deepEqual(detecteazaVolume(avize([...serie, 19])), []);
});

test('Pragul implicit se aplică strict peste 28,5 la 20 de observații', () => {
  assert.deepEqual(detecteazaVolume(avize([...serie, 28.5])), []);
  assert.equal(detecteazaVolume(avize([...serie, 28.51])).length, 1);
});

test('Fiecare categorie are propriul prag, inclusiv pentru coduri repetate', () => {
  const date = [...avize([1, 2, 3, 4, 10]), ...avize([10, 20, 30, 40, 100], 'B')];
  const rezultate = detecteazaVolume(date, configuratie);
  assert.deepEqual(rezultate.map(a => [a.recordId, a.evidence.threshold]), [['A-4', 7], ['B-4', 70]]);
});

test('Volumele invalide sau absente nu intră în eșantion, zero rămâne valid', () => {
  const date = avize([0, 1, 2, 3, 100, null, '99', NaN, Infinity, -Infinity, -1, false, undefined]);
  const rezultate = detecteazaVolume(date, configuratie);
  assert.equal(rezultate.length, 1);
  assert.equal(rezultate[0].evidence.sampleSize, 5);
});

test('Categoriile și identificatorii lipsă sau invalizi sunt omiși', () => {
  for (const camp of ['transportType', 'recordId', 'permitId']) {
    for (const valoare of [undefined, ' ', 42]) {
      const date = avize([1, 2, 3, 4, 100]);
      for (const aviz of date) aviz[camp] = valoare;
      assert.deepEqual(detecteazaVolume(date, configuratie), []);
    }
  }
});

test('Sub 20 de observații valide trebuie redus explicit minimul', () => {
  const date = avize([...serie.slice(1), 100, null]);
  assert.deepEqual(detecteazaVolume(date), []);
  assert.equal(detecteazaVolume(date, { esantionMinim: 19 }).length, 1);
});

test('Un multiplicator mai mare ridică pragul', () => {
  const date = avize([...serie, 30]);
  assert.equal(detecteazaVolume(date).length, 1);
  assert.deepEqual(detecteazaVolume(date, { multiplicatorIQR: 2 }), []);
});

test('IQR zero exclude categoria chiar și cu o valoare extremă', () => {
  assert.deepEqual(detecteazaVolume(avize([...Array(19).fill(5), 500])), []);
});

test('Quartilele interpolate și structura anomaliei respectă contractul', () => {
  const rezultate = detecteazaVolume(avize([100, 8, 0, 6, 2, 4]), configuratie);
  assert.deepEqual(rezultate, [{
    recordId: 'A-0',
    permitId: 'AV-0',
    type: 'VOLUME',
    explanation: 'Volumul de 100 m³ depășește pragul statistic estimat de 15 m³ pentru categoria A.',
    evidence: { volume: 100, transportType: 'A', threshold: 15, q1: 2.5, q3: 7.5, iqr: 5, sampleSize: 6 },
  }]);
});

test('Detectorul acceptă intrări și configurație înghețate', () => {
  const date = Object.freeze(avize([100, 4, 2, 3, 1]).map(Object.freeze));
  assert.equal(detecteazaVolume(date, Object.freeze({ ...configuratie })).length, 1);
});

test('Parametrii invalizi produc erori explicite', () => {
  assert.throws(() => detecteazaVolume([], { multiplicatorIQR: -1 }), /multiplicatorIQR/);
  assert.throws(() => detecteazaVolume([], { esantionMinim: 1.5 }), /esantionMinim/);
});
