export function createChartsController({ onSelectMeans } = {}) {
  let hourlyChart = null;
  let meansChart = null;

  const hourlyCanvas = document.getElementById('chart-hourly');
  const meansCanvas = document.getElementById('chart-means');

  function getHour(record) {
    if (typeof record.ora === 'number') return record.ora;
    if (record.data_emitere) {
      const dt = new Date(record.data_emitere);
      if (!Number.isNaN(dt.getTime())) return dt.getHours();
    }
    return 0;
  }

  return {
    update(records = []) {
      if (typeof Chart === 'undefined') return;

      const hourlyCounts = Array.from({ length: 24 }, () => 0);
      const hourlyVolume = Array.from({ length: 24 }, () => 0);
      const meansMap = new Map();

      records.forEach((rec) => {
        const h = Math.min(23, Math.max(0, getHour(rec)));
        const vol = Number(rec.volum_mc || 0);
        hourlyCounts[h] += 1;
        hourlyVolume[h] += vol;

        const m = rec.mijloc || 'necunoscut';
        meansMap.set(m, (meansMap.get(m) || 0) + vol);
      });

      const hourLabels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

      if (hourlyCanvas) {
        if (hourlyChart) hourlyChart.destroy();
        hourlyChart = new Chart(hourlyCanvas.getContext('2d'), {
          type: 'bar',
          data: {
            labels: hourLabels,
            datasets: [
              {
                label: 'Volum (m³)',
                data: hourlyVolume.map((v) => Number(v.toFixed(1))),
                backgroundColor: 'rgba(20, 83, 45, 0.78)',
                yAxisID: 'y'
              },
              {
                label: 'Număr avize',
                data: hourlyCounts,
                type: 'line',
                borderColor: '#b91c1c',
                backgroundColor: '#b91c1c',
                tension: 0.25,
                yAxisID: 'y1'
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, title: { display: true, text: 'm³' } },
              y1: {
                beginAtZero: true,
                position: 'right',
                grid: { drawOnChartArea: false },
                title: { display: true, text: 'Avize' }
              }
            }
          }
        });
      }

      if (meansCanvas) {
        if (meansChart) meansChart.destroy();
        const labels = Array.from(meansMap.keys());
        const values = Array.from(meansMap.values()).map((v) => Number(v.toFixed(1)));

        meansChart = new Chart(meansCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels,
            datasets: [
              {
                data: values,
                backgroundColor: ['#0d381e', '#166534', '#22c55e', '#86efac', '#bbf7d0']
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            onClick: (_event, elements) => {
              if (!elements.length || typeof onSelectMeans !== 'function') return;
              const clickedLabel = labels[elements[0].index];
              if (clickedLabel) onSelectMeans(clickedLabel);
            }
          }
        });
      }
    }
  };
}