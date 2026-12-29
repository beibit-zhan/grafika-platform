// =====================================================================
//  ОҚЫТУШЫ КАБИНЕТІ: студенттердің деңгейі, статистика және басқару
// =====================================================================
(function () {
  const C = window.COURSE, CFG = window.APP_CONFIG, R = window.Rules;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const main = $('#tmain');
  const KEY = 'gr_teacher_key', OK = 'gr_teacher_ok'; // OK: кілтті сервер растады
  const key = () => sessionStorage.getItem(KEY);
  const totalTopics = C.sections.reduce((a, s) => a + s.topics.length, 0);
  const totalTrainers = (window.TRAINERS || []).length;
  const totalVideos = C.sections.filter(s => s.video).length;
  let data = null, sortK = 'name', sortDir = 1, groupF = '', secF = '', q = '', opG = '', opS = '';
  $('#year').textContent = new Date().getFullYear();

  const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? '—' : x.toLocaleString('kk-KZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const scoreCls = v => v === '' || v == null ? 's-no' : v >= 70 ? 's-hi' : v >= CFG.PASS_PERCENT ? 's-mid' : 's-lo';
  const letter = p => p >= 95 ? 'A' : p >= 90 ? 'A−' : p >= 85 ? 'B+' : p >= 80 ? 'B' : p >= 75 ? 'B−' : p >= 70 ? 'C+' : p >= 65 ? 'C' : p >= 60 ? 'C−' : p >= 55 ? 'D+' : p >= 50 ? 'D' : 'F';
  const frac = (a, b) => `<span class="score ${a === b ? 's-hi' : a === 0 ? 's-lo' : 's-mid'}">${a}/${b}</span>`;
  const trName = id => (window.Trainers && window.Trainers.get(id) || { title: id }).title;

  // Google Таблица «101» сияқты топты сан етіп қайтарады, сондықтан бәрі мәтінге келтіріледі
  const str = v => String(v == null ? '' : v).trim();
  const STATES = [['pass', '✅ Тесттен өтті'], ['ready', '📝 Тестке дайын'], ['work', '📖 Оқып жатыр'], ['none', '⏳ Бастамаған'], ['lock', '🔒 Жабық']];

  function enrich(u) {
    u = Object.assign({}, u, { login: str(u.login), group: str(u.group) });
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
    const state = C.sections.map((s, i) => secs[i].passed ? 'pass' : !R.isUnlocked(s, p, C.sections) ? 'lock' : secs[i].ready ? 'ready' : secs[i].items || secs[i].video.pct ? 'work' : 'none');
    const pr = C.sections.map(s => p.proctor[s.id] || []);
    return Object.assign({}, u, { p, secs, state, pr, exits: pr.map(l => l.reduce((a, x) => a + (x.x || 0), 0)), tests, level, avg, read, slides, trainers, videos, current,
      progress: Math.round(items / itemsTot * 100), fullname: (u.surname || '') + ' ' + (u.name || '') });
  }

  // ---------- «Курс» бөлімі: барлық бөлім, тақырып және материал ашық ----------
  const onCourse = () => location.hash === '#course';
  function nav(on) {
    const t = $('#topnav'); t.hidden = $('#menuBtn').hidden = !on; t.classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
    $$('a', t).slice(0, 2).forEach(a => { const x = (a.getAttribute('href') === '#course') === onCourse(); a.classList.toggle('active', x); if (x) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  $('#menuBtn').onclick = () => $('#menuBtn').setAttribute('aria-expanded', $('#topnav').classList.toggle('open'));
  function logout() { [KEY, OK].forEach(k => sessionStorage.removeItem(k)); data = null; login(); }
  function course() {
    nav(true);
    $('#tbox').innerHTML = '<button class="btn light sm" id="lo">Шығу</button>'; $('#lo').onclick = logout;
    const go = (h, txt, cls) => `<a class="${cls || 'cstep'}" href="index.html?view=teacher#/${h}">${txt}</a>`;
    main.innerHTML = `<h1>Курс</h1>
      <p class="muted">${C.sections.length} бөлім, ${totalTopics} тақырып, ${totalTrainers} тренажер. Сізге бәрі ашық. Мұнда қарағаныңыз студенттердің статистикасына әсер етпейді.</p>
      ${C.sections.map(s => `<section class="card cmod"><div class="chead"><h2>${esc(s.code)}. ${esc(s.title)}</h2></div>
        <div class="crow"><span class="code">▶</span>${go('s/' + s.id, 'Бөлім беті және бейнесабақ', 'ctitle')}<span class="csteps">${go('test/' + s.id, '📝 Тест және жауаптары')}</span></div>
        ${s.topics.map(t => { const n = window.Trainers.forTopic(t.id).length; return `<div class="crow"><span class="code">${t.id}</span>${go('t/' + t.id, esc(t.title), 'ctitle')}
          <span class="csteps">${go(`t/${t.id}/theory`, '📖 Теория')}${go(`t/${t.id}/slides`, '🖥️ Презентация')}${n ? go(`t/${t.id}/trainer`, `🎮 Тренажер (${n})`) : ''}${go(`t/${t.id}/practice`, '🛠️ Практикум')}${go(`t/${t.id}/check`, '❓ Сұрақтар')}</span></div>`; }).join('')}</section>`).join('')}`;
  }
  const show = () => { if (!key()) return login(); if (onCourse() && sessionStorage.getItem(OK)) { course(); return window.scrollTo(0, 0); } if (data) render(); else load(); };
  window.addEventListener('hashchange', show);

  function login(err) {
    nav(false);
    $('#tbox').innerHTML = '';
    main.innerHTML = `<div class="auth-wrap card"><h2 style="margin-top:0">Оқытушы ретінде кіру</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}
      ${API.mode === 'local' ? '<div class="info">Демо режим: тек осы браузерде тіркелген студенттер көрінеді. Барлық студенттерді көру үшін Google Таблицаны қосыңыз (README.md).</div>' : ''}
      <form id="tf"><div class="field"><label>Оқытушы кілті</label><input type="password" name="k" required autocomplete="current-password"></div>
      <button class="btn" style="width:100%;justify-content:center">Кіру</button></form></div>`;
    $('#tf').onsubmit = e => { e.preventDefault(); sessionStorage.setItem(KEY, new FormData(e.target).get('k')); load(); };
  }

  async function load(keepModal) {
    if (!key()) return login();
    nav(!!sessionStorage.getItem(OK));
    if (!data) main.innerHTML = '<div class="loading">Деректер жүктелуде…</div>';
    try {
      const r = await API.stats(key());
      data = { users: r.users.map(enrich), results: (r.results || []).map(x => Object.assign({}, x, { login: str(x.login), group: str(x.group) })) };
      data.results = data.results.map(proctorInfo).concat(unfinished());
      data.results.sort((a, b) => new Date(a.time) - new Date(b.time));
      sessionStorage.setItem(OK, '1');
      if (onCourse()) return course();
      render();
      if (keepModal) detail(data.users.find(u => u.login === keepModal));
    } catch (e) { sessionStorage.removeItem(KEY); sessionStorage.removeItem(OK); data = null; login(e.message); }
  }

  // Прокторинг деректері: сервер бағандарынан, ол болмаса студент прогресіндегі жазбадан
  function proctorInfo(r) {
    if (typeof r.exits === 'number') return r;
    const u = data.users.find(x => x.login === r.login), i = C.sections.findIndex(s => s.code === r.section);
    const x = u && i >= 0 && u.pr[i].find(y => y.end && Math.abs(new Date(y.e) - new Date(r.time)) < 180000);
    return x ? Object.assign({}, r, { exits: x.x, copies: x.c, stopped: x.end === 'stop', minutes: Math.max(1, Math.round((new Date(x.e) - new Date(x.t)) / 60000)) }) : r;
  }
  // Басталып, аяқталмаған тесттер
  function unfinished() {
    const out = [];
    data.users.forEach(u => u.pr.forEach((l, i) => l.filter(x => !x.end).forEach(x =>
      out.push({ time: x.t, login: u.login, fullname: u.fullname, group: u.group, section: C.sections[i].code, exits: x.x, copies: x.c, open: true }))));
    return out;
  }
  const exitCell = r => r.exits == null || r.exits === '' ? '<span class="muted">—</span>'
    : `<span class="score ${r.exits >= 2 ? 's-lo' : r.exits ? 's-mid' : 's-hi'}">${r.exits}</span>${r.copies ? ` <small class="muted">көшіру: ${r.copies}</small>` : ''}`;
  const isPass = r => String(r.passed) === 'true';
  const endCell = r => r.open ? '⏳ аяқталмаған' : (isPass(r) ? '✅ өтті' : '❌ өтпеді') + (r.stopped ? '<br><small style="color:var(--bad)">🛡️ автоматты тоқтатылды</small>' : '');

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
    nav(true);
    $('#tbox').innerHTML = `${CFG.SHEET_URL ? `<a class="btn ghost sm" href="${esc(CFG.SHEET_URL)}" target="_blank" rel="noopener">📗 Google Таблица</a>` : ''}
      <button class="btn light sm" id="rf">⟳ Жаңарту</button><button class="btn light sm" id="lo">Шығу</button>`;
    $('#rf').onclick = () => load(); $('#lo').onclick = logout;
    const groups = [...new Set(data.users.map(u => u.group))].filter(Boolean).sort();
    const U = data.users.filter(u => (!groupF || u.group === groupF) && (!q || (u.fullname + ' ' + u.login).toLowerCase().includes(q)));
    const n = U.length, si = C.sections.findIndex(x => x.id === secF), sec = C.sections[si];
    const kpi = (t, v) => `<div class="card kpi"><span class="muted">${t}</span><b>${v}</b></div>`;
    const hbar = (t, w, v) => `<div class="hbar"><span>${t}</span><div class="bar"><i style="width:${w}%"></i></div><b>${v}</b></div>`;
    const avgOf = l => l.length ? Math.round(l.reduce((x, y) => x + y, 0) / l.length) : null;
    const pc = v => v == null ? '—' : v + '%';
    const active7 = U.filter(u => u.lastSeen && (Date.now() - new Date(u.lastSeen)) < 7 * 864e5).length;
    const secStat = C.sections.map((s, i) => {
      const st = U.map(u => u.secs[i]);
      return { s, i, pass: st.filter(x => x.passed).length, ready: st.filter(x => x.ready && !x.passed).length,
        noTheory: st.filter(x => x.theory.done < x.theory.total).length, noSlides: st.filter(x => x.slides.done < x.slides.total).length,
        noVideo: st.filter(x => !x.video.done).length, noTr: st.filter(x => x.trainers.done < x.trainers.total).length,
        opened: U.filter(u => u.p.unlocked[s.id]).length };
    }).filter(x => !sec || x.i === si);
    const results = data.results.filter(r => (!groupF || r.group === groupF) && (!sec || r.section === sec.code) && (!q || (r.fullname + ' ' + r.login).toLowerCase().includes(q)));
    const stopped = results.filter(r => r.stopped).length;

    let kpis, cards;
    if (sec) {
      const st = U.map(u => u.secs[si]), tot = st[0] || R.sectionStatus(sec, API.emptyProgress());
      const share = k => n && tot[k].total ? Math.round(st.reduce((x, y) => x + y[k].done, 0) / (n * tot[k].total) * 100) : 0;
      const vid = n ? Math.round(st.reduce((x, y) => x + y.video.pct, 0) / n) : 0;
      kpis = kpi('Студенттер', n) + kpi('Тесттен өтті', `${secStat[0].pass} / ${n}`) + kpi('Тестке дайын', secStat[0].ready)
        + kpi('Тесттің орташасы', pc(avgOf(st.filter(x => x.test).map(x => x.test.best)))) + kpi('Прокторинг тоқтатқан', stopped);
      cards = [`${esc(sec.code)}: студенттердің күйі`, STATES.map(([k, l]) => { const c = U.filter(u => u.state[si] === k).length; return hbar(l, n ? c / n * 100 : 0, c); }).join(''),
        `${esc(sec.code)}: материалды меңгеру (орташа)`, hbar('📖 Теория', share('theory'), share('theory') + '%') + hbar('🖥️ Презентация', share('slides'), share('slides') + '%')
          + hbar('🎬 Бейнесабақ', vid, vid + '%') + hbar('🎮 Тренажер', share('trainers'), share('trainers') + '%')];
    } else {
      const levelDist = [0, 1, 2, 3, 4, 5].map(l => U.filter(u => u.level === l).length);
      const pct = (k, tot) => n ? Math.round(U.reduce((x, u) => x + u[k], 0) / (n * tot) * 100) : 0;
      kpis = kpi('Студенттер', n) + kpi('Орташа деңгей', `${n ? (U.reduce((x, u) => x + u.level, 0) / n).toFixed(1) : 0} / 5`)
        + kpi('Тесттердің орташасы', pc(avgOf(U.filter(u => u.avg !== '').map(u => u.avg)))) + kpi('Курсты аяқтағандар', levelDist[5])
        + kpi('7 күнде белсенді', active7) + kpi('Прокторинг тоқтатқан', stopped);
      cards = ['Деңгейлер бойынша бөліну', levelDist.map((c, l) => hbar(l === 0 ? 'Бастауыш (0)' : l + '-деңгей', n ? c / n * 100 : 0, c)).join(''),
        'Материалды меңгеру (орташа)', [['📖 Теория', 'read', totalTopics], ['🖥️ Презентация', 'slides', totalTopics], ['🎬 Бейнесабақ', 'videos', totalVideos], ['🎮 Тренажер', 'trainers', totalTrainers]]
          .map(([t, k, tt]) => hbar(t, pct(k, tt), pct(k, tt) + '%')).join('')];
    }

    // Кесте бағандары: [кілт, тақырып, сұрыптау мәні, ұяшық]
    const cols = [['name', 'Аты-жөні', u => u.fullname, u => `<b>${esc(u.fullname)}</b><br><small class="muted">${esc(u.login)}</small>`],
      ['group', 'Тобы', u => u.group + ' ' + u.fullname, u => esc(u.group)]];
    if (sec) cols.push(
      ['state', 'Күйі', u => STATES.findIndex(x => x[0] === u.state[si]), u => STATES.find(x => x[0] === u.state[si])[1] + (u.p.unlocked[sec.id] ? '<br><small class="muted">🔓 оқытушы ашқан</small>' : '')],
      ['test', 'Тест', u => u.tests[si] === '' ? -1 : u.tests[si], u => { const t = u.secs[si].test; return t ? `<span class="score ${scoreCls(t.best)}">${t.best}%</span> <small>(${t.attempts} әрекет)</small>` : '—'; }],
      ['theory', '📖 Теория', u => u.secs[si].theory.done, u => frac(u.secs[si].theory.done, u.secs[si].theory.total)],
      ['sl', '🖥️ Презент.', u => u.secs[si].slides.done, u => frac(u.secs[si].slides.done, u.secs[si].slides.total)],
      ['vid', '🎬 Видео', u => u.secs[si].video.pct, u => `<span class="score ${u.secs[si].video.done ? 's-hi' : u.secs[si].video.pct ? 's-mid' : 's-lo'}">${u.secs[si].video.pct}%</span>`],
      ['tr', '🎮 Тренажер', u => u.secs[si].trainers.done, u => frac(u.secs[si].trainers.done, u.secs[si].trainers.total)],
      ['exits', '🛡️ Беттен шығу', u => u.exits[si], u => u.pr[si].length ? u.exits[si] : '—']);
    else cols.push(
      ['level', 'Деңгей', u => u.level, u => `<span class="level-pill">${u.level}/5</span>`],
      ['current', 'Қазіргі бөлім', u => u.current, u => esc(u.current) + (Object.keys(u.p.unlocked).length ? ' 🔓' : '')],
      ...C.sections.map((s, i) => ['t' + i, s.code, u => u.tests[i] === '' ? -1 : u.tests[i], u => `<span class="score ${scoreCls(u.tests[i])}">${u.tests[i] === '' ? '—' : u.tests[i] + '%'}</span>`]),
      ['avg', 'Орт. %', u => u.avg === '' ? -1 : u.avg, u => u.avg === '' ? '—' : `<b>${u.avg}%</b> <small>${letter(u.avg)}</small>`],
      ['read', '📖 Теория', u => u.read, u => frac(u.read, totalTopics)], ['slides', '🖥️ Презент.', u => u.slides, u => frac(u.slides, totalTopics)],
      ['videos', '🎬 Видео', u => u.videos, u => frac(u.videos, totalVideos)], ['trainers', '🎮 Тренажер', u => u.trainers, u => frac(u.trainers, totalTrainers)],
      ['progress', 'Прогресс', u => u.progress, u => `<div class="bar" style="min-width:90px"><i style="width:${u.progress}%"></i></div><small>${u.progress}%</small>`]);
    cols.push(['last', 'Соңғы кіру', u => new Date(u.lastSeen || 0).getTime(), u => `<small>${fmtDate(u.lastSeen)}</small>`]);
    if (!cols.some(c => c[0] === sortK)) { sortK = 'name'; sortDir = 1; }
    const val = cols.find(c => c[0] === sortK)[2];
    const sorted = U.slice().sort((x, y) => { const A = val(x), B = val(y); return (typeof A === 'string' ? A.localeCompare(B, 'kk') : A - B) * sortDir; });

    const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
    const cg = groups.includes(opG) ? opG : groupF, cs = opS || (si > 0 ? secF : '');
    const scope = [groupF && groupF + ' тобы', sec && sec.code + ' бөлімі'].filter(Boolean).join(', ') || 'барлық топ, барлық бөлім';

    main.innerHTML = `<h1>📊 Студенттер статистикасы</h1>
      ${API.mode === 'local' ? '<div class="info">Демо режим (localStorage). Google Таблица қосылмаған.</div>' : ''}
      <div class="filters">
        <label>Топ<select id="gf" class="num-in">${opt('', `Барлық топтар (${groups.length})`, groupF)}${groups.map(g => opt(g, g, groupF)).join('')}</select></label>
        <label>Бөлім<select id="sf" class="num-in">${opt('', 'Барлық бөлімдер', secF)}${C.sections.map(x => opt(x.id, x.code, secF)).join('')}</select></label>
        <label>Студент<input id="qs" class="num-in" style="width:220px" placeholder="Аты-жөні бойынша іздеу" value="${esc(q)}"></label>
        ${groupF || secF || q ? '<button class="btn light sm" id="clr">✕ Сүзгіні тазалау</button>' : ''}
        ${groupF ? '<button class="btn ghost sm" id="rg">✏️ Топ атауын өзгерту</button>' : ''}
        <button class="btn ghost sm" id="csv">⬇ CSV (Excel)</button></div>
      <p class="muted" style="margin:-6px 0 14px">Көрсетілгені: <b>${esc(scope)}</b>${sec ? ` — ${esc(sec.title)}` : ''}</p>
      <div class="card" style="margin-bottom:16px"><h3 style="margin-top:0">🔓 Топқа бөлім ашу</h3>
        <div class="filters" style="margin:0"><label>Топ<select id="og" class="num-in">${opt('', 'Топты таңдаңыз', cg)}${groups.map(g => opt(g, `${g} (${data.users.filter(u => u.group === g).length} студент)`, cg)).join('')}</select></label>
          <label>Бөлім<select id="os" class="num-in">${opt('', 'Бөлімді таңдаңыз', cs)}${C.sections.slice(1).map(x => opt(x.id, x.code, cs)).join('')}</select></label>
          <button class="btn sm" id="oOpen">🔓 Бүкіл топқа ашу</button><button class="btn light sm" id="oLock">🔒 Қайта жабу</button><span class="muted" id="oInfo"></span></div></div>
      <div class="grid g3" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">${kpis}</div>
      <div class="grid g2" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))"><div class="card"><h3 style="margin-top:0">${cards[0]}</h3>${cards[1]}</div><div class="card"><h3 style="margin-top:0">${cards[2]}</h3>${cards[3]}</div></div>
      <h2>Бөлімдер бойынша: кім нені орындамады</h2>
      <div class="tbl-wrap"><table class="t-table"><tr><th>Бөлім</th><th>Тесттен өтті</th><th>Тестке дайын</th><th>📖 Теория оқымаған</th><th>🖥️ Презентация көрмеген</th><th>🎬 Видео көрмеген</th><th>🎮 Тренажер аяқтамаған</th><th>🔓 Оқытушы ашқан</th></tr>
        ${secStat.map(x => `<tr><td><b>${esc(x.s.code)}</b></td><td>${x.pass}</td><td>${x.ready}</td><td>${x.noTheory}</td><td>${x.noSlides}</td><td>${x.noVideo}</td><td>${x.noTr}</td><td>${x.opened}</td></tr>`).join('')}</table></div>
      <h2>Студенттер тізімі</h2><p class="muted" style="margin-top:-6px">Студентті басып: толық статистика, аты-жөнін/тобын өзгерту, бөлімді ашу.</p>
      <div class="tbl-wrap" style="max-height:70vh"><table class="t-table"><thead><tr><th>#</th>
        ${cols.map(([k, l]) => `<th data-s="${k}">${l}${sortK === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
        <tbody>${sorted.map((u, i) => `<tr data-u="${esc(u.login)}" style="cursor:pointer"><td>${i + 1}</td>${cols.map(c => `<td>${c[3](u)}</td>`).join('')}</tr>`).join('')
          || `<tr><td colspan="${cols.length + 1}" class="muted" style="padding:30px;text-align:center">Студенттер табылмады</td></tr>`}</tbody></table></div>
      <h2>Тест нәтижелері және прокторинг</h2><p class="muted" style="margin-top:-6px">Прокторинг: тест кезінде беттен ${CFG.PROCTOR_MAX_EXITS || 2} рет шықса, тест автоматты аяқталады.</p>
      <div class="tbl-wrap" style="max-height:50vh"><table class="t-table"><tr><th>Уақыты</th><th>Аты-жөні</th><th>Тобы</th><th>Бөлім</th><th>Балл</th><th>%</th><th>🛡️ Беттен шығу</th><th>Ұзақтығы</th><th>Нәтиже</th></tr>
        ${results.slice().reverse().slice(0, 200).map(r => `<tr><td><small>${fmtDate(r.time)}</small></td><td>${esc(r.fullname)}</td><td>${esc(r.group)}</td><td>${esc(r.section)}</td>
          <td>${r.open ? '—' : r.score + '/' + r.max}</td><td>${r.open ? '—' : `<span class="score ${scoreCls(+r.percent)}">${r.percent}%</span>`}</td><td>${exitCell(r)}</td><td>${r.minutes ? r.minutes + ' мин' : '—'}</td><td>${endCell(r)}</td></tr>`).join('')
          || '<tr><td colspan="9" class="muted" style="padding:20px;text-align:center">Нәтиже жоқ</td></tr>'}</table></div>`;

    $('#sf').onchange = e => { secF = e.target.value; render(); };
    if ($('#clr')) $('#clr').onclick = () => { groupF = secF = q = ''; render(); };
    $('#og').onchange = e => { opG = e.target.value; }; $('#os').onchange = e => { opS = e.target.value; };
    const groupUnlock = open => {
      const g = $('#og').value, sc = C.sections.find(x => x.id === $('#os').value);
      if (!g || !sc) return alert('Алдымен топ пен бөлімді таңдаңыз.');
      const T = data.users.filter(u => u.group === g);
      if (!confirm(open ? `${g} тобындағы ${T.length} студенттің бәріне ${sc.code} бөлімін ашасыз ба? Алдыңғы бөлімнің тесті міндетті болмайды.`
        : `${g} тобына оқытушы ашқан ${sc.code} бөлімін қайта жабасыз ба? Алдыңғы тесттен өзі өткен студенттерде бөлім ашық қалады.`)) return;
      opG = g; opS = sc.id; $('#oOpen').disabled = $('#oLock').disabled = true; $('#oInfo').textContent = 'Орындалуда…';
      act(() => API.setUnlockGroup(key(), g, sc.id, open, T.map(u => u.login), (i, all) => { const el = $('#oInfo'); if (el) el.textContent = `${i} / ${all} студент…`; })
        .finally(() => { ['#oOpen', '#oLock'].forEach(x => { if ($(x)) $(x).disabled = false; }); if ($('#oInfo')) $('#oInfo').textContent = ''; }),
        `${g} тобы: ${sc.code} ${open ? 'ашылды' : 'жабылды'}`);
    };
    $('#oOpen').onclick = () => groupUnlock(true); $('#oLock').onclick = () => groupUnlock(false);
    $('#gf').onchange = e => { groupF = e.target.value; render(); };
    if ($('#rg')) $('#rg').onclick = () => {
      const to = prompt(`«${groupF}» тобының жаңа атауы:`, groupF);
      if (!to || to.trim().toUpperCase() === groupF) return;
      const from = groupF; groupF = to.trim().toUpperCase();
      act(() => API.renameGroup(key(), from, to.trim()), `Топ атауы өзгертілді: ${from} → ${groupF}`);
    };
    $('#qs').oninput = e => { q = e.target.value.toLowerCase(); clearTimeout(window._qt); window._qt = setTimeout(() => { render(); const i = $('#qs'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $$('th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; sortDir = sortK === k ? -sortDir : 1; sortK = k; render(); });
    $$('tr[data-u]').forEach(tr => tr.onclick = () => detail(data.users.find(u => u.login === tr.dataset.u)));
    $('#csv').onclick = () => exportCsv(sorted, sec, si);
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
      <h3>Тест әрекеттері</h3><div class="tbl-wrap"><table class="t-table"><tr><th>Уақыты</th><th>Бөлім</th><th>Балл</th><th>%</th><th>🛡️ Беттен шығу</th><th>Нәтиже</th><th>Қате сұрақтар №</th></tr>
      ${res.map(r => `<tr><td>${fmtDate(r.time)}</td><td>${esc(r.section)}</td><td>${r.open ? '—' : r.score + '/' + r.max}</td><td>${r.open ? '—' : `<span class="score ${scoreCls(+r.percent)}">${r.percent}%</span>`}</td><td>${exitCell(r)}</td><td>${endCell(r)}</td><td><small>${esc(r.wrong || '')}</small></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Әзірге тест тапсырмаған</td></tr>'}</table></div>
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

  function exportCsv(U, sec, si) {
    const head = sec ? ['№', 'Тегі', 'Аты', 'Тобы', 'Логин', 'Бөлім', 'Күйі', 'Тест %', 'Әрекет саны', 'Теория', 'Презентация', 'Видео %', 'Тренажер', 'Беттен шығу', 'Оқытушы ашқан', 'Соңғы кіру'] : ['№', 'Тегі', 'Аты', 'Тобы', 'Логин', 'Деңгей', 'Қазіргі бөлім', ...C.sections.map(s => s.code + ' тест %'), 'Орташа %', 'Әріптік баға',
      `Теория (/${totalTopics})`, `Презентация (/${totalTopics})`, `Видео (/${totalVideos})`, `Тренажер (/${totalTrainers})`, 'Прогресс %', 'Оқытушы ашқан', 'Соңғы кіру'];
    // «3/5» Excel-де күнге айналып кетпеуі үшін «3 / 5» түрінде жазылады
    const rows = sec ? U.map((u, i) => { const x = u.secs[si], f = k => `${x[k].done} / ${x[k].total} `; return [i + 1, u.surname, u.name, u.group, u.login, sec.code,
      STATES.find(y => y[0] === u.state[si])[1].replace(/^\S+ /, ''), x.test ? x.test.best : '', x.test ? x.test.attempts : 0, f('theory'), f('slides'), x.video.pct, f('trainers'), u.exits[si], u.p.unlocked[sec.id] ? 'иә' : '', fmtDate(u.lastSeen)]; })
      : U.map((u, i) => [i + 1, u.surname, u.name, u.group, u.login, u.level, u.current, ...u.tests, u.avg, u.avg === '' ? '' : letter(u.avg),
      u.read, u.slides, u.videos, u.trainers, u.progress, Object.keys(u.p.unlocked).join(' '), fmtDate(u.lastSeen)]);
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `statistika_${groupF || 'barlygy'}${sec ? '_' + sec.id : ''}_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  show();
})();
