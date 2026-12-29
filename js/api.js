// =====================================================================
//  Деректер қабаты: Google Sheets (Apps Script) немесе localStorage
// =====================================================================
(function () {
  const CFG = window.APP_CONFIG;
  const LS_USERS = 'gr_users_v1';
  const LS_RESULTS = 'gr_results_v1';
  const LS_SESSION = 'gr_session_v1';

  const norm = s => String(s || '').trim();
  const normLogin = s => norm(s).toLowerCase().replace(/\s+/g, '');
  const hashPass = (login, pass) => window.sha256('grafika::' + normLogin(login) + '::' + pass);

  // read — оқылған теория, slides — көрілген презентация, video — бейне (%),
  // trainers — орындалған тренажерлар, tests — тест нәтижелері, unlocked — оқытушы ашқан бөлімдер
  const emptyProgress = () => ({ read: {}, slides: {}, video: {}, trainers: {}, tests: {}, unlocked: {}, proctor: {} });
  const parseP = p => {
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
    return Object.assign(emptyProgress(), p || {});
  };

  // Екі құрылғыдағы прогресті біріктіру (ештеңе жоғалмайды)
  function mergeProgress(a, b) {
    a = parseP(a); b = parseP(b);
    const r = emptyProgress();
    ['read', 'slides'].forEach(k => r[k] = Object.assign({}, b[k], a[k]));
    ['video', 'trainers'].forEach(k => {
      r[k] = Object.assign({}, a[k]);
      Object.keys(b[k]).forEach(x => r[k][x] = Math.max(r[k][x] || 0, b[k][x] || 0));
    });
    r.tests = Object.assign({}, a.tests);
    Object.keys(b.tests).forEach(s => {
      const x = a.tests[s], y = b.tests[s];
      r.tests[s] = !x ? y : { best: Math.max(x.best, y.best), last: x.last, attempts: Math.max(x.attempts, y.attempts), passed: !!(x.passed || y.passed), date: x.date };
    });
    r.unlocked = b.unlocked || {}; // сервердікі шешуші
    // прокторинг жазбалары: басталу уақыты (t) бойынша біріктіру, аяқталғаны басым
    [b.proctor, a.proctor].forEach(src => Object.keys(src).forEach(s => src[s].forEach(x => {
      const l = r.proctor[s] = r.proctor[s] || [], i = l.findIndex(y => y.t === x.t);
      if (i < 0) l.push(x); else if (x.end || !l[i].end) l[i] = x;
    })));
    Object.keys(r.proctor).forEach(s => { r.proctor[s] = r.proctor[s].sort((x, y) => x.t < y.t ? -1 : 1).slice(-10); });
    return r;
  }

  // ---------- жергілікті режим ----------
  const local = {
    _users() { return JSON.parse(localStorage.getItem(LS_USERS) || '{}'); },
    _save(u) { localStorage.setItem(LS_USERS, JSON.stringify(u)); },
    _key(d) { if (d.key !== CFG.LOCAL_TEACHER_KEY) throw new Error('Оқытушы кілті қате.'); },
    _auth(d) { const u = this._users(), x = u[d.login]; if (!x || x.hash !== d.hash) throw new Error('Логин немесе құпия сөз қате.'); return [u, x]; },
    async register(d) {
      const u = this._users();
      if (u[d.login]) throw new Error('Бұл логин бос емес. Басқа логин таңдаңыз.');
      u[d.login] = { login: d.login, surname: d.surname, name: d.name, group: d.group, hash: d.hash,
        registered: new Date().toISOString(), lastSeen: new Date().toISOString(), progress: emptyProgress() };
      this._save(u);
      return { user: strip(u[d.login]) };
    },
    async login(d) { const [u, x] = this._auth(d); x.lastSeen = new Date().toISOString(); this._save(u); return { user: strip(x) }; },
    async me(d) { const [, x] = this._auth(d); return { user: strip(x) }; },
    async saveProgress(d) {
      const [u, x] = this._auth(d);
      const unlocked = parseP(x.progress).unlocked;
      x.progress = Object.assign({}, d.progress, { unlocked }); x.lastSeen = new Date().toISOString();
      this._save(u); return { ok: true, unlocked };
    },
    async saveResult(d) {
      const r = JSON.parse(localStorage.getItem(LS_RESULTS) || '[]');
      r.push(Object.assign({ time: new Date().toISOString() }, d.result, { login: d.login }));
      localStorage.setItem(LS_RESULTS, JSON.stringify(r));
      return this.saveProgress(d);
    },
    async stats(d) {
      this._key(d);
      return { users: Object.values(this._users()).map(strip), results: JSON.parse(localStorage.getItem(LS_RESULTS) || '[]') };
    },
    async deleteUser(d) { this._key(d); const u = this._users(); delete u[d.target]; this._save(u); return { ok: true }; },
    async updateUser(d) {
      this._key(d); const u = this._users(), x = u[d.target]; if (!x) throw new Error('Студент табылмады');
      ['surname', 'name'].forEach(k => { if (d[k]) x[k] = norm(d[k]); });
      if (d.group) x.group = norm(d.group).toUpperCase();
      this._save(u);
      const r = JSON.parse(localStorage.getItem(LS_RESULTS) || '[]');
      r.forEach(e => { if (e.login === d.target) { e.fullname = x.surname + ' ' + x.name; e.group = x.group; } });
      localStorage.setItem(LS_RESULTS, JSON.stringify(r));
      return { ok: true };
    },
    async renameGroup(d) {
      this._key(d); const u = this._users(), to = norm(d.to).toUpperCase(); let n = 0;
      Object.values(u).forEach(x => { if (x.group === d.from) { x.group = to; n++; } }); this._save(u);
      const r = JSON.parse(localStorage.getItem(LS_RESULTS) || '[]');
      r.forEach(e => { if (e.group === d.from) e.group = to; }); localStorage.setItem(LS_RESULTS, JSON.stringify(r));
      return { ok: true, changed: n };
    },
    async setUnlock(d) {
      this._key(d); const u = this._users(), x = u[d.target]; if (!x) throw new Error('Студент табылмады');
      const p = parseP(x.progress);
      if (d.open) p.unlocked[d.section] = new Date().toISOString(); else delete p.unlocked[d.section];
      x.progress = p; this._save(u); return { ok: true, unlocked: p.unlocked };
    },
    async setUnlockGroup(d) {
      this._key(d); let n = 0;
      for (const x of Object.values(this._users())) if (String(x.group) === String(d.group)) { await this.setUnlock(Object.assign({}, d, { target: x.login })); n++; }
      return { ok: true, changed: n };
    }
  };
  function strip(x) { const c = Object.assign({}, x); delete c.hash; return c; }

  // ---------- Google Apps Script режимі ----------
  const remote = {};
  ['register', 'login', 'me', 'saveProgress', 'saveResult', 'stats', 'deleteUser', 'updateUser', 'renameGroup', 'setUnlock', 'setUnlockGroup'].forEach(action => {
    remote[action] = async (d) => {
      const body = JSON.stringify(Object.assign({ action }, d)); // text/plain → preflight жоқ
      // keepalive: бет жабылып бара жатса да тест нәтижесі жіберіледі (шегі 64 КБ)
      const res = await fetch(CFG.API_URL, { method: 'POST', body, keepalive: action === 'saveResult' && new Blob([body]).size < 60000 });
      if (!res.ok) throw new Error('Сервер қатесі: ' + res.status);
      const j = await res.json();
      if (j.error) throw new Error(j.error === 'Белгісіз әрекет' ? 'Серверде Code.gs ескі нұсқасы тұр — Apps Script-ті жаңартыңыз (README).' : j.error);
      return j;
    };
  });

  const backend = CFG.API_URL ? remote : local;

  // ---------- Сессия ----------
  // Оқытушы көрінісі: index.html?view=teacher (кабинетке кіргеннен кейін ғана). Бәрі ашық, ештеңе сақталмайды
  let teacher = false;
  try { teacher = new URLSearchParams(location.search).get('view') === 'teacher' && sessionStorage.getItem('gr_teacher_ok') === '1'; } catch (e) { }

  const API = {
    teacher,
    mode: CFG.API_URL ? 'remote' : 'local',
    user: null,
    _hash: null,
    normLogin, hashPass, parseProgress: parseP, emptyProgress,
    loadSession() {
      if (teacher) return this.user = { login: '', surname: 'Оқытушы', name: 'көрінісі', group: '', progress: emptyProgress() };
      try {
        const s = JSON.parse(localStorage.getItem(LS_SESSION) || 'null');
        if (s && s.user && s.hash) { this.user = s.user; this._hash = s.hash; }
      } catch (e) { }
      if (this.user) this.user.progress = parseP(this.user.progress);
      return this.user;
    },
    _persist() { if (teacher) return; localStorage.setItem(LS_SESSION, JSON.stringify({ user: this.user, hash: this._hash })); },
    async register({ surname, name, group, login, password }) {
      login = normLogin(login);
      const hash = hashPass(login, password);
      const r = await backend.register({ surname: norm(surname), name: norm(name), group: norm(group).toUpperCase(), login, hash });
      this._setUser(r.user, hash); return this.user;
    },
    async login({ login, password }) {
      login = normLogin(login);
      const hash = hashPass(login, password);
      const r = await backend.login({ login, hash });
      this._setUser(r.user, hash); return this.user;
    },
    _setUser(user, hash) {
      this.user = user; this._hash = hash;
      this.user.progress = parseP(user.progress);
      this._persist();
    },
    // Сервердегі соңғы күйді алу: оқытушы өзгерткен аты-жөні, тобы, ашқан бөлімдері
    async refresh() {
      if (!this.user || teacher) return false;
      try {
        const r = await backend.me({ login: this.user.login, hash: this._hash });
        const merged = mergeProgress(this.user.progress, r.user.progress);
        const changed = JSON.stringify(merged.unlocked) !== JSON.stringify(this.user.progress.unlocked)
          || r.user.group !== this.user.group || r.user.surname !== this.user.surname || r.user.name !== this.user.name;
        Object.assign(this.user, { surname: r.user.surname, name: r.user.name, group: r.user.group, progress: merged });
        this._persist();
        this.syncProgress();
        return changed;
      } catch (e) {
        if (/қате|табылмады/.test(e.message)) { this.logout(); return true; }
        console.warn('refresh', e); return false;
      }
    },
    logout() { this.user = null; this._hash = null; localStorage.removeItem(LS_SESSION); },
    get progress() { return this.user ? this.user.progress : emptyProgress(); },
    _syncTimer: null,
    syncProgress(immediate) {
      if (!this.user || teacher) return Promise.resolve();
      this._persist();
      clearTimeout(this._syncTimer);
      const run = () => backend.saveProgress({ login: this.user.login, hash: this._hash, progress: this.user.progress, summary: this.summary() })
        .then(r => { if (r && r.unlocked) { this.user.progress.unlocked = r.unlocked; this._persist(); } })
        .catch(e => console.warn('sync', e));
      if (immediate) return run();
      this._syncTimer = setTimeout(run, 1500);
      return Promise.resolve();
    },
    async saveResult(result) {
      if (teacher) return { ok: true };
      this._persist();
      return backend.saveResult({ login: this.user.login, hash: this._hash, progress: this.user.progress, summary: this.summary(),
        result: Object.assign({ fullname: this.user.surname + ' ' + this.user.name, group: this.user.group }, result) });
    },
    summary() {
      const p = this.progress, C = window.COURSE;
      const s = { level: 0, read: Object.keys(p.read).length, slides: Object.keys(p.slides).length,
        videos: Object.values(p.video).filter(v => v >= 90).length, totalTopics: 0, tests: {} };
      C.sections.forEach(sec => {
        s.totalTopics += sec.topics.length;
        const t = p.tests[sec.id];
        s.tests[sec.code] = t ? t.best : '';
        if (t && t.passed) s.level++;
      });
      s.trainers = Object.keys(p.trainers).filter(k => p.trainers[k] > 0 && k !== 'glossary').length;
      return s;
    },
    // оқытушы әрекеттері
    stats(key) { return backend.stats({ key }); },
    deleteUser(key, target) { return backend.deleteUser({ key, target }); },
    updateUser(key, target, data) { return backend.updateUser(Object.assign({ key, target }, data)); },
    renameGroup(key, from, to) { return backend.renameGroup({ key, from, to }); },
    setUnlock(key, target, section, open) { return backend.setUnlock({ key, target, section, open }); },
    // Бүкіл топқа ашу/жабу. Серверде ескі Code.gs тұрса, студенттерге бір-бірлеп ашады
    async setUnlockGroup(key, group, section, open, targets, onStep) {
      try { return await backend.setUnlockGroup({ key, group, section, open }); }
      catch (e) {
        if (!/ескі нұсқасы/.test(e.message)) throw e;
        for (let i = 0; i < targets.length; i++) {
          if (onStep) onStep(i + 1, targets.length);
          await backend.setUnlock({ key, target: targets[i], section, open });
        }
        return { ok: true, changed: targets.length };
      }
    }
  };
  window.API = API;
})();
