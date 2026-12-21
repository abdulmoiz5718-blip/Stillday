// Pure functions shared by the static site and the Node test suite.
const Stillday = (function model(){
  'use strict';

  const moods = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
  const sample = [
    [3,3,7], [4,2,8], [3,3,7], [2,4,6], [4,3,7.5], [5,1,9], [4,2,8],
    [3,4,6], [4,2,8], [3,3,7], [2,4,6], [4,3,7.5], [5,1,9]
  ];

  // Dates are local calendar days. Noon avoids most daylight saving transitions.
  function daysEnding(date, count) {
    return Array.from({length: count}, (_, i) => {
      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + i + 1 - count, 12);
      return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
        .map(n => String(n).padStart(2, '0')).join('-');
    });
  }

  function checkin(mood, anxiety, sleep, tags = [], interest = '') {
    for (const value of [mood, anxiety]) {
      if (!Number.isInteger(value) || value < 1 || value > 5) throw Error('Choose a rating from 1 to 5.');
    }
    if (sleep === '') sleep = null;
    if (sleep !== null && (!Number.isFinite(sleep) || sleep < 0 || sleep > 24)) {
      throw Error('Enter between 0 and 24 hours of sleep.');
    }
    return {mood, anxiety, sleep, tags: [...tags], interest, sample: false};
  }

  function initial(date, withSamples = true) {
    const logs = {};
    const notes = [];
    if (withSamples) {
      const keys = daysEnding(date, 14);
      sample.forEach((values, i) => {
        logs[keys[i]] = {...checkin(...values), sample: true};
      });
      notes.push(
        {day: keys[12], title: 'A little win', body: 'I took a walk after studying. It felt good to leave my phone behind for a while.', sample: true},
        {day: keys[10], title: 'A busy week', body: 'There’s a lot going on at school. Writing down the next small thing to do helped.', sample: true}
      );
    }
    return {logs, notes};
  }

  function withoutSamples({logs, notes}) {
    return {
      logs: Object.fromEntries(Object.entries(logs).filter(([, item]) => !item.sample)),
      notes: notes.filter(item => !item.sample)
    };
  }

  function average(rows, field) {
    const values = rows.map(row => row?.[field]).filter(Number.isFinite);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function compareSleep(rows) {
    const paired = rows.filter(row => Number.isFinite(row?.sleep) && Number.isFinite(row?.anxiety));
    if (paired.length < 4) return null;
    const mean = average(paired, 'sleep');
    const shorter = paired.filter(row => row.sleep < mean);
    const longer = paired.filter(row => row.sleep >= mean);
    if (Math.min(shorter.length, longer.length) < 2) return null;
    return {
      mean, shortScore: average(shorter, 'anxiety'), longScore: average(longer, 'anxiety'),
      shortCount: shorter.length, longCount: longer.length
    };
  }

  function escape(value) {
    const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
    return String(value).replace(/[&<>"']/g, c => entities[c]);
  }

  return {moods, daysEnding, initial, checkin, withoutSamples, average, compareSleep, escape};
})();

if (typeof module !== 'undefined') module.exports = Stillday;
