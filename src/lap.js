// 解析ロジック。浮動小数点の誤差を避けるため、内部では 0.1 秒単位の整数で計算する。
(function (root) {
  function parseLaps(text) {
    const tokens = text
      .normalize('NFKC') // 全角数字・全角記号を半角にそろえる
      .split(/[\s,、\-‐–—―−ー]+/)
      .filter(Boolean);
    if (tokens.length === 0) throw new Error('ラップタイムを入力してください。');

    return tokens.map((token, i) => {
      if (!/^\d{1,2}(\.\d)?$/.test(token) || Number(token) === 0) {
        throw new Error(`${i + 1}番目の「${token}」はラップタイムとして読めません。12.8 の形式で入力してください。`);
      }
      return Math.round(Number(token) * 10);
    });
  }

  function accumulate(values) {
    let sum = 0;
    return values.map((v) => (sum += v));
  }

  // 1ハロン目が10.0秒以上なら200mで割り切れる距離、10.0秒未満なら割り切れない距離として扱う
  function analyze(text) {
    const laps = parseLaps(text);
    const n = laps.length;
    const divisible = laps[0] >= 100;

    const passing = accumulate(laps).map((time, i) => ({
      label: divisible ? `${200 * (i + 1)}m` : `${i + 1}本目`,
      time,
    }));

    // 各地点からゴールまでのタイム(スタート側から並べる)
    const agari = accumulate([...laps].reverse()).map((time, i) => {
      let label = `${200 * (i + 1)}m`;
      if (i === n - 1) label = divisible ? `${200 * n}m` : '全体';
      return { label, time };
    }).reverse();

    // 平均は200m区間のみで計算する(割り切れない場合は短い最初の区間を除く)
    const base = divisible ? laps : laps.slice(1);
    const average = base.length ? base.reduce((a, b) => a + b, 0) / base.length : null; // 0.1秒単位

    // 前後半: 200m区間のみで比較する(割り切れない場合は短い最初の区間を除く)
    const sum = (arr) => arr.reduce((a, b) => a + b, 0);
    const summary = [3, 4].map((k) => {
      if (base.length < 2 * k) return { k, available: false };
      const front = sum(base.slice(0, k));
      const back = sum(base.slice(-k));
      return { k, available: true, front, back, diff: back - front };
    });

    // 入力されたラップをそのまま(見出しは通過タイムと同じ)
    const furlong = laps.map((time, i) => ({ label: passing[i].label, time }));

    return { laps, furlong, passing, agari, divisible, average, summary };
  }

  function formatTime(tenths, useMinutes) {
    if (!useMinutes || tenths < 600) return (tenths / 10).toFixed(1);
    const min = Math.floor(tenths / 600);
    const sec = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
    return `${min}:${sec}`;
  }

  // 例: 前後半3F:35.5-33.1(2.4秒後傾)  ※前半が速ければ前傾、後半が速ければ後傾
  function formatSummary(s, useMinutes) {
    if (!s.available) return `前後半${s.k}F:算出できません(${2 * s.k}ハロン以上のラップが必要)`;
    const gap = (Math.abs(s.diff) / 10).toFixed(1);
    const kind = s.diff > 0 ? `${gap}秒前傾` : s.diff < 0 ? `${gap}秒後傾` : `${gap}秒イーブン`;
    return `前後半${s.k}F:${formatTime(s.front, useMinutes)}-${formatTime(s.back, useMinutes)}(${kind})`;
  }

  // 表示する行。前後半4Fは8ハロン未満だと何も表示しない
  function summaryLines(summary, useMinutes) {
    return summary.filter((s) => s.available || s.k !== 4).map((s) => formatSummary(s, useMinutes));
  }

  const lib = { analyze, formatTime, formatSummary, summaryLines };
  if (typeof module !== 'undefined') module.exports = lib;
  else root.Lap = lib;
})(this);
