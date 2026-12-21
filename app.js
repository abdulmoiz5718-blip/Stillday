(function app() {
  'use strict';

  const {moods, initial, daysEnding, checkin, withoutSamples, average, compareSleep, escape: esc} = Stillday;
  const $ = id => document.getElementById(id);
  const dialog = $('dialog');
  const main = $('app');
  const today = () => daysEnding(new Date(), 1)[0];
  const dateLabel = (key, format = {month: 'short', day: 'numeric'}) =>
    new Date(key + 'T12:00:00').toLocaleDateString('en-US', format);
  const palette = ['#efa69c', '#efbf89', '#f4d46d', '#b2d690', '#74c5a7'];
  const topics = ['School', 'Friends', 'Family', 'Sleep', 'Health', 'Future', 'Other'];
  const interests = ['Less than usual', 'About the same', 'More than usual'];
  let state = initial(new Date());
  let view = 'home';
  let period = 7;
  let timer, noticeTimer;

  function flash(message) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 2700);
  }

  function modal(title, content) {
    clearInterval(timer);
    dialog.innerHTML = `<div class="row"><h2 id="heading">${title}</h2>
      <button class="close" data-act="close" aria-label="Close">×</button></div>${content}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector('button').focus();
  }

  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      clearInterval(timer);
      dialog.replaceChildren();
    }
  });

  function face(n) {
    const smile = ['M22 43Q32 31 42 43','M24 41Q32 35 40 41','M25 39H39','M22 36Q32 47 42 36','M21 35Q32 52 43 35Z'][n-1];
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="${palette[n-1]}"/>
      <path d="M13 18Q19 9 31 9" stroke="white" stroke-width="3" opacity=".28" fill="none"/>
      <g stroke="#304b40" fill="none" stroke-width="2.8" stroke-linecap="round">
        <path d="${n === 5 ? 'M18 29Q22 22 26 29M38 29Q42 22 46 29' : 'M22 26v4M42 26v4'}"/>
        <path d="${smile}" fill="${n === 5 ? '#304b40' : 'none'}"/>
      </g><g fill="#da736b" opacity=".38"><ellipse cx="14" cy="36" rx="4" ry="2.5"/><ellipse cx="50" cy="36" rx="4" ry="2.5"/></g>
    </svg>`;
  }

  function picker(value, form = false) {
    return `<div class="moods">${moods.map((label, i) => {
      const n = i + 1;
      const body = `${face(n)}${label}`;
      return form
        ? `<label><input type="radio" required name="mood" value="${n}" ${value === n ? 'checked' : ''}>${body}</label>`
        : `<button data-act="check" data-id="${n}" aria-pressed="${value === n}">${body}</button>`;
    }).join('')}</div>`;
  }

  function checkForm(n) {
    const key = today();
    const saved = state.logs[key];
    const row = saved?.sample ? null : saved;
    modal('Let’s check in', `<form id="checkin" autocomplete="off">
      <fieldset><legend>How are you feeling?</legend>${picker(n, true)}</fieldset>
      <label for="anxiety">Anxiety · <output id="rating">${row?.anxiety ?? 3}</output>/5</label>
      <input type="range" name="anxiety" id="anxiety" min="1" max="5" value="${row?.anxiety ?? 3}">
      <div class="row small"><span>Very calm</span><span>Very anxious</span></div>
      <label for="sleep">Hours slept last night (optional)</label>
      <input type="number" min="0" max="24" step="any" id="sleep" name="sleep" placeholder="e.g. 7.5" value="${row?.sleep ?? ''}">
      <fieldset><legend>What’s on your mind? (optional)</legend>
        <div class="topics">${topics.map(t => `<label><input type="checkbox" name="topic" value="${t}" ${row?.tags.includes(t) ? 'checked' : ''}>${t}</label>`).join('')}</div>
      </fieldset>
      <label for="interest">Interest in things you usually enjoy</label>
      <select name="interest" id="interest"><option value="">Prefer to skip</option>
        ${interests.map(t => `<option ${row?.interest === t ? 'selected' : ''}>${t}</option>`).join('')}
      </select>
      <p class="small">Use fictional entries. This demo is unmonitored and resets on reload.</p>
      <button class="primary full">${row ? 'Update' : 'Save'} check-in</button>
    </form>`);
    $('anxiety').oninput = e => { $('rating').textContent = e.target.value; };
    $('checkin').onsubmit = e => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const sleep = form.get('sleep');
      const row = checkin(+form.get('mood'), +form.get('anxiety'), sleep === '' ? null : +sleep,
        form.getAll('topic'), form.get('interest'));
      state.logs[key] = row;
      render();
      if (row.mood <= 2 || row.anxiety >= 4 || row.interest === interests[0]) {
        modal('Thanks for checking in', `<p>Your check-in is saved for this session. If today feels hard, you can talk with someone you trust.</p>
          <button class="primary full" data-act="support">Find support</button>
          <button class="soft full" data-act="breathe">Take a breathing break</button>
          <button class="full" data-act="close">Done for now</button>`);
      } else {
        dialog.close();
        flash('Check-in saved for this session.');
      }
    };
  }

  function chart(keys, rows) {
    const x = i => 34 + i * 458 / (period - 1);
    const y = n => 175 - 37 * (n - 1);
    const graph = [1,2,3,4,5].map(n =>
      `<text x="4" y="${y(n)+5}">${n}</text><path d="M28 ${y(n)}h477" stroke="#d9e5de" stroke-dasharray="4 4"/>`).join('');
    const series = ['mood', 'anxiety'].map((field, k) => {
      let path = '', markers = '';
      rows.forEach((row, i) => {
        if (!row) return;
        const a = x(i), b = y(row[field]);
        if (!rows[i-1]) path += `M${a} ${b}`;
        else {
          const mid = (a + x(i-1)) / 2;
          path += `C${mid} ${y(rows[i-1][field])} ${mid} ${b} ${a} ${b}`;
        }
        markers += `<circle cx="${a}" cy="${b}" r="${k ? 4 : 6}" fill="white"/>`;
      });
      return `<g fill="none" stroke="${k ? '#9071b6' : '#348362'}" stroke-width="3"><path d="${path}" ${k ? 'stroke-dasharray="7 4"' : ''}/>${markers}</g>`;
    }).join('');
    const labels = keys.map((key, i) => {
      const label = period === 7 ? dateLabel(key, {weekday:'short'}) : key.slice(-2);
      const tick = period === 14 && i % 2 === 1 ? '' : `<text x="${x(i)}" y="204" text-anchor="middle">${label}</text>`;
      return tick + (rows[i] ? `<rect x="${x(i)-16}" y="12" width="32" height="175" fill="transparent" data-act="day" data-id="${i}"/>` : '');
    }).join('');
    const insight = compareSleep(rows);
    const message = insight
      ? `Average anxiety was ${insight.shortScore.toFixed(1)}/5 after ${insight.shortCount} shorter nights and ${insight.longScore.toFixed(1)}/5 after ${insight.longCount} longer nights.`
      : 'Log sleep and anxiety on at least four days, with two nights in each group, to see a comparison.';
    return `<section class="card">
      <div class="row"><h2>Your trends</h2><select aria-label="Chart period" id="period">
        ${[7,14].map(n => `<option value="${n}" ${period === n ? 'selected' : ''}>Last ${n} days</option>`).join('')}
      </select></div>
      <p class="small legend"><span>━━</span> Mood　 <span>┅┅</span> Anxiety</p>
      ${rows.some(Boolean) ? `<svg viewBox="0 0 526 216" role="img" aria-label="Daily ratings from one to five. Read individual values in Insights." class="graph">${graph}${series}${labels}</svg>
        <select id="detail" aria-label="Read daily ratings"><option value="">Select a day for details</option>
        ${rows.map((r,i) => r ? `<option value="${i}">${dateLabel(keys[i])} · Mood ${r.mood}/5 · Anxiety ${r.anxiety}/5${r.sleep === null ? '' : ' · '+r.sleep+'h sleep'}</option>` : '').join('')}</select>` : '<p>Your first check-in will appear here.</p>'}
      <aside><h3>A pattern to explore</h3><p>${message}</p>
      <button class="link" data-act="explain">How this works</button></aside>
    </section>`;
  }

  function home(keys, rows) {
    const hour = new Date().getHours();
    const greeting = hour < 5 ? 'Hello there' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return `${heading(greeting, dateLabel(today(), {weekday:'long', month:'long', day:'numeric'}))}
      <section class="hero"><div>
        <strong class="eyebrow">Daily check-in</strong>
        <h2>How are you feeling today?</h2>
        <p>${rows.at(-1) ? 'Choose a mood to update today’s entry.' : 'Take a moment for yourself. Every feeling is okay.'}</p>
        ${picker(rows.at(-1)?.mood)}
      </div></section>
      <div class="grid">${chart(keys, rows)}
        <div class="stack"><section class="card lavender"><div class="flower" aria-hidden="true">❀</div>
          <strong class="eyebrow">1 minute</strong><h2>Take a breather</h2>
          <p>Slow down for six gentle breaths.</p>
          <button class="primary" data-act="breathe">Start breathing</button>
        </section>
        <section class="card"><strong class="eyebrow">Private journal</strong>
          <h2>What’s on your mind?</h2><p>Make some space for your thoughts.</p>
          <button class="soft" data-act="new">Write in journal</button>
        </section></div>
      </div>`;
  }

  function heading(title, caption) {
    const examples = Object.values(state.logs).some(r => r.sample) || state.notes.some(r => r.sample);
    return `<div class="row intro"><div><h1>${title}</h1><p>${caption}</p></div>
      <button class="outline" data-act="settings">${examples ? 'Sample data' : 'Session only'}</button></div>`;
  }

  function insights(keys, rows) {
    const stats = [['Mood','mood','/5'],['Anxiety','anxiety','/5'],['Sleep','sleep','h']].map(([label,field,unit]) =>
      `<div class="card">${label}<h2>${average(rows,field)?.toFixed(1) ?? '—'} ${unit}</h2></div>`).join('');
    const history = rows.map((r,i) => r ? `<article>
      <div class="row"><strong>${dateLabel(keys[i])}${r.sample ? ' · Sample' : ''}</strong>${moods[r.mood-1]}</div>
      <p class="small">Mood ${r.mood}/5 · Anxiety ${r.anxiety}/5${r.sleep === null ? '' : ' · '+r.sleep+'h sleep'}</p>
      ${r.interest ? `<p>Interest · ${esc(r.interest)}</p>` : ''}
      ${r.tags.length ? `<p>${r.tags.map(esc).join(' · ')}</p>` : ''}</article>` : '').reverse().join('');
    return `${heading('Your insights', `Averages for the last ${period} days`)}
      <div class="stats">${stats}</div><div class="grid">${chart(keys,rows)}
      <section class="card"><h2>Check-in history</h2>${history || '<p>No entries yet.</p>'}</section></div>`;
  }

  function journal() {
    const notes = state.notes.map((note,i) => `<article class="card">
      <div class="row"><span class="small">${dateLabel(note.day)}${note.sample ? ' · Sample' : ''}</span>
      <button class="link" data-act="edit" data-id="${i}">Edit</button></div>
      <h2>${esc(note.title)}</h2><p class="writing">${esc(note.body)}</p></article>`).join('');
    return `${heading('Your journal','Entries disappear when this page reloads.')}
      <section class="card prompt"><strong class="eyebrow">Today’s prompt</strong>
      <h2>What do you wish someone understood about your day?</h2>
      <button data-act="new" class="primary">Write a new entry</button></section>
      <div class="notes">${notes || '<p>No journal entries yet.</p>'}</div>`;
  }

  function editNote(index = -1) {
    const old = state.notes[index];
    modal(old ? 'Edit entry' : 'New entry', `<form id="entry" autocomplete="off">
      <label for="title">Title (optional)</label><input id="title" maxlength="90" value="${esc(old?.title ?? '')}">
      <label for="body">Your thoughts</label><textarea id="body" rows="7" maxlength="5000" required>${esc(old?.body ?? '')}</textarea>
      <p class="small">Practice with fictional text. This journal has no backup or monitoring.</p>
      <button class="primary full">Save entry</button>
      ${old ? '<button type="button" class="danger full" id="delete">Delete entry</button>' : ''}</form>`);
    $('entry').onsubmit = e => {
      e.preventDefault();
      const body = $('body').value.trim();
      if (!body) { $('body').setCustomValidity('Write something first.'); $('body').reportValidity(); return; }
      const note = {title:$('title').value.trim() || 'A moment to reflect', body, day:today(), sample:false};
      if (old) state.notes.splice(index, 1);
      state.notes.unshift(note);
      dialog.close();
      navigate('journal');
      flash('Journal entry saved.');
    };
    $('body').oninput = () => $('body').setCustomValidity('');
    if (old) $('delete').onclick = () => confirmAction('Delete entry?', 'Delete entry', () => state.notes.splice(index, 1));
  }

  function breathe() {
    modal('Take a breather', `<p>Breathe comfortably. Stop if you feel dizzy or uncomfortable.</p>
      <div class="orbit"><div id="orb"></div><strong id="phase">Ready?</strong></div>
      <h2 class="center" id="clock">1:00</h2><button class="primary full" id="begin">Begin</button>`);
    $('begin').onclick = () => {
      const start = Date.now();
      let last;
      $('begin').textContent = 'Stop';
      $('begin').onclick = breathe;
      function tick() {
        const elapsed = Math.floor((Date.now() - start) / 1000);
        const left = Math.max(0, 60 - elapsed);
        $('clock').textContent = left === 60 ? '1:00' : '0:' + String(left).padStart(2, '0');
        if (!left) {
          clearInterval(timer);
          $('phase').textContent = 'All done';
          $('begin').textContent = 'Again';
          return;
        }
        const inhale = elapsed % 10 < 4;
        if (last === inhale) return;
        last = inhale;
        $('phase').textContent = inhale ? 'Breathe in' : 'Breathe out';
        $('orb').style.transitionDuration = inhale ? '4s' : '6s';
        $('orb').style.transform = inhale ? 'scale(1.15)' : 'scale(.78)';
      }
      timer = setInterval(tick, 200);
      tick();
    };
  }

  function support() {
    modal('You deserve support', `<aside><h3>Talk to someone you trust</h3>
      <p>A trusted adult, teacher or counsellor can listen. Here’s one way to begin.</p>
      <p>“I’ve been having a hard time. Could we talk for a bit? I could use someone to listen.”</p></aside>
      <p>If difficult feelings continue or affect daily life, speak to a qualified mental health professional or doctor.</p>
      <aside class="urgent"><h3>Need immediate help?</h3>
      <p>If you might hurt yourself or are in immediate danger, tell a trusted adult now. Contact local emergency services or go to the nearest emergency department. Stay with someone safe.</p></aside>
      <p>No one monitors this demo or receives alerts.</p><button class="primary full" data-act="close">Done</button>`);
  }

  function confirmAction(title, label, action) {
    modal(title, `<p>This action can’t be undone in this session.</p>
      <button class="danger full" id="confirm">${label}</button><button class="full" data-act="close">Cancel</button>`);
    $('confirm').onclick = () => { action(); dialog.close(); render(); };
  }

  function settings() {
    modal('Privacy & demo settings', `<p>Use fictional information. The app keeps entries in page memory and resets on reload. Anyone who can see this tab can read them.</p>
      <p>There are no accounts, sensors or analytics. Insights use simple arithmetic. This prototype cannot diagnose mental health conditions or contact anyone for you.</p>
      <button class="primary full" data-act="remove">Remove sample data</button>
      <button class="soft full" data-act="restore">Restore demo</button>
      <button class="danger full" data-act="clear">Clear all session data</button>`);
  }

  function render() {
    const keys = daysEnding(new Date(), period);
    const rows = keys.map(key => state.logs[key]);
    main.innerHTML = {home, insights, journal}[view](keys, rows);
    document.querySelectorAll('nav button').forEach(el => {
      if (el.dataset.act === view) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    if ($('period')) $('period').onchange = e => {
      period = +e.target.value;
      render();
      $('period').focus();
    };
  }

  function navigate(page) {
    view = page;
    render();
    main.focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const {act, id} = button.dataset;
    switch (act) {
      case 'home': case 'insights': case 'journal': navigate(act); break;
      case 'day': $('detail').value = id; break;
      case 'check': checkForm(+id); break;
      case 'edit': editNote(+id); break;
      case 'new': editNote(); break;
      case 'close': dialog.close(); break;
      case 'support': support(); break;
      case 'breathe': breathe(); break;
      case 'settings': settings(); break;
      case 'explain':
        modal('How this works', `<p>Only days with both sleep and anxiety ratings count. Shorter nights fall below your average sleep in the selected period. Longer nights include nights at or above that average.</p>
          <p>Each group needs two nights. The app compares the two average anxiety ratings. Sample entries count until removed.</p>
          <p>These figures cannot explain causes, predict symptoms or diagnose a condition.</p>`);
        break;
      case 'remove': state = withoutSamples(state); dialog.close(); render(); flash('Sample data removed.'); break;
      case 'restore': confirmAction('Replace everything with samples?', 'Restore demo', () => { state = initial(new Date()); }); break;
      case 'clear': confirmAction('Clear this session?', 'Clear everything', () => { state = initial(new Date(), false); }); break;
    }
  });
  render();
})();
