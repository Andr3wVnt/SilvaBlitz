function parseLocal(str) {
    const y = Number(str.slice(0, 4));
    const mo = Number(str.slice(5, 7));
    const d = Number(str.slice(8, 10));
    const h = Number(str.slice(11, 13));
    const mi = Number(str.slice(14, 16));
    const s = Number(str.slice(17, 19));
    return Date.UTC(y, mo - 1, d, h, mi, s);
}

export function normalizeDay(raw) {
    const idx = Object.fromEntries(raw.coloane.map((nume, i) => [nume, i]));
    return raw.randuri.map((r) => ({
        cod: r[idx.aviz_id],
        prefix: r[idx.prefix_cod],
        zi: raw.zi,
        ts: parseLocal(r[idx.data_emitere]),
        ora: Number(r[idx.data_emitere].slice(11, 13)),
        vehicul: r[idx.vehicul_id], // poate fi null (atelaje, tehnologic)
        operator: r[idx.operator_id], // poate fi null
        provenienta: r[idx.provenienta_id],
        tipProvenienta: r[idx.tip_provenienta],
        mijloc: r[idx.mijloc],
        categorie: r[idx.categorie],
        status: r[idx.status],
        volum: r[idx.volum_mc],
    }));
}

export function sortByTime(avize) {
    return [...avize].sort((a, b) => a.ts - b.ts);
}

export function groupBy(avize, key) {
    const grupuri = new Map();
    for (const aviz of avize) {
        const valoare = aviz[key];
        if (valoare == null) continue;

        if (!grupuri.has(valoare)) {
            grupuri.set(valoare, []);
        }
        grupuri.get(valoare).push(aviz);
    }
    return grupuri;
}
