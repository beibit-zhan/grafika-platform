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

  const emptyProgress = () => ({ read: {}, tests: {}, trainers: {} });

  // ---------- жергілікті режим ----------
  const local = {
    _users() { return JSON.parse(localStorage.getItem(LS_USERS) || '{}'); },
    _save(u) { localStorage.setItem(LS_USERS, JSON.stringify(u)); },
    async register(d) {
      const u = this._users();
      if (u[d.login]) throw new Error('Бұл логин бос емес. Басқа логин таңдаңыз.');
      u[d.login] = { login: d.login, surname: d.surname, name: d.name, group: d.group, hash: d.hash,
        registered: new Date().toISOString(), lastSeen: new Date().toISOString(), progress: emptyProgress() };
      this._save(u);
      return { user: strip(u[d.login]) };
    },
    async login(d) {
      const u = this._users();
      const x = u[d.login];
      if (!x || x.hash !== d.hash) throw new Error('Логин немесе құпия сөз қате.');
      x.lastSeen = new Date().toISOString(); this._save(u);
      return { user: strip(x) };
    },
    async saveProgress(d) {
      const u = this._users();
      const x = u[d.login];
      if (!x || x.hash !== d.hash) throw new Error('Сессия жарамсыз');
      x.progress = d.progress; x.lastSeen = new Date().toISOString();
      this._save(u); return { ok: true };
    },
    async saveResult(d) {
      const r = JSON.parse(localStorage.getItem(LS_RESULTS) || '[]');
      r.push(Object.assign({ time: new Date().toISOString() }, d.result, { login: d.login }));
      localStorage.setItem(LS_RESULTS, JSON.stringify(r));
      return this.saveProgress(d);
    },
    async stats(d) {
      if (d.key !== CFG.LOCAL_TEACHER_KEY) throw new Error('Оқытушы кілті қате.');
      const u = this._users();
      return { users: Object.values(u).map(strip), results: JSON.parse(localStorage.getItem(LS_RESULTS) || '[]') };
    },
    async deleteUser(d) {
      if (d.key !== CFG.LOCAL_TEACHER_KEY) throw new Error('Оқытушы кілті қате.');
      const u = this._users(); delete u[d.target]; this._save(u); return { ok: true };
    }
  };
  function strip(x) { const c = Object.assign({}, x); delete c.hash; return c; }

  // ---------- Google Apps Script режимі ----------
  const remote = {};
  ['register', 'login', 'saveProgress', 'saveResult', 'stats', 'deleteUser'].forEach(action => {
    remote[action] = async (d) => {
      const res = await fetch(CFG.API_URL, {
        method: 'POST',
        body: JSON.stringify(Object.assign({ action }, d)) // text/plain → preflight жоқ
      });
      if (!res.ok) throw new Error('Сервер қатесі: ' + res.status);
      const j = await res.json();
      if (j.error) throw new Error(j.error);
      return j;
    };
  });

  const backend = CFG.API_URL ? remote : local;

  // ---------- Сессия ----------
  const API = {
    mode: CFG.API_URL ? 'remote' : 'local',
    user: null,
    _hash: null,
    normLogin, hashPass,
    loadSession() {
      try {
        const s = JSON.parse(localStorage.getItem(LS_SESSION) || 'null');
        if (s && s.user && s.hash) { this.user = s.user; this._hash = s.hash; }
      } catch (e) { }
      if (this.user && !this.user.progress) this.user.progress = emptyProgress();
      return this.user;
    },
    _persist() { localStorage.setItem(LS_SESSION, JSON.stringify({ user: this.user, hash: this._hash })); },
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
      let p = user.progress;
      if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
      this.user.progress = Object.assign(emptyProgress(), p || {});
      this._persist();
    },
    logout() { this.user = null; this._hash = null; localStorage.removeItem(LS_SESSION); },
    get progress() { return this.user ? this.user.progress : emptyProgress(); },
    _syncTimer: null,
    syncProgress(immediate) {
      if (!this.user) return Promise.resolve();
      this._persist();
      clearTimeout(this._syncTimer);
      const run = () => backend.saveProgress({ login: this.user.login, hash: this._hash, progress: this.user.progress, summary: this.summary() })
        .catch(e => console.warn('sync', e));
      if (immediate) return run();
      this._syncTimer = setTimeout(run, 1500);
      return Promise.resolve();
    },
    async saveResult(result) {
      this._persist();
      return backend.saveResult({ login: this.user.login, hash: this._hash, progress: this.user.progress, summary: this.summary(),
        result: Object.assign({ fullname: this.user.surname + ' ' + this.user.name, group: this.user.group }, result) });
    },
    summary() {
      const p = this.progress, C = window.COURSE;
      const s = { level: 0, read: Object.keys(p.read).length, totalTopics: 0, tests: {} };
      C.sections.forEach(sec => {
        s.totalTopics += sec.topics.length;
        const t = p.tests[sec.id];
        s.tests[sec.code] = t ? t.best : '';
        if (t && t.passed) s.level++;
      });
      s.trainers = Object.values(p.trainers).reduce((a, b) => a + b, 0);
      return s;
    },
    stats(key) { return backend.stats({ key }); },
    deleteUser(key, target) { return backend.deleteUser({ key, target }); }
  };
  window.API = API;
})();
