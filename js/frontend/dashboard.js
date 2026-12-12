const TYPE_LABELS = {
  frequency: 'Frecvență imposibilă',
  volume: 'Volum statistic atipic',
  duplicate: 'Cod aviz duplicat',
  ml: 'ML (Isolation Forest)',
  night: 'Serie emisă noaptea'
};

const MEANS_LABELS = {
  auto: 'Auto',
  atelaj: 'Atelaj',
  feroviar: 'Feroviar',
  naval: 'Naval',
  tehnologic: 'Tehnologic'
};

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

const levels = { HIGH: 'ridicat', MEDIUM: 'mediu', LOW: 'scăzut', NONE: 'nul' };
const severity = r => `Risc ${levels[r.riskLevel]} (${r.score})`;
const dateTime = r => r.data_emitere.replace('T', ' ');
const volume = r => Number(r.volum_mc || 0).toFixed(1);
const meansLabel = r => MEANS_LABELS[r.mijloc] || r.mijloc || '—';

export function createDashboardController() {
  let allRecords = [];
  let flagged = [];
  let selectedRecord = null;
  let historyMode = 'vehicle';
  let viewMode = 'ranked';

  const kpiTotalAvize = document.getElementById('kpi-total-avize');
  const kpiTotalVolume = document.getElementById('kpi-total-volume');
  const kpiFlaggedCount = document.getElementById('kpi-flagged-count');
  const kpiFlaggedVolume = document.getElementById('kpi-flagged-volume');

  const filterType = document.getElementById('filter-type');
  const filterMeans = document.getElementById('filter-means');
  const filterSearch = document.getElementById('filter-search');
  const filterSort = document.getElementById('filter-sort');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const alertsCounter = document.getElementById('alerts-counter');
  const chipsContainer = document.getElementById('anomaly-chips');

  const modeRankedBtn = document.getElementById('mode-ranked-btn');
  const modeGroupedBtn = document.getElementById('mode-grouped-btn');
  const rankedContainer = document.getElementById('ranked-container');
  const groupedContainer = document.getElementById('grouped-container');
  const tbody = document.getElementById('suspects-tbody');

  const detailPanel = document.getElementById('detail-panel');
  const detailBadge = document.getElementById('detail-badge');
  const detailTitle = document.getElementById('detail-title');
  const detailExplanation = document.getElementById('detail-explanation');
  const detailMeta = document.getElementById('detail-meta');
  const closeDetailBtn = document.getElementById('close-detail-btn');
  const tabVehHistory = document.getElementById('tab-veh-history');
  const tabOpHistory = document.getElementById('tab-op-history');
  const historyList = document.getElementById('history-list');

  function syncChipsWithSelect() {
    if (!chipsContainer || !filterType) return;
    const currentType = filterType.value;
    chipsContainer.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === currentType);
    });
  }

  function updateKpis(records) {
    const totalVol = records.reduce((acc, r) => acc + Number(r.volum_mc || 0), 0);
    const flaggedVol = flagged.reduce((acc, r) => acc + Number(r.volum_mc || 0), 0);

    if (kpiTotalAvize) kpiTotalAvize.textContent = String(records.length);
    if (kpiTotalVolume) kpiTotalVolume.textContent = `${totalVol.toFixed(1)} m³`;
    if (kpiFlaggedCount) kpiFlaggedCount.textContent = String(flagged.length);
    if (kpiFlaggedVolume) kpiFlaggedVolume.textContent = `${flaggedVol.toFixed(1)} m³`;
  }

  function getFilteredFlagged() {
    const typeVal = filterType ? filterType.value : 'all';
    const meansVal = filterMeans ? filterMeans.value : 'all';
    const searchVal = (filterSearch ? filterSearch.value : '').trim().toLowerCase();
    const sortVal = filterSort ? filterSort.value : 'score-desc';

    let list = flagged.slice();

    if (typeVal !== 'all') {
      list = list.filter((r) => r.anomalyTypes.includes(typeVal));
    }

    if (meansVal !== 'all') {
      list = list.filter((r) => (r.mijloc || '').toLowerCase() === meansVal);
    }

    if (searchVal) {
      list = list.filter((r) =>
        [r.recordId, r.aviz_id, r.vehicul_id, r.operator_id, r.provenienta_id, r.explanation]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(searchVal))
      );
    }

    if (sortVal === 'score-desc') {
      list.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    } else if (sortVal === 'volume-desc') {
      list.sort((a, b) => Number(b.volum_mc || 0) - Number(a.volum_mc || 0));
    } else if (sortVal === 'time-asc') {
      list.sort((a, b) => String(a.data_emitere || '').localeCompare(String(b.data_emitere || '')));
    }

    return list;
  }

  function renderHistory() {
    historyList.replaceChildren();
    const field = historyMode === 'vehicle' ? 'vehicul_id' : 'operator_id';
    const target = selectedRecord?.[field];
    if (!target) {
      historyList.append(element('div', 'Identificator indisponibil pentru acest aviz.', 'timeline-row'));
      return;
    }
    for (const record of allRecords) {
      if (record[field] !== target) continue;
      const suspect = record.anomalies.length > 0;
      const row = element('div', '', suspect ? 'timeline-row suspect' : 'timeline-row');
      row.dataset.recordId = record.recordId;
      row.append(element('strong', dateTime(record)), element('code', record.aviz_id),
        meansLabel(record), element('strong', volume(record) + ' m³'),
        element('span', suspect ? severity(record) : 'Normal'));
      historyList.append(row);
    }
  }

  function openDetail(record) {
    selectedRecord = record;
    detailPanel.classList.remove('hidden');
    detailBadge.className = 'severity-badge ' + record.riskLevel.toLowerCase();
    detailBadge.textContent = severity(record);
    detailTitle.textContent = record.aviz_id + ' · ' + record.anomalyTypes.map(type => TYPE_LABELS[type]).join(', ');
    detailExplanation.replaceChildren();
    for (const anomaly of record.anomalies) {
      detailExplanation.append(element('strong', TYPE_LABELS[anomaly.type.toLowerCase()]),
        element('p', anomaly.explanation));
      if (anomaly.evidence) {
        detailExplanation.append(element('pre', JSON.stringify(anomaly.evidence, null, 2)));
      }
    }

    detailMeta.replaceChildren();
    const fields = {
      'ID înregistrare': record.recordId, Emitere: dateTime(record), Vehicul: record.vehicul_id,
      Operator: record.operator_id, Proveniență: record.provenienta_id, Mijloc: meansLabel(record),
      Volum: record.volum_mc + ' m³', Status: record.status,
      'Scor ML': record.mlScore, 'Gravitate ML': record.mlGravitate
    };
    for (const [label, value] of Object.entries(fields)) {
      const cell = element('div', '', 'meta-cell');
      cell.append(element('strong', label + ': '), String(value ?? '—'));
      detailMeta.append(cell);
    }
    renderHistory();
    detailPanel.scrollIntoView({ block: 'start' });
  }

  function clickable(tag, record) {
    const row = element(tag);
    row.dataset.recordId = record.recordId;
    if (selectedRecord?.recordId === record.recordId) row.classList.add('selected');
    row.addEventListener('click', () => {
      tbody.querySelector('.selected')?.classList.remove('selected');
      row.classList.add('selected');
      openDetail(record);
    });
    return row;
  }

  function renderRanked(items) {
    for (const rec of items) {
      const row = clickable('tr', rec);
      const badge = element('span', severity(rec), 'severity-badge ' + rec.riskLevel.toLowerCase());
      const cells = [badge, element('code', rec.aviz_id), dateTime(rec),
        `${rec.vehicul_id || 'Fără VEH'} (${meansLabel(rec)})`, element('code', rec.operator_id || '—'),
        element('strong', volume(rec)), rec.explanation];
      for (const value of cells) {
        const cell = element('td');
        cell.append(value);
        row.append(cell);
      }
      tbody.append(row);
    }
  }

  function renderGroups(items) {
    for (const [type, label] of Object.entries(TYPE_LABELS)) {
      if (filterType.value !== 'all' && filterType.value !== type) continue;
      const group = items.filter(rec => rec.anomalyTypes.includes(type));
      if (!group.length) continue;
      const block = element('div', '', 'group-block');
      const list = element('ul', '', 'group-items');
      block.append(element('h3', `${label} (${group.length})`), list);
      for (const rec of group.slice(0, limit)) {
        const row = clickable('li', rec);
        row.append(element('strong', severity(rec)), ' · ', element('code', rec.aviz_id),
          ` · ${dateTime(rec)} · ${volume(rec)} m³ — ${rec.explanation}`);
        list.append(row);
      }
      if (group.length > limit) moreAlerts.classList.remove('hidden');
      groupedContainer.append(block);
    }
  }

  const moreAlerts = document.getElementById('more-alerts');
  const pageSize = 100;
  let limit = pageSize;
  moreAlerts.addEventListener('click', () => renderAlerts(limit + pageSize));

  function renderAlerts(count = pageSize) {
    limit = count;
    syncChipsWithSelect();
    const items = getFilteredFlagged();
    alertsCounter.textContent = `Potriviri: ${items.length} din ${flagged.length} alerte`;
    const ranked = viewMode === 'ranked';
    rankedContainer.classList.toggle('hidden', !ranked);
    groupedContainer.classList.toggle('hidden', ranked);
    moreAlerts.classList.toggle('hidden', !ranked || items.length <= limit);
    tbody.replaceChildren();
    groupedContainer.replaceChildren();
    if (!items.length) {
      const message = 'Nu există avize suspecte pentru filtrele selectate.';
      const cell = tbody.insertRow().insertCell();
      cell.colSpan = 7;
      cell.textContent = message;
      groupedContainer.append(element('div', message, 'group-block'));
    } else if (ranked) {
      renderRanked(items.slice(0, limit));
    } else {
      renderGroups(items);
    }
  }

  chipsContainer?.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip-btn');
    if (!btn || !filterType) return;
    filterType.value = btn.dataset.type || 'all';
    renderAlerts();
  });

  resetFiltersBtn?.addEventListener('click', () => {
    if (filterType) filterType.value = 'all';
    if (filterMeans) filterMeans.value = 'all';
    if (filterSearch) filterSearch.value = '';
    if (filterSort) filterSort.value = 'score-desc';
    renderAlerts();
  });

  [filterType, filterMeans, filterSearch, filterSort].forEach((el) => {
    el.addEventListener('input', () => renderAlerts());
  });

  modeRankedBtn?.addEventListener('click', () => {
    viewMode = 'ranked';
    modeRankedBtn.classList.add('active');
    modeGroupedBtn?.classList.remove('active');
    renderAlerts();
  });

  modeGroupedBtn?.addEventListener('click', () => {
    viewMode = 'grouped';
    modeGroupedBtn.classList.add('active');
    modeRankedBtn?.classList.remove('active');
    renderAlerts();
  });

  closeDetailBtn?.addEventListener('click', () => {
    detailPanel?.classList.add('hidden');
    selectedRecord = null;
    renderAlerts();
  });

  tabVehHistory?.addEventListener('click', () => {
    historyMode = 'vehicle';
    tabVehHistory.classList.add('active');
    tabOpHistory?.classList.remove('active');
    renderHistory();
  });

  tabOpHistory?.addEventListener('click', () => {
    historyMode = 'operator';
    tabOpHistory.classList.add('active');
    tabVehHistory?.classList.remove('active');
    renderHistory();
  });

  return {
    update(records = []) {
      allRecords = Array.isArray(records) ? records : [];
      flagged = allRecords.filter(record => record.anomalies.length);
      selectedRecord = null;
      detailPanel?.classList.add('hidden');
      updateKpis(allRecords);
      renderAlerts();
    },
    applyMeansFilter(meansValue) {
      if (filterMeans) {
        filterMeans.value = meansValue || 'all';
      }
      renderAlerts();
    }
  };
}