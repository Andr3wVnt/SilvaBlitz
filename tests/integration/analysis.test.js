import test from "node:test";
import assert from "node:assert/strict";
import { runAnalysis, toFrontendRecords } from "../../js/integration.js";
import { calculeazaRisc } from "../../js/backend/risk.js";
import { analyzeAvizeML } from "../../isolation_forest.js";

function dateTest() {
    return Array.from({ length: 20 }, (_, i) => ({
        recordId: `r${i}`,
        cod: i === 1 ? "A0" : `A${i}`,
        vehicul: `v${i}`,
        zi: "2026-05-06",
        timestamp: "2026-05-06T12:00:00+03:00",
        ora: 12,
        ts: Date.parse("2026-05-06T12:00:00+03:00"),
        prefix: "DA",
        mijloc: "auto",
        volum: i === 1 || i === 2 ? 150 : 5,
        status: i === 2 ? "editat" : "valid",
    }));
}

const ml = { contamination: 0.15 };

test("ML păstrează identificatorii tuturor avizelor și dovezile semnalărilor", async () => {
    const avize = dateTest();
    const { predictions, threshold } = await analyzeAvizeML(avize, ml);
    assert.deepEqual(predictions.map(p => p.recordId), avize.map(a => a.recordId));
    const { anomalii } = await runAnalysis(avize, { ml });
    const semnalari = anomalii.filter(a => a.type === "ML");
    assert.deepEqual(semnalari.map(a => a.evidence), predictions.filter(p => p.isAnomaly)
        .map(({ mlScore, mlGravitate, motive }) => ({ mlScore, mlGravitate, motive, threshold })));
    for (const a of semnalari) assert.equal(a.explanation, a.evidence.motive.join(" "));
});

test("doar Backend, ambele și doar ML rămân distincte chiar cu un cod repetat", async () => {
    const { avizeSuspecte, statistici, avertismente } = await runAnalysis(dateTest(), { ml });
    assert.deepEqual(avertismente, []);
    assert.deepEqual(avizeSuspecte.map(({ aviz, anomalii }) =>
        [aviz.recordId, ...anomalii.map(a => a.type)]), [
        ["r0", "DUPLICATE"], ["r1", "DUPLICATE", "ML"], ["r2", "ML"],
    ]);
    assert.deepEqual(statistici, {
        totalInregistrari: 20, totalSuspecte: 3, totalAnomalii: 4,
        anomaliiPeTip: { DUPLICATE: 2, VOLUME: 0, FREQUENCY: 0, NIGHT: 0, ML: 2 },
        totalBackend: 2, totalML: 2, ambele: 1, doarBackend: 1, doarML: 1,
    });
});

test("clasamentul păstrează avizele originale și toate explicațiile", async () => {
    const avize = dateTest();
    const copie = structuredClone(avize);
    const rezultat = await runAnalysis(avize, { ml });
    assert.deepEqual(avize, copie);
    assert.deepEqual(rezultat.avize, copie);
    assert.deepEqual(rezultat.clasamentRisc.map(r => r.scor), [60, 40, 20]);
    const primul = rezultat.clasamentRisc[0];
    assert.equal(primul.aviz, avize[1]);
    assert.equal(primul.anomalii, rezultat.avizeSuspecte[1].anomalii);
    assert.ok(primul.anomalii.every(a => a.explanation.length > 0));
});

test("ponderea ML se poate modifica, iar scorul rămâne plafonat", async () => {
    const { clasamentRisc } = await runAnalysis(dateTest(), { ml, ponderi: { ML: 80 } });
    assert.deepEqual(clasamentRisc.map(r => r.scor), [100, 80, 40]);
    assert.equal(clasamentRisc[0].nivelRisc, "HIGH");
});

test("tipurile necunoscute nu afectează riscul", () => {
    const anomalii = ["ALT", "constructor", "ML", "ML"].map(type => ({ type }));
    const [rezultat] = calculeazaRisc([{ anomalii }]);
    assert.equal(rezultat.scor, 20);
    assert.deepEqual(rezultat.punctePeTip, { ML: 20 });
});

test("selecția goală are liste goale și contoare zero", async () => {
    const { statistici, ...liste } = await runAnalysis([]);
    for (const lista of Object.values(liste)) assert.deepEqual(lista, []);
    const { anomaliiPeTip, ...totaluri } = statistici;
    for (const n of Object.values({ ...anomaliiPeTip, ...totaluri })) assert.equal(n, 0);
});

test("dacă modelul nu se poate antrena, regulile rămân active", async () => {
    const rezultat = await runAnalysis(dateTest(), { ml: { nEstimators: 0 } });
    assert.match(rezultat.avertismente[0], /ML a eșuat/);
    assert.equal(rezultat.statistici.totalML, 0);
    assert.equal(rezultat.statistici.doarBackend, 2);
    assert.deepEqual(rezultat.clasamentRisc.map(r => r.scor), [40, 40]);
});

test("adaptorul păstrează ordinea, datele și predicțiile inclusiv pentru avize normale", async () => {
    const avize = dateTest();
    const result = await runAnalysis(avize, { ml });
    result.predictiiML.reverse();
    const records = toFrontendRecords(result);
    assert.deepEqual(records.map(r => r.recordId), avize.map(a => a.recordId));
    const normal = records[3];
    assert.equal(normal.aviz_id, avize[3].cod);
    assert.equal(normal.vehicul_id, avize[3].vehicul);
    assert.equal(normal.volum_mc, avize[3].volum);
    assert.equal(normal.score, 0);
    assert.equal(normal.riskLevel, "NONE");
    assert.deepEqual(normal.anomalies, []);
    const prediction = result.predictiiML.find(p => p.recordId === normal.recordId);
    assert.equal(normal.mlScore, prediction.mlScore);
    assert.equal(normal.mlGravitate, prediction.mlGravitate);
});

test("adaptorul distinge coduri identice, păstrează dovezile și include alertele exclusiv ML", async () => {
    const result = await runAnalysis(dateTest(), { ml, ponderi: { ML: 80 } });
    const [first, both, onlyML] = toFrontendRecords(result);
    assert.equal(first.aviz_id, both.aviz_id);
    assert.deepEqual(first.anomalyTypes, ["duplicate"]);
    assert.deepEqual(both.anomalyTypes, ["duplicate", "ml"]);
    assert.deepEqual(both.anomalies, result.clasamentRisc[0].anomalii);
    assert.equal(both.score, 100);
    assert.equal(both.riskLevel, "HIGH");
    assert.deepEqual(onlyML.anomalyTypes, ["ml"]);
    assert.equal(onlyML.score, 80);
});

test("adaptorul acceptă selecția goală și indisponibilitatea ML", async () => {
    assert.deepEqual(toFrontendRecords(await runAnalysis([])), []);
    const [first] = toFrontendRecords(await runAnalysis(dateTest(), { ml: { nEstimators: 0 } }));
    assert.equal(first.mlScore, null);
    assert.equal(first.mlGravitate, null);
    assert.equal(first.riskLevel, "MEDIUM");
});
