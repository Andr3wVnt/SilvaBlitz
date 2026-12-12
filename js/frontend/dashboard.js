const TYPE_LABELS = {
  frequency: 'Frecvență imposibilă',
  volume: 'Volum peste capacitate',
  duplicate: 'Cod aviz duplicat',
  night: 'Serie emisă noaptea'
};

const MEANS_LABELS = {
  auto: 'Auto',
  atelaj: 'Atelaj',
  feroviar: 'Feroviar',
  naval: 'Naval',
  tehnologic: 'Tehnologic'
};

function getSeverityMeta(score = 0) {
  if (score >= 80) return { label: `Risc ridicat (${score})`, cls: 'high' };
  if (score >= 50) return { label: `Risc mediu (${score})`, cls: 'medium' };
  return { label: `Risc scăzut (${score})`, cls: 'low' };
}

function formatHour(record) {
  if (record.data_emitere) {
    const dt = new Date(record.data_emitere);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
    }
  }
  const h = Number(record.ora ?? 0);
  return `${String(h).padStart(2, '0')}:00`;
}

export function createDashboardController() {
  let allRecords = [];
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
    const flagged = records.filter((r) => (r.score ?? 0) > 0 || Boolean(r.anomaly_type));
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

    let list = allRecords.filter((r) => (r.score ?? 0) > 0 || Boolean(r.anomaly_type));

    if (typeVal !== 'all') {
      list = list.filter((r) => r.anomaly_type === typeVal);
    }

    if (meansVal !== 'all') {
      list = list.filter((r) => (r.mijloc || '').toLowerCase() === meansVal);
    }

    if (searchVal) {
      list = list.filter((r) =>
        [r.aviz_id, r.vehicul_id, r.operator_id, r.provenienta_id, r.explanation]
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
    if (!selectedRecord || !historyList) return;

    const matchField = historyMode === 'vehicle' ? 'vehicul_id' : 'operator_id';
    const targetId = selectedRecord[matchField];

    if (!targetId) {
      historyList.innerHTML = `<div class="timeline-row">Nu există identificator disponibil pentru ${
        historyMode === 'vehicle' ? 'vehicul' : 'operator'
      } la acest aviz.</div>`;
      return;
    }

    const sameDayEvents = allRecords
      .filter((r) => r[matchField] === targetId)
      .sort((a, b) => String(a.data_emitere || '').localeCompare(String(b.data_emitere || '')));

    historyList.innerHTML = sameDayEvents
      .map((ev) => {
        const isSuspect = (ev.score ?? 0) > 0 || Boolean(ev.anomaly_type);
        return `
          <div class="timeline-row ${isSuspect ? 'suspect' : ''}">
            <div>
              <strong>${formatHour(ev)}</strong> · <code>${ev.aviz_id}</code> · ${
                MEANS_LABELS[ev.mijloc] || ev.mijloc || '—'
              } · <strong>${Number(ev.volum_mc || 0).toFixed(1)} m³</strong>
            </div>
            <div>${isSuspect ? getSeverityMeta(ev.score).label : 'Normal'}</div>
          </div>
        `;
      })
      .join('');
  }

  function openDetail(record) {
    selectedRecord = record;
    if (!detailPanel) return;

    const sev = getSeverityMeta(record.score ?? 0);
    detailPanel.classList.remove('hidden');

    if (detailBadge) {
      detailBadge.className = `severity-badge ${sev.cls}`;
      detailBadge.textContent = sev.label;
    }

    if (detailTitle) {
      detailTitle.textContent = `${record.aviz_id} · ${
        TYPE_LABELS[record.anomaly_type] || 'Anomalie detectată'
      }`;
    }

    if (detailExplanation) {
      detailExplanation.textContent =
        record.explanation || 'Aviz semnalat de regulile de analiză pentru verificare.';
    }

    if (detailMeta) {
      detailMeta.innerHTML = `
        <div class="meta-cell"><strong>Oră emitere:</strong> ${formatHour(record)}</div>
        <div class="meta-cell"><strong>Vehicul:</strong> ${record.vehicul_id || 'Nespecificat'}</div>
        <div class="meta-cell"><strong>Operator:</strong> ${record.operator_id || '—'}</div>
        <div class="meta-cell"><strong>Proveniență:</strong> ${record.provenienta_id || '—'}</div>
        <div class="meta-cell"><strong>Mijloc:</strong> ${
          MEANS_LABELS[record.mijloc] || record.mijloc || '—'
        }</div>
        <div class="meta-cell"><strong>Volum:</strong> ${Number(record.volum_mc || 0).toFixed(
          1
        )} m³</div>
      `;
    }

    renderHistory();
    renderAlerts();
    detailPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderAlerts() {
    syncChipsWithSelect();
    const totalFlagged = allRecords.filter((r) => (r.score ?? 0) > 0 || Boolean(r.anomaly_type)).length;
    const items = getFilteredFlagged();

    if (alertsCounter) {
      alertsCounter.textContent = `Afișate: ${items.length} din ${totalFlagged} alerte`;
    }

    if (!items.length) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="7">Nu există avize suspecte care să corespundă filtrelor curente.</td></tr>`;
      }
      if (groupedContainer) {
        groupedContainer.innerHTML = `<div class="group-block">Nu există avize suspecte pentru filtrele selectate.</div>`;
      }
      return;
    }

    if (viewMode === 'ranked') {
      rankedContainer?.classList.remove('hidden');
      groupedContainer?.classList.add('hidden');

      if (tbody) {
        tbody.innerHTML = items
          .map((rec, idx) => {
            const sev = getSeverityMeta(rec.score ?? 0);
            const vehLabel = rec.vehicul_id
              ? `${rec.vehicul_id} (${MEANS_LABELS[rec.mijloc] || rec.mijloc || '—'})`
              : `Fără VEH (${MEANS_LABELS[rec.mijloc] || rec.mijloc || '—'})`;

            const isSelected =
              selectedRecord &&
              selectedRecord.aviz_id === rec.aviz_id &&
              (selectedRecord.data_emitere || '') === (rec.data_emitere || '');

            return `
              <tr data-idx="${idx}" class="${isSelected ? 'selected' : ''}">
                <td><span class="severity-badge ${sev.cls}">${sev.label}</span></td>
                <td><code>${rec.aviz_id}</code></td>
                <td>${formatHour(rec)}</td>
                <td>${vehLabel}</td>
                <td><code>${rec.operator_id || '—'}</code></td>
                <td><strong>${Number(rec.volum_mc || 0).toFixed(1)}</strong></td>
                <td>${rec.explanation || TYPE_LABELS[rec.anomaly_type] || 'Semnal suspicios'}</td>
              </tr>
            `;
          })
          .join('');

        tbody.querySelectorAll('tr[data-idx]').forEach((tr) => {
          tr.addEventListener('click', () => {
            const rec = items[Number(tr.dataset.idx)];
            if (rec) openDetail(rec);
          });
        });
      }
    } else {
      rankedContainer?.classList.add('hidden');
      groupedContainer?.classList.remove('hidden');

      const groups = new Map();
      items.forEach((rec) => {
        const key = rec.anomaly_type || 'other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(rec);
      });

      if (groupedContainer) {
        groupedContainer.innerHTML = Array.from(groups.entries())
          .map(
            ([key, groupItems]) => `
              <div class="group-block">
                <h3>${TYPE_LABELS[key] || 'Alte anomalii'} (${groupItems.length})</h3>
                <ul class="group-items">
                  ${groupItems
                    .map(
                      (rec) => `
                        <li data-aviz="${rec.aviz_id}" data-time="${rec.data_emitere || ''}">
                          <strong>${getSeverityMeta(rec.score ?? 0).label}</strong> · <code>${
                            rec.aviz_id
                          }</code> · ${formatHour(rec)} · <strong>${Number(
                            rec.volum_mc || 0
                          ).toFixed(1)} m³</strong> — ${rec.explanation || ''}
                        </li>
                      `
                    )
                    .join('')}
                </ul>
              </div>
            `
          )
          .join('');

        groupedContainer.querySelectorAll('li[data-aviz]').forEach((li) => {
          li.addEventListener('click', () => {
            const found = items.find(
              (r) => r.aviz_id === li.dataset.aviz && (r.data_emitere || '') === li.dataset.time
            );
            if (found) openDetail(found);
          });
        });
      }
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
    if (el) el.addEventListener('input', renderAlerts);
    if (el) el.addEventListener('change', renderAlerts);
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