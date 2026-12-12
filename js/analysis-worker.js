import { normalizeDay, sortByTime } from '../preprocessing.js';
import { runAnalysis, toFrontendRecords } from './integration.js';

self.onmessage = async ({ data: days }) => {
  try {
    const records = [];
    for (const day of days) {
      const response = await fetch(`../lab/data/${day}.json`);
      if (!response.ok) throw new Error(`Export indisponibil pentru ${day} (HTTP ${response.status}).`);
      const raw = await response.json();
      if (raw.zi !== day) throw new Error(`Data exportului nu corespunde zilei ${day}.`);
      for (const record of normalizeDay(raw)) records.push(record);
    }
    self.postMessage({ analyzing: true });
    const result = await runAnalysis(sortByTime(records));
    self.postMessage({
      records: toFrontendRecords(result),
      stats: result.statistici,
      warnings: result.avertismente
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
