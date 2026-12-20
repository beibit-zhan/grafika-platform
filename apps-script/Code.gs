/**
 * «Графика және жобалау» платформасы — Google Sheets серверлік бөлігі (Apps Script)
 * Орнату нұсқаулығы: README.md → «Google Таблицаны қосу»
 */

// !!! Оқытушы кілтін міндетті түрде өзгертіңіз !!!
const TEACHER_KEY = 'Grafika2026';

const SH_USERS = 'Студенттер';
const SH_RESULTS = 'Тест нәтижелері';
const SECTIONS = ['ОН 14.1', 'ОН 14.2', 'ОН 14.3', 'ОН 14.4', 'ОН 14.5'];
const U_HEAD = ['Логин', 'Тегі', 'Аты', 'Тобы', 'Тіркелген', 'Соңғы кіру', 'Деңгей (0-5)']
  .concat(SECTIONS.map(s => s + ' (%)'))
  .concat(['Оқылған тақырып', 'Тренажер', 'Хэш', 'Прогресс (JSON)']);
const R_HEAD = ['Уақыты', 'Логин', 'Аты-жөні', 'Тобы', 'Бөлім', 'Балл', 'Максимум', 'Пайыз', 'Нәтиже', 'Қате сұрақтар №'];
const COL = {}; U_HEAD.forEach((h, i) => COL[h] = i);

/** Бір рет қолмен іске қосыңыз: парақтарды жасайды */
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
  return json({ ok: true, service: 'Графика және жобалау API' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const fn = { register, login, saveProgress, saveResult, stats, deleteUser }[d.action];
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
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) { setup(); return SpreadsheetApp.getActive().getSheetByName(name); }
  return sh;
}

function findUser(login) {
  const sh = sheet(SH_USERS);
  const n = sh.getLastRow();
  if (n < 2) return null;
  const logins = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < logins.length; i++) {
    if (String(logins[i][0]).toLowerCase() === String(login).toLowerCase()) {
      return { row: i + 2, values: sh.getRange(i + 2, 1, 1, U_HEAD.length).getValues()[0] };
    }
  }
  return null;
}

function userObj(v) {
  return {
    login: v[COL['Логин']], surname: v[COL['Тегі']], name: v[COL['Аты']], group: v[COL['Тобы']],
    registered: v[COL['Тіркелген']], lastSeen: v[COL['Соңғы кіру']], progress: v[COL['Прогресс (JSON)']] || ''
  };
}

function clean(s, max) { return String(s || '').replace(/^[=+\-@]/, "'").trim().slice(0, max || 60); }

function register(d) {
  if (!d.login || !d.hash || !d.surname || !d.name || !d.group) throw new Error('Барлық өрістерді толтырыңыз');
  if (findUser(d.login)) throw new Error('Бұл логин бос емес. Басқа логин таңдаңыз.');
  const now = new Date();
  const row = new Array(U_HEAD.length).fill('');
  row[COL['Логин']] = clean(d.login, 30).toLowerCase();
  row[COL['Тегі']] = clean(d.surname, 40);
  row[COL['Аты']] = clean(d.name, 40);
  row[COL['Тобы']] = clean(d.group, 20);
  row[COL['Тіркелген']] = now;
  row[COL['Соңғы кіру']] = now;
  row[COL['Деңгей (0-5)']] = 0;
  row[COL['Оқылған тақырып']] = 0;
  row[COL['Тренажер']] = 0;
  row[COL['Хэш']] = d.hash;
  row[COL['Прогресс (JSON)']] = JSON.stringify({ read: {}, tests: {}, trainers: {} });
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

function writeProgress(u, d) {
  const sh = sheet(SH_USERS);
  const s = d.summary || {};
  const vals = u.values.slice();
  vals[COL['Соңғы кіру']] = new Date();
  vals[COL['Деңгей (0-5)']] = s.level || 0;
  SECTIONS.forEach(code => { vals[COL[code + ' (%)']] = (s.tests && s.tests[code] !== undefined) ? s.tests[code] : ''; });
  vals[COL['Оқылған тақырып']] = s.read || 0;
  vals[COL['Тренажер']] = s.trainers || 0;
  vals[COL['Прогресс (JSON)']] = JSON.stringify(d.progress || {}).slice(0, 45000);
  sh.getRange(u.row, 1, 1, U_HEAD.length).setValues([vals]);
}

function saveProgress(d) {
  const u = auth(d);
  writeProgress(u, d);
  return { ok: true };
}

function saveResult(d) {
  const u = auth(d);
  const r = d.result || {};
  sheet(SH_RESULTS).appendRow([new Date(), u.values[COL['Логин']], clean(r.fullname, 90), clean(r.group, 20), clean(r.section, 20),
    Number(r.score) || 0, Number(r.max) || 0, Number(r.percent) || 0, r.passed ? 'өтті' : 'өтпеді', clean(r.wrong, 60)]);
  writeProgress(u, d);
  return { ok: true };
}

function stats(d) {
  if (d.key !== TEACHER_KEY) throw new Error('Оқытушы кілті қате.');
  const us = sheet(SH_USERS), rs = sheet(SH_RESULTS);
  const users = us.getLastRow() > 1 ? us.getRange(2, 1, us.getLastRow() - 1, U_HEAD.length).getValues().map(userObj) : [];
  const results = rs.getLastRow() > 1 ? rs.getRange(2, 1, rs.getLastRow() - 1, R_HEAD.length).getValues().map(v => ({
    time: v[0], login: v[1], fullname: v[2], group: v[3], section: v[4], score: v[5], max: v[6], percent: v[7], passed: v[8] === 'өтті', wrong: v[9]
  })) : [];
  return { users, results };
}

function deleteUser(d) {
  if (d.key !== TEACHER_KEY) throw new Error('Оқытушы кілті қате.');
  const u = findUser(d.target);
  if (u) sheet(SH_USERS).deleteRow(u.row);
  return { ok: true };
}
