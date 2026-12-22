(function app() {
  'use strict';

  const {moods, initial, daysEnding, checkin, average, compareSleep, escape: esc} = Stillday;
  const $ = id => document.getElementById(id);
  const dialog = $('dialog');
  const main = $('app');
  const today = () => daysEnding(new Date(), 1)[0];
  const dateLabel = (key, format = {month: 'short', day: 'numeric'}) =>
    new Date(key + 'T12:00:00').toLocaleDateString('en-US', format);
  const palette = ['#efa69c', '#efbf89', '#f4d46d', '#b2d690', '#74c5a7'];
  const topics = ['School', 'Friends', 'Family', 'Sleep', 'Health', 'Future', 'Other'];
  const interests = ['Less than usual', 'About the same', 'More than usual'];
  let state = initial(new Date(), false);
  let view = 'home';
  let period = 7;
  let timer, noticeTimer;

  function flash(message) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 2700);
  }

  function reveal(element) {
    if (!element.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.getAnimations().filter(a => a.id === 'reveal').forEach(a => a.cancel());
    element.animate([
      {opacity: 0.4, transform: 'translateY(6px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ], {id: 'reveal', duration: 220, easing: 'cubic-bezier(.2,.75,.3,1)'});
  }

  function modal(title, content) {
    clearInterval(timer);
    dialog.innerHTML = `<div class="row"><h2 id="heading">${title}</h2>
      <button class="close" data-act="close" aria-label="Close">×</button></div>${content}`;
    if (!dialog.open) dialog.showModal();
    else reveal(dialog);
    dialog.scrollTop = 0;
    dialog.querySelector('button').focus();
  }

  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      clearInterval(timer);
      // Let the native dialog finish its exit transition before removing its contents.
      const exits = dialog.getAnimations?.() ?? [];
      Promise.allSettled(exits.map(a => a.finished)).then(() => {
        if (!dialog.open) dialog.replaceChildren();
      });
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
    const row = state.logs[key];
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
      <p class="small">Your check-in is encrypted before saving. No one monitors your entries.</p>
      <button class="primary full">${row ? 'Update' : 'Save'} check-in</button>
    </form>`);
    $('anxiety').oninput = e => { $('rating').textContent = e.target.value; };
    $('checkin').onsubmit = e => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const sleep = form.get('sleep');
      const row = checkin(+form.get('mood'), +form.get('anxiety'), sleep === '' ? null : +sleep,
        form.getAll('topic'), form.get('interest'));
      commit(session => session.save({...row, day:key, type:'log', time:Date.now()}), saved => {
        state.logs[key] = saved;
        render();
        if (row.anxiety > 4) {
          modal('Take a breather?', `<p>Your check-in is saved. You rated anxiety 5/5. Would you like to try a minute of guided breathing?</p>
            <button class="primary full" data-act="breathe">Try a one-minute breather</button>
            <button class="soft full" data-act="support">Find support</button>
            <button class="full" data-act="close">Done for now</button>`);
        } else if (row.mood <= 2 || row.anxiety === 4 || row.interest === interests[0]) {
          modal('Thanks for checking in', `<p>Your check-in is saved. If today feels hard, you can talk with someone you trust.</p>
            <button class="primary full" data-act="support">Find support</button>
            <button class="full" data-act="close">Done for now</button>`);
        } else {
          dialog.close();
          flash('Check-in saved.');
        }
      });
    };
  }

  const chartStep = count => 448 / (count - 1);
  const chartX = (i, count) => 40 + i * chartStep(count);

  function chart(keys, rows) {
    const step = chartStep(keys.length);
    const x = i => chartX(i, keys.length);
    const y = n => 170 - 37 * (n - 1);
    const grid = [1,2,3,4,5].map(n =>
      `<text x="5" y="${y(n)+5}">${n}</text><path class="gridline" d="M32 ${y(n)}H501"/>`).join('');

    // Use local slopes so the curve stays between adjacent ratings. Break at missing days.
    const series = ['mood', 'anxiety'].map((field, k) => {
      const heights = rows.map(r => r ? y(r[field]) : null);
      const slopes = heights.map((v, i) => {
        if (v === null) return 0;
        const prev = heights[i-1], next = heights[i+1];
        if (prev == null) return (next ?? v) - v;
        if (next == null) return v - prev;
        const a = v - prev, b = next - v;
        return a * b > 0 ? 2 * a * b / (a + b) : 0;
      });
      let start, path = '', strokes = '', fills = '', dots = '';
      heights.forEach((v, i) => {
        if (v === null) return;
        if (heights[i-1] == null) {
          start = i;
          path = `M${x(i)} ${v}`;
        } else {
          path += ` C${x(i-1)+step/3} ${heights[i-1]+slopes[i-1]/3} ${x(i)-step/3} ${v-slopes[i]/3} ${x(i)} ${v}`;
        }
        if (heights[i+1] == null && i > start) {
          strokes += path;
          fills += `${path} L${x(i)} 180 H${x(start)} Z`;
        }
        const same = rows[i].mood === rows[i].anxiety;
        dots += `<circle class="point${same && !k ? ' ring' : ''}" data-point="${i}" cx="${x(i)}" cy="${v}" r="${same ? (k ? 2.2 : 6.5) : 4}"/>`;
      });
      return {
        area: `<linearGradient id="${field}Fill" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="var(--${field})" stop-opacity=".2"/>
            <stop offset="1" stop-color="var(--${field})" stop-opacity="0"/>
          </linearGradient><path d="${fills}" fill="url(#${field}Fill)"/>`,
        line: `<g class="${field}"><path class="trace" d="${strokes}"/>${dots}</g>`
      };
    });
    const labels = keys.map((key, i) => {
      const label = period === 7 ? dateLabel(key, {weekday:'short'}) : key.slice(-2);
      const tick = period === 14 && i % 2 === 1 ? '' : `<text x="${x(i)}" y="207" text-anchor="middle">${label}</text>`;
      const width = Math.min(step, 62);
      return tick + (rows[i] ? `<rect x="${x(i)-width/2}" y="6" width="${width}" height="211" fill="transparent" data-act="day" data-id="${i}"/>` : '');
    }).join('');
    const days = rows.map((r,i) => r ? `<option value="${i}">${dateLabel(keys[i])}</option>` : '').join('');
    return `<section class="card trends">
      <div class="row"><h2>Your trends</h2><select aria-label="Chart period" id="period">
        ${[7,14].map(n => `<option value="${n}" ${period === n ? 'selected' : ''}>Last ${n} days</option>`).join('')}
      </select></div>
      ${days ? `<div class="legend"><span class="mood">Mood</span><span class="anxiety">Anxiety</span></div>
        <svg viewBox="0 0 526 222" role="img" aria-label="Daily mood and anxiety from one to five. Select a date below for values." class="graph">
          ${grid}${series.map(s => s.area).join('')}
          <path id="guide" d="M0 10V180"/>
          ${series.map(s => s.line).join('')}${labels}
        </svg>
        <div class="reading"><select id="detail" aria-label="Read daily ratings">${days}</select>
          <output id="values" for="detail"></output></div>` : '<p class="empty-chart">Your first check-in will appear here.</p>'}
    </section>`;
  }

  function connectChart(rows) {
    const detail = $('detail');
    if (!detail) return;
    const graph = main.querySelector('.graph');
    const points = graph.querySelectorAll('.point');
    function showDay(index) {
      const row = rows[index];
      if (!row) return;
      detail.value = String(index);
      const position = chartX(index, rows.length);
      $('guide').style.transform = `translateX(${position}px)`;
      points.forEach(point => point.classList.toggle('chosen', +point.dataset.point === index));
      $('values').innerHTML = `<span class="mood">Mood <b>${row.mood}/5</b></span>
        <span class="anxiety">Anxiety <b>${row.anxiety}/5</b></span>
        ${row.sleep === null ? '' : `<span>Sleep <b>${row.sleep}h</b></span>`}`;
    }
    detail.onchange = () => showDay(+detail.value);
    graph.onpointerover = e => {
      if (e.pointerType === 'mouse' && e.target.dataset.act === 'day') showDay(+e.target.dataset.id);
    };
    graph.onclick = e => {
      if (e.target.dataset.act === 'day') showDay(+e.target.dataset.id);
    };
    showDay(+detail.options[detail.options.length - 1].value);
  }

  function sleepComparison(rows) {
    const insight = compareSleep(rows);
    const message = insight
      ? `Average anxiety was ${insight.shortScore.toFixed(1)}/5 after ${insight.shortCount} shorter nights and ${insight.longScore.toFixed(1)}/5 after ${insight.longCount} longer nights.`
      : 'Log sleep and anxiety on at least four days, with two nights in each group, to see a comparison.';
    return `<section class="card comparison"><h3>A pattern to explore</h3><p>${message}</p>
      <button class="link" data-act="explain">How this works</button></section>`;
  }

  function home(keys, rows) {
    const hour = new Date().getHours();
    const greeting = hour < 5 ? 'Hello there' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const name = window.StilldayAccount?.current?.name;
    const personal = greeting + '<span dir="auto" id="greeting-name">' + (name ? ', ' + esc(name) : '') + '</span>';
    return `${heading(personal, dateLabel(today(), {weekday:'long', month:'long', day:'numeric'}))}
      <section class="hero"><div>
        <strong class="eyebrow">Daily check-in</strong>
        <h2>How are you feeling today?</h2>
        <p>${rows.at(-1) ? 'Choose a mood to update today’s entry.' : 'Take a moment for yourself. Every feeling is okay.'}</p>
        ${picker(rows.at(-1)?.mood)}
      </div></section>
      <div class="grid home-grid">${chart(keys, rows)}
        <section class="card lavender"><div class="flower" aria-hidden="true">❀</div>
          <strong class="eyebrow">1 minute</strong><h2>Take a breather</h2>
          <p>${rows.at(-1)?.anxiety > 4 ? 'You rated anxiety 5/5. Try a one-minute breathing break if you’d like.' : 'Slow down for six gentle breaths.'}</p>
          <button class="primary" data-act="breathe">Start breathing</button>
        </section>
      </div>`;
  }

  function heading(title, caption) {
    return `<div class="row intro"><div><h1>${title}</h1><p>${caption}</p></div>
      <button class="outline" data-act="settings">Encrypted</button></div>`;
  }

  function insights(keys, rows) {
    const stats = [['Mood','mood','/5'],['Anxiety','anxiety','/5'],['Sleep','sleep','h']].map(([label,field,unit]) =>
      `<div class="card">${label}<h2>${average(rows,field)?.toFixed(1) ?? '—'} ${unit}</h2></div>`).join('');
    const history = Object.keys(state.logs).sort().reverse().map(day => {
      const r = state.logs[day];
      return `<article>
      <div class="row"><strong>${dateLabel(day,{year:'numeric', month:'short', day:'numeric'})}</strong>${moods[r.mood-1]}</div>
      <p class="small">Mood ${r.mood}/5 · Anxiety ${r.anxiety}/5${r.sleep === null ? '' : ' · '+r.sleep+'h sleep'}</p>
      ${r.interest ? `<p>Interest · ${esc(r.interest)}</p>` : ''}
      ${r.tags.length ? `<p>${r.tags.map(esc).join(' · ')}</p>` : ''}</article>`;
    }).join('');
    return `${heading('Your insights', `Averages for the last ${period} days`)}
      <div class="stats">${stats}</div><div class="grid">
      <div class="stack">
        ${chart(keys, rows)}
        ${sleepComparison(rows)}
        <section class="card journal-prompt"><strong class="eyebrow">Private journal</strong>
          <h2>What’s on your mind?</h2><p>Make some space for your thoughts.</p>
          <button class="soft" data-act="new">Write in journal</button>
        </section>
      </div>
      <section class="card"><h2>Check-in history</h2><p class="small">All time · ${state.breaths.length} one-minute breathers completed</p>${history || '<p>No entries yet.</p>'}</section></div>`;
  }

  function journal() {
    const notes = state.notes.map((note,i) => `<article class="card">
      <div class="row"><span class="small">${dateLabel(note.day)}</span>
      <button class="link" data-act="edit" data-id="${i}">Edit</button></div>
      <h2>${esc(note.title)}</h2><p class="writing">${esc(note.body)}</p></article>`).join('');
    return `${heading('Your journal','Your entries are encrypted before they’re saved.')}
      <section class="card prompt"><strong class="eyebrow">Today’s prompt</strong>
      <h2>What do you wish someone understood about your day?</h2>
      <button data-act="new" class="primary">Write a new entry</button></section>
      <div class="notes">${notes || '<p>No journal entries yet.</p>'}</div>`;
  }

  function editNote(index = -1) {
    const old = state.notes[index];
    modal(old ? 'Edit entry' : 'New entry', `<form id="entry" autocomplete="off" spellcheck="false">
      <label for="title">Title (optional)</label><input id="title" maxlength="90" value="${esc(old?.title ?? '')}">
      <label for="body">Your thoughts</label><textarea id="body" rows="7" maxlength="5000" required>${esc(old?.body ?? '')}</textarea>
      <p class="small">Only save what you’re comfortable keeping. No one monitors this journal.</p>
      <button class="primary full">Save entry</button>
      ${old ? '<button type="button" class="danger full" id="delete">Delete entry</button>' : ''}</form>`);
    $('entry').onsubmit = e => {
      e.preventDefault();
      const body = $('body').value.trim();
      if (!body) { $('body').setCustomValidity('Write something first.'); $('body').reportValidity(); return; }
      const note = {type:'note', id:old?.id, title:$('title').value.trim() || 'A moment to reflect',
        body, day:old?.day || today(), time:Date.now()};
      commit(session => session.save(note), saved => {
        if (old) state.notes.splice(index, 1);
        state.notes.unshift(saved);
        dialog.close();
        navigate('journal');
        flash('Journal entry saved.');
      });
    };
    $('body').oninput = () => $('body').setCustomValidity('');
    if (old) $('delete').onclick = () => {
      if (!window.confirm('Delete this entry from your account on all devices? This cannot be undone.')) return;
      commit(session => session.remove(old.id), () => {
        state.notes.splice(index, 1);
        dialog.close();
        render();
        flash('Entry deleted.');
      });
    };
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
          const record = {type:'breath', seconds:60, time:Date.now(), day:today()};
          const saveBreath = () => commit(session => session.save(record), saved => {
            state.breaths.push(saved);
            $('begin').textContent = 'Again';
            $('begin').onclick = breathe;
            if (view === 'insights') render();
          });
          $('begin').textContent = 'Retry save';
          $('begin').onclick = saveBreath;
          saveBreath();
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
      <p>No one monitors Stillday or receives alerts.</p><button class="primary full" data-act="close">Done</button>`);
  }

  const account = window.StilldayAccount;
  let connection, vault, generation = 0, saving = false;
  const nav = document.querySelector('nav');
  const footer = document.querySelector('footer');
  const status = $('sync');
  const gate = content => {
    main.innerHTML = '<section class="gate"><div class="gate-content">' + content + '</div></section>';
  };

  function lock() {
    generation++;
    vault = null;
    state = initial(new Date(), false);
    state.breaths = [];
    saving = false;
    period = 7;
    view = 'home';
    clearInterval(timer);
    clearTimeout(noticeTimer);
    $('notice').textContent = '';
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    main.replaceChildren();
    nav.hidden = footer.hidden = $('account').hidden = true;
    document.querySelector('.brand').disabled = true;
    status.textContent = 'Encrypted in your browser';
    status.classList.remove('error');
  }

  function login(error) {
    lock();
    gate(`<strong class="eyebrow">Your daily check-in</strong>
      <h1>Welcome to Stillday</h1>
      <p>Track your mood, reflect in your journal and see how your days change.</p>
      <button id="google" class="google-login full" disabled>
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z"/>
          <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.76 24c0-1.6.28-3.14.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.92 7.52 2.56 10.78Z"/>
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6C30.01 37.64 27.23 38.5 24 38.5c-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
        </svg>
        Continue with Google
      </button>
      <p id="account-status" role="status"></p>
      <p class="small">Sign in to continue. Google and Firebase handle your name and email. Your first sign-in creates an account.</p>
      <p class="small">A separate passphrase protects your check-ins, journal, completed breathers and chart preference before they’re saved to Firebase.</p>`);
    const button = $('google');
    const message = $('account-status');
    button.disabled = false;
    if (error) {
      message.textContent = account.message(error);
      button.textContent = 'Retry connection';
      button.onclick = start;
      return;
    }
    button.onclick = async () => {
      button.disabled = true;
      message.textContent = 'Finish signing in with Google…';
      try { await connection.signIn(); }
      catch (err) {
        button.disabled = false;
        message.textContent = account.message(err);
      }
    };
  }

  async function start() {
    lock();
    gate('<h1>Stillday</h1><p role="status">Checking your sign-in…</p>');
    try {
      account.subscribe(showProfile);
      connection = await account.ready();
      // The auth observer supplies the initial user, including a signed-out session.
    } catch (error) { login(error); }
  }

  async function signOut() {
    lock();
    gate('<h1>Signing out…</h1>');
    try { await connection.signOut(); }
    catch {
      gate('<h1>Your entries are locked</h1><p>Sign-out failed. Try again.</p><button class="primary full" data-act="logout">Sign out</button>');
    }
  }

  function describe(err) {
    switch (err?.code) {
      case 'vault/weak': return 'Use at least 15 characters, excluding spaces at the ends.';
      case 'vault/locked': return 'Couldn’t unlock your data. Check your account and passphrase.';
      case 'vault/created': return 'Your vault already exists. Refresh and enter the original passphrase.';
      case 'vault/conflict': return 'This entry changed elsewhere. Copy your changes, refresh and unlock again.';
      case 'vault/format': case 'vault/size': return 'This record has an unsupported format or size.';
      case 'permission-denied': case 'unauthenticated': case 'vault/session': return 'Access denied. Sign in again with the correct Google account.';
      default: return 'Couldn’t reach your encrypted data. Check your connection and try again.';
    }
  }

  async function showProfile(profile) {
    if (!profile) { login(); return; }
    lock();
    const ticket = generation;
    gate('<h1>Opening Stillday</h1><p role="status">Looking for your encrypted records…</p><button class="link" data-act="logout">Sign out</button>');
    connection = await account.ready();
    const active = () => ticket === generation && connection.active(profile.uid);
    if (!active()) return;
    let setup;
    try {
      setup = await StilldayVault.connect(connection.app, profile.uid, active);
    } catch (error) {
      if (active()) gate(`<h1>Stillday is locked</h1><p role="alert">${describe(error)}</p>
        <button class="primary full" data-act="retry">Try again</button>
        <button class="link full" data-act="logout">Sign out</button>`);
      return;
    }
    if (!active()) return;
    const fresh = setup.fresh;
    gate(`<strong class="eyebrow">${esc(profile.name || 'Google account')}</strong>
      <h1>${fresh ? 'Create a passphrase' : 'Unlock your entries'}</h1>
      <p>${fresh ? 'Use several unrelated words, at least 15 characters. Choose something different from your Google password.' :
        'Use the Stillday passphrase you created for this Google account.'}</p>
      <form id="unlock">
        <label for="secret">Stillday passphrase</label>
        <input type="password" required id="secret" autocomplete="${fresh ? 'new-password' : 'current-password'}" maxlength="512">
        ${fresh ? `<label for="repeat">Confirm passphrase</label>
          <input type="password" required id="repeat" autocomplete="new-password" maxlength="512">
          <p class="small"><b>Save it somewhere safe.</b> You’ll need it after refreshing or switching devices. If you lose it, nobody can recover your entries.</p>` : ''}
        <p class="error" role="alert" id="unlock-error"></p>
        <button class="primary full" type="submit" id="open-vault">${fresh ? 'Create encrypted storage' : 'Unlock'}</button>
      </form>
      <button class="link full" data-act="logout">Sign out</button>`);
    $('unlock').onsubmit = async e => {
      e.preventDefault();
      const button = $('open-vault');
      const message = $('unlock-error');
      if (button.disabled || !active()) return;
      if (fresh && $('secret').value !== $('repeat').value) {
        message.textContent = 'The passphrases don’t match. Please try again.';
        return;
      }
      button.disabled = true;
      message.textContent = '';
      const label = button.textContent;
      button.textContent = fresh ? 'Creating…' : 'Unlocking…';
      try {
        const opened = await setup.unlock($('secret').value);
        if (!active()) return;
        $('unlock').reset();
        const next = initial(new Date(), false);
        next.breaths = [];
        for (const item of opened.records) {
          if (item.type === 'log') next.logs[item.day] = item;
          if (item.type === 'note') next.notes.push(item);
          if (item.type === 'breath') next.breaths.push(item);
          if (item.type === 'settings') period = item.period;
        }
        next.notes.sort((a,b) => b.time - a.time);
        state = next;
        vault = {save:opened.save, remove:opened.remove, active};
        const avatar = $('account');
        avatar.textContent = profile.name ? Array.from(profile.name)[0].toLocaleUpperCase() : 'Account';
        avatar.setAttribute('aria-label', 'Your account');
        avatar.title = 'Your account';
        avatar.classList.toggle('avatar', Boolean(profile.name));
        nav.hidden = footer.hidden = avatar.hidden = false;
        document.querySelector('.brand').disabled = false;
        navigate('home');
      } catch (error) {
        if (!active()) return;
        message.textContent = describe(error);
        button.disabled = false;
        button.textContent = label;
      }
    };
  }

  function accountDialog() {
    modal('Your account', `<div class="who"><strong dir="auto">${esc(account.current.name || 'Google account')}</strong>
      <p class="small">Signed in with Google</p></div>
      <p>Signing out locks this tab. Your encrypted entries stay in Firebase.</p>
      <button class="primary full" data-act="logout">Sign out</button>`);
  }

  function settings() {
    modal('Privacy & storage', `<p>Stillday encrypts your saved entries on this device before sending them to Firebase. Google and Firebase handle your account details separately.</p>
      <p>Refresh to load changes from another device. Your passphrase is required each time. We can’t recover it for you.</p>
      <p>Anyone with access to this unlocked tab can see your entries. Sign out on shared devices.</p>
      <p>Stillday is an unmonitored prototype. It cannot diagnose conditions or send alerts.</p>
      <button class="primary full" data-act="logout">Sign out</button>`);
  }

  // Only update the visible record after an acknowledged transaction.
  async function commit(write, done) {
    const session = vault;
    if (!session?.active() || saving) return;
    if (!navigator.onLine) {
      status.textContent = 'Offline. Reconnect before saving.';
      status.classList.add('error');
      if (dialog.open) {
        if (!$('write-status')) dialog.insertAdjacentHTML('beforeend','<p id="write-status" role="alert" class="error"></p>');
        $('write-status').textContent = status.textContent;
      }
      if ($('period')) $('period').value = String(period);
      return;
    }
    saving = true;
    const panel = dialog.open ? dialog : main;
    const controls = [...panel.querySelectorAll('input,textarea,select,button')].filter(el => !el.disabled);
    const previous = $('write-status');
    if (previous) previous.remove();
    const hint = document.createElement('p');
    hint.id = 'write-status';
    hint.setAttribute('role', 'status');
    hint.textContent = 'Saving…';
    if (dialog.open) dialog.append(hint);
    controls.forEach(el => { el.disabled = true; });
    status.classList.remove('error');
    status.textContent = 'Saving…';
    let result;
    try {
      result = await write(session);
    } catch (err) {
      if (!session.active()) return;
      status.classList.add('error');
      status.textContent = hint.textContent = 'Save unconfirmed. ' + describe(err);
      hint.className = 'error';
      if ($('period')) $('period').value = String(period);
      return;
    } finally {
      if (session.active()) {
        controls.forEach(el => { el.disabled = false; });
        saving = false;
      }
    }
    if (!session.active()) return;
    hint.remove();
    status.textContent = 'Encrypted and saved';
    done(result);
  }

  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  window.addEventListener('beforeunload', event => {
    if (saving) { event.preventDefault(); event.returnValue = true; }
  });
  window.addEventListener('pagehide', lock);
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  function render() {
    if (!vault?.active()) return;
    const keys = daysEnding(new Date(), period);
    const rows = keys.map(key => state.logs[key]);
    main.innerHTML = {home, insights, journal}[view](keys, rows);
    connectChart(rows);
    document.querySelector('nav').dataset.view = view;
    document.querySelectorAll('nav button').forEach(el => {
      if (el.dataset.act === view) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    if ($('period')) $('period').onchange = e => {
      const next = +e.target.value;
      commit(session => session.save({type:'settings', period:next, time:Date.now()}), () => {
        period = next;
        render();
        $('period').focus();
      });
    };
  }

  function navigate(page) {
    const changed = page !== view;
    view = page;
    render();
    if (changed) reveal(main);
    main.focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const {act, id} = button.dataset;
    if (act === 'close' && !saving) { dialog.close(); return; }
    if (act === 'support' && !dialog.open) { support(); return; }
    if (act === 'logout' && account.current) { signOut(); return; }
    if (act === 'retry' && account.current) { showProfile(account.current); return; }
    if (!vault?.active() || saving) return;
    switch (act) {
      case 'home': case 'insights': case 'journal': navigate(act); break;
      case 'check': checkForm(+id); break;
      case 'edit': editNote(+id); break;
      case 'new': editNote(); break;
      case 'support': support(); break;
      case 'breathe': breathe(); break;
      case 'account': accountDialog(); break;
      case 'settings': settings(); break;
      case 'explain':
        modal('How this works', `<p>Only days with both sleep and anxiety ratings count. Shorter nights fall below your average sleep in the selected period. Longer nights include nights at or above that average.</p>
          <p>Each group needs two nights. The app compares the two average anxiety ratings.</p>
          <p>These figures cannot explain causes, predict symptoms or diagnose a condition.</p>`);
        break;
    }
  });
  start();
})();
