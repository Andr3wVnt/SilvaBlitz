import { FEATURE_META, extractFeatures, loadBaselines } from "./features.js";

function createRng(seed = 42) {
    let state = seed >>> 0;
    return function () {
        state += 0x6d2b79f5;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function cFactor(n) {
    if (n <= 1) return 0;
    if (n === 2) return 1;
    return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

function buildTree(matrix, indices, height, maxHeight, rng) {
    const n = indices.length;
    if (height >= maxHeight || n <= 1) {
        return { leaf: true, size: n };
    }

    const numFeatures = matrix[0].length;
    const featureIdx = Math.floor(rng() * numFeatures);

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < n; i++) {
        const v = matrix[indices[i]][featureIdx];
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
    }

    if (minVal === maxVal) {
        return { leaf: true, size: n };
    }

    const splitVal = minVal + rng() * (maxVal - minVal);
    const left = [];
    const right = [];

    for (let i = 0; i < n; i++) {
        if (matrix[indices[i]][featureIdx] < splitVal) left.push(indices[i]);
        else right.push(indices[i]);
    }

    return {
        leaf: false,
        featureIdx,
        splitVal,
        left: buildTree(matrix, left, height + 1, maxHeight, rng),
        right: buildTree(matrix, right, height + 1, maxHeight, rng),
    };
}

function traverseTree(point, node, depth, contributions) {
    if (node.leaf) {
        return depth + cFactor(node.size);
    }
    contributions[node.featureIdx] += 1 / (depth + 1);

    if (point[node.featureIdx] < node.splitVal) {
        return traverseTree(point, node.left, depth + 1, contributions);
    }
    return traverseTree(point, node.right, depth + 1, contributions);
}

function buildExplanation(featureKey, ctx, baselines) {
    if (!ctx) return null;

    const noapteStart = String(baselines?.noapte?.ora_start ?? 0).padStart(
        2,
        "0",
    );
    const noapteEnd = String(baselines?.noapte?.ora_end ?? 5).padStart(2, "0");

    switch (featureKey) {
        case "volum_relativ":
            if (ctx.volum > ctx.maxAllowed) {
                return `Volum declarat de ${ctx.volum.toFixed(2)} m³ pe ${ctx.mijloc}, peste pragul normal de ${ctx.maxAllowed} m³.`;
            }
            if (ctx.volum >= ctx.maxAllowed * 0.8) {
                return `Volum foarte ridicat (${ctx.volum.toFixed(2)} m³ pe ${ctx.mijloc}, aproape de limita de ${ctx.maxAllowed} m³).`;
            }
            return null;

        case "volum_repetat":
            if (ctx.sameVolCount < 5 || !ctx.vehicul) return null;
            return `Vehiculul ${ctx.vehicul} are ${ctx.sameVolCount} avize în aceeași zi cu exact același volum (${ctx.volum} m³).`;

        case "serie_lungime":
        case "serie_viteza":
            if (ctx.runLen < 4 || !ctx.vehicul) return null;
            return `Vehiculul ${ctx.vehicul} apare într-o serie de ${ctx.runLen} avize consecutive în ${ctx.durationMin} minute (${ctx.ratePerMin} avize/min) — timp fizic insuficient pentru încărcare și transport.`;

        case "noapte_operator":
            if (ctx.opNightCount < 5) return null;
            return `Operatorul ${ctx.operator} a emis ${ctx.opNightCount} avize în intervalul nocturn ${noapteStart}:00–${noapteEnd}:00 în ziua ${ctx.zi}.`;

        case "cod_duplicat":
            if (ctx.totalDupCount < 2) return null;
            return `Codul ${ctx.cod} apare de ${ctx.totalDupCount} ori în date (un aviz legal se emite o singură dată).`;

        case "proveniente_rapide":
            if (ctx.origins30m < 2 || !ctx.vehicul) return null;
            return `Vehiculul ${ctx.vehicul} apare în ${ctx.origins30m} puncte de proveniență diferite într-un interval de 30 de minute.`;

        case "prefix_xx_sau_editat":
            if (ctx.prefix !== "XX" && ctx.status !== "editat") return null;
            return `Aviz cu marcaj atipic (prefix: "${ctx.prefix}", status: "${ctx.status}").`;

        default:
            return null;
    }
}

export class IsolationForest {
    constructor({
        nEstimators = 100,
        sampleSize = 256,
        contamination = 0.025,
        seed = 42,
    } = {}) {
        this.nEstimators = nEstimators;
        this.sampleSize = sampleSize;
        this.contamination = contamination;
        this.seed = seed;

        this.trees = [];
        this.scaler = null;
        this.baselines = null;
        this.effectiveSampleSize = sampleSize;
        this.threshold = 0.6;
        this.scoreBounds = { min: 0.35, max: 0.85 };
    }

    fit(avize, baselines = this.baselines) {
        this.baselines = baselines;
        const { scaler, rows } = extractFeatures(avize, baselines, null);
        this.scaler = scaler;

        const n = rows.length;
        if (n === 0) return this;

        const matrix = rows.map((r) => r.vector);
        const rng = createRng(this.seed);
        this.effectiveSampleSize = Math.min(this.sampleSize, n);
        const maxHeight = Math.max(
            1,
            Math.ceil(Math.log2(this.effectiveSampleSize)),
        );
        this.trees = [];

        for (let t = 0; t < this.nEstimators; t++) {
            const indices = [];
            const picked = new Set();
            while (indices.length < this.effectiveSampleSize) {
                const idx = Math.floor(rng() * n);
                if (!picked.has(idx)) {
                    picked.add(idx);
                    indices.push(idx);
                }
            }
            this.trees.push(buildTree(matrix, indices, 0, maxHeight, rng));
        }

        const rawScores = this._scoreRows(rows)
            .map((r) => r.mlScore)
            .sort((a, b) => a - b);

        this.scoreBounds = {
            min: rawScores[0] ?? 0.35,
            max: rawScores[rawScores.length - 1] ?? 0.85,
        };

        const cutoffIdx = Math.max(
            0,
            Math.min(
                rawScores.length - 1,
                Math.floor(rawScores.length * (1 - this.contamination)),
            ),
        );
        this.threshold = rawScores[cutoffIdx] ?? 0.6;

        return this;
    }

    predict(avize, baselines = this.baselines) {
        if (!Array.isArray(avize) || avize.length === 0) return [];
        if (this.trees.length === 0) {
            throw new Error(
                "Modelul IsolationForest nu este antrenat. Apelează fit() sau fitPredict() mai întâi.",
            );
        }

        const activeBaselines = baselines ?? this.baselines;
        const { rows } = extractFeatures(avize, activeBaselines, this.scaler);
        return this._scoreRows(rows, activeBaselines);
    }

    fitPredict(avize, baselines = this.baselines) {
        this.fit(avize, baselines);
        const predictions = this.predict(avize, baselines);
        const anomalyCount = predictions.filter((p) => p.isAnomaly).length;

        return {
            threshold: Number(this.threshold.toFixed(4)),
            stats: {
                total: predictions.length,
                anomalies: anomalyCount,
                ratePct: predictions.length
                    ? Number(
                          ((anomalyCount / predictions.length) * 100).toFixed(
                              2,
                          ),
                      )
                    : 0,
            },
            predictions,
        };
    }

    _scoreRows(rows, activeBaselines = this.baselines) {
        const normFactor = Math.max(cFactor(this.effectiveSampleSize), 0.1);
        const numFeatures = FEATURE_META.length;
        const { min: minBound, max: maxBound } = this.scoreBounds;
        const span = Math.max(maxBound - minBound, 0.05);

        return rows.map((row) => {
            let totalPath = 0;
            const contributions = Array(numFeatures).fill(0);

            for (const tree of this.trees) {
                totalPath += traverseTree(row.vector, tree, 0, contributions);
            }

            const avgPath = totalPath / this.trees.length;
            const mlScore = Math.pow(2, -avgPath / normFactor);
            const isAnomaly = mlScore >= this.threshold;

            const normalized = Math.max(
                0,
                Math.min(1, (mlScore - minBound) / span),
            );
            const mlGravitate = Math.round(normalized * 100);

            const ranked = contributions
                .map((weight, idx) => ({
                    key: FEATURE_META[idx].key,
                    label: FEATURE_META[idx].label,
                    impact: weight * row.vector[idx],
                    normVal: row.vector[idx],
                }))
                .filter((item) => item.normVal > 0.1)
                .sort((a, b) => b.impact - a.impact);

            const motive = [];
            const seen = new Set();

            for (const item of ranked) {
                if (motive.length >= 2) break;
                const text = buildExplanation(
                    item.key,
                    row.context,
                    activeBaselines,
                );
                if (text && !seen.has(text)) {
                    seen.add(text);
                    motive.push(text);
                }
            }

            if (isAnomaly && motive.length === 0 && ranked.length > 0) {
                const factori = ranked
                    .slice(0, 2)
                    .map((r) => r.label.toLowerCase())
                    .join(" + ");
                motive.push(`Combinație statistică atipică: ${factori}.`);
            }

            return {
                index: row.index,
                cod: row.cod,
                zi: row.zi,
                mlScore: Number(mlScore.toFixed(4)),
                mlGravitate,
                isAnomaly,
                motive,
            };
        });
    }

    toJSON() {
        return {
            nEstimators: this.nEstimators,
            sampleSize: this.sampleSize,
            contamination: this.contamination,
            seed: this.seed,
            effectiveSampleSize: this.effectiveSampleSize,
            threshold: this.threshold,
            scoreBounds: this.scoreBounds,
            scaler: this.scaler,
            trees: this.trees,
        };
    }

    static fromJSON(json, baselines = null) {
        const model = new IsolationForest({
            nEstimators: json.nEstimators,
            sampleSize: json.sampleSize,
            contamination: json.contamination,
            seed: json.seed,
        });
        model.effectiveSampleSize = json.effectiveSampleSize;
        model.threshold = json.threshold;
        model.scoreBounds = json.scoreBounds;
        model.scaler = json.scaler;
        model.trees = json.trees;
        model.baselines = baselines;
        return model;
    }
}

export async function analyzeAvizeML(avize, options = {}) {
    const baselines = options.baselines ?? (await loadBaselines());
    const model = new IsolationForest(options);
    return model.fitPredict(avize, baselines);
}
