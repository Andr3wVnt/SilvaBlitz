import * as maplibregl from 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.20.0/dist/maplibre-gl.mjs';

const ROMANIA_BOUNDS = [
  [19.8, 43.3],
  [30.2, 48.6]
];
const ROMANIA_CENTER = [24.97, 45.94];

export function createMapController() {
  const container = document.getElementById('map-container');
  const noteEl = document.getElementById('map-status-note');

  if (!container) return { resize() {}, setData() {} };

  const map = new maplibregl.Map({
    container: 'map-container',
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: ROMANIA_CENTER,
    zoom: 6,
    minZoom: 5.5,
    maxZoom: 12,
    maxBounds: ROMANIA_BOUNDS
  });

  map.addControl(new maplibregl.NavigationControl(), 'top-right');

  return {
    resize() {
      map.resize();
    },
    setData(records = []) {
      if (!noteEl) return;
      if (!records.length) {
        noteEl.textContent =
          'Nu există date încărcate pentru perioada selectată. Harta este centrată pe România.';
        return;
      }
      noteEl.textContent =
        'Hartă centrată pe România. În Tema A, avizele de transport au coduri pseudonimizate (APV-…, DEP-…) fără coordonate GPS directe.';
    }
  };
}