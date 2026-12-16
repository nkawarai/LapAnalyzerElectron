const test = require('node:test');
const assert = require('node:assert');
const { analyze, formatTime, formatSummary, summaryLines } = require('../src/lap.js');

const fmt = (items) => items.map((a) => formatTime(a.time)).join('-');

test('中山2500m(1ハロン目が10秒未満 → 割り切れない)', () => {
  const r = analyze('7.3 - 11.5 - 12.4 - 11.8 - 11.5 - 13.3 - 12.7 - 12.2 - 12.2 - 11.7 - 11.7 - 11.8 - 12.4');
  assert.strictEqual(r.divisible, false);
  assert.strictEqual(r.passing[0].label, '1本目');
  assert.strictEqual(r.agari[0].label, '全体');
  assert.strictEqual(r.agari[0].time, r.passing.at(-1).time);
  assert.strictEqual(formatTime(r.passing.at(-1).time, true), '2:32.5');
  assert.strictEqual(r.agari.find((a) => a.label === '600m').time, 359);
  assert.strictEqual(r.average, 121); // 最初の短い区間を除いた平均 12.1秒
});

test('上がりはその地点からゴールまでの時間(割り切れる距離)', () => {
  const r = analyze('11.1-11.1-11.1-11.1-11.1-11.1');
  assert.strictEqual(r.divisible, true);
  assert.strictEqual(fmt(r.agari), '66.6-55.5-44.4-33.3-22.2-11.1');
  assert.deepStrictEqual(r.agari.map((a) => a.label), ['1200m', '1000m', '800m', '600m', '400m', '200m']);
  assert.strictEqual(r.average, 111);
});

test('1ハロン目の境界は10.0秒', () => {
  assert.strictEqual(analyze('10.0-12.0').divisible, true);
  assert.strictEqual(analyze('9.9-12.0').divisible, false);
});

test('前後半3F・4F(割り切れる距離)', () => {
  const r = analyze('12.8 - 11.5 - 12.9 - 13.4 - 12.9 - 12.5 - 13.1 - 12.3 - 12.6');
  assert.strictEqual(formatSummary(r.summary[0]), '前後半3F:37.2-38.0(0.8秒前傾)');
  assert.strictEqual(formatSummary(r.summary[1]), '前後半4F:50.6-50.5(0.1秒後傾)');
});

test('前後半(割り切れない距離は最初の短い区間を除く)', () => {
  const r = analyze('7.3 - 11.5 - 12.4 - 11.8 - 11.5 - 13.3 - 12.7 - 12.2 - 12.2 - 11.7 - 11.7 - 11.8 - 12.4');
  assert.strictEqual(formatSummary(r.summary[0]), '前後半3F:35.7-35.9(0.2秒前傾)');
  assert.strictEqual(formatSummary(r.summary[1]), '前後半4F:47.2-47.6(0.4秒前傾)');
});

test('ラップが足りないときは算出不可', () => {
  const r = analyze('11.1-11.1-11.1-11.1-11.1-11.1');
  assert.strictEqual(formatSummary(r.summary[0]), '前後半3F:33.3-33.3(0.0秒イーブン)');
  assert.match(formatSummary(r.summary[1]), /算出できません/);
});

test('前後半4Fは8ハロン未満だと表示しない', () => {
  assert.strictEqual(summaryLines(analyze('11.1-11.1-11.1-11.1-11.1-11.1').summary).length, 1);
  assert.strictEqual(summaryLines(analyze('12.8-11.5-12.9-13.4-12.9-12.5-13.1-12.3').summary).length, 2);
  // 割り切れない距離は短い最初の区間を除いて数える(1500m = 8ラップ → 7ハロン分)
  assert.strictEqual(summaryLines(analyze('7.3-11.5-12.9-13.4-12.9-12.5-13.1-12.3').summary).length, 1);
});
