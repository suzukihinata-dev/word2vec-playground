// --- タブ切り替え ---
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// --- 統計情報 ---
fetch('/api/stats')
  .then((r) => r.json())
  .then((d) => {
    document.getElementById('stats').textContent = `(語彙数: ${d.vocabSize.toLocaleString()}, 次元数: ${d.dim})`;
  })
  .catch(() => {});

// --- オートコンプリート ---
function setupAutocomplete(inputId, suggestionsId) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(suggestionsId);
  let debounceTimer = null;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim();
    if (!q) {
      box.classList.remove('show');
      return;
    }
    debounceTimer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`);
      const data = await res.json();
      if (!data.results || data.results.length === 0) {
        box.classList.remove('show');
        return;
      }
      box.innerHTML = data.results
        .map((w) => `<div class="suggestion-item">${w}</div>`)
        .join('');
      box.classList.add('show');
      box.querySelectorAll('.suggestion-item').forEach((item) => {
        item.addEventListener('click', () => {
          input.value = item.textContent;
          box.classList.remove('show');
        });
      });
    }, 150);
  });

  document.addEventListener('click', (e) => {
    if (e.target !== input) box.classList.remove('show');
  });
}

['similar-word', 'analogy-a', 'analogy-b', 'analogy-c', 'sim-word1', 'sim-word2'].forEach((id) => {
  setupAutocomplete(id, `${id}-suggestions`);
});

function renderResultList(container, results) {
  if (!results || results.length === 0) {
    container.innerHTML = '<div class="error-msg">結果がありません</div>';
    return;
  }
  container.innerHTML = results
    .map(
      (r, i) => `
      <div class="result-row">
        <span class="result-rank">${i + 1}</span>
        <span class="result-word">${r.word}</span>
        <span class="result-score">${r.score.toFixed(4)}</span>
      </div>`
    )
    .join('');
}

function renderError(container, message) {
  container.innerHTML = `<div class="error-msg">${message}</div>`;
}

// --- 類似語検索 ---
document.getElementById('similar-btn').addEventListener('click', async () => {
  const word = document.getElementById('similar-word').value.trim();
  const container = document.getElementById('similar-result');
  if (!word) return;
  const res = await fetch(`/api/similar?word=${encodeURIComponent(word)}&topn=10`);
  const data = await res.json();
  if (data.error) return renderError(container, data.error);
  renderResultList(container, data.results);
});

// --- アナロジー演算 ---
document.getElementById('analogy-btn').addEventListener('click', async () => {
  const a = document.getElementById('analogy-a').value.trim();
  const b = document.getElementById('analogy-b').value.trim();
  const c = document.getElementById('analogy-c').value.trim();
  const container = document.getElementById('analogy-result');
  if (!a || !b || !c) return renderError(container, 'A, B, C すべて入力してください');
  const res = await fetch('/api/analogy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positive: [a, c], negative: [b], topn: 10 }),
  });
  const data = await res.json();
  if (data.error) return renderError(container, data.error);
  renderResultList(container, data.results);
});

// --- 類似度比較 ---
document.getElementById('sim-btn').addEventListener('click', async () => {
  const w1 = document.getElementById('sim-word1').value.trim();
  const w2 = document.getElementById('sim-word2').value.trim();
  const container = document.getElementById('sim-result');
  if (!w1 || !w2) return;
  const res = await fetch(`/api/similarity?word1=${encodeURIComponent(w1)}&word2=${encodeURIComponent(w2)}`);
  const data = await res.json();
  if (data.error) return renderError(container, data.error);
  container.innerHTML = `<strong>${w1}</strong> と <strong>${w2}</strong> の類似度: <span style="color:#2563eb">${data.score.toFixed(4)}</span>`;
});

// --- 2次元可視化 ---
let scatterChart = null;

const PRESET_WORDS = '犬,猫,鳥,魚,自動車,電車,飛行機,日本,東京,大阪,りんご,バナナ,医者,教師,弁護士';

document.getElementById('scatter-preset-btn').addEventListener('click', () => {
  document.getElementById('scatter-words').value = PRESET_WORDS;
});

document.getElementById('scatter-btn').addEventListener('click', async () => {
  const raw = document.getElementById('scatter-words').value;
  const words = raw
    .split(/[,、\n]/)
    .map((w) => w.trim())
    .filter(Boolean);
  const invalidBox = document.getElementById('scatter-invalid');
  invalidBox.textContent = '';

  if (words.length < 3) {
    invalidBox.textContent = '3語以上入力してください';
    return;
  }

  const res = await fetch('/api/vectors2d', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ words }),
  });
  const data = await res.json();
  if (data.error) {
    invalidBox.textContent = data.error;
    return;
  }
  if (data.invalid && data.invalid.length > 0) {
    invalidBox.textContent = `語彙に存在しないため除外: ${data.invalid.join(', ')}`;
  }

  const ctx = document.getElementById('scatter-chart');
  const points = data.points.map((p) => ({ x: p.x, y: p.y, label: p.word }));

  if (scatterChart) scatterChart.destroy();
  scatterChart = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: '単語ベクトル (PCA 2D)',
          data: points,
          backgroundColor: '#2563eb',
          pointRadius: 6,
          pointHoverRadius: 8,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: (ctx) => ctx.raw.label,
          },
        },
        legend: { display: false },
      },
    },
    plugins: [
      {
        id: 'datalabels',
        afterDatasetsDraw(chart) {
          const { ctx } = chart;
          chart.data.datasets.forEach((dataset, i) => {
            const meta = chart.getDatasetMeta(i);
            meta.data.forEach((point, idx) => {
              const label = dataset.data[idx].label;
              ctx.save();
              ctx.font = '13px sans-serif';
              ctx.fillStyle = '#1d1f24';
              ctx.fillText(label, point.x + 8, point.y + 4);
              ctx.restore();
            });
          });
        },
      },
    ],
  });
});
