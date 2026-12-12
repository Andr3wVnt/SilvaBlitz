import { analyzeAvizeML } from "../isolation_forest.js";
import { analizeazaAvize } from "./backend/engine.js";
import { calculeazaRisc } from "./backend/risk.js";

export function toBackendAviz(aviz) {
    return {
        recordId: aviz.recordId,
        permitId: aviz.cod,
        vehicleId: aviz.vehicul,
        operatorId: aviz.operator,
        timestamp: aviz.timestamp,
        volume: aviz.volum,
        transportType: aviz.mijloc,
        origin: aviz.provenienta,
        status: aviz.status,
    };
}

export async function runAnalysis(avize, configuratie = {}) {
    const backend = analizeazaAvize(avize.map(toBackendAviz), configuratie);
    const anomalii = backend.anomalii;
    const peInregistrare = new Map(
        backend.avizeSuspecte.map(({ aviz, anomalii }) => [aviz.recordId, anomalii]),
    );

    const avertismente = [];
    let rezultatML;
    if (avize.length) {
        try {
            rezultatML = await analyzeAvizeML(avize, configuratie.ml);
        } catch (eroare) {
            avertismente.push(`Analiza ML a eșuat. Păstrăm rezultatele Backend. ${eroare.message}`);
        }
    }

    let ambele = 0;
    for (const predictie of rezultatML?.predictions ?? []) {
        if (!predictie.isAnomaly) continue;
        const { recordId, cod, mlScore, mlGravitate, motive } = predictie;
        const threshold = rezultatML.threshold;
        const anomalie = {
            recordId,
            permitId: cod,
            type: "ML",
            explanation: motive.join(" ") || `Scorul ML ${mlScore} a atins pragul de ${threshold}.`,
            evidence: { mlScore, mlGravitate, threshold, motive },
        };
        if (peInregistrare.has(recordId)) ambele++;
        else peInregistrare.set(recordId, []);
        peInregistrare.get(recordId).push(anomalie);
        anomalii.push(anomalie);
    }

    const avizeSuspecte = [];
    for (const aviz of avize) {
        const semnalari = peInregistrare.get(aviz.recordId);
        if (semnalari) avizeSuspecte.push({ aviz, anomalii: semnalari });
    }

    const totalBackend = backend.statistici.totalSuspecte;
    const totalML = rezultatML?.stats.anomalies ?? 0;
    return {
        avize,
        predictiiML: rezultatML?.predictions ?? [],
        anomalii,
        avizeSuspecte,
        clasamentRisc: calculeazaRisc(avizeSuspecte, configuratie.ponderi),
        statistici: {
            totalInregistrari: avize.length,
            totalSuspecte: avizeSuspecte.length,
            totalAnomalii: anomalii.length,
            anomaliiPeTip: { ...backend.statistici.anomaliiPeTip, ML: totalML },
            totalBackend,
            totalML,
            ambele,
            doarBackend: totalBackend - ambele,
            doarML: totalML - ambele,
        },
        avertismente,
    };
}

export function toFrontendRecords({ avize, clasamentRisc, predictiiML }) {
    const risc = new Map(clasamentRisc.map(r => [r.aviz.recordId, r]));
    const predictii = new Map(predictiiML.map(p => [p.recordId, p]));

    return avize.map(aviz => {
        const rezultat = risc.get(aviz.recordId);
        const ml = predictii.get(aviz.recordId);
        const anomalies = rezultat?.anomalii ?? [];
        return {
            ...aviz,
            aviz_id: aviz.cod,
            vehicul_id: aviz.vehicul,
            operator_id: aviz.operator,
            provenienta_id: aviz.provenienta,
            volum_mc: aviz.volum,
            score: rezultat?.scor ?? 0,
            riskLevel: rezultat?.nivelRisc ?? "NONE",
            anomalies,
            anomalyTypes: [...new Set(anomalies.map(a => a.type.toLowerCase()))],
            explanation: anomalies.map(a => a.explanation).join(" "),
            mlScore: ml?.mlScore ?? null,
            mlGravitate: ml?.mlGravitate ?? null,
        };
    });
}
