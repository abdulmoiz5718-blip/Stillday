'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  daysEnding, initial, checkin, withoutSamples, average, compareSleep, escape
} = require('../src/model.js');

const end = new Date(2026, 0, 2, 8);

test('uses local days across years and leap days', () => {
  assert.deepEqual(daysEnding(end, 3), ['2025-12-31','2026-01-01','2026-01-02']);
  assert.equal(daysEnding(new Date(2024,2,1),2)[0], '2024-02-29');
});

test('initial demo leaves today free and creates independent notes', () => {
  const a = initial(end);
  assert.equal(Object.keys(a.logs).length, 13);
  assert.equal(a.logs['2026-01-02'], undefined);
  a.notes.pop();
  assert.equal(initial(end).notes.length, 2);
  assert.deepEqual(initial(end,false), {logs:{}, notes:[]});
});

test('replacing a check-in preserves one record per date', () => {
  const state = initial(end,false);
  state.logs['2026-01-02'] = checkin(3,1,7);
  state.logs['2026-01-02'] = checkin(4,3,8);
  assert.equal(Object.keys(state.logs).length, 1);
  assert.equal(state.logs['2026-01-02'].mood, 4);
});

test('rejects invalid ratings and sleep values', () => {
  for (const value of [NaN, 0, -1, 1.5, 6, '3']) {
    assert.throws(() => checkin(value,2,7));
    assert.throws(() => checkin(2,value,7));
  }
  for (const value of [NaN, Infinity, -1, 25, '8']) {
    assert.throws(() => checkin(1,5,value));
  }
});

test('a skipped night and zero hours are different', () => {
  const rows = [null, undefined, checkin(5,1,''), checkin(4,2,0), checkin(3,2,8)];
  assert.equal(average(rows,'sleep'), 4);
  assert.equal(average([], 'sleep'), null);
});

test('short and long nights need two entries each', () => {
  for (const hours of [[], [5,6,7], [6,6,6,6], [1,6,7,7], [6,7,7,12]]) {
    assert.equal(compareSleep(hours.map(h => checkin(2,4,h))), null);
  }
});

test('equal-to-mean nights count in the longer group', () => {
  const rows = [checkin(3,4,5),checkin(3,5,5),checkin(3,3,6),checkin(3,1,8),checkin(3,5,null),null];
  assert.deepEqual(compareSleep(rows), {
    mean:6, shortScore:4.5, longScore:2, shortCount:2, longCount:2
  });
});

test('remove samples keeps new records and edited notes', () => {
  const state = initial(end);
  const note = {title:'Test',body:'Example',sample:false};
  const log = checkin(3,2,null,['School']);
  state.notes.push(note);
  state.logs['2026-01-02'] = log;
  assert.deepEqual(withoutSamples(state), {logs:{'2026-01-02':log},notes:[note]});
});

test('journal markup is shown as literal text', () => {
  assert.equal(escape('<b>"A" & B</b>'), '&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;');
  assert.equal(escape("'"), '&#39;');
});
