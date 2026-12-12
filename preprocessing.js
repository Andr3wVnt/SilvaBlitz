const fusOrar = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Bucharest",
    timeZoneName: "longOffset",
});

function parseLocal(dataEmitere) {
    if (!/^\d{4}-\d{2}-\d{2}T[0-2]\d:[0-5]\d:[0-5]\d$/.test(dataEmitere)) {
        throw new RangeError("Format data_emitere invalid");
    }
    const data = dataEmitere.slice(0, 10);
    const ora = Number(dataEmitere.slice(11, 13));
    const zi = new Date(data);
    if (!Number.isFinite(zi.getTime()) || zi.toISOString().slice(0, 10) !== data || ora > 23) {
        throw new RangeError("Data sau ora emiterii este invalidă");
    }
    // În ora repetată din toamnă alegem prima apariție, cea de vară.
    for (const decalaj of ["+03:00", "+02:00"]) {
        const timestamp = dataEmitere + decalaj;
        const ts = Date.parse(timestamp);
        const zona = fusOrar.formatToParts(ts).find(parte => parte.type === "timeZoneName");
        if (zona.value === "GMT" + decalaj) {
            return { timestamp, ts, ora };
        }
    }
    throw new RangeError("Ora locală nu există în Europe/Bucharest");
}

function verificaIdUnice(avize) {
    const identificatori = new Set();
    for (const { recordId } of avize) {
        if (identificatori.has(recordId)) {
            throw new Error(`recordId duplicat: ${recordId}`);
        }
        identificatori.add(recordId);
    }
}

export function normalizeDay(raw) {
    const idx = Object.fromEntries(raw.coloane.map((nume, i) => [nume, i]));
    const avize = raw.randuri.map((r) => {
        const rand = r[idx.rand];
        if (!raw.zi || rand == null || !String(rand).trim()) {
            throw new Error("Lipsește ziua sau numărul rândului din export");
        }
        const data_emitere = r[idx.data_emitere];
        return {
            recordId: `${raw.zi}:${rand}`,
            data_emitere,
            ...parseLocal(data_emitere),
            cod: r[idx.aviz_id],
            prefix: r[idx.prefix_cod],
            zi: raw.zi,
            vehicul: r[idx.vehicul_id],
            operator: r[idx.operator_id],
            provenienta: r[idx.provenienta_id],
            tipProvenienta: r[idx.tip_provenienta],
            mijloc: r[idx.mijloc],
            categorie: r[idx.categorie],
            status: r[idx.status],
            volum: r[idx.volum_mc],
        };
    });
    verificaIdUnice(avize);
    return avize;
}

export function sortByTime(avize) {
    // loadDays reunește aici toate zilele selecției.
    verificaIdUnice(avize);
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
