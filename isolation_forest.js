import { FEATURE_META, extractFeatures, loadBaselines } from "./features.js";

function createRng(seed = 42) {
    let s = seed >>> 0;
    return () => {
        s += 0x6d2b79f5;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const cFactor = (n) =>
    n <= 1
        ? 0
        : n === 2
          ? 1
          : 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;

function buildTree(matrix, indices, depth, maxDepth, rng) {
    const n = indices.length;
    if (depth >= maxDepth || n <= 1) return { leaf: true, size: n };

    const f = Math.floor(rng() * matrix[0].length);
    let min = Infinity,
        max = -Infinity;
    for (const i of indices) {
        const v = matrix[i][f];
        if (v < min) min = v;
        if (v > max) max = v;
    }
    if (min === max) return { leaf: true, size: n };

    const split = min + rng() * (max - min);
    const left = [],
        right = [];
    for (const i of indices) (matrix[i][f] < split ? left : right).push(i);

    return {
        leaf: false,
        f,
        split,
        left: buildTree(matrix, left, depth + 1, maxDepth, rng),
        right: buildTree(matrix, right, depth + 1, maxDepth, rng),
    };
}

function traverse(point, node, depth, contrib) {
    if (node.leaf) return depth + cFactor(node.size);
    contrib[node.f] += 1 / (depth + 1);
    return traverse(
        point,
        point[node.f] < node.split ? node.left : node.right,
        depth + 1,
        contrib,
    );
}

function explain(key, ctx, baselines) {
    if (!ctx) return null;
    const h0 = String(baselines?.noapte?.ora_start ?? 0).padStart(2, "0");
    const h1 = String(baselines?.noapte?.ora_end ?? 5).padStart(2, "0");

    if (key === "volum_relativ" && ctx.volum >= ctx.maxAllowed * 0.8)
        return `Volum declarat de ${ctx.volum.toFixed(2)} m³ pe ${ctx.mijloc} (prag normal: ${ctx.maxAllowed} m³).`;
    if (key === "volum_repetat" && ctx.sameVolCount >= 5 && ctx.vehicul)
        return `Vehiculul ${ctx.vehicul} are ${ctx.sameVolCount} avize în aceeași zi cu exact același volum (${ctx.volum} m³).`;
    if (
        (key === "serie_lungime" || key === "serie_viteza") &&
        ctx.runLen >= 4 &&
        ctx.vehicul
    )
        return `Vehiculul ${ctx.vehicul} are ${ctx.runLen} avize consecutive în ${ctx.durationMin} min (${ctx.ratePerMin} avize/min).`;
    if (key === "noapte_operator" && ctx.opNightCount >= 5)
        return `Operatorul ${ctx.operator} a emis ${ctx.opNightCount} avize noaptea (${h0}:00–${h1}:00) în ziua ${ctx.zi}.`;
    if (key === "cod_duplicat" && ctx.totalDupCount >= 2)
        return `Codul ${ctx.cod} apare de ${ctx.totalDupCount} ori în date.`;
    if (key === "proveniente_rapide" && ctx.origins30m >= 2 && ctx.vehicul)
        return `Vehiculul ${ctx.vehicul} apare în ${ctx.origins30m} proveniențe diferite într-un interval de 30 min.`;
    if (
        key === "prefix_xx_sau_editat" &&
        (ctx.prefix === "XX" || ctx.status === "editat")
    )
        return `Aviz cu marcaj atipic (prefix: "${ctx.prefix}", status: "${ctx.status}").`;
    return null;
}

export class IsolationForest {
    constructor({
        nEstimators = 100,
        sampleSize = 256,
        contamination = 0.025,
        seed = 42,
    } = {}) {
        Object.assign(this, {
            nEstimators,
            sampleSize,
            contamination,
            seed,
            trees: [],
            scaler: null,
            baselines: null,
            effectiveSampleSize: sampleSize,
            threshold: 0.6,
            bounds: { min: 0.35, max: 0.85 },
        });
    }

    fit(avize, baselines = this.baselines) {
        this.baselines = baselines;
        const { scaler, rows } = extractFeatures(avize, baselines, null);
        this.scaler = scaler;
        if (!rows.length) return this;

        const matrix = rows.map((r) => r.vector);
        const rng = createRng(this.seed);
        this.effectiveSampleSize = Math.min(this.sampleSize, matrix.length);
        const maxDepth = Math.max(
            1,
            Math.ceil(Math.log2(this.effectiveSampleSize)),
        );

        this.trees = Array.from({ length: this.nEstimators }, () => {
            const picked = new Set();
            while (picked.size < this.effectiveSampleSize)
                picked.add(Math.floor(rng() * matrix.length));
            return buildTree(matrix, [...picked], 0, maxDepth, rng);
        });

        const scores = this._score(rows)
            .map((r) => r.mlScore)
            .sort((a, b) => a - b);
        this.bounds = {
            min: scores[0] ?? 0.35,
            max: scores[scores.length - 1] ?? 0.85,
        };
        this.threshold =
            scores[
                Math.min(
                    scores.length - 1,
                    Math.floor(scores.length * (1 - this.contamination)),
                )
            ] ?? 0.6;
        return this;
    }

    predict(avize, baselines = this.baselines) {
        if (!avize?.length) return [];
        if (!this.trees.length)
            throw new Error("Modelul IsolationForest nu este antrenat.");
        const base = baselines ?? this.baselines;
        return this._score(
            extractFeatures(avize, base, this.scaler).rows,
            base,
        );
    }

    fitPredict(avize, baselines = this.baselines) {
        this.fit(avize, baselines);
        const predictions = this.predict(avize, baselines);
        const anomalies = predictions.filter((p) => p.isAnomaly).length;
        return {
            threshold: Number(this.threshold.toFixed(4)),
            stats: {
                total: predictions.length,
                anomalies,
                ratePct: predictions.length
                    ? Number(
                          ((anomalies / predictions.length) * 100).toFixed(2),
                      )
                    : 0,
            },
            predictions,
        };
    }

    _score(rows, base = this.baselines) {
        const norm = Math.max(cFactor(this.effectiveSampleSize), 0.1);
        const span = Math.max(this.bounds.max - this.bounds.min, 0.05);

        return rows.map((row) => {
            const contrib = Array(FEATURE_META.length).fill(0);
            const avgPath =
                this.trees.reduce(
                    (sum, t) => sum + traverse(row.vector, t, 0, contrib),
                    0,
                ) / this.trees.length;
            const mlScore = Math.pow(2, -avgPath / norm);
            const isAnomaly = mlScore >= this.threshold;
            const mlGravitate = Math.round(
                Math.max(0, Math.min(1, (mlScore - this.bounds.min) / span)) *
                    100,
            );

            const ranked = contrib
                .map((w, i) => ({
                    key: FEATURE_META[i].key,
                    label: FEATURE_META[i].label,
                    impact: w * row.vector[i],
                    val: row.vector[i],
                }))
                .filter((x) => x.val > 0.1)
                .sort((a, b) => b.impact - a.impact);

            const motive = [
                ...new Set(
                    ranked
                        .map((x) => explain(x.key, row.ctx, base))
                        .filter(Boolean),
                ),
            ].slice(0, 2);
            if (isAnomaly && !motive.length && ranked.length) {
                motive.push(
                    `Combinație statistică atipică: ${ranked
                        .slice(0, 2)
                        .map((r) => r.label.toLowerCase())
                        .join(" + ")}.`,
                );
            }

            return {
                index: row.index,
                recordId: row.recordId,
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
        const {
            nEstimators,
            sampleSize,
            contamination,
            seed,
            effectiveSampleSize,
            threshold,
            bounds,
            scaler,
            trees,
        } = this;
        return {
            nEstimators,
            sampleSize,
            contamination,
            seed,
            effectiveSampleSize,
            threshold,
            bounds,
            scaler,
            trees,
        };
    }

    static fromJSON(json, baselines = null) {
        return Object.assign(new IsolationForest(json), json, { baselines });
    }
}

export async function analyzeAvizeML(avize, options = {}) {
    const baselines = options.baselines ?? (await loadBaselines());
    return new IsolationForest(options).fitPredict(avize, baselines);
}
