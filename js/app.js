// =====================================================================
//  НЕГІЗГІ ҚОСЫМША: маршруттау, тіркелу, сабақтар, тесттер
// =====================================================================
(function () {
  const C = window.COURSE, CFG = window.APP_CONFIG;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const main = $('#main'), side = $('#sidebar');
  const T = API.teacher; // оқытушы көрінісі
  const LEVELS = ['Бастауыш', 'I деңгей', 'II деңгей', 'III деңгей', 'IV деңгей', 'V деңгей — курс аяқталды'];
  $('#year').textContent = new Date().getFullYear();

  const allTopics = [];
  C.sections.forEach(s => s.topics.forEach(t => allTopics.push({ t, s })));
  const findTopic = id => allTopics.find(x => x.t.id === id);
  const P = () => API.progress;

  // ---------- күй ----------
  const isPassed = sid => !!(P().tests[sid] && P().tests[sid].passed);
  const isUnlocked = sec => T || window.Rules.isUnlocked(sec, P(), C.sections);
  const topicsRead = sec => sec.topics.filter(t => P().read[t.id]).length;
  const status = sec => window.Rules.sectionStatus(sec, P());
  const canTest = sec => T || isUnlocked(sec) && (!CFG.REQUIRE_ALL_TOPICS || status(sec).ready);
  const level = () => C.sections.filter(s => isPassed(s.id)).length;
  const overall = () => {
    let got = 0, tot = 0;
    C.sections.forEach(s => { const st = status(s); got += st.items + (st.passed ? 1 : 0); tot += st.itemsTotal + 1; });
    return Math.round(got / tot * 100);
  };

  // Бөлімдегі міндетті әрекеттер тізімі (чек-лист)
  function checklist(s) {
    if (T) return '';
    const st = status(s), ic = ok => ok ? '✅' : '⬜';
    const names = ids => ids.map(id => (window.Trainers.get(id) || { title: id }).title).join(', ');
    return `<div class="card" style="margin-top:14px"><h3 style="margin-top:0">Тестке рұқсат алу шарттары</h3>
      <div class="bar ${st.ready ? 'ok' : ''}" style="margin-bottom:10px"><i style="width:${Math.round(st.items / st.itemsTotal * 100)}%"></i></div>
      <div>${ic(st.theory.done === st.theory.total)} <b>Теория оқылды:</b> ${st.theory.done}/${st.theory.total}
        ${st.theory.missing.length ? `<span class="muted"> — қалғаны: ${st.theory.missing.map(id => `<a href="#/t/${id}">${id}</a>`).join(', ')}</span>` : ''}</div>
      <div>${ic(st.slides.done === st.slides.total)} <b>Презентация соңына дейін көрілді:</b> ${st.slides.done}/${st.slides.total}
        ${st.slides.missing.length ? `<span class="muted"> — қалғаны: ${st.slides.missing.map(id => `<a href="#/t/${id}/slides">${id}</a>`).join(', ')}</span>` : ''}</div>
      ${s.video ? `<div>${ic(st.video.done)} <b>Бейнесабақ көрілді:</b> ${st.video.pct}% <span class="muted">(кемінде ${window.Rules.VIDEO_DONE}%)</span></div>` : ''}
      <div>${ic(st.trainers.done === st.trainers.total)} <b>Тренажерлар орындалды:</b> ${st.trainers.done}/${st.trainers.total}
        ${st.trainers.missing.length ? `<span class="muted"> — қалғаны: ${esc(names(st.trainers.missing))}</span>` : ''}</div>
      ${P().unlocked[s.id] ? '<div class="info" style="margin:10px 0 0">🔓 Бұл бөлімді оқытушы ашты.</div>' : ''}</div>`;
  }

  // Бейненің нақты көрілген бөлігін есептеу (алға айналдырып жіберу есептелмейді)
  function trackVideo(v, sid) {
    if (T) return;
    let last = 0; const seen = new Set();
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime;
      if (t > last && t - last < 2.5) for (let s = Math.floor(last); s <= Math.floor(t); s++) seen.add(s);
      last = t;
      if (!v.duration) return;
      const pct = Math.min(100, Math.round(seen.size / Math.ceil(v.duration) * 100));
      const p = P();
      if (pct > (p.video[sid] || 0)) {
        const before = (p.video[sid] || 0) >= window.Rules.VIDEO_DONE;
        p.video[sid] = pct; API.syncProgress();
        if (!before && pct >= window.Rules.VIDEO_DONE) { renderSidebar(...currentRoute()); const n = $('#vidNote'); if (n) n.innerHTML = '✅ Бейнесабақ көрілді'; }
        else { const n = $('#vidNote'); if (n) n.textContent = `Көрілгені: ${pct}% (кемінде ${window.Rules.VIDEO_DONE}% көру керек)`; }
      }
    });
    v.addEventListener('seeking', () => { last = v.currentTime; });
  }
  const videoBlock = s => `<div class="video-wrap"><video controls preload="metadata" src="${s.video}" id="secVideo"></video></div>
    <p class="muted" style="font-size:14px;margin-top:6px"><span id="vidNote">${T ? 'Анимациялық бейнесабақ' : (P().video[s.id] || 0) >= window.Rules.VIDEO_DONE ? '✅ Бейнесабақ көрілді' : `Көрілгені: ${P().video[s.id] || 0}% (кемінде ${window.Rules.VIDEO_DONE}% көру керек)`}</span> · ${esc(s.videoTitle || '')}</p>`;
  const currentRoute = () => location.hash.replace(/^#\/?/, '').split('/');

  // ---------- маршрутизатор ----------
  function route() {
    let [page, arg, sub] = location.hash.replace(/^#\/?/, '').split('/');
    // Прокторинг: тест жүріп жатқанда басқа бетке өту — беттен шығу болып саналады
    const act = window.Proctor.active();
    if (act) {
      if (page === 'test' && arg === act.sec) return;
      history.replaceState(null, '', '#/test/' + act.sec);
      return window.Proctor.navAway();
    }
    const sv = API.user && window.Proctor.saved(API.user.login);
    if (sv) { page = 'test'; arg = sv.sec; history.replaceState(null, '', '#/test/' + arg); }
    window.scrollTo(0, 0);
    $('#topnav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
    const r = ['s', 't', 'test', 'course'].includes(page) ? 'course' : page || 'home';
    $$('#topnav a').forEach(a => { const on = a.dataset.r === r; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (!API.user) {
      renderUserbox(); renderSidebar();
      if (!page) return renderGuestHome();
      if (page === 'course') return renderCourse();
      return renderAuth(page === 'register' ? 'reg' : 'login');
    }
    if (T && !['s', 't', 'test', 'trainers', 'glossary', 'resources'].includes(page)) return location.replace('teacher.html#course');
    renderUserbox(); renderSidebar(page, arg);
    if (page === 's') return renderSection(arg);
    if (page === 't') return renderTopic(arg, sub);
    if (page === 'test') return renderTest(arg);
    if (page === 'trainers') return renderTrainers();
    if (page === 'glossary') return renderGlossary();
    if (page === 'resources') return renderResources();
    if (page === 'profile') return renderProfile();
    if (page === 'course') return renderCourse();
    renderHome();
  }
  window.addEventListener('hashchange', route);
  $('#menuBtn').onclick = () => $('#menuBtn').setAttribute('aria-expanded', $('#topnav').classList.toggle('open'));
  $('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').hidden = true; };
  function toast(msg) {
    const d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#16a34a;color:#fff;padding:10px 18px;border-radius:12px;z-index:300;box-shadow:0 6px 20px rgba(0,0,0,.2);font-weight:600';
    document.body.appendChild(d); setTimeout(() => d.style.display = 'none', 2600);
  }
  const zoom = src => { $('#modalBox').innerHTML = `<img src="${src}">`; $('#modal').hidden = false; };

  // ---------- жоғарғы панель ----------
  function renderUserbox() {
    const u = API.user, box = $('#userbox');
    if (!u) { box.innerHTML = '<a class="btn light sm" href="#/register">Тіркелу</a><a class="btn sm" href="#/login">Кіру</a>'; return; }
    if (T) { box.innerHTML = '<a class="btn light sm" href="teacher.html#course">← Кабинетке оралу</a>'; return; }
    box.innerHTML = `<span class="level-pill" title="Өткен бөлімдер саны">Деңгей ${level()}/5</span>
      <a href="#/profile" class="row" style="gap:8px;color:inherit"><span class="avatar">${esc((u.name || '?')[0])}</span>
      <span class="uname"><b>${esc(u.surname)} ${esc(u.name)}</b><br><small class="muted">${esc(u.group)}</small></span></a>
      <button class="btn light sm" id="logout">Шығу</button>`;
    $('#logout').onclick = () => { API.logout(); location.hash = '#/'; route(); };
  }

  // Оң жақтағы панель: ағымдағы бөлімнің тақырыптары, төменде курстың барлық бөлімі
  function renderSidebar(page, arg) {
    const curTopic = page === 't' ? findTopic(arg) : null;
    const s = API.user && (page === 's' || page === 'test' ? C.sections.find(x => x.id === arg) : curTopic && curTopic.s);
    $('.layout').classList.toggle('with-side', !!s);
    side.hidden = !s;
    if (!s) { side.innerHTML = ''; return; }
    const st = status(s), un = isUnlocked(s), t = P().tests[s.id];
    const item = (href, num, title, sub, cls, on) => `<a class="side-item ${on ? 'active' : ''} ${un ? '' : 'locked'}" href="${un ? href : '#/s/' + s.id}"${on ? ' aria-current="page"' : ''}>
      <span class="num">${num}</span><span>${esc(title)}${T ? '' : `<span class="sub ${cls}">${un ? sub : '🔒 Жабық'}</span>`}</span></a>`;
    side.innerHTML = `<div class="side-head"><h3>${esc(s.code)}. ${esc(s.title)}</h3>
        <div class="muted">${s.topics.length} тақырып${T ? '' : ` · ${Math.round(st.items / st.itemsTotal * 100)}% орындалды`}</div>
        ${T ? '' : `<div class="bar ${st.passed ? 'ok' : ''}"><i style="width:${Math.round(st.items / st.itemsTotal * 100)}%"></i></div>`}</div>
      <div class="side-list">
        ${item('#/s/' + s.id, '▶', 'Бөлім беті және бейнесабақ', st.video.done ? 'Бейне көрілді ✓' : `Бейне: ${st.video.pct}%, ${window.Rules.VIDEO_DONE}% керек`, st.video.done ? 'ok' : '', page === 's')}
        ${s.topics.map(x => item('#/t/' + x.id, x.id, x.title, P().read[x.id] ? 'Оқылды ✓' + (P().slides[x.id] ? ' · Презентация ✓' : '') : 'Оқылмаған', P().read[x.id] ? 'ok' : '', curTopic && curTopic.t.id === x.id)).join('')}
        ${item('#/test/' + s.id, '📝', 'Бөлім тесті', t ? (t.passed ? 'Өтті' : 'Үздік нәтиже') + ' · ' + t.best + '%' : st.ready ? 'Тест ашық' : 'Барлық шарт орындалғаннан кейін', t && t.passed ? 'ok' : t || st.ready ? 'acc' : '', page === 'test')}
      </div>
      <div class="side-sections"><div class="lbl">Курстың барлық бөлімдері</div>
        ${C.sections.map(x => `<a class="sec-btn ${x === s ? 'cur' : ''}" href="#/s/${x.id}"><span>${esc(x.code)}. ${esc(x.title)}</span><span class="n">${isPassed(x.id) ? '✅' : isUnlocked(x) ? x.topics.length + ' тақ.' : '🔒'}</span></a>`).join('')}</div>`;
  }

  // ---------- тіркелу / кіру ----------
  function renderAuth(mode) {
    mode = mode || 'login';
    const entry = ['', 'login', 'register'].includes(currentRoute()[0]);
    main.innerHTML = `<div class="auth-wrap card">
        ${entry ? '' : '<div class="info">Сабақты көру үшін жүйеге кіріңіз немесе тіркеліңіз.</div>'}
        <div class="switch-tabs"><button data-m="login" class="${mode === 'login' ? 'on' : ''}">Кіру</button><button data-m="reg" class="${mode === 'reg' ? 'on' : ''}">Тіркелу</button></div>
        <div id="authErr"></div>
        ${API.mode === 'local' ? `<div class="info">Демо режим: деректер тек осы браузерде сақталады. Google Таблицаны қосу үшін <code>js/config.js</code> файлын баптаңыз.</div>` : ''}
        <form id="authForm" autocomplete="on">
          ${mode === 'reg' ? `
          <div class="field"><label>Тегі</label><input name="surname" required maxlength="40" placeholder="Мысалы: Сәрсенов"></div>
          <div class="field"><label>Аты</label><input name="name" required maxlength="40" placeholder="Мысалы: Арман"></div>
          <div class="field"><label>Тобы</label><input name="group" required maxlength="20" placeholder="Мысалы: А-9-26"><small>Тобыңыздың атауын өзіңіз жазыңыз</small></div>` : ''}
          <div class="field"><label>Логин</label><input name="login" required maxlength="30" autocomplete="username" placeholder="латынша, мысалы: arman01"></div>
          <div class="field"><label>Құпия сөз</label><input name="password" type="password" required minlength="4" autocomplete="${mode === 'reg' ? 'new-password' : 'current-password'}" placeholder="кемінде 4 таңба"></div>
          <button class="btn" style="width:100%;justify-content:center" type="submit">${mode === 'reg' ? 'Тіркелу' : 'Кіру'}</button>
        </form></div>`;
    $$('.switch-tabs button').forEach(b => b.onclick = () => renderAuth(b.dataset.m));
    $('#authForm').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Күте тұрыңыз…';
      try {
        if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(f.login.trim())) throw new Error('Логин 3–30 латын әрпі, сан немесе _ . - таңбаларынан тұруы керек.');
        if (mode === 'reg') await API.register(f); else await API.login(f);
        if (entry) location.hash = '#/';
        route();
      } catch (err) {
        $('#authErr').innerHTML = `<div class="err">${esc(err.message)}</div>`;
        btn.disabled = false; btn.textContent = mode === 'reg' ? 'Тіркелу' : 'Кіру';
      }
    };
  }
  function decoSvg() {
    return `<svg class="deco" viewBox="0 0 200 200"><g fill="none" stroke="#fff" stroke-width="3"><path d="M40 150 L100 40 L160 150 Z"/><circle cx="100" cy="115" r="30"/><rect x="60" y="60" width="80" height="80" transform="rotate(20 100 100)"/></g></svg>`;
  }

  // ---------- басты бет ----------
  function renderHome() {
    const lv = level();
    const next = C.sections.find(s => isUnlocked(s) && !isPassed(s.id));
    const nextTopic = next && next.topics.find(t => !P().read[t.id]);
    main.innerHTML = `<div class="hero"><h1>Сәлем, ${esc(API.user.name)}!</h1>
      <p>Сіздің деңгейіңіз: <b>${LEVELS[lv]}</b>. ${lv === 5 ? 'Құттықтаймыз, курсты толық аяқтадыңыз! 🎉' : 'Тақырыптарды оқып, бейнесабақтарды көріп, тренажерлардан өтіп, бөлім тестін тапсырыңыз — келесі бөлім ашылады.'}</p>
      ${next ? `<a class="btn" href="${nextTopic ? '#/t/' + nextTopic.id : '#/test/' + next.id}">${nextTopic ? '▶ Жалғастыру: ' + nextTopic.id + '. ' + esc(nextTopic.title.slice(0, 50)) + (nextTopic.title.length > 50 ? '…' : '') : '📝 ' + next.code + ' тестін тапсыру'}</a>` : ''}
      <div class="stats-row"><div><b>${overall()}%</b>прогресс</div><div><b>${Object.keys(P().read).length}/${allTopics.length}</b>оқылған тақырып</div><div><b>${lv}/5</b>өткен бөлім</div><div><b>${Object.values(P().trainers).reduce((a, b) => a + b, 0)}</b>тренажер орындалды</div></div>
      ${decoSvg()}</div>
      <h2>Курс бағдарламасы</h2>${courseCards()}`;
  }

  // Кірмеген адамға да барлық бөлім мен тақырып көрінеді
  function renderGuestHome() {
    main.innerHTML = `<div class="hero"><h1>«Графика және жобалау»</h1>
      <p>Анимациялық бейнесабақтар, дәрістер, презентациялар, 3D тренажерлар және бөлім тесттері. Әр бөлім алдыңғы бөлімнің тестін тапсырғаннан кейін ашылады.</p>
      <div class="row"><a class="btn" href="#/register">Тіркеліп, оқуды бастау</a><a class="btn outline" href="#/login">Аккаунтым бар</a></div>
      <div class="stats-row"><div><b>${C.sections.length}</b>бөлім</div><div><b>${allTopics.length}</b>тақырып</div><div><b>${window.TRAINERS.length}</b>тренажер</div><div><b>${C.sections.length * 15}</b>тест сұрағы</div></div>
      ${decoSvg()}</div>
      <h2>Курс бағдарламасы</h2>${courseCards()}`;
  }

  const ICONS = { on1: '🎨', on2: '✏️', on3: '🧊', on4: '📐', on5: '🏠' };
  function courseCards() {
    const p = P();
    return `<div class="course">${C.sections.map(s => {
      const un = isUnlocked(s), t = p.tests[s.id], st = status(s);
      const badge = t && t.passed ? `<span class="tag ok">✓ Тест: ${t.best}%</span>` : un ? `<span class="tag brand">Ашық${API.user ? ' · ' + Math.round(st.items / st.itemsTotal * 100) + '%' : ''}</span>` : '<span class="tag">🔒 Жабық</span>';
      return `<section class="card csec ${un ? '' : 'locked'}"><a class="csec-h" href="#/s/${s.id}"><span class="ic">${ICONS[s.id]}</span>
          <span class="tt"><small>Бөлім ${s.num} · ${esc(s.code)}</small><b>${esc(s.title)}</b></span>${badge}</a>
        <div class="tcards">${s.topics.map(x => {
          const trs = window.Trainers.forTopic(x.id);
          const steps = [['Теория', p.read[x.id]], ['Презентация', p.slides[x.id]]].concat(trs.length ? [['Тренажер', trs.every(r => p.trainers[r.id])]] : []);
          return `<a class="tcard" href="${un ? '#/t/' + x.id : '#/s/' + s.id}"><img src="assets/topics/${x.id}.jpg" alt="" width="560" height="280" loading="lazy">
            <span class="tn">${x.id}</span><span class="tname">${esc(x.title)}</span>
            ${API.user ? `<span class="tsteps">${steps.map(([n, ok]) => `<i class="${ok ? 'on' : ''}" title="${n}${ok ? ' ✓' : ''}"></i>`).join('')}</span>` : ''}</a>`;
        }).join('')}</div></section>`;
    }).join('')}</div>`;
  }

  // ---------- курс: барлық бөлім мен тақырып ----------
  function renderCourse() {
    main.innerHTML = `<h1>Курс</h1><p class="muted">${C.sections.length} бөлім, ${allTopics.length} тақырып. Келесі бөлім алдыңғы бөлімнің тестін тапсырғаннан кейін ашылады.</p>
      ${C.sections.map(s => {
        const un = isUnlocked(s), t = P().tests[s.id];
        const row = (href, num, txt, end) => un ? `<a class="crow" href="${href}"><span class="code">${num}</span><span class="ctitle">${txt}</span>${end}</a>` : `<div class="crow"><span class="code">${num}</span><span class="ctitle">${txt}</span></div>`;
        return `<section class="card cmod ${un ? '' : 'locked'}"><div class="chead"><h2>${esc(s.code)}. ${esc(s.title)}</h2><span class="tag ${t && t.passed ? 'ok' : un ? 'brand' : ''}">${t && t.passed ? 'Тест: ' + t.best + '%' : un ? 'Ашық' : '🔒 Жабық'}</span></div>
          ${row('#/s/' + s.id, '▶', 'Бөлім беті және бейнесабақ', '')}
          ${s.topics.map(x => row('#/t/' + x.id, x.id, esc(x.title), P().read[x.id] ? '<span class="tag ok">✓ Оқылды</span>' : '')).join('')}
          ${row('#/test/' + s.id, '📝', 'Бөлім тесті', '')}</section>`;
      }).join('')}`;
  }

  function lockedMsg(sec) {
    const prev = C.sections[sec.num - 2];
    main.innerHTML = `<div class="card result-card"><div style="font-size:60px">🔒</div><h2>${esc(sec.code)} әзірге жабық</h2>
      <p>Бұл бөлім ашылуы үшін алдымен <b>${esc(prev.code)}</b> бөлімінің барлық шартын орындап (теория, презентация, бейнесабақ, тренажерлар), тестін кемінде ${CFG.PASS_PERCENT}% нәтижемен тапсырыңыз. Қажет болса, бөлімді оқытушы аша алады.</p>
      <a class="btn" href="#/s/${prev.id}">${esc(prev.code)} бөліміне өту</a></div>`;
  }

  // ---------- бөлім беті ----------
  function renderSection(id) {
    const s = C.sections.find(x => x.id === id); if (!s) return renderHome();
    if (!isUnlocked(s)) return lockedMsg(s);
    const t = P().tests[s.id], rd = topicsRead(s);
    main.innerHTML = `<div class="crumbs"><a href="#/course">Курс</a> / ${esc(s.code)}</div>
      <h1>${esc(s.code)}. ${esc(s.title)}</h1>
      <div class="meta"><span class="tag brand">Оқыту нәтижесі</span><span class="tag">${s.topics.length} тақырып</span>${T ? '' : `<span class="tag">${rd}/${s.topics.length} оқылды</span>`}
      ${t ? `<span class="tag ${t.passed ? 'ok' : 'bad'}">Тест: ең жақсы нәтиже ${t.best}%</span>` : ''}</div>
      ${s.video ? `<h2>🎬 Анимациялық бейнесабақ</h2>${videoBlock(s)}` : ''}
      <h2>📚 Тақырыптар</h2>
      <p class="muted" style="margin-top:-4px">Әр тақырыпта: теорияны соңына дейін оқу, презентацияны соңғы слайдқа дейін көру. Бөлімде: бейнесабақ пен барлық тренажер.</p>
      <div class="grid">${s.topics.map(tp => `<a class="card row" href="#/t/${tp.id}" style="color:inherit;text-decoration:none;padding:16px 20px;flex-wrap:nowrap">
        <span class="num" style="flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-weight:700;background:${P().read[tp.id] ? 'var(--ok)' : 'var(--brand-soft)'};color:${P().read[tp.id] ? '#fff' : 'var(--brand)'}">${P().read[tp.id] ? '✓' : tp.id}</span>
        <span style="flex:1"><b>Тақырып ${tp.id}. ${esc(tp.title)}</b><br><span class="muted" style="font-size:14px">${esc(tp.type)} ${tp.practicum ? '· ' + esc(tp.practicum.name) : ''}</span></span></a>`).join('')}</div>
      <h2>🎮 Бөлім тренажерлары</h2>
      <div class="grid g3">${window.Trainers.forSection(s.id).map(tr => trainerCard(tr)).join('')}</div>
      <h2>📝 Бөлім тесті</h2>
      <div class="card"><p style="margin-top:0">15 сұрақ: 6 сұрақ А деңгейі (1 балл), 6 сұрақ В деңгейі (2 балл), 3 сұрақ С деңгейі (3 балл) — барлығы 27 балл. Келесі бөлімді ашу үшін кемінде <b>${CFG.PASS_PERCENT}%</b> жинау керек.</p>
      ${canTest(s) ? `<a class="btn" href="#/test/${s.id}">${T ? 'Сұрақтар мен жауаптарды көру' : 'Тестті бастау'}</a>` : `<button class="btn" disabled>Тестті бастау</button><p class="muted" style="font-size:14px">Тест ашылуы үшін төмендегі барлық шартты орындаңыз.</p>`}</div>
      ${checklist(s)}
      ${extraLinks(s)}`;
    bindTrainerCards();
    if ($('#secVideo')) trackVideo($('#secVideo'), s.id);
  }

  function trainerCard(tr) {
    const n = P().trainers[tr.id] || 0;
    return `<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px"><div class="row" style="flex-wrap:nowrap"><span class="ico" style="width:40px;height:40px;border-radius:11px;background:var(--brand-soft);display:grid;place-items:center;font-size:20px;flex:none">${tr.icon}</span><b style="line-height:1.3">${esc(tr.title)}</b></div>
      <span class="muted" style="font-size:13.5px">${esc(tr.desc.slice(0, 120))}${tr.desc.length > 120 ? '…' : ''}</span>
      <div class="row" style="margin-top:auto;justify-content:space-between"><button class="btn ghost sm" data-tr="${tr.id}">Ашу</button>${n ? '<span class="tag ok">✓ орындалды</span>' : ''}</div></div>`;
  }
  function bindTrainerCards() {
    $$('[data-tr]').forEach(b => b.onclick = () => openTrainer(b.dataset.tr));
  }
  function openTrainer(id) {
    const tr = window.Trainers.get(id);
    $('#modalBox').innerHTML = `<div style="padding:16px 18px;width:min(960px,92vw)"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3 style="margin:0">${tr.icon} ${esc(tr.title)}</h3><button class="icon-btn" id="mClose">✕</button></div>
      <p class="muted" style="margin:6px 0 10px">${esc(tr.desc)}</p><div id="trArea"></div></div>`;
    $('#modal').hidden = false;
    $('#mClose').onclick = () => { $('#modal').hidden = true; $('#modalBox').innerHTML = ''; route(); };
    tr.render($('#trArea'), () => trainerDone(id));
  }
  function trainerDone(id) {
    if (T) return;
    const p = P(); const first = !p.trainers[id]; p.trainers[id] = (p.trainers[id] || 0) + 1; API.syncProgress();
    if (first && id !== 'glossary') toast('✅ Тренажер орындалды: ' + ((window.Trainers.get(id) || {}).title || ''));
  }

  function extraLinks(s) {
    const L = {
      on1: [['Inkscape: ресми сабақтар', 'https://inkscape.org/learn/'], ['GIMP оқу құралдары', 'https://www.gimp.org/tutorials/'], ['Photopea — браузердегі редактор', 'https://www.photopea.com/'], ['Adobe Color — түс шеңбері', 'https://color.adobe.com/'], ['Canva Design School', 'https://www.canva.com/designschool/']],
      on2: [['Figma Learn', 'https://help.figma.com/'], ['Inkscape: ресми сабақтар', 'https://inkscape.org/learn/'], ['LibreCAD құжаттамасы', 'https://docs.librecad.org/'], ['Bezier ойыны — The Bézier Game', 'https://bezier.method.ac/'], ['FreeCAD: Getting started', 'https://wiki.freecad.org/Getting_started']],
      on3: [['Tinkercad Learn', 'https://www.tinkercad.com/learn'], ['Blender Manual', 'https://docs.blender.org/manual/en/latest/'], ['Blender Studio — тегін курстар', 'https://studio.blender.org/training/'], ['Poly Haven (CC0 текстуралар)', 'https://polyhaven.com/'], ['ambientCG (PBR)', 'https://ambientcg.com/']],
      on4: [['FreeCAD: TechDraw', 'https://wiki.freecad.org/TechDraw_Workbench'], ['Sweet Home 3D', 'https://www.sweethome3d.com/'], ['Datawrapper', 'https://www.datawrapper.de/'], ['draw.io (diagrams.net)', 'https://www.drawio.com/'], ['Adilet — нормативтік құжаттар', 'https://adilet.zan.kz/']],
      on5: [['Stanford d.school ресурстары', 'https://dschool.stanford.edu/resources'], ['Design Council: Double Diamond', 'https://www.designcouncil.org.uk/our-resources/the-double-diamond/'], ['Planner 5D', 'https://planner5d.com/'], ['Adobe Firefly', 'https://firefly.adobe.com/'], ['Spline — браузердегі 3D', 'https://spline.design/']]
    }[s.id] || [];
    return `<h2>🔗 Қосымша материалдар (интернет)</h2><div class="card"><ul style="margin:0;padding-left:20px">${L.map(l => `<li><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])}</a></li>`).join('')}</ul></div>`;
  }

  // ---------- тақырып беті ----------
  function renderBlocks(blocks) {
    return blocks.map(b => {
      if (b.t === 'h') return `<h3>${esc(b.text)}</h3>`;
      if (b.t === 'p') return `<p>${esc(b.text)}</p>`;
      if (b.t === 'ul') return `<ul>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
      if (b.t === 'img') return `<figure><img src="${b.src}" alt="${esc(b.caption)}" data-zoom loading="lazy"><figcaption>${esc(b.caption)}</figcaption></figure>`;
      if (b.t === 'table') return `<div class="tbl-wrap"><table class="tbl">${b.rows.map((r, i) => `<tr>${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</table></div>`;
      if (b.t === 'note') return `<div class="box note"><b class="t">⚠️ ${esc(b.title)}</b>${b.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
      if (b.t === 'task') return `<div class="box task"><b class="t">🧮 Есеп</b>${b.lines.map(l => `<p>${esc(l.replace(/^Есеп\.\s*/, ''))}</p>`).join('')}</div>`;
      return `<div class="box example"><b class="t">✅ Мысал</b>${b.lines.map(l => `<p>${esc(l.replace(/^Мысал\.\s*/, ''))}</p>`).join('')}</div>`;
    }).join('');
  }

  function renderTopic(id, tab) {
    const x = findTopic(id); if (!x) return renderHome();
    const { t, s } = x;
    if (!isUnlocked(s)) return lockedMsg(s);
    tab = tab || 'theory';
    const idx = allTopics.indexOf(x), prev = allTopics[idx - 1], next = allTopics[idx + 1];
    const trs = window.Trainers.forTopic(t.id);
    const read = !!P().read[t.id];
    main.innerHTML = `<div class="crumbs"><a href="#/course">Курс</a> / <a href="#/s/${s.id}">${esc(s.code)}</a> / Тақырып ${t.id}</div>
      <h1>${esc(t.title)}</h1>
      <div class="meta"><span class="tag brand">Тақырып ${t.id}</span><span class="tag">${esc(t.type)}</span>${read ? '<span class="tag ok">✓ Оқылды</span>' : ''}</div>
      <div class="tabs">${[['theory', (read ? '✅' : '📖') + ' Теория'], ['slides', (P().slides[t.id] ? '✅' : '🖥️') + ' Презентация'], ['video', ((P().video[s.id] || 0) >= window.Rules.VIDEO_DONE ? '✅' : '🎬') + ' Бейнесабақ'], ['trainer', (trs.length && trs.every(x => P().trainers[x.id]) ? '✅' : '🎮') + ' Тренажер (' + trs.length + ')'], ['practice', '🛠️ Практикум'], ['check', '❓ Өзін-өзі тексеру']]
        .map(b => `<button data-tab="${b[0]}" class="${tab === b[0] ? 'on' : ''}">${b[1]}</button>`).join('')}</div>
      <div id="tabBody"></div>
      <div class="card row" style="justify-content:space-between;margin-top:30px">
        ${prev ? `<a class="btn light" href="#/t/${prev.t.id}">← ${prev.t.id}</a>` : '<span></span>'}
        ${T ? '' : `<button class="btn ${read ? 'ok' : ''}" id="markRead" ${read || tab === 'theory' ? '' : 'disabled title="Алдымен «Теория» бетін соңына дейін оқыңыз"'}>${read ? '✓ Теория оқылды' : 'Теорияны оқыдым ✓'}</button>`}
        ${next && (next.s === s || isUnlocked(next.s)) ? `<a class="btn light" href="#/t/${next.t.id}">${next.t.id} →</a>` : `<a class="btn light" href="#/test/${s.id}">Бөлім тесті →</a>`}
      </div>`;
    $$('.tabs button').forEach(b => b.onclick = () => renderTopic(id, b.dataset.tab));
    if (!T) $('#markRead').onclick = () => {
      const p = P(); p.read[t.id] = new Date().toISOString(); API.syncProgress();
      renderSidebar('t', t.id); renderUserbox();
      $('#markRead').className = 'btn ok'; $('#markRead').textContent = '✓ Теория оқылды';
      if (canTest(s) && !isPassed(s.id)) {
        $('#markRead').insertAdjacentHTML('afterend', `<a class="btn" href="#/test/${s.id}">Барлық шарт орындалды — тестке өту</a>`);
      } else if (!P().slides[t.id]) {
        $('#markRead').insertAdjacentHTML('afterend', `<a class="btn ghost" href="#/t/${t.id}/slides">Енді презентацияны көріңіз →</a>`);
      }
    };
    const body = $('#tabBody');
    if (tab === 'theory') {
      body.innerHTML = `<div class="card" style="margin-bottom:18px"><b>Бағалау критерийі:</b> ${esc(t.criterion)}<h3 style="margin-top:14px">Жоспар</h3><ol class="plan">${t.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ol></div>
        <article class="lecture">${renderBlocks(t.blocks)}</article><div id="endMark" style="height:1px"></div>
        ${read || T ? '' : '<p class="muted" id="readHint" style="text-align:center">Теорияны соңына дейін оқығанда «Теорияны оқыдым» батырмасы белсенді болады.</p>'}`;
      $$('[data-zoom]').forEach(i => i.onclick = () => zoom(i.src));
      if (!read && !T) {
        $('#markRead').disabled = true;
        const io = new IntersectionObserver(es => {
          if (es.some(e => e.isIntersecting)) { const b = $('#markRead'); if (b) b.disabled = false; const h = $('#readHint'); if (h) h.style.display = 'none'; io.disconnect(); }
        });
        io.observe($('#endMark'));
      }
    } else if (tab === 'slides') {
      const n = window.Slides.build(t, s).length;
      body.innerHTML = `<div class="card result-card"><div style="font-size:54px">🖥️</div><h2 style="margin-top:6px">Тақырып презентациясы</h2>
        <p class="muted">${n} слайд · 16:9 · пернетақта: ← → , толық экран режимі</p><button class="btn" id="openSl">Презентацияны ашу</button></div>`;
      if (!T) body.querySelector('.result-card').insertAdjacentHTML('beforeend', `<p style="margin-top:12px">${P().slides[t.id] ? '<span class="tag ok">✓ Презентация көрілді</span>' : '<span class="muted" style="font-size:14px">Соңғы слайдқа дейін көргенде «көрілді» болып белгіленеді.</span>'}</p>`);
      $('#openSl').onclick = () => window.Slides.show(t, s, () => renderTopic(id, 'slides'), () => {
        if (T) return;
        const p = P(); if (!p.slides[t.id]) { p.slides[t.id] = new Date().toISOString(); API.syncProgress(); renderSidebar('t', t.id); }
      });
    } else if (tab === 'video') {
      body.innerHTML = s.video ? `<p class="muted" style="margin-top:0">${esc(s.code)} бөлімінің анимациялық бейнесабағы (бөлімдегі барлық тақырыпқа ортақ).</p>${videoBlock(s)}` : '<p>Бейне жоқ</p>';
      if ($('#secVideo')) trackVideo($('#secVideo'), s.id);
    } else if (tab === 'trainer') {
      body.innerHTML = trs.length ? trs.map(tr => `<div class="card trainer"><h3><span class="ico">${tr.icon}</span>${esc(tr.title)}</h3><p class="muted" style="margin:0">${esc(tr.desc)}</p><div class="tr-area" data-area="${tr.id}"></div></div>`).join('')
        : '<p>Бұл тақырыпқа арналған тренажер бөлім бетінде.</p>';
      trs.forEach(tr => {
        const area = $(`[data-area="${tr.id}"]`);
        if (P().trainers[tr.id]) area.insertAdjacentHTML('beforebegin', '<span class="tag ok" style="margin-top:8px">✓ орындалды</span>');
        tr.render(area, () => trainerDone(tr.id));
      });
    } else if (tab === 'practice') {
      const pr = t.practicum;
      body.innerHTML = pr ? `<div class="card"><h3 style="margin-top:0">${esc(pr.name)}</h3>
        <p><b>Жұмыстың мақсаты:</b> ${esc(pr.goal)}</p><p><b>Құрал-жабдықтар:</b> ${esc(pr.tools)}</p></div>
        ${pr.levels.map(l => `<div class="card" style="margin-top:14px;border-left:5px solid ${l.level.startsWith('А') ? '#0ea5e9' : l.level.startsWith('В') ? '#f59e0b' : '#db2777'}"><h3 style="margin-top:0">${esc(l.level)} ${l.level.startsWith('А') ? '(базалық, міндетті)' : l.level.startsWith('В') ? '(орта)' : '(жоғары)'}</h3>${l.tasks.map(x => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}
        <div class="card" style="margin-top:14px"><b>Бақылау сұрақтары:</b> ${esc(pr.control)}<h3>Жұмысты орындауға нұсқаулар</h3><ol>${pr.guide.map(g => `<li>${esc(g)}</li>`).join('')}</ol></div>` : '<p>Практикум жоқ</p>';
    } else if (tab === 'check') {
      body.innerHTML = `<div class="card"><p class="muted" style="margin-top:0">Сұрақтарға ауызша немесе жазбаша жауап беріп, өзіңізді тексеріңіз. Жауабыңызды теориялық материалмен салыстырыңыз.</p>
        <ol>${t.questions.map((q, i) => `<li style="margin:10px 0"><b>${esc(q)}</b><br><textarea data-q="${i}" rows="2" style="width:100%;margin-top:6px;padding:8px;border:1.5px solid var(--line);border-radius:9px" placeholder="Жауабыңыз (тек өзіңізге көрінеді)"></textarea></li>`).join('')}</ol></div>`;
      const key = 'gr_ans_' + API.user.login + '_' + t.id;
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      if (!T) $$('textarea[data-q]').forEach(ta => { ta.value = saved[ta.dataset.q] || ''; ta.oninput = () => { saved[ta.dataset.q] = ta.value; localStorage.setItem(key, JSON.stringify(saved)); }; });
    }
  }

  // ---------- тест ----------
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const PTS = { A: 1, B: 2, C: 3 };
  const proctorRec = (sid, t) => (P().proctor[sid] || []).find(x => x.t === t);

  // Сынақ терезесі: браузердің confirm() терезесі фокусты алып, «беттен шығу» болып саналмауы үшін
  function ask(html, yes, no) {
    $('#modalBox').innerHTML = `<div style="padding:22px 24px;max-width:480px">${html}<div class="row" style="justify-content:flex-end;margin-top:18px">
      ${no ? `<button class="btn light" id="askNo">${no}</button>` : ''}<button class="btn" id="askYes">${yes}</button></div></div>`;
    $('#modal').hidden = false; $('#askYes').focus();
    return new Promise(res => {
      const done = v => { $('#modal').hidden = true; res(v); };
      $('#askYes').onclick = () => done(true);
      if (no) $('#askNo').onclick = () => done(false);
    });
  }

  // Оқытушыға: тест сұрақтары дұрыс жауаптарымен
  function testKey(s) {
    main.innerHTML = `<div class="crumbs"><a href="#/course">Курс</a> / <a href="#/s/${s.id}">${esc(s.code)}</a> / Тест</div>
      <h1>${esc(s.code)} бойынша бөлім тесті</h1>
      <p class="muted">${s.test.length} сұрақ, өту шегі ${CFG.PASS_PERCENT}%. Дұрыс жауаптар жасылмен белгіленген. Студентте жауаптардың орны әр жолы ауысады.</p>
      ${s.test.map((q, n) => `<div class="card q"><div class="qh"><span class="qn">${n + 1}</span><span>${esc(q.q)} <span class="lvl ${q.level}">${q.level}</span></span></div>
        ${q.options.map((o, k) => `<div class="opt ${k === q.answer ? 'right' : ''}" style="cursor:default"><b>${'ABCD'[k]})</b> ${esc(o)}${k === q.answer ? ' ✓' : ''}</div>`).join('')}</div>`).join('')}`;
  }

  function renderTest(id) {
    const s = C.sections.find(x => x.id === id); if (!s) { window.Proctor.clear(); return renderHome(); }
    if (T) return testKey(s);
    const saved = window.Proctor.saved(API.user.login);
    if (saved && saved.sec === id) return runTest(s, saved);
    if (!isUnlocked(s)) return lockedMsg(s);
    const prevRes = P().tests[s.id];
    if (!canTest(s)) {
      main.innerHTML = `<div class="card result-card"><div style="font-size:56px">📚</div><h2>Тест әзірге жабық</h2>
        <p>Тест ашылуы үшін ${esc(s.code)} бөлімінің барлық шартын орындаңыз.</p>${checklist(s)}
        <a class="btn" href="#/s/${s.id}">Бөлімге өту</a></div>`;
      return;
    }
    const M = window.Proctor.MAX, last = (P().proctor[s.id] || []).slice(-1)[0];
    main.innerHTML = `<div class="crumbs"><a href="#/course">Курс</a> / <a href="#/s/${s.id}">${esc(s.code)}</a> / Тест</div>
      <h1>${esc(s.code)} бойынша бөлім тесті</h1>
      ${prevRes ? `<div class="meta"><span class="tag ${prevRes.passed ? 'ok' : 'bad'}">Ең жақсы: ${prevRes.best}% (${prevRes.attempts} әрекет)</span></div>` : ''}
      ${last && last.end === 'stop' ? `<div class="err">Соңғы әрекетіңіз беттен ${last.x} рет шыққандықтан автоматты аяқталды.</div>` : ''}
      <div class="card" style="max-width:760px"><h3 style="margin-top:0">🛡️ Тест прокторингпен өтеді</h3>
        <ul style="padding-left:20px;line-height:1.7">
          <li>Тест кезінде басқа қойындыға, терезеге немесе бағдарламаға өтпеңіз, бетті жаңартпаңыз.</li>
          <li>Беттен ${M > 2 ? `${M - 1} ретке дейін шықсаңыз` : 'бірінші рет шыққанда'} ескерту беріледі. <b>${M}-рет шыққанда тест автоматты аяқталады</b>, тек сол сәтке дейінгі жауаптар есептеледі.</li>
          <li>Сұрақ мәтінін көшіру мен басып шығару өшірілген, әрекет саны жазылады.</li>
          <li>Беттен шығу саны мен тестке кеткен уақыт оқытушыға көрінеді. Камера мен микрофон қолданылмайды.</li>
        </ul>
        <p>15 сұрақ, өту шегі ${CFG.PASS_PERCENT}%. Телефоныңыздың хабарландыруларын өшіріп, басқа терезелерді жауып қойыңыз.</p>
        <button class="btn" id="startTest">Түсіндім, тестті бастау</button> <a class="btn light" href="#/s/${s.id}">Кейін</a></div>`;
    $('#startTest').onclick = () => runTest(s, null);
  }

  function runTest(s, saved) {
    const PR = window.Proctor, prevRes = P().tests[s.id];
    const T = saved || { login: API.user.login, sec: s.id, t: new Date().toISOString(), exits: 0, copies: 0, away: false,
      orders: s.test.map(() => shuffle([0, 1, 2, 3])), ans: {} };
    let finished = false;
    // Жазба бірден серверге түседі: студент тестті тастап кетсе де, оқытушы көреді
    const note = (end, now) => {
      const p = P(), l = p.proctor[s.id] = p.proctor[s.id] || [];
      let r = proctorRec(s.id, T.t); if (!r) { r = { t: T.t }; l.push(r); }
      Object.assign(r, { x: T.exits, c: T.copies, end, e: new Date().toISOString() });
      p.proctor[s.id] = l.slice(-10);
      if (now) API.syncProgress(true);
    };
    const qs = s.test.map((q, i) => ({ ...q, i, order: T.orders[i] }));
    const max = qs.reduce((a, q) => a + PTS[q.level], 0);
    main.innerHTML = `<div class="crumbs"><a href="#/course">Курс</a> / <a href="#/s/${s.id}">${esc(s.code)}</a> / Тест</div>
      <h1>${esc(s.code)} бойынша бөлім тесті</h1>
      <div class="meta"><span class="tag brand">15 сұрақ</span><span class="tag">${max} балл</span><span class="tag">Өту шегі: ${CFG.PASS_PERCENT}%</span>
      ${prevRes ? `<span class="tag ${prevRes.passed ? 'ok' : 'bad'}">Ең жақсы: ${prevRes.best}% (${prevRes.attempts} әрекет)</span>` : ''}</div>
      <p class="muted">Әр сұраққа бір дұрыс жауапты таңдаңыз. Деңгейі: <span class="lvl A">A</span> – 1 балл, <span class="lvl B">B</span> – 2 балл, <span class="lvl C">C</span> – 3 балл.</p>
      <div class="proctor-bar" id="prBar"></div>
      <form id="testForm">${qs.map((q, n) => `<div class="card q" id="q${n}"><div class="qh"><span class="qn">${n + 1}</span><span>${esc(q.q)} <span class="lvl ${q.level}">${q.level}</span></span></div>
        ${q.order.map((o, k) => `<label class="opt"><input type="radio" name="q${n}" value="${o}"> <span><b>${'ABCD'[k]})</b> ${esc(q.options[o])}</span></label>`).join('')}</div>`).join('')}
      <div class="sticky-submit"><span id="cnt">0 / 15 жауап берілді</span><button class="btn" type="submit">Тестті аяқтау</button></div></form>`;
    const form = $('#testForm');
    form.onchange = e => {
      $$('.opt', e.target.closest('.q')).forEach(l => l.classList.toggle('sel', l.querySelector('input').checked));
      T.ans[e.target.name] = +e.target.value; PR.save();
      $('#cnt').textContent = `${$$('input:checked', form).length} / 15 жауап берілді`;
    };
    Object.keys(T.ans).forEach(k => { const i = form.querySelector(`input[name=${k}][value="${T.ans[k]}"]`); if (i) { i.checked = true; i.closest('.opt').classList.add('sel'); } });
    $('#cnt').textContent = `${$$('input:checked', form).length} / 15 жауап берілді`;
    const bar = () => { const b = $('#prBar'); if (b) { b.classList.toggle('warn', T.exits > 0); b.innerHTML = `🛡️ Прокторинг қосулы · Беттен шығу: <b>${T.exits} / ${PR.MAX}</b>`; } };
    form.onsubmit = async e => {
      e.preventDefault();
      const answered = $$('input:checked', form).length;
      if (answered < 15 && !await ask(`<h3 style="margin-top:0">${15 - answered} сұраққа жауап берілмеді</h3><p>Тестті аяқтайсыз ба?</p>`, 'Аяқтау', 'Жалғастыру')) return;
      finish(false);
    };
    const finish = stopped => {
      if (finished) return; finished = true;
      note(stopped ? 'stop' : 'ok'); PR.stop(); $('#modal').hidden = true;
      let score = 0; const wrong = [];
      qs.forEach((q, n) => { const v = form.querySelector(`input[name=q${n}]:checked`); if (v && +v.value === q.answer) score += PTS[q.level]; else wrong.push(n); });
      const pct = Math.round(score / max * 100), passed = pct >= CFG.PASS_PERCENT;
      const p = P(), old = p.tests[s.id] || { best: 0, attempts: 0, passed: false };
      p.tests[s.id] = { best: Math.max(old.best, pct), last: pct, attempts: old.attempts + 1, passed: old.passed || passed, date: new Date().toISOString() };
      const grade = pct >= 90 ? '5 (өте жақсы)' : pct >= 70 ? '4 (жақсы)' : pct >= 50 ? '3 (қанағаттанарлық)' : '2 (қанағаттанарлықсыз)';
      const saving = API.saveResult({ section: s.code, score, max, percent: pct, passed, wrong: wrong.map(n => qs[n].i + 1).join(','),
        exits: T.exits, copies: T.copies, stopped, minutes: Math.max(1, Math.round((Date.now() - new Date(T.t)) / 60000)) }).catch(err => console.warn(err));
      const nextSec = C.sections[s.num];
      main.innerHTML = `${stopped ? `<div class="err" style="font-size:16px"><b>Тест автоматты аяқталды:</b> беттен ${T.exits} рет шықтыңыз. Тек осы сәтке дейінгі жауаптар есептелді.</div>` : ''}<div class="card result-card"><div class="big" style="color:${passed ? 'var(--ok)' : 'var(--bad)'}">${pct}%</div>
        <p style="font-size:18px">${score} / ${max} балл · Баға: <b>${grade}</b></p>
        ${passed ? `<h2>🎉 Тест сәтті тапсырылды!</h2><p>${nextSec ? `<b>${esc(nextSec.code)}</b> бөлімі ашылды.` : 'Сіз курстың барлық бөлімін аяқтадыңыз!'}</p>`
          : `<h2>Әзірге жеткіліксіз</h2><p>Келесі бөлім ашылуы үшін кемінде ${CFG.PASS_PERCENT}% қажет. Тақырыптарды қайталап, қайта тапсырыңыз.</p>`}
        <div class="row" style="justify-content:center;margin-top:10px">
          ${passed && nextSec ? `<a class="btn" href="#/s/${nextSec.id}">${esc(nextSec.code)} бөліміне өту →</a>` : ''}
          <a class="btn ${passed ? 'light' : ''}" href="#/test/${s.id}" id="retry">Қайта тапсыру</a>
          <a class="btn light" href="#/s/${s.id}">Бөлімге оралу</a></div><p class="muted" id="saveSt" style="font-size:13px">Нәтиже сақталуда…</p></div>
        <h2>Жауаптарды талдау</h2>${qs.map((q, n) => {
          const v = form.querySelector(`input[name=q${n}]:checked`), chosen = v ? +v.value : -1, ok = chosen === q.answer;
          return `<div class="card q"><div class="qh"><span class="qn" style="background:${ok ? 'var(--ok-soft)' : 'var(--bad-soft)'};color:${ok ? 'var(--ok)' : 'var(--bad)'}">${ok ? '✓' : '✗'}</span><span>${esc(q.q)} <span class="lvl ${q.level}">${q.level}</span></span></div>
          ${q.order.map((o, k) => `<div class="opt ${passed && o === q.answer ? 'right' : ''} ${o === chosen && !ok ? 'wrong' : ''} ${o === chosen && ok ? 'right' : ''}"><b>${'ABCD'[k]})</b> ${esc(q.options[o])}</div>`).join('')}</div>`;
        }).join('')}
        ${passed ? '' : '<p class="muted">Дұрыс жауаптар тест сәтті тапсырылғаннан кейін көрсетіледі.</p>'}`;
      $('#retry').onclick = e2 => { e2.preventDefault(); renderTest(s.id); };
      renderSidebar('test', s.id); renderUserbox();
      saving.then(() => { const el = $('#saveSt'); if (el) el.textContent = API.mode === 'remote' ? '✓ Нәтиже Google Таблицаға сақталды' : '✓ Нәтиже сақталды'; });
      window.scrollTo(0, 0);
    };

    PR.start(T, {
      onLeave: n => { bar(); if (n >= PR.MAX) finish(true); else note('', true); },
      onBack: n => ask(`<h3 style="margin-top:0;color:var(--bad)">⚠️ Сіз тест бетінен шықтыңыз</h3>
        <p>Беттен шығу: <b>${n} / ${PR.MAX}</b>. ${PR.MAX - n === 1 ? 'Тағы бір рет шықсаңыз' : `Тағы ${PR.MAX - n} рет шықсаңыз`}, тест автоматты аяқталады.</p>`, 'Түсіндім, жалғастыру'),
      onCopy: () => toast('Тест кезінде көшіруге болмайды')
    });
    bar();
    if (saved) PR.resume(); else { note('', true); window.scrollTo(0, 0); }
  }

  // ---------- тренажерлар, глоссарий, ресурстар, профиль ----------
  function renderTrainers() {
    main.innerHTML = `<h1>🎮 Интерактивті тренажерлар</h1><p class="muted">Әр бөлімге арналған жаттығулар.${T ? '' : ' Жабық бөлімдердің тренажерлары сол бөлім ашылғанда қолжетімді болады.'}</p>` +
      C.sections.map(s => `<h2>${esc(s.code)}. ${esc(s.title)} ${isUnlocked(s) ? '' : '🔒'}</h2>
        <div class="grid g3">${isUnlocked(s) ? window.Trainers.forSection(s.id).map(trainerCard).join('') : '<p class="muted">Бөлім жабық.</p>'}</div>`).join('') +
      `<h2>📖 Глоссарий тренажерлары</h2><div class="row"><a class="btn ghost" href="#/glossary">Флеш-карталар және сәйкестендіру ойыны</a></div>`;
    bindTrainerCards();
  }

  function renderGlossary() {
    const G = C.glossary;
    main.innerHTML = `<h1>📖 Глоссарий</h1><p class="muted">${G.length} термин. Флеш-карталар арқылы жаттаңыз, сәйкестендіру ойынында тексеріңіз.</p>
      <div class="tabs"><button data-g="cards" class="on">Флеш-карталар</button><button data-g="match">Сәйкестендіру ойыны</button><button data-g="list">Тізім</button></div><div id="gBody"></div>`;
    const body = $('#gBody');
    const cards = () => {
      let order = shuffle(G.map((_, i) => i)), i = 0;
      body.innerHTML = `<div style="max-width:560px;margin:0 auto"><div class="flash" id="fl"><div class="flash-in"><div class="flash-f" id="ff"></div><div class="flash-b" id="fbk"></div></div></div>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn light" id="pv">←</button><span id="fc"></span><button class="btn light" id="nx">→</button></div>
        <p class="muted" style="text-align:center;font-size:14px">Картаны басып аударыңыз</p></div>`;
      const show = () => { const g = G[order[i]]; $('#fl').classList.remove('flip'); $('#ff').textContent = g.term; $('#fbk').textContent = g.def; $('#fc').textContent = `${i + 1} / ${G.length}`; };
      $('#fl').onclick = () => $('#fl').classList.toggle('flip');
      $('#nx').onclick = () => { i = (i + 1) % G.length; show(); }; $('#pv').onclick = () => { i = (i - 1 + G.length) % G.length; show(); };
      show();
    };
    const match = () => {
      const set = shuffle(G).slice(0, 6); let selT = null, ok = 0, mistakes = 0;
      body.innerHTML = `<p class="muted">Терминді, содан кейін оның анықтамасын таңдаңыз.</p><div class="grid g2"><div id="mt">${shuffle(set).map(g => `<div class="chip" style="display:block" data-t="${esc(g.term)}">${esc(g.term)}</div>`).join('')}</div>
        <div id="md">${shuffle(set).map(g => `<div class="chip" style="display:block;font-size:13.5px" data-d="${esc(g.term)}">${esc(g.def)}</div>`).join('')}</div></div><div id="mfb"></div>`;
      $$('[data-t]').forEach(c => c.onclick = () => { $$('[data-t]').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); selT = c; });
      $$('[data-d]').forEach(c => c.onclick = () => {
        if (!selT) return;
        if (c.dataset.d === selT.dataset.t) { c.classList.add('done', 'right'); selT.classList.add('done', 'right'); selT.classList.remove('sel'); selT = null; ok++;
          if (ok === 6) { $('#mfb').innerHTML = `<div class="fb ok">Тамаша! Қателер саны: ${mistakes}. <button class="btn sm" id="again">Жаңа ойын</button></div>`; $('#again').onclick = match; trainerDone('glossary'); } }
        else { mistakes++; c.classList.add('wrong'); setTimeout(() => c.classList.remove('wrong'), 600); }
      });
    };
    const list = () => {
      body.innerHTML = `<input class="num-in" style="width:100%;margin-bottom:12px" placeholder="Іздеу…" id="gs"><div class="tbl-wrap"><table class="tbl" id="gt"></table></div>`;
      const draw = q => $('#gt').innerHTML = '<tr><th>Термин</th><th>Анықтамасы</th></tr>' + G.filter(g => !q || (g.term + g.def).toLowerCase().includes(q)).map(g => `<tr><td><b>${esc(g.term)}</b></td><td>${esc(g.def)}</td></tr>`).join('');
      $('#gs').oninput = e => draw(e.target.value.toLowerCase()); draw('');
    };
    $$('[data-g]').forEach(b => b.onclick = () => { $$('[data-g]').forEach(x => x.classList.toggle('on', x === b)); ({ cards, match, list })[b.dataset.g](); });
    cards();
  }

  function renderResources() {
    main.innerHTML = `<h1>🔗 Оқыту бағдарламалары және онлайн-ресурстар</h1>
      <div class="tbl-wrap"><table class="tbl"><tr><th>Бағдарлама / ресурс</th><th>Қолданылуы</th><th>Сілтеме</th></tr>
      ${C.resources.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.use)}</td><td><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url.replace(/^https?:\/\//, ''))}</a></td></tr>`).join('')}</table></div>
      <h2>🧮 Деңгейлік есептер мен жаттығулар</h2>
      <div class="grid">${C.problems.map((p, i) => `<div class="card" style="padding:14px 18px"><span class="lvl ${p.level === 'А' ? 'A' : p.level === 'В' ? 'B' : 'C'}" style="margin:0 8px 0 0">${p.level === 'А' ? 'A' : p.level === 'В' ? 'B' : 'C'}</span>${esc(p.q)}
        <details style="margin-top:6px"><summary style="cursor:pointer;color:var(--brand)">Жауабын көру</summary><b>${esc(p.a)}</b></details></div>`).join('')}</div>
      <h2>🎓 Сынаққа дайындалу сұрақтары</h2><div class="card"><ol>${C.exam.map(q => `<li>${esc(q)}</li>`).join('')}</ol></div>`;
  }

  function renderProfile() {
    const u = API.user;
    main.innerHTML = `<h1>👤 Жеке кабинет</h1>
      <div class="grid g2"><div class="card"><h3 style="margin-top:0">${esc(u.surname)} ${esc(u.name)}</h3><p>Тобы: <b>${esc(u.group)}</b><br>Логин: <b>${esc(u.login)}</b><br>Деңгей: <b>${LEVELS[level()]}</b></p>
      <div class="bar"><i style="width:${overall()}%"></i></div><p class="muted" style="font-size:14px">Жалпы прогресс ${overall()}%</p></div>
      <div class="card"><h3 style="margin-top:0">Бөлім тесттері</h3><table class="tbl">${C.sections.map(s => { const t = P().tests[s.id];
        return `<tr><td>${esc(s.code)}</td><td>${t ? `<span class="score ${t.best >= 70 ? 's-hi' : t.best >= CFG.PASS_PERCENT ? 's-mid' : 's-lo'}">${t.best}%</span> · ${t.attempts} әрекет` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</table></div></div>`;
  }

  // ---------- іске қосу ----------
  if (!T && new URLSearchParams(location.search).get('view') === 'teacher') { location.replace('teacher.html#course'); return; } // кабинетке кірмеген
  if (T) $('#topnav').innerHTML = `<a href="teacher.html#stats">Статистика</a><a href="teacher.html#course" data-r="course">Курс</a><a href="#/trainers" data-r="trainers">Тренажерлар</a><a href="#/glossary" data-r="glossary">Глоссарий</a><a href="#/resources" data-r="resources">Ресурстар</a>`;
  API.loadSession();
  route();
  // Оқытушы өзгерткен деректерді (аты-жөні, тобы, ашылған бөлімдер) серверден алу
  const pull = () => API.user && !window.Proctor.active() && API.refresh().then(changed => { if (changed && !window.Proctor.active()) route(); });
  pull();
  setInterval(pull, 60000);
  window.addEventListener('focus', pull);
})();
