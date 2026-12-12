import { normalizeDay, sortByTime } from "./preprocessing.js";

const BASE = "https://zebrahack.iqnox.tech/api/v1";
const APP_KEY = globalThis.process?.env?.ZEBRAHACK_KEY;
const TIMEOUT_MS = 60_000;

export class ApiError extends Error {
    constructor(message, status = null) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

function mesajHttp(status) {
    if (status === 400) {
        return "Ziua cerută nu există în date.";
    }
    if (status === 401 || status === 403)
        return "Cheia API lipsește sau nu este validă.";
    if (status === 404) return "Datele cerute nu există.";
    if (status === 429)
        return "Prea multe cereri. Încearcă din nou peste câteva secunde.";
    if (status >= 500)
        return "Serverul are o problemă. Încearcă din nou mai târziu.";
    return `Cererea a eșuat (cod ${status}).`;
}

async function getJson(path, params = {}) {
    if (!APP_KEY) throw new ApiError("Cheia API nu este configurată.");
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(url, {
            headers: { "X-App-Key": APP_KEY },
            signal: ctrl.signal,
        });
        if (!res.ok) throw new ApiError(mesajHttp(res.status), res.status);
        return await res.json();
    } catch (e) {
        if (e instanceof ApiError) throw e;
        if (e.name === "AbortError")
            throw new ApiError("Serverul nu a răspuns la timp.");
        throw new ApiError(
            "Nu m-am putut conecta la server. Verifică conexiunea la internet.",
        );
    } finally {
        clearTimeout(timer);
    }
}

const dayCache = new Map();
let metaPromise = null;

export function fetchDays() {
    if (!metaPromise) {
        metaPromise = getJson("/meta").then((meta) => meta.avize.zile);
        metaPromise.catch(() => {
            metaPromise = null;
        });
    }
    return metaPromise;
}

export function loadDay(zi) {
    if (!dayCache.has(zi)) {
        const p = getJson("/avize/export", { zi }).then((raw) =>
            sortByTime(normalizeDay(raw)),
        );
        p.catch(() => dayCache.delete(zi));
        dayCache.set(zi, p);
    }
    return dayCache.get(zi);
}

export async function loadDays(zile, onStatus = () => {}) {
    if (zile.length === 0) {
        onStatus({ status: "empty", message: "Nu ai ales nicio zi." });
        return [];
    }
    onStatus({
        status: "loading",
        message: `Se încarcă ${zile.length === 1 ? "o zi" : zile.length + " zile"}...`,
    });
    try {
        const pe = await Promise.all(zile.map(loadDay));
        const avize = sortByTime(pe.flat());
        if (avize.length === 0) {
            onStatus({
                status: "empty",
                message: "Nu există avize pentru zilele alese.",
            });
            return [];
        }
        onStatus({
            status: "ready",
            message: `${avize.length} avize încărcate.`,
        });
        return avize;
    } catch (e) {
        onStatus({ status: "error", message: e.message });
        return [];
    }
}

export function loadVehicleHistory(id) {
    return getJson(`/vehicule/${encodeURIComponent(id)}/avize`);
}
