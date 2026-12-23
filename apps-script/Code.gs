/**
 * «Графика және жобалау» платформасы — Google Sheets серверлік бөлігі (Apps Script)
 * Орнату нұсқаулығы: README.md → «Google Таблицаны қосу»
 *
 * Код жаңартылғанда: Deploy → Manage deployments → ✏️ → Version: New version → Deploy
 */

// !!! Оқытушы кілтін міндетті түрде өзгертіңіз !!!
const TEACHER_KEY = 'Grafika2026';

const SH_USERS = 'Студенттер';
const SH_RESULTS = 'Тест нәтижелері';
const SECTIONS = ['ОН 14.1', 'ОН 14.2', 'ОН 14.3', 'ОН 14.4', 'ОН 14.5'];
// Жаңа бағандар тек соңына қосылады (бұрынғы деректер ығыспауы үшін)
const U_HEAD = ['Логин', 'Тегі', 'Аты', 'Тобы', 'Тіркелген', 'Соңғы кіру', 'Деңгей (0-5)']
  .concat(SECTIONS.map(s => s + ' (%)'))
  .concat(['Оқылған тақырып', 'Тренажер', 'Хэш', 'Прогресс (JSON)', 'Презентация', 'Видео', 'Оқытушы ашқан бөлімдер']);
const R_HEAD = ['Уақыты', 'Логин', 'Аты-жөні', 'Тобы', 'Бөлім', 'Балл', 'Максимум', 'Пайыз', 'Нәтиже', 'Қате сұрақтар №', 'Беттен шығу', 'Көшіру әрекеті', 'Уақыты (мин)', 'Прокторинг'];
const COL = {}; U_HEAD.forEach((h, i) => COL[h] = i);

/** Бір рет қолмен іске қосыңыз: парақтарды жасайды / тақырып жолын жаңартады */
function setup() {
  const ss = SpreadsheetApp.getActive();
  [[SH_USERS, U_HEAD], [SH_RESULTS, R_HEAD]].forEach(([name, head]) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e0e7ff');
    sh.setFrozenRows(1);
  });
  const u = ss.getSheetByName(SH_USERS);
  u.hideColumns(COL['Хэш'] + 1, 2);
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Лист1') || ss.getSheetByName('Парақ1');
  if (def && ss.getSheets().length > 2) ss.deleteSheet(def);
}

function doGet() {
  return json({ ok: true, service: 'Графика және жобалау API', version: 3 });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const fn = { register, login, me, saveProgress, saveResult, stats, deleteUser, updateUser, renameGroup, setUnlock, setUnlockGroup }[d.action];
    if (!fn) return json({ error: 'Белгісіз әрекет' });
    return json(fn(d));
  } catch (err) {
    return json({ error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet(name) {
  let sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) { setup(); sh = SpreadsheetApp.getActive().getSheetByName(name); }
  const head = name === SH_USERS ? U_HEAD : R_HEAD;
  if (sh.getLastColumn() < head.length) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e0e7ff');
  }
  return sh;
}

function allUsers() {
  const sh = sheet(SH_USERS);
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, U_HEAD.length).getValues();
}

function findUser(login) {
  const rows = allUsers();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toLowerCase() === String(login).toLowerCase()) return { row: i + 2, values: rows[i] };
  }
  return null;
}

function parseProgress(v) {
  try { return Object.assign({ read: {}, tests: {}, trainers: {}, slides: {}, video: {}, unlocked: {} }, JSON.parse(v || '{}')); }
  catch (e) { return { read: {}, tests: {}, trainers: {}, slides: {}, video: {}, unlocked: {} }; }
}

function userObj(v) {
  return {
    login: v[COL['Логин']], surname: v[COL['Тегі']], name: v[COL['Аты']], group: v[COL['Тобы']],
    registered: v[COL['Тіркелген']], lastSeen: v[COL['Соңғы кіру']], progress: v[COL['Прогресс (JSON)']] || ''
  };
}

function clean(s, max) { return String(s || '').replace(/^[=+\-@]/, "'").trim().slice(0, max || 60); }

function checkKey(d) { if (d.key !== TEACHER_KEY) throw new Error('Оқытушы кілті қате.'); }

function register(d) {
  if (!d.login || !d.hash || !d.surname || !d.name || !d.group) throw new Error('Барлық өрістерді толтырыңыз');
  if (findUser(d.login)) throw new Error('Бұл логин бос емес. Басқа логин таңдаңыз.');
  const now = new Date();
  const row = new Array(U_HEAD.length).fill('');
  row[COL['Логин']] = clean(d.login, 30).toLowerCase();
  row[COL['Тегі']] = clean(d.surname, 40);
  row[COL['Аты']] = clean(d.name, 40);
  row[COL['Тобы']] = clean(d.group, 20).toUpperCase();
  row[COL['Тіркелген']] = now;
  row[COL['Соңғы кіру']] = now;
  row[COL['Деңгей (0-5)']] = 0;
  row[COL['Оқылған тақырып']] = 0;
  row[COL['Тренажер']] = 0;
  row[COL['Презентация']] = 0;
  row[COL['Видео']] = 0;
  row[COL['Хэш']] = d.hash;
  row[COL['Прогресс (JSON)']] = JSON.stringify(parseProgress(''));
  sheet(SH_USERS).appendRow(row);
  return { user: userObj(row) };
}

function auth(d) {
  const u = findUser(d.login);
  if (!u || u.values[COL['Хэш']] !== d.hash) throw new Error('Логин немесе құпия сөз қате.');
  return u;
}

function login(d) {
  const u = auth(d);
  sheet(SH_USERS).getRange(u.row, COL['Соңғы кіру'] + 1).setValue(new Date());
  return { user: userObj(u.values) };
}

/** Студенттің серверде сақталған соңғы деректері (оқытушы өзгерткен аты, тобы, ашылған бөлімдер) */
function me(d) {
  const u = auth(d);
  return { user: userObj(u.values) };
}

function writeProgress(u, d) {
  const sh = sheet(SH_USERS);
  const s = d.summary || {};
  const vals = u.values.slice();
  // Оқытушы ашқан бөлімдерді тек сервер басқарады
  const stored = parseProgress(vals[COL['Прогресс (JSON)']]);
  const p = Object.assign({}, d.progress || {}, { unlocked: stored.unlocked });
  vals[COL['Соңғы кіру']] = new Date();
  vals[COL['Деңгей (0-5)']] = s.level || 0;
  SECTIONS.forEach(code => { vals[COL[code + ' (%)']] = (s.tests && s.tests[code] !== undefined) ? s.tests[code] : ''; });
  vals[COL['Оқылған тақырып']] = s.read || 0;
  vals[COL['Тренажер']] = s.trainers || 0;
  vals[COL['Презентация']] = s.slides || 0;
  vals[COL['Видео']] = s.videos || 0;
  vals[COL['Оқытушы ашқан бөлімдер']] = Object.keys(stored.unlocked || {}).join(', ');
  vals[COL['Прогресс (JSON)']] = JSON.stringify(p).slice(0, 45000);
  sh.getRange(u.row, 1, 1, U_HEAD.length).setValues([vals]);
  return p;
}

function saveProgress(d) {
  const u = auth(d);
  const p = writeProgress(u, d);
  return { ok: true, unlocked: p.unlocked };
}

function saveResult(d) {
  const u = auth(d);
  const r = d.result || {};
  sheet(SH_RESULTS).appendRow([new Date(), u.values[COL['Логин']], clean(r.fullname, 90), clean(r.group, 20), clean(r.section, 20),
    Number(r.score) || 0, Number(r.max) || 0, Number(r.percent) || 0, r.passed ? 'өтті' : 'өтпеді', clean(r.wrong, 60),
    Number(r.exits) || 0, Number(r.copies) || 0, Number(r.minutes) || 0, r.stopped ? 'тоқтатылды' : 'қалыпты']);
  writeProgress(u, d);
  return { ok: true };
}

function stats(d) {
  checkKey(d);
  const rs = sheet(SH_RESULTS);
  const users = allUsers().map(userObj);
  const results = rs.getLastRow() > 1 ? rs.getRange(2, 1, rs.getLastRow() - 1, R_HEAD.length).getValues().map(v => ({
    time: v[0], login: v[1], fullname: v[2], group: v[3], section: v[4], score: v[5], max: v[6], percent: v[7], passed: v[8] === 'өтті', wrong: v[9],
    exits: v[10], copies: v[11], minutes: v[12], stopped: v[13] === 'тоқтатылды'
  })) : [];
  return { users, results };
}

function deleteUser(d) {
  checkKey(d);
  const u = findUser(d.target);
  if (u) sheet(SH_USERS).deleteRow(u.row);
  return { ok: true };
}

/** Оқытушы: студенттің тегін, атын, тобын өзгерту */
function updateUser(d) {
  checkKey(d);
  const u = findUser(d.target);
  if (!u) throw new Error('Студент табылмады');
  const sh = sheet(SH_USERS);
  if (d.surname) sh.getRange(u.row, COL['Тегі'] + 1).setValue(clean(d.surname, 40));
  if (d.name) sh.getRange(u.row, COL['Аты'] + 1).setValue(clean(d.name, 40));
  if (d.group) sh.getRange(u.row, COL['Тобы'] + 1).setValue(clean(d.group, 20).toUpperCase());
  if (d.group || d.surname || d.name) {
    const v = sh.getRange(u.row, 1, 1, U_HEAD.length).getValues()[0];
    const rs = sheet(SH_RESULTS);
    if (rs.getLastRow() > 1) {
      const data = rs.getRange(2, 1, rs.getLastRow() - 1, 4).getValues();
      data.forEach((r, i) => {
        if (String(r[1]).toLowerCase() === String(d.target).toLowerCase()) {
          rs.getRange(i + 2, 3, 1, 2).setValues([[v[COL['Тегі']] + ' ' + v[COL['Аты']], v[COL['Тобы']]]]);
        }
      });
    }
  }
  return { ok: true };
}

/** Оқытушы: бүкіл топтың атауын өзгерту */
function renameGroup(d) {
  checkKey(d);
  const from = String(d.from || ''), to = clean(d.to, 20).toUpperCase();
  if (!from || !to) throw new Error('Топ атауы бос');
  const sh = sheet(SH_USERS);
  let n = 0;
  allUsers().forEach((v, i) => { if (String(v[COL['Тобы']]) === from) { sh.getRange(i + 2, COL['Тобы'] + 1).setValue(to); n++; } });
  const rs = sheet(SH_RESULTS);
  if (rs.getLastRow() > 1) {
    const g = rs.getRange(2, 4, rs.getLastRow() - 1, 1).getValues();
    rs.getRange(2, 4, g.length, 1).setValues(g.map(r => [String(r[0]) === from ? to : r[0]]));
  }
  return { ok: true, changed: n };
}

/** Оқытушы: студентке бөлімді ашу немесе қайта жабу */
function setUnlock(d) {
  checkKey(d);
  const u = findUser(d.target);
  if (!u) throw new Error('Студент табылмады');
  const p = parseProgress(u.values[COL['Прогресс (JSON)']]);
  if (d.open) p.unlocked[d.section] = new Date().toISOString(); else delete p.unlocked[d.section];
  const sh = sheet(SH_USERS);
  sh.getRange(u.row, COL['Прогресс (JSON)'] + 1).setValue(JSON.stringify(p));
  sh.getRange(u.row, COL['Оқытушы ашқан бөлімдер'] + 1).setValue(Object.keys(p.unlocked).join(', '));
  return { ok: true, unlocked: p.unlocked };
}

/** Оқытушы: бүкіл топқа бөлімді бірден ашу немесе қайта жабу */
function setUnlockGroup(d) {
  checkKey(d);
  const rows = allUsers();
  let n = 0;
  if (!rows.length) return { ok: true, changed: 0 };
  const now = new Date().toISOString();
  const json = [], open = [];
  rows.forEach(v => {
    let j = v[COL['Прогресс (JSON)']], o = v[COL['Оқытушы ашқан бөлімдер']];
    if (String(v[COL['Тобы']]).trim() === String(d.group)) {
      const p = parseProgress(j);
      if (d.open) p.unlocked[d.section] = now; else delete p.unlocked[d.section];
      j = JSON.stringify(p); o = Object.keys(p.unlocked).join(', '); n++;
    }
    json.push([j]); open.push([o]);
  });
  const sh = sheet(SH_USERS);
  sh.getRange(2, COL['Прогресс (JSON)'] + 1, rows.length, 1).setValues(json);
  sh.getRange(2, COL['Оқытушы ашқан бөлімдер'] + 1, rows.length, 1).setValues(open);
  return { ok: true, changed: n };
}
