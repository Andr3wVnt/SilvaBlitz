import { groupBy } from "./preprocessing.js";

let cachedBaselines = null;

export async function loadBaselines() {
    if (cachedBaselines) return cachedBaselines;
    const url = new URL("./baselines.json", import.meta.url);
    if (typeof window === "undefined" && url.protocol === "file:") {
        const { readFile } = await import("node:fs/promises");
        cachedBaselines = JSON.parse(await readFile(url, "utf8"));
    } else {
        const res = await fetch(url);
        if (!res.ok)
            throw new Error(
                `Nu s-a putut încărca baselines.json (${res.status}).`,
            );
        cachedBaselines = await res.json();
    }
    return cachedBaselines;
}

export const FEATURE_META = [
    {
        key: "volum_relativ",
        label: "Volum raportat la capacitatea mijlocului de transport",
    },
    {
        key: "volum_repetat",
        label: "Același volum exact repetat pe vehicul într-o zi",
    },
    {
        key: "serie_lungime",
        label: "Număr de avize în lanț rapid pe același vehicul",
    },
    {
        key: "serie_viteza",
        label: "Viteză de emitere (avize/minut) într-o serie pe vehicul",
    },
    {
        key: "noapte_operator",
        label: "Activitate nocturnă a operatorului (00:00–05:00)",
    },
    {
        key: "cod_duplicat",
        label: "Cod de aviz duplicat (în lot sau în istoricul global)",
    },
    {
        key: "proveniente_rapide",
        label: "Proveniențe diferite pe același vehicul în 30 min",
    },
    {
        key: "prefix_xx_sau_editat",
        label: "Aviz cu prefix XX sau status editat",
    },
];

function computeFallbackMax(avize) {
    const maxMap = new Map();
    for (const [mijloc, lista] of groupBy(avize, "mijloc").entries()) {
        const vols = lista
            .map((a) => a.volum)
            .filter((v) => Number.isFinite(v) && v > 0)
            .sort((a, b) => a - b);
        if (vols.length)
            maxMap.set(
                mijloc,
                Math.max(vols[Math.floor(vols.length * 0.99)], 1),
            );
    }
    return maxMap;
}

export function extractFeatures(
    avize,
    baselines = cachedBaselines,
    existingScaler = null,
) {
    if (!Array.isArray(avize) || !avize.length)
        return { scaler: existingScaler, rows: [] };

    const volMax = baselines?.volum_max_mc ?? { atelaj: 5.0, auto: 75 };
    const noapte = baselines?.noapte ?? { ora_start: 0, ora_end: 5 };
    const serie = baselines?.serie_vehicul ?? {
        pauza_max_min: 10,
        un_singur_operator: true,
    };
    const dupBase = baselines?.coduri_duplicate ?? {};
    const fallbackMax = computeFallbackMax(avize);

    const codeCounts = new Map();
    const nightOpCounts = new Map();
    const byVehDay = new Map();

    avize.forEach((a, idx) => {
        if (a.cod != null)
            codeCounts.set(a.cod, (codeCounts.get(a.cod) || 0) + 1);
        if (
            a.operator != null &&
            a.ora >= noapte.ora_start &&
            a.ora < noapte.ora_end
        ) {
            const k = `${a.zi}|${a.operator}`;
            nightOpCounts.set(k, (nightOpCounts.get(k) || 0) + 1);
        }
        if (a.vehicul != null) {
            const k = `${a.zi}|${a.vehicul}`;
            if (!byVehDay.has(k)) byVehDay.set(k, []);
            byVehDay.get(k).push({ a, idx });
        }
    });

    const vehMetrics = new Map();
    const maxPauseMs = (serie.pauza_max_min ?? 10) * 60_000;
    const win30m = 30 * 60_000;

    for (const items of byVehDay.values()) {
        items.sort((x, y) => x.a.ts - y.a.ts);
        const volFreq = new Map();
        for (const { a } of items) {
            if (Number.isFinite(a.volum))
                volFreq.set(a.volum, (volFreq.get(a.volum) || 0) + 1);
        }

        let start = 0;
        while (start < items.length) {
            let end = start;
            const op = items[start].a.operator;
            while (end + 1 < items.length) {
                const gap = items[end + 1].a.ts - items[end].a.ts;
                const nextOp = items[end + 1].a.operator;
                if (
                    gap <= maxPauseMs &&
                    (!serie.un_singur_operator ||
                        !op ||
                        !nextOp ||
                        nextOp === op)
                )
                    end++;
                else break;
            }

            const runLen = end - start + 1;
            const durationMin = Math.max(
                1,
                (items[end].a.ts - items[start].a.ts) / 60_000,
            );
            const ratePerMin = runLen >= 3 ? runLen / durationMin : 0;

            for (let k = start; k <= end; k++) {
                const { a, idx } = items[k];
                const origins = new Set(a.provenienta ? [a.provenienta] : []);
                for (
                    let j = k - 1;
                    j >= 0 && a.ts - items[j].a.ts <= win30m;
                    j--
                ) {
                    if (
                        items[j].a.provenienta &&
                        (!a.operator || items[j].a.operator === a.operator)
                    )
                        origins.add(items[j].a.provenienta);
                }
                for (
                    let j = k + 1;
                    j < items.length && items[j].a.ts - a.ts <= win30m;
                    j++
                ) {
                    if (
                        items[j].a.provenienta &&
                        (!a.operator || items[j].a.operator === a.operator)
                    )
                        origins.add(items[j].a.provenienta);
                }
                vehMetrics.set(idx, {
                    runLen,
                    durationMin: Math.round(durationMin),
                    ratePerMin,
                    sameVolCount: volFreq.get(a.volum) || 1,
                    origins30m: origins.size,
                });
            }
            start = end + 1;
        }
    }

    const rawRows = avize.map((a, idx) => {
        const volum = Number.isFinite(a.volum) ? a.volum : 0;
        const maxAllowed = volMax[a.mijloc] ?? fallbackMax.get(a.mijloc) ?? 50;
        const vm = vehMetrics.get(idx) ?? {
            runLen: 1,
            durationMin: 0,
            ratePerMin: 0,
            sameVolCount: 1,
            origins30m: 1,
        };
        const opNightCount =
            a.operator != null &&
            a.ora >= noapte.ora_start &&
            a.ora < noapte.ora_end
                ? nightOpCounts.get(`${a.zi}|${a.operator}`) || 1
                : 0;
        const totalDupCount = Math.max(
            a.cod != null ? codeCounts.get(a.cod) || 1 : 1,
            dupBase[a.cod]?.length || 0,
        );

        const rawVector = [
            volum / maxAllowed,
            vm.sameVolCount,
            vm.runLen,
            vm.ratePerMin,
            opNightCount,
            totalDupCount,
            vm.origins30m,
            a.prefix === "XX" || a.status === "editat" ? 1 : 0,
        ].map((v) => (Number.isFinite(v) ? v : 0));

        return {
            index: idx,
            recordId: a.recordId,
            cod: a.cod,
            zi: a.zi,
            rawVector,
            ctx: {
                ...a,
                volum,
                maxAllowed,
                ...vm,
                ratePerMin: Number(vm.ratePerMin.toFixed(2)),
                opNightCount,
                totalDupCount,
            },
        };
    });

    const cols = FEATURE_META.length;
    const scaler = existingScaler ?? {
        mins: Array.from({ length: cols }, (_, c) =>
            Math.min(...rawRows.map((r) => r.rawVector[c])),
        ),
        maxs: Array.from({ length: cols }, (_, c) =>
            Math.max(...rawRows.map((r) => r.rawVector[c])),
        ),
    };

    const rows = rawRows.map((r) => ({
        index: r.index,
        recordId: r.recordId,
        cod: r.cod,
        zi: r.zi,
        ctx: r.ctx,
        vector: r.rawVector.map((v, c) =>
            scaler.maxs[c] > scaler.mins[c]
                ? Math.max(
                      0,
                      (v - scaler.mins[c]) / (scaler.maxs[c] - scaler.mins[c]),
                  )
                : 0,
        ),
    }));

    return { scaler, rows };
}
