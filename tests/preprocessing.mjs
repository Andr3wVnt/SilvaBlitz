import { readFileSync } from "node:fs";
import { normalizeDay, sortByTime, groupBy } from "../preprocessing.js";

const raw = JSON.parse(readFileSync("lab/data/2026-05-06.json", "utf8"));
const avize = sortByTime(normalizeDay(raw));
console.log("avize:", avize.length);
console.log("primul:", avize[0]);

const pe = groupBy(avize, "vehicul");
const top = [...pe.entries()].sort((a, b) => b[1].length - a[1].length)[0];
console.log("vehicul cu cele mai multe avize:", top[0], top[1].length);
console.log("are cheie null?", pe.has(null));
