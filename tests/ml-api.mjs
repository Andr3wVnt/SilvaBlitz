import { fetchDays, loadDays } from "../api.js";

const zile = await fetchDays();
console.log("zile:", zile.length, "| prima:", zile[0]);

let t = performance.now();
const a = await loadDays([zile[0]], (s) => console.log("stare:", s));
console.log("avize:", a.length, "|", Math.round(performance.now() - t), "ms");

t = performance.now();
await loadDays([zile[0]]);
console.log("a doua oară (cache):", Math.round(performance.now() - t), "ms");

await loadDays([], (s) => console.log("stare:", s));
await loadDays(["2026-01-01"], (s) => console.log("stare:", s));
