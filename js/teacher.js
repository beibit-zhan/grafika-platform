// =====================================================================
//  ОҚЫТУШЫ КАБИНЕТІ: студенттердің деңгейі, статистика және басқару
// =====================================================================
(function () {
  const C = window.COURSE, CFG = window.APP_CONFIG, R = window.Rules;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const main = $('#tmain');
  const KEY = 'gr_teacher_key';
  const key = () => sessionStorage.getItem(KEY);
  const totalTopics = C.sections.reduce((a, s) => a + s.topics.length, 0);
  const totalTrainers = (window.TRAINERS || []).length;
  const totalVideos = C.sections.filter(s => s.video).length;
  let data = null, sortK = 'name', sortDir = 1, groupF = '', q = '';
  $('#year').textContent = new Date().getFullYear();

  const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? '—' : x.toLocaleString('kk-KZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const scoreCls = v => v === '' || v == null ? 's-no' : v >= 70 ? 's-hi' : v >= CFG.PASS_PERCENT ? 's-mid' : 's-lo';
  const letter = p => p >= 95 ? 'A' : p >= 90 ? 'A−' : p >= 85 ? 'B+' : p >= 80 ? 'B' : p >= 75 ? 'B−' : p >= 70 ? 'C+' : p >= 65 ? 'C' : p >= 60 ? 'C−' : p >= 55 ? 'D+' : p >= 50 ? 'D' : 'F';
  const frac = (a, b) => `<span class="score ${a === b ? 's-hi' : a === 0 ? 's-lo' : 's-mid'}">${a}/${b}</span>`;
  const trName = id => (window.Trainers && window.Trainers.get(id) || { title: id }).title;

  function enrich(u) {
    const p = API.parseProgress(u.progress);
    const secs = C.sections.map(s => R.sectionStatus(s, p));
    const tests = C.sections.map(s => p.tests[s.id] ? p.tests[s.id].best : '');
    const level = secs.filter(x => x.passed).length;
    const done = tests.filter(t => t !== '');
    const avg = done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : '';
    const sum = k => secs.reduce((a, x) => a + x[k].done, 0);
    const read = sum('theory'), slides = sum('slides'), trainers = sum('trainers');
    const videos = secs.filter(x => x.video.done && x.video.total).length;
    const items = secs.reduce((a, x) => a + x.items + (x.passed ? 1 : 0), 0), itemsTot = secs.reduce((a, x) => a + x.itemsTotal + 1, 0);
    const open = C.sections.filter(s => R.isUnlocked(s, p, C.sections));
    const current = open.filter(s => !secs[s.num - 1].passed).map(s => s.code.replace('ОН ', '')).join(', ') || (level === 5 ? 'аяқтады' : '—');
    return Object.assign({}, u, { p, secs, tests, level, avg, read, slides, trainers, videos, current,
      progress: Math.round(items / itemsTot * 100), fullname: (u.surname || '') + ' ' + (u.name || '') });
  }

  function login(err) {
    $('#tbox').innerHTML = '';
    main.innerHTML = `<div class="auth-wrap card"><h2 style="margin-top:0">Оқытушы ретінде кіру</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}
      ${API.mode === 'local' ? '<div class="info">Демо режим: тек осы браузерде тіркелген студенттер көрінеді. Барлық студенттерді көру үшін Google Таблицаны қосыңыз (README.md).</div>' : ''}
      <form id="tf"><div class="field"><label>Оқытушы кілті</label><input type="password" name="k" required autocomplete="current-password"></div>
      <button class="btn" style="width:100%;justify-content:center">Кіру</button></form></div>`;
    $('#tf').onsubmit = e => { e.preventDefault(); sessionStorage.setItem(KEY, new FormData(e.target).get('k')); load(); };
  }

  async function load(keepModal) {
    if (!key()) return login();
    if (!data) main.innerHTML = '<div class="loading">Деректер жүктелуде…</div>';
    try {
      const r = await API.stats(key());
      data = { users: r.users.map(enrich), results: r.results || [] };
      render();
      if (keepModal) detail(data.users.find(u => u.login === keepModal));
    } catch (e) { sessionStorage.removeItem(KEY); data = null; login(e.message); }
  }

  async function act(fn, okMsg, reopen) {
    try { await fn(); if (okMsg) toast(okMsg); await load(reopen); }
    catch (e) { alert(e.message); }
  }
  function toast(msg) {
    const d = document.createElement('div'); d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#16a34a;color:#fff;padding:10px 18px;border-radius:12px;z-index:300;font-weight:600';
    document.body.appendChild(d); setTimeout(() => d.style.display = 'none', 2500);
  }

  function render() {
    $('#tbox').innerHTML = `${CFG.SHEET_URL ? `<a class="btn ghost sm" href="${esc(CFG.SHEET_URL)}" target="_blank" rel="noopener">📗 Google Таблица</a>` : ''}
      <button class="btn light sm" id="rf">⟳ Жаңарту</button><button class="btn light sm" id="lo">Шығу</button>`;
    $('#rf').onclick = () => load(); $('#lo').onclick = () => { sessionStorage.removeItem(KEY); data = null; login(); };
    const groups = [...new Set(data.users.map(u => u.group))].filter(Boolean).sort();
    const U = data.users.filter(u => (!groupF || u.group === groupF) && (!q || (u.fullname + ' ' + u.login).toLowerCase().includes(q)));
    const n = U.length;
    const avgLevel = n ? (U.reduce((a, u) => a + u.level, 0) / n).toFixed(1) : 0;
    const av = U.filter(u => u.avg !== ''); const avgScore = av.length ? Math.round(av.reduce((a, u) => a + u.avg, 0) / av.length) : '—';
    const active7 = U.filter(u => u.lastSeen && (Date.now() - new Date(u.lastSeen)) < 7 * 864e5).length;
    const levelDist = [0, 1, 2, 3, 4, 5].map(l => U.filter(u => u.level === l).length);
    const pct = (k, tot) => n ? Math.round(U.reduce((a, u) => a + u[k], 0) / (n * tot) * 100) : 0;
    const secStat = C.sections.map((s, i) => {
      const st = U.map(u => u.secs[i]);
      return { s, pass: st.filter(x => x.passed).length, ready: st.filter(x => x.ready && !x.passed).length,
        noTheory: st.filter(x => x.theory.done < x.theory.total).length, noSlides: st.filter(x => x.slides.done < x.slides.total).length,
        noVideo: st.filter(x => !x.video.done).length, noTr: st.filter(x => x.trainers.done < x.trainers.total).length,
        opened: U.filter(u => u.p.unlocked[s.id]).length };
    });

    const sorted = U.slice().sort((a, b) => {
      const v = (x, k) => k === 'name' ? x.fullname : k === 'group' ? String(x.group) + x.fullname : k === 'last' ? new Date(x.lastSeen || 0).getTime()
        : k.startsWith('t') && k.length === 2 ? (x.tests[+k[1]] === '' ? -1 : x.tests[+k[1]]) : (x[k] === '' ? -1 : x[k]);
      const A = v(a, sortK), B = v(b, sortK);
      return (typeof A === 'string' ? A.localeCompare(B, 'kk') : A - B) * sortDir;
    });

    main.innerHTML = `<h1>📊 Студенттер статистикасы</h1>
      ${API.mode === 'local' ? '<div class="info">Демо режим (localStorage). Google Таблица қосылмаған.</div>' : ''}
      <div class="row" style="margin-bottom:16px"><select id="gf" class="num-in" style="width:auto"><option value="">Барлық топтар (${groups.length})</option>${groups.map(g => `<option ${g === groupF ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        ${groupF ? '<button class="btn ghost sm" id="rg">✏️ Топ атауын өзгерту</button>' : ''}
        <input id="qs" class="num-in" style="width:240px" placeholder="Аты-жөні бойынша іздеу" value="${esc(q)}">
        <button class="btn ghost sm" id="csv">⬇ CSV (Excel)</button></div>
      <div class="grid g3" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">
        <div class="card kpi"><span class="muted">Студенттер</span><b>${n}</b></div>
        <div class="card kpi"><span class="muted">Орташа деңгей</span><b>${avgLevel} / 5</b></div>
        <div class="card kpi"><span class="muted">Тесттердің орташасы</span><b>${avgScore}${avgScore === '—' ? '' : '%'}</b></div>
        <div class="card kpi"><span class="muted">Курсты аяқтағандар</span><b>${levelDist[5]}</b></div>
        <div class="card kpi"><span class="muted">7 күнде белсенді</span><b>${active7}</b></div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><h3 style="margin-top:0">Деңгейлер бойынша бөліну</h3>${levelDist.map((c, l) => `<div class="hbar"><span>${l === 0 ? 'Бастауыш (0)' : l + '-деңгей'}</span><div class="bar"><i style="width:${n ? c / n * 100 : 0}%"></i></div><b>${c}</b></div>`).join('')}</div>
        <div class="card"><h3 style="margin-top:0">Материалды меңгеру (орташа)</h3>
          <div class="hbar"><span>📖 Теория</span><div class="bar"><i style="width:${pct('read', totalTopics)}%"></i></div><b>${pct('read', totalTopics)}%</b></div>
          <div class="hbar"><span>🖥️ Презентация</span><div class="bar"><i style="width:${pct('slides', totalTopics)}%"></i></div><b>${pct('slides', totalTopics)}%</b></div>
          <div class="hbar"><span>🎬 Бейнесабақ</span><div class="bar"><i style="width:${pct('videos', totalVideos)}%"></i></div><b>${pct('videos', totalVideos)}%</b></div>
          <div class="hbar"><span>🎮 Тренажер</span><div class="bar"><i style="width:${pct('trainers', totalTrainers)}%"></i></div><b>${pct('trainers', totalTrainers)}%</b></div></div></div>
      <h2>Бөлімдер бойынша: кім нені орындамады</h2>
      <div class="tbl-wrap"><table class="t-table"><tr><th>Бөлім</th><th>Тесттен өтті</th><th>Тестке дайын</th><th>📖 Теория оқымаған</th><th>🖥️ Презентация көрмеген</th><th>🎬 Видео көрмеген</th><th>🎮 Тренажер аяқтамаған</th><th>🔓 Оқытушы ашқан</th></tr>
        ${secStat.map(x => `<tr><td><b>${esc(x.s.code)}</b></td><td>${x.pass}</td><td>${x.ready}</td><td>${x.noTheory}</td><td>${x.noSlides}</td><td>${x.noVideo}</td><td>${x.noTr}</td><td>${x.opened}</td></tr>`).join('')}</table></div>
      <h2>Студенттер тізімі</h2><p class="muted" style="margin-top:-6px">Студентті басып: толық статистика, аты-жөнін/тобын өзгерту, бөлімді ашу.</p>
      <div class="tbl-wrap" style="max-height:70vh"><table class="t-table"><thead><tr>
        ${[['#', '#'], ['name', 'Аты-жөні'], ['group', 'Тобы'], ['level', 'Деңгей'], ['current', 'Қазіргі бөлім'], ...C.sections.map((s, i) => ['t' + i, s.code]), ['avg', 'Орт. %'],
          ['read', '📖 Теория'], ['slides', '🖥️ Презент.'], ['videos', '🎬 Видео'], ['trainers', '🎮 Тренажер'], ['progress', 'Прогресс'], ['last', 'Соңғы кіру']]
          .map(([k, l]) => `<th data-s="${k}">${l}${sortK === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
        <tbody>${sorted.map((u, i) => `<tr data-u="${esc(u.login)}" style="cursor:pointer"><td>${i + 1}</td><td><b>${esc(u.fullname)}</b><br><small class="muted">${esc(u.login)}</small></td><td>${esc(u.group)}</td>
          <td><span class="level-pill">${u.level}/5</span></td><td>${esc(u.current)}${Object.keys(u.p.unlocked).length ? ' 🔓' : ''}</td>${u.tests.map(t => `<td><span class="score ${scoreCls(t)}">${t === '' ? '—' : t + '%'}</span></td>`).join('')}
          <td>${u.avg === '' ? '—' : `<b>${u.avg}%</b> <small>${letter(u.avg)}</small>`}</td>
          <td>${frac(u.read, totalTopics)}</td><td>${frac(u.slides, totalTopics)}</td><td>${frac(u.videos, totalVideos)}</td><td>${frac(u.trainers, totalTrainers)}</td>
          <td style="min-width:100px"><div class="bar"><i style="width:${u.progress}%"></i></div><small>${u.progress}%</small></td><td><small>${fmtDate(u.lastSeen)}</small></td></tr>`).join('') || `<tr><td colspan="18" class="muted" style="padding:30px;text-align:center">Әзірге студенттер жоқ</td></tr>`}</tbody></table></div>
      <h2>Соңғы тест нәтижелері</h2>
      <div class="tbl-wrap" style="max-height:50vh"><table class="t-table"><tr><th>Уақыты</th><th>Аты-жөні</th><th>Тобы</th><th>Бөлім</th><th>Балл</th><th>%</th><th>Нәтиже</th></tr>
        ${data.results.filter(r => (!groupF || r.group === groupF)).slice().reverse().slice(0, 200).map(r => `<tr><td><small>${fmtDate(r.time)}</small></td><td>${esc(r.fullname)}</td><td>${esc(r.group)}</td><td>${esc(r.section)}</td><td>${r.score}/${r.max}</td>
          <td><span class="score ${scoreCls(+r.percent)}">${r.percent}%</span></td><td>${String(r.passed) === 'true' || r.passed === true ? '✅ өтті' : '❌ өтпеді'}</td></tr>`).join('')}</table></div>`;

    $('#gf').onchange = e => { groupF = e.target.value; render(); };
    if ($('#rg')) $('#rg').onclick = () => {
      const to = prompt(`«${groupF}» тобының жаңа атауы:`, groupF);
      if (!to || to.trim().toUpperCase() === groupF) return;
      const from = groupF; groupF = to.trim().toUpperCase();
      act(() => API.renameGroup(key(), from, to.trim()), `Топ атауы өзгертілді: ${from} → ${groupF}`);
    };
    $('#qs').oninput = e => { q = e.target.value.toLowerCase(); clearTimeout(window._qt); window._qt = setTimeout(() => { render(); const i = $('#qs'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $$('th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; if (k === '#') return; sortDir = sortK === k ? -sortDir : 1; sortK = k; render(); });
    $$('tr[data-u]').forEach(tr => tr.onclick = () => detail(data.users.find(u => u.login === tr.dataset.u)));
    $('#csv').onclick = () => exportCsv(sorted);
  }

  function detail(u) {
    if (!u) { $('#modal').hidden = true; return; }
    const res = data.results.filter(r => r.login === u.login);
    const groups = [...new Set(data.users.map(x => x.group))].filter(Boolean).sort();
    const secRow = (s, i) => {
      const st = u.secs[i], open = R.isUnlocked(s, u.p, C.sections), byT = !!u.p.unlocked[s.id];
      const missing = [];
      if (st.theory.missing.length) missing.push('📖 Теория: ' + st.theory.missing.join(', '));
      if (st.slides.missing.length) missing.push('🖥️ Презентация: ' + st.slides.missing.join(', '));
      if (!st.video.done) missing.push(`🎬 Видео: ${st.video.pct}% көрілді`);
      if (st.trainers.missing.length) missing.push('🎮 Тренажер: ' + st.trainers.missing.map(trName).join(', '));
      const state = st.passed ? '<span class="tag ok">✅ Тесттен өтті</span>' : !open ? '<span class="tag">🔒 Жабық</span>' : st.ready ? '<span class="tag brand">Тестке дайын</span>' : '<span class="tag">Оқып жатыр</span>';
      return `<tr><td><b>${esc(s.code)}</b><br>${state}${byT ? ' <span class="tag brand">🔓 оқытушы ашқан</span>' : ''}</td>
        <td>${frac(st.theory.done, st.theory.total)}</td><td>${frac(st.slides.done, st.slides.total)}</td>
        <td><span class="score ${st.video.done ? 's-hi' : st.video.pct ? 's-mid' : 's-lo'}">${st.video.pct}%</span></td><td>${frac(st.trainers.done, st.trainers.total)}</td>
        <td>${st.test ? `<span class="score ${scoreCls(st.test.best)}">${st.test.best}%</span> <small>(${st.test.attempts})</small>` : '—'}</td>
        <td style="white-space:normal;min-width:220px;font-size:12.5px">${missing.length ? missing.map(esc).join('<br>') : '<span class="muted">барлығы орындалған</span>'}</td>
        <td>${s.num === 1 ? '' : byT ? `<button class="btn light sm" data-lock="${s.id}">🔒 Жабу</button>` : open ? '' : `<button class="btn sm" data-open="${s.id}">🔓 Ашу</button>`}</td></tr>`;
    };
    $('#modalBox').innerHTML = `<div style="padding:18px 22px;width:min(1100px,94vw)"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(u.fullname)}</h2><button class="icon-btn" id="mc">✕</button></div>
      <p class="muted" style="margin:4px 0 12px">Логин: <b>${esc(u.login)}</b> · Тіркелген: ${fmtDate(u.registered)} · Соңғы кіру: ${fmtDate(u.lastSeen)} · Деңгей: <b>${u.level}/5</b> · Прогресс: <b>${u.progress}%</b></p>
      <form id="ef" class="card" style="padding:14px"><b>Студент ақпаратын өзгерту</b>
        <div class="row" style="margin-top:8px;align-items:flex-end">
          <div class="field" style="margin:0"><label>Тегі</label><input name="surname" value="${esc(u.surname)}" maxlength="40" required></div>
          <div class="field" style="margin:0"><label>Аты</label><input name="name" value="${esc(u.name)}" maxlength="40" required></div>
          <div class="field" style="margin:0"><label>Тобы</label><input name="group" value="${esc(u.group)}" maxlength="20" list="glist" required><datalist id="glist">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
          <button class="btn sm">💾 Сақтау</button></div></form>
      <h3>Бөлімдер бойынша орындалуы</h3>
      <p class="muted" style="margin-top:-6px;font-size:13.5px">«Ашу» — студентке бөлімді алдыңғы бөлімнің тестінсіз ашып береді (бөлімді өткізіп жіберу). Студенттің бетінде 1 минут ішінде немесе бетті жаңартқанда көрінеді.</p>
      <div class="tbl-wrap"><table class="t-table"><tr><th>Бөлім</th><th>📖 Теория</th><th>🖥️ Презент.</th><th>🎬 Видео</th><th>🎮 Тренажер</th><th>Тест</th><th>Орындалмағаны</th><th></th></tr>
        ${C.sections.map(secRow).join('')}</table></div>
      <h3>Тест әрекеттері</h3><div class="tbl-wrap"><table class="t-table"><tr><th>Уақыты</th><th>Бөлім</th><th>Балл</th><th>%</th><th>Қате сұрақтар №</th></tr>
      ${res.map(r => `<tr><td>${fmtDate(r.time)}</td><td>${esc(r.section)}</td><td>${r.score}/${r.max}</td><td><span class="score ${scoreCls(+r.percent)}">${r.percent}%</span></td><td><small>${esc(r.wrong || '')}</small></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Әзірге тест тапсырмаған</td></tr>'}</table></div>
      <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn light sm" id="del" style="color:var(--bad)">Студентті жою</button></div></div>`;
    $('#modal').hidden = false;
    $('#mc').onclick = () => $('#modal').hidden = true;
    $('#ef').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target).entries());
      act(() => API.updateUser(key(), u.login, f), 'Студент ақпараты сақталды', u.login);
    };
    $$('[data-open]').forEach(b => b.onclick = () => {
      const s = C.sections.find(x => x.id === b.dataset.open);
      if (!confirm(`${u.fullname} студентіне ${s.code} бөлімін ашасыз ба? Алдыңғы бөлімнің тесті міндетті болмайды.`)) return;
      act(() => API.setUnlock(key(), u.login, s.id, true), `${s.code} ашылды`, u.login);
    });
    $$('[data-lock]').forEach(b => b.onclick = () => {
      const s = C.sections.find(x => x.id === b.dataset.lock);
      act(() => API.setUnlock(key(), u.login, s.id, false), `${s.code} қайта жабылды`, u.login);
    });
    $('#del').onclick = () => {
      if (!confirm(`${u.fullname} студентін жоюға сенімдісіз бе? Оның прогресі өшеді.`)) return;
      $('#modal').hidden = true; act(() => API.deleteUser(key(), u.login), 'Студент жойылды');
    };
  }
  $('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').hidden = true; };

  function exportCsv(U) {
    const head = ['№', 'Тегі', 'Аты', 'Тобы', 'Логин', 'Деңгей', 'Қазіргі бөлім', ...C.sections.map(s => s.code + ' тест %'), 'Орташа %', 'Әріптік баға',
      `Теория (/${totalTopics})`, `Презентация (/${totalTopics})`, `Видео (/${totalVideos})`, `Тренажер (/${totalTrainers})`, 'Прогресс %', 'Оқытушы ашқан', 'Соңғы кіру'];
    const rows = U.map((u, i) => [i + 1, u.surname, u.name, u.group, u.login, u.level, u.current, ...u.tests, u.avg, u.avg === '' ? '' : letter(u.avg),
      u.read, u.slides, u.videos, u.trainers, u.progress, Object.keys(u.p.unlocked).join(' '), fmtDate(u.lastSeen)]);
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `statistika_${groupF || 'barlygy'}_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  load();
})();
