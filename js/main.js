import { createDashboardController } from './frontend/dashboard.js';
import { createChartsController } from './frontend/charts.js';

const DEMO_DAYS = {
  '2026-05-06': [
    {
      aviz_id: 'AV-0420540',
      data_emitere: '2026-05-06T08:12:10',
      ora: 8,
      vehicul_id: 'VEH-034082',
      operator_id: 'OP-05292',
      provenienta_id: 'APV-00112',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 28.4,
      score: 94,
      anomaly_type: 'frequency',
      explanation: 'Vehiculul VEH-034082 apare pe 4 avize în 11 minute (între 08:12 și 08:23).'
    },
    {
      aviz_id: 'AV-0420541',
      data_emitere: '2026-05-06T08:16:02',
      ora: 8,
      vehicul_id: 'VEH-034082',
      operator_id: 'OP-05292',
      provenienta_id: 'APV-00112',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 27.9,
      score: 91,
      anomaly_type: 'frequency',
      explanation: 'Al doilea aviz în 4 minute pentru VEH-034082 (interval foarte scurt pentru încărcare și cursă).'
    },
    {
      aviz_id: 'AV-0420549',
      data_emitere: '2026-05-06T08:23:44',
      ora: 8,
      vehicul_id: 'VEH-034082',
      operator_id: 'OP-05292',
      provenienta_id: 'APV-00112',
      mijloc: 'auto',
      status: 'in_tranzit',
      volum_mc: 29.1,
      score: 89,
      anomaly_type: 'frequency',
      explanation: 'Al treilea aviz în 11 minute pentru VEH-034082 din aceeași proveniență.'
    },
    {
      aviz_id: 'AV-0421902',
      data_emitere: '2026-05-06T11:40:15',
      ora: 11,
      vehicul_id: '',
      operator_id: 'OP-01904',
      provenienta_id: 'APV-00891',
      mijloc: 'atelaj',
      status: 'confirmat',
      volum_mc: 34.5,
      score: 86,
      anomaly_type: 'volume',
      explanation: 'Volum declarat de 34,5 m³ pe atelaj, mult peste capacitatea obișnuită.'
    },
    {
      aviz_id: 'AV-0423110',
      data_emitere: '2026-05-06T14:05:00',
      ora: 14,
      vehicul_id: 'VEH-011209',
      operator_id: 'OP-07741',
      provenienta_id: 'DEP-02036',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 22.0,
      score: 78,
      anomaly_type: 'duplicate',
      explanation: 'Codul AV-0423110 apare de mai multe ori în aceeași zi.'
    },
    {
      aviz_id: 'AV-0423110',
      data_emitere: '2026-05-06T14:09:18',
      ora: 14,
      vehicul_id: 'VEH-089112',
      operator_id: 'OP-07741',
      provenienta_id: 'DEP-02036',
      mijloc: 'auto',
      status: 'editat',
      volum_mc: 22.0,
      score: 78,
      anomaly_type: 'duplicate',
      explanation: 'Apariție repetată a codului AV-0423110 la 4 minute distanță.'
    },
    {
      aviz_id: 'AV-0420088',
      data_emitere: '2026-05-06T02:14:33',
      ora: 2,
      vehicul_id: 'VEH-055310',
      operator_id: 'OP-03318',
      provenienta_id: 'APV-00419',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 31.2,
      score: 64,
      anomaly_type: 'night',
      explanation: 'Serie de avize emise pe timp de noapte de operatorul OP-03318.'
    },
    {
      aviz_id: 'AV-0424501',
      data_emitere: '2026-05-06T15:30:00',
      ora: 15,
      vehicul_id: 'VEH-090122',
      operator_id: 'OP-04110',
      provenienta_id: 'DEP-01004',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 24.5,
      score: 0,
      anomaly_type: null,
      explanation: ''
    },
    {
      aviz_id: 'AV-0425120',
      data_emitere: '2026-05-06T17:10:45',
      ora: 17,
      vehicul_id: 'VEH-062004',
      operator_id: 'OP-08120',
      provenienta_id: 'DEP-01420',
      mijloc: 'feroviar',
      status: 'confirmat',
      volum_mc: 185.0,
      score: 0,
      anomaly_type: null,
      explanation: ''
    }
  ],
  '2026-05-13': [
    {
      aviz_id: 'AV-0510112',
      data_emitere: '2026-05-13T10:15:00',
      ora: 10,
      vehicul_id: 'VEH-019402',
      operator_id: 'OP-02119',
      provenienta_id: 'APV-01205',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 96.0,
      score: 88,
      anomaly_type: 'volume',
      explanation: 'Volum declarat de 96,0 m³ pe transport auto, peste limita obișnuită.'
    },
    {
      aviz_id: 'AV-0511890',
      data_emitere: '2026-05-13T13:20:00',
      ora: 13,
      vehicul_id: 'VEH-044110',
      operator_id: 'OP-06001',
      provenienta_id: 'DEP-00912',
      mijloc: 'auto',
      status: 'confirmat',
      volum_mc: 26.0,
      score: 0,
      anomaly_type: null,
      explanation: ''
    }
  ]
};

const statusBanner = document.getElementById('global-status');
const dayFilter = document.getElementById('day-filter');
const dataMode = document.getElementById('data-mode');
const reloadBtn = document.getElementById('reload-btn');
const navButtons = document.querySelectorAll('.nav-btn');
const sections = document.querySelectorAll('.page-section');

const dashboard = createDashboardController();
let mapController = { resize() {}, setData() {} };
let latestRecords = [];

function showSection(sectionId) {
  sections.forEach((sec) => sec.classList.toggle('active', sec.id === `section-${sectionId}`));
  navButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.section === sectionId));

  if (sectionId === 'map-section') {
    setTimeout(() => {
      mapController.resize();
      mapController.setData(latestRecords);
    }, 60);
  }
}

const charts = createChartsController({
  onSelectMeans(meansKey) {
    dashboard.applyMeansFilter(meansKey);
    showSection('alerts');
  }
});

function setStatus(type, message) {
  if (!message) {
    statusBanner.className = 'status-banner hidden';
    statusBanner.textContent = '';
    return;
  }
  statusBanner.className = `status-banner ${type}`;
  statusBanner.textContent = message;
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => showSection(btn.dataset.section));
});

document.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', () => showSection(btn.dataset.jump));
});

async function initOptionalMap() {
  try {
    const mod = await import('./frontend/map.js');
    if (typeof mod.createMapController === 'function') {
      mapController = mod.createMapController();
      mapController.setData(latestRecords);
    }
  } catch (err) {
    console.warn('Harta nu a putut fi inițializată:', err);
  }
}

let worker;
let requestId = 0;

function display(records) {
  latestRecords = records;
  dashboard.update(records);
  charts.update(records);
  mapController.setData(records);
}

function demoRecords(days) {
  return days.flatMap(day => DEMO_DAYS[day].map((record, index) => ({
    ...record,
    recordId: `demo:${day}:${index}`,
    riskLevel: record.score >= 80 ? 'HIGH' : record.score ? 'MEDIUM' : 'NONE',
    anomalyTypes: record.anomaly_type ? [record.anomaly_type] : [],
    anomalies: record.anomaly_type
      ? [{ type: record.anomaly_type, explanation: record.explanation }] : []
  })));
}

async function localDays() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    throw new Error('Exporturile sunt disponibile doar pe serverul local.');
  }
  const response = await fetch('./lab/data/');
  if (!response.ok) throw new Error('Directorul lab/data/ nu este disponibil.');
  const listing = await response.text();
  const dates = listing.matchAll(/href=["'](?:[^"']*\/)?(\d{4}-\d{2}-\d{2})\.json["']/gi);
  return [...new Set(Array.from(dates, match => match[1]))].sort();
}

async function loadData(refreshDays = false) {
  const id = ++requestId;
  worker?.terminate();
  const mode = dataMode.value;
  setStatus('loading', 'Se încarcă datele…');
  display([]);

  function fail(message) {
    if (id !== requestId) return;
    worker?.terminate();
    setStatus('error', message);
  }

  try {
    if (refreshDays || !dayFilter.options.length) {
      dayFilter.replaceChildren();
      const available = mode === 'local' ? await localDays() : Object.keys(DEMO_DAYS);
      if (id !== requestId) return;
      available.forEach((day, i) => dayFilter.add(new Option(day, day, false, i === 0)));
    }
    const days = Array.from(dayFilter.selectedOptions, option => option.value);
    if (!days.length) {
      setStatus('empty', dayFilter.length ? 'Selectați cel puțin o zi.' : 'Nu există exporturi în lab/data/. Verificați listarea directorului.');
      return;
    }
    if (mode === 'error') throw new Error('Simulare demo — eroare la încărcare.');
    if (mode === 'empty') return setStatus('empty', 'Simulare demo — fără avize.');
    if (mode === 'demo') {
      display(demoRecords(days));
      return setStatus('ready', 'Demo — date și scoruri demonstrative.');
    }

    worker = new Worker(new URL('./analysis-worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => fail('Analiza locală nu a putut fi executată.');
    worker.onmessage = ({ data }) => {
      if (id !== requestId) return;
      if (data.error) return fail(data.error);
      if (data.analyzing) return setStatus('loading', 'Se analizează împreună zilele selectate…');
      worker.terminate();
      display(data.records);
      if (!data.records.length) return setStatus('empty', 'Nu există avize pentru selecția curentă.');
      const { totalBackend, totalML, doarML } = data.stats;
      setStatus('ready', `Analiză finalizată · Reguli: ${totalBackend} · ML: ${totalML} · Exclusiv ML: ${doarML} ${data.warnings.join(' ')}`);
    };
    worker.postMessage(days);
  } catch (error) {
    fail(error.message);
  }
}

reloadBtn.addEventListener('click', () => loadData());
dayFilter.addEventListener('change', () => loadData());
dataMode.addEventListener('change', () => loadData(true));

initOptionalMap();
loadData();
