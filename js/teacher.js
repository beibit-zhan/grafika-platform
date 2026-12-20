// =====================================================================
//  ОҚЫТУШЫ КАБИНЕТІ: студенттердің деңгейі мен статистикасы
// =====================================================================
(function () {
  const C = window.COURSE, CFG = window.APP_CONFIG;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const main = $('#tmain');
  const KEY = 'gr_teacher_key';
  const totalTopics = C.sections.reduce((a, s) => a + s.topics.length, 0);
  let data = null, sortK = 'name', sortDir = 1, groupF = '', q = '';
  $('#year').textContent = new Date().getFullYear();

  const parseP = p => { if (!p) return { read: {}, tests: {}, trainers: {} }; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = {}; } } return Object.assign({ read: {}, tests: {}, trainers: {} }, p); };
  const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? '—' : x.toLocaleString('kk-KZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const scoreCls = v => v === '' || v == null ? 's-no' : v >= 70 ? 's-hi' : v >= CFG.PASS_PERCENT ? 's-mid' : 's-lo';
  const letter = p => p >= 95 ? 'A' : p >= 90 ? 'A−' : p >= 85 ? 'B+' : p >= 80 ? 'B' : p >= 75 ? 'B−' : p >= 70 ? 'C+' : p >= 65 ? 'C' : p >= 60 ? 'C−' : p >= 55 ? 'D+' : p >= 50 ? 'D' : 'F';

  function enrich(u) {
    const p = parseP(u.progress);
    const tests = C.sections.map(s => p.tests[s.id] ? p.tests[s.id].best : '');
    const level = C.sections.filter(s => p.tests[s.id] && p.tests[s.id].passed).length;
    const done = tests.filter(t => t !== '');
    const avg = done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : '';
    const read = Object.keys(p.read).length;
    const trainers = Object.values(p.trainers).reduce((a, b) => a + b, 0);
    const progress = Math.round((read + level) / (totalTopics + C.sections.length) * 100);
    return Object.assign({}, u, { p, tests, level, avg, read, trainers, progress, fullname: (u.surname || '') + ' ' + (u.name || '') });
  }

  function login(err) {
    $('#tbox').innerHTML = '';
    main.innerHTML = `<div class="auth-wrap card"><h2 style="margin-top:0">Оқытушы ретінде кіру</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}
      ${API.mode === 'local' ? '<div class="info">Демо режим: тек осы браузерде тіркелген студенттер көрінеді. Барлық студенттерді көру үшін Google Таблицаны қосыңыз (README.md).</div>' : ''}
      <form id="tf"><div class="field"><label>Оқытушы кілті</label><input type="password" name="k" required autocomplete="current-password"></div>
      <button class="btn" style="width:100%;justify-content:center">Кіру</button></form></div>`;
    $('#tf').onsubmit = e => { e.preventDefault(); const k = new FormData(e.target).get('k'); sessionStorage.setItem(KEY, k); load(); };
  }

  async function load() {
    const k = sessionStorage.getItem(KEY);
    if (!k) return login();
    main.innerHTML = '<div class="loading">Деректер жүктелуде…</div>';
    try {
      const r = await API.stats(k);
      data = { users: r.users.map(enrich), results: r.results || [] };
      render();
    } catch (e) { sessionStorage.removeItem(KEY); login(e.message); }
  }

  function render() {
    $('#tbox').innerHTML = `${CFG.SHEET_URL ? `<a class="btn ghost sm" href="${esc(CFG.SHEET_URL)}" target="_blank" rel="noopener">📗 Google Таблица</a>` : ''}
      <button class="btn light sm" id="rf">⟳ Жаңарту</button><button class="btn light sm" id="lo">Шығу</button>`;
    $('#rf').onclick = load; $('#lo').onclick = () => { sessionStorage.removeItem(KEY); login(); };
    const groups = [...new Set(data.users.map(u => u.group))].filter(Boolean).sort();
    const U = data.users.filter(u => (!groupF || u.group === groupF) && (!q || (u.fullname + ' ' + u.login).toLowerCase().includes(q)));
    const n = U.length;
    const avgLevel = n ? (U.reduce((a, u) => a + u.level, 0) / n).toFixed(1) : 0;
    const avgScoreArr = U.filter(u => u.avg !== ''); const avgScore = avgScoreArr.length ? Math.round(avgScoreArr.reduce((a, u) => a + u.avg, 0) / avgScoreArr.length) : '—';
    const finished = U.filter(u => u.level === 5).length;
    const active7 = U.filter(u => u.lastSeen && (Date.now() - new Date(u.lastSeen)) < 7 * 864e5).length;
    const levelDist = [0, 1, 2, 3, 4, 5].map(l => U.filter(u => u.level === l).length);
    const secPass = C.sections.map((s, i) => ({ s, pass: U.filter(u => u.p.tests[s.id] && u.p.tests[s.id].passed).length, avg: (() => { const a = U.map(u => u.tests[i]).filter(x => x !== ''); return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0; })() }));

    const sorted = U.slice().sort((a, b) => {
      const g = k => k === 'name' ? a.fullname.localeCompare(b.fullname, 'kk') : k === 'group' ? String(a.group).localeCompare(String(b.group)) || a.fullname.localeCompare(b.fullname, 'kk')
        : k.startsWith('t') ? ((a.tests[+k.slice(1)] === '' ? -1 : a.tests[+k.slice(1)]) - (b.tests[+k.slice(1)] === '' ? -1 : b.tests[+k.slice(1)]))
          : k === 'last' ? new Date(a.lastSeen || 0) - new Date(b.lastSeen || 0) : (a[k] === '' ? -1 : a[k]) - (b[k] === '' ? -1 : b[k]);
      return g(sortK) * sortDir;
    });

    main.innerHTML = `<h1>📊 Студенттер статистикасы</h1>
      ${API.mode === 'local' ? '<div class="info">Демо режим (localStorage). Google Таблица қосылмаған.</div>' : ''}
      <div class="row" style="margin-bottom:16px"><select id="gf" class="num-in" style="width:auto"><option value="">Барлық топтар (${groups.length})</option>${groups.map(g => `<option ${g === groupF ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <input id="qs" class="num-in" style="width:260px" placeholder="Аты-жөні бойынша іздеу" value="${esc(q)}">
        <button class="btn ghost sm" id="csv">⬇ CSV (Excel)</button></div>
      <div class="grid g3" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">
        <div class="card kpi"><span class="muted">Студенттер</span><b>${n}</b></div>
        <div class="card kpi"><span class="muted">Орташа деңгей</span><b>${avgLevel} / 5</b></div>
        <div class="card kpi"><span class="muted">Тесттердің орташа нәтижесі</span><b>${avgScore}${avgScore === '—' ? '' : '%'}</b></div>
        <div class="card kpi"><span class="muted">Курсты аяқтағандар</span><b>${finished}</b></div>
        <div class="card kpi"><span class="muted">Соңғы 7 күнде белсенді</span><b>${active7}</b></div></div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><h3 style="margin-top:0">Деңгейлер бойынша бөліну</h3>${levelDist.map((c, l) => `<div class="hbar"><span>${l === 0 ? 'Бастауыш (0)' : l + '-деңгей'}</span><div class="bar"><i style="width:${n ? c / n * 100 : 0}%"></i></div><b>${c}</b></div>`).join('')}</div>
        <div class="card"><h3 style="margin-top:0">Бөлімдер бойынша</h3>${secPass.map(x => `<div class="hbar"><span>${esc(x.s.code)}</span><div class="bar ok"><i style="width:${n ? x.pass / n * 100 : 0}%"></i></div><b>${x.pass}</b></div><div class="muted" style="font-size:12.5px;margin:-6px 0 6px 160px">өтті · орташа ${x.avg}%</div>`).join('')}</div></div>
      <h2>Студенттер тізімі</h2>
      <div class="tbl-wrap" style="max-height:70vh"><table class="t-table"><thead><tr>
        ${[['#', ''], ['name', 'Аты-жөні'], ['group', 'Тобы'], ['level', 'Деңгей'], ...C.sections.map((s, i) => ['t' + i, s.code]), ['avg', 'Орт. %'], ['read', 'Тақырып'], ['trainers', 'Тренажер'], ['progress', 'Прогресс'], ['last', 'Соңғы кіру']]
          .map(([k, l]) => `<th data-s="${k}">${l}${sortK === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
        <tbody>${sorted.map((u, i) => `<tr data-u="${esc(u.login)}" style="cursor:pointer"><td>${i + 1}</td><td><b>${esc(u.fullname)}</b><br><small class="muted">${esc(u.login)}</small></td><td>${esc(u.group)}</td>
          <td><span class="level-pill">${u.level}/5</span></td>${u.tests.map(t => `<td><span class="score ${scoreCls(t)}">${t === '' ? '—' : t + '%'}</span></td>`).join('')}
          <td>${u.avg === '' ? '—' : `<b>${u.avg}%</b> <small>${letter(u.avg)}</small>`}</td><td>${u.read}/${totalTopics}</td><td>${u.trainers}</td>
          <td style="min-width:110px"><div class="bar"><i style="width:${u.progress}%"></i></div><small>${u.progress}%</small></td><td><small>${fmtDate(u.lastSeen)}</small></td></tr>`).join('') || `<tr><td colspan="14" class="muted" style="padding:30px;text-align:center">Әзірге студенттер жоқ</td></tr>`}</tbody></table></div>
      <h2>Соңғы тест нәтижелері</h2>
      <div class="tbl-wrap" style="max-height:50vh"><table class="t-table"><tr><th>Уақыты</th><th>Аты-жөні</th><th>Тобы</th><th>Бөлім</th><th>Балл</th><th>%</th><th>Нәтиже</th></tr>
        ${data.results.filter(r => (!groupF || r.group === groupF)).slice().reverse().slice(0, 200).map(r => `<tr><td><small>${fmtDate(r.time)}</small></td><td>${esc(r.fullname)}</td><td>${esc(r.group)}</td><td>${esc(r.section)}</td><td>${r.score}/${r.max}</td>
          <td><span class="score ${scoreCls(+r.percent)}">${r.percent}%</span></td><td>${String(r.passed) === 'true' || r.passed === true ? '✅ өтті' : '❌ өтпеді'}</td></tr>`).join('')}</table></div>`;

    $('#gf').onchange = e => { groupF = e.target.value; render(); };
    $('#qs').oninput = e => { q = e.target.value.toLowerCase(); clearTimeout(window._qt); window._qt = setTimeout(() => { render(); const i = $('#qs'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $$('th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; if (k === '#') return; sortDir = sortK === k ? -sortDir : 1; sortK = k; render(); });
    $$('tr[data-u]').forEach(tr => tr.onclick = () => detail(data.users.find(u => u.login === tr.dataset.u)));
    $('#csv').onclick = () => exportCsv(sorted);
  }

  function detail(u) {
    const res = data.results.filter(r => r.login === u.login);
    $('#modalBox').innerHTML = `<div style="padding:18px 22px;width:min(820px,92vw)"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(u.fullname)}</h2><button class="icon-btn" id="mc">✕</button></div>
      <p>Тобы: <b>${esc(u.group)}</b> · Логин: <b>${esc(u.login)}</b> · Тіркелген: ${fmtDate(u.registered)} · Деңгей: <b>${u.level}/5</b></p>
      <h3>Тақырыптар</h3><div>${C.sections.map(s => `<div style="margin:6px 0"><b>${esc(s.code)}:</b> ${s.topics.map(t => `<span class="tag ${u.p.read[t.id] ? 'ok' : ''}" title="${esc(t.title)}">${t.id}</span>`).join(' ')}</div>`).join('')}</div>
      <h3>Тест әрекеттері</h3><table class="t-table"><tr><th>Уақыты</th><th>Бөлім</th><th>Балл</th><th>%</th><th>Қате сұрақтар №</th></tr>
      ${res.map(r => `<tr><td>${fmtDate(r.time)}</td><td>${esc(r.section)}</td><td>${r.score}/${r.max}</td><td><span class="score ${scoreCls(+r.percent)}">${r.percent}%</span></td><td><small>${esc(r.wrong || '')}</small></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Әзірге тест тапсырмаған</td></tr>'}</table>
      <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn light sm" id="del" style="color:var(--bad)">Студентті жою</button></div></div>`;
    $('#modal').hidden = false;
    $('#mc').onclick = () => $('#modal').hidden = true;
    $('#del').onclick = async () => {
      if (!confirm(`${u.fullname} студентін жоюға сенімдісіз бе? Оның прогресі өшеді.`)) return;
      try { await API.deleteUser(sessionStorage.getItem(KEY), u.login); $('#modal').hidden = true; load(); } catch (e) { alert(e.message); }
    };
  }
  $('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').hidden = true; };

  function exportCsv(U) {
    const head = ['№', 'Тегі', 'Аты', 'Тобы', 'Логин', 'Деңгей', ...C.sections.map(s => s.code), 'Орташа %', 'Әріптік баға', 'Оқылған тақырып', 'Тренажер', 'Прогресс %', 'Соңғы кіру'];
    const rows = U.map((u, i) => [i + 1, u.surname, u.name, u.group, u.login, u.level, ...u.tests, u.avg, u.avg === '' ? '' : letter(u.avg), u.read, u.trainers, u.progress, fmtDate(u.lastSeen)]);
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `statistika_${groupF || 'barlygy'}_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  load();
})();
