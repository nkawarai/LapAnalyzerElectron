const $ = (selector) => document.querySelector(selector);
const boards = [...document.querySelectorAll('.board')];
const SVG_NS = 'http://www.w3.org/2000/svg';
let result = null;
const texts = {}; // コピー用の文字列(画面には表示しない)

function svg(tag, attrs, text) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

// ラップの折れ線グラフ(縦軸は基本7〜15秒。範囲外の値があれば広げる)
function renderChart() {
  const values = result.laps.map((t) => t / 10);
  const n = values.length;
  const W = 640, H = 280, m = { l: 56, r: 20, t: 32, b: 42 };
  const yMin = Math.min(7, Math.floor(Math.min(...values)));
  const yMax = Math.max(15, Math.ceil(Math.max(...values)));
  const x = (i) => m.l + ((W - m.l - m.r) * (i + 0.5)) / n;
  const y = (v) => m.t + ((H - m.t - m.b) * (yMax - v)) / (yMax - yMin);

  const chart = $('#chart');
  chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const parts = [];

  for (let v = yMin; v <= yMax; v++) {
    parts.push(svg('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }));
    parts.push(svg('text', { class: 'axis', x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, String(v)));
  }
  values.forEach((_, i) => {
    parts.push(svg('text', { class: 'axis', x: x(i), y: H - m.b + 18, 'text-anchor': 'middle' }, String(i + 1)));
  });
  parts.push(svg('text', { class: 'axis', x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle' }, 'ハロン'));
  const yMid = (m.t + H - m.b) / 2;
  parts.push(svg('text', { class: 'axis', x: 14, y: yMid, 'text-anchor': 'middle', transform: `rotate(-90 14 ${yMid})` }, 'タイム[s]'));

  if (result.average !== null) {
    const avg = result.average / 10;
    parts.push(svg('line', { class: 'avg', x1: m.l, x2: W - m.r, y1: y(avg), y2: y(avg) }));
    parts.push(svg('text', { class: 'avg-label', x: W - m.r, y: 14 }, `ハロン平均 ${avg.toFixed(2)}`)); // グラフの右上に固定
  }

  parts.push(svg('polyline', { class: 'line', points: values.map((v, i) => `${x(i)},${y(v)}`).join(' ') }));
  values.forEach((v, i) => {
    parts.push(svg('circle', { class: 'dot', cx: x(i), cy: y(v), r: 4 }));
    if (n <= 16) parts.push(svg('text', { class: 'val', x: x(i), y: y(v) - 9 }, v.toFixed(1)));
  });

  chart.replaceChildren(...parts);
}

function render() {
  const useMinutes = $('#minutes').checked;
  for (const board of boards) {
    const items = result[board.dataset.key];
    const times = items.map((item) => Lap.formatTime(item.time, useMinutes));

    board.querySelector('.cells').replaceChildren(...items.map((item, i) => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      const time = document.createElement('strong');
      label.textContent = item.label;
      time.textContent = times[i];
      li.append(label, time);
      return li;
    }));
    texts[board.dataset.key] = times.join('-');
  }
  const lines = Lap.summaryLines(result.summary, useMinutes);
  texts.summary = lines.join('\n');
  $('#summary').replaceChildren(...lines.map((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  }));
  renderChart();
  $('#results').hidden = false;
}

function run() {
  try {
    result = Lap.analyze($('#laps').value);
    $('#error').textContent = '';
    render();
  } catch (e) {
    result = null;
    $('#results').hidden = true;
    $('#error').textContent = e.message;
  }
}

async function copy(button, text) {
  const original = button.dataset.label ??= button.textContent;
  await window.api.copy(text);
  button.textContent = 'コピーしました';
  setTimeout(() => (button.textContent = original), 1200);
}

$('#analyze').addEventListener('click', run);
$('#minutes').addEventListener('change', () => result && render());

// Ctrl+Enter(macOSは⌘+Enter)でも解析
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run();
});

for (const board of boards) {
  const button = board.querySelector('.copy');
  button.addEventListener('click', () => copy(button, texts[board.dataset.key]));
}

$('#copy-summary').addEventListener('click', (e) => {
  copy(e.currentTarget, texts.summary);
});

// グラフをPNG画像として保存する(保存先は保存ダイアログで選ぶ)
$('#save-chart').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try {
    const chart = $('#chart');
    const clone = chart.cloneNode(true);
    // 画像化するとCSSが効かなくなるため、見た目を属性として埋め込む
    const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linejoin', 'font-size', 'font-family', 'text-anchor'];
    const source = chart.querySelectorAll('*');
    clone.querySelectorAll('*').forEach((node, i) => {
      const cs = getComputedStyle(source[i]);
      for (const p of props) node.setAttribute(p, cs.getPropertyValue(p));
    });
    const scale = 2;
    const { width, height } = chart.viewBox.baseVal;
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('width', width * scale);
    clone.setAttribute('height', height * scale);

    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = getComputedStyle(chart.closest('.panel')).backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const saved = await window.api.savePng(canvas.toDataURL('image/png'));
    if (saved) {
      const original = button.dataset.label ??= button.textContent;
      button.textContent = '保存しました';
      setTimeout(() => (button.textContent = original), 1500);
    }
  } catch (err) {
    $('#error').textContent = `画像の保存に失敗しました: ${err.message}`;
  }
});
