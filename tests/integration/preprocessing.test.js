import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeDay, sortByTime } from '../../preprocessing.js';
import { toBackendAviz } from '../../js/integration.js';
import { analizeazaAvize } from '../../js/backend/engine.js';
import { calculeazaRisc } from '../../js/backend/risk.js';

function exportZi(zi, ora = '09:15:00') {
    return {
        zi,
        coloane: ['rand', 'aviz_id', 'data_emitere', 'vehicul_id', 'operator_id',
            'volum_mc', 'mijloc', 'provenienta_id', 'status'],
        randuri: [[7, 'A', `${zi}T${ora}`, 'V', 'O', 12, 'auto', 'P', 'confirmat']],
    };
}

test('Adaptorul păstrează datele ML și exportul original', () => {
    const date = exportZi('2026-05-06');
    const original = structuredClone(date);
    const [aviz] = normalizeDay(date);
    const copie = { ...aviz };
    assert.deepEqual(toBackendAviz(aviz), {
        recordId: '2026-05-06:7', permitId: 'A', vehicleId: 'V', operatorId: 'O',
        volume: 12, transportType: 'auto', origin: 'P', status: 'confirmat',
        timestamp: '2026-05-06T09:15:00+03:00',
    });
    assert.equal(aviz.data_emitere, original.randuri[0][2]);
    assert.deepEqual(aviz, copie);
    assert.deepEqual(date, original);
});

test('Același cod și număr de rând în zile diferite rămân două avize', () => {
    const avize = [exportZi('2026-05-07'), exportZi('2026-05-06')].flatMap(normalizeDay);
    const sortate = sortByTime(avize).map(toBackendAviz);
    assert.equal(avize[0].recordId, '2026-05-07:7');
    assert.deepEqual(sortate.map(a => a.recordId), ['2026-05-06:7', '2026-05-07:7']);
    assert.equal(analizeazaAvize(sortate).statistici.anomaliiPeTip.DUPLICATE, 2);
});

test('Identificatorii lipsă sau repetați sunt respinși înaintea analizei', () => {
    const date = exportZi('2026-05-06');
    const avize = normalizeDay(date);
    assert.throws(() => sortByTime([...avize, ...avize]), /recordId duplicat/);
    date.randuri.push([...date.randuri[0]]);
    assert.throws(() => normalizeDay(date), /recordId duplicat/);
    date.randuri[1][0] = null;
    assert.throws(() => normalizeDay(date), /Lipsește/);
});

test('Ora României iarna, vara și la schimbarea orei', () => {
    for (const [zi, ora, offset] of [
        ['2026-01-05', '13:00:00', '+02:00'],
        ['2026-07-05', '13:00:00', '+03:00'],
        ['2026-03-29', '02:59:59', '+02:00'],
        ['2026-03-29', '04:00:00', '+03:00'],
        ['2026-10-25', '03:30:00', '+03:00'],
        ['2026-10-25', '04:00:00', '+02:00'],
    ]) {
        const [aviz] = normalizeDay(exportZi(zi, ora));
        assert.equal(aviz.timestamp, `${zi}T${ora}${offset}`);
        assert.equal(aviz.ts, Date.parse(aviz.timestamp));
        assert.equal(aviz.ora, Number(ora.slice(0, 2)));
    }
    assert.throws(() => normalizeDay(exportZi('2026-03-29', '03:30:00')), RangeError);
    assert.throws(() => normalizeDay(exportZi('2026-02-30')), RangeError);
});

test('Identificatorii absenți și volumele nu sunt convertite', () => {
    for (const volum of [null, undefined, '', 'invalid', NaN, -1, 0]) {
        const date = exportZi('2026-05-06');
        date.randuri[0].splice(3, 3, null, undefined, volum);
        const [aviz] = normalizeDay(date).map(toBackendAviz);
        assert.equal(aviz.vehicleId, null);
        assert.equal(aviz.operatorId, undefined);
        assert.equal(aviz.volume, volum);
    }
});

test('Exportul local din 6 mai reproduce analiza Phase III.0', () => {
    const fisier = new URL('../../lab/data/2026-05-06.json', import.meta.url);
    const date = JSON.parse(readFileSync(fisier, 'utf8'));
    const avize = sortByTime(normalizeDay(date)).map(toBackendAviz);
    const { statistici, avizeSuspecte } = analizeazaAvize(avize);
    assert.deepEqual(statistici, {
        totalInregistrari: 21727, totalSuspecte: 1387, totalAnomalii: 1398,
        anomaliiPeTip: { DUPLICATE: 0, VOLUME: 1260, FREQUENCY: 123, NIGHT: 15 },
    });
    assert.equal(calculeazaRisc(avizeSuspecte).length, statistici.totalSuspecte);
});
