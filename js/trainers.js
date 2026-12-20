// =====================================================================
//  ИНТЕРАКТИВТІ ТРЕНАЖЕРЛАР
// =====================================================================
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = (x, d = 1) => (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toString().replace('.', ',');
  const num = v => parseFloat(String(v).replace(',', '.').replace(/\s/g, ''));
  const fb = (el, ok, msg) => { el.className = 'fb ' + (ok ? 'ok' : 'bad'); el.innerHTML = msg; };

  // ---------- three.js көмекшісі ----------
  async function threeScene(box, opts = {}) {
    const THREE = await import('three');
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    const w = box.clientWidth, h = box.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    box.innerHTML = ''; box.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(opts.bg || 0xeef0f7);
    const persp = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
    persp.position.set(6, 5, 7);
    const s = 4.2;
    const ortho = new THREE.OrthographicCamera(-s * w / h, s * w / h, s, -s, 0.1, 200);
    let camera = opts.ortho ? ortho : persp;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8888aa, 1.1));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6);
    dl.position.set(5, 9, 6); dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024);
    scene.add(dl);
    if (opts.grid !== false) { const g = new THREE.GridHelper(12, 12, 0x9aa0c0, 0xd0d3e6); scene.add(g); }
    const api = {
      THREE, scene, renderer, controls, persp, ortho, light: dl,
      get camera() { return camera; },
      useCamera(c) { camera = c; controls.object = c; controls.update(); },
      onFrame: null
    };
    const loop = () => {
      if (!box.isConnected) { renderer.dispose(); return; }
      controls.update(); api.onFrame && api.onFrame();
      renderer.render(scene, camera); requestAnimationFrame(loop);
    };
    loop();
    new ResizeObserver(() => {
      const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
      renderer.setSize(W, H); persp.aspect = W / H; persp.updateProjectionMatrix();
      ortho.left = -s * W / H; ortho.right = s * W / H; ortho.updateProjectionMatrix();
    }).observe(box);
    return api;
  }

  // ---------- RGB ----------
  function rgbToCmyk(r, g, b) {
    const R = r / 255, G = g / 255, B = b / 255, K = 1 - Math.max(R, G, B);
    if (K >= 1) return [0, 0, 0, 100];
    return [(1 - R - K) / (1 - K), (1 - G - K) / (1 - K), (1 - B - K) / (1 - K), K].map(x => Math.round(x * 100));
  }
  const hex = (r, g, b) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();

  const T = [];

  T.push({
    id: 'rgb', section: 'on1', topics: ['1.2'], icon: '🎨', title: 'Түс модельдері: RGB → HEX → CMYK',
    desc: 'Жүгірткілер арқылы түс араластырып, HEX және CMYK мәндерін бақылаңыз. «Түсті тап» ойынында берілген түсті RGB арқылы жинаңыз.',
    render(el, done) {
      let target = null;
      el.innerHTML = `<div class="grid g2"><div>
        ${['R', 'G', 'B'].map((c, i) => `<div class="slider-row"><b style="color:${['#dc2626', '#16a34a', '#2563eb'][i]}">${c}</b><input type="range" min="0" max="255" value="${[230, 120, 40][i]}" data-c="${i}"><span class="v"></span></div>`).join('')}
        <div class="tbl-wrap"><table class="tbl"><tr><th>HEX</th><td id="hx"></td></tr><tr><th>RGB</th><td id="rg"></td></tr><tr><th>CMYK, %</th><td id="cm"></td></tr></table></div>
        <div class="row"><button class="btn ghost sm" id="newT">🎯 Түсті тап</button><button class="btn sm hidden" id="chk">Тексеру</button></div>
        <div id="fb"></div></div>
        <div><div class="muted" style="font-size:14px">Сіздің түсіңіз</div><div class="swatch" id="sw"></div>
        <div id="tgtBox" class="hidden"><div class="muted" style="font-size:14px;margin-top:10px">Мақсатты түс</div><div class="swatch" id="tg"></div></div></div></div>`;
      const sl = $$('input[type=range]', el);
      const upd = () => {
        const [r, g, b] = sl.map(s => +s.value);
        sl.forEach(s => s.nextElementSibling.textContent = s.value);
        $('#sw', el).style.background = `rgb(${r},${g},${b})`;
        $('#hx', el).textContent = hex(r, g, b); $('#rg', el).textContent = `(${r}, ${g}, ${b})`;
        $('#cm', el).textContent = rgbToCmyk(r, g, b).join(' / ');
      };
      sl.forEach(s => s.oninput = upd); upd();
      $('#newT', el).onclick = () => {
        target = [rnd(0, 255), rnd(0, 255), rnd(0, 255)];
        $('#tg', el).style.background = `rgb(${target})`; $('#tgtBox', el).classList.remove('hidden');
        $('#chk', el).classList.remove('hidden'); $('#fb', el).innerHTML = '';
      };
      $('#chk', el).onclick = () => {
        const v = sl.map(s => +s.value);
        const d = Math.sqrt(v.reduce((a, x, i) => a + (x - target[i]) ** 2, 0));
        const acc = Math.max(0, Math.round(100 - d / 4.41));
        if (acc >= 90) { fb($('#fb', el), true, `Тамаша! Дәлдік ${acc}%. Мақсатты түс: ${hex(...target)} (${target.join(', ')})`); done(); }
        else fb($('#fb', el), false, `Дәлдік ${acc}%. 90%-ға жетуге тырысыңыз. Кеңес: ${v.map((x, i) => x < target[i] - 20 ? ['R', 'G', 'B'][i] + '↑' : x > target[i] + 20 ? ['R', 'G', 'B'][i] + '↓' : '').filter(Boolean).join(' ') || 'өте жақын!'}`);
      };
    }
  });

  // ---------- Сұрақ сериясы (жалпы) ----------
  function series(el, done, gen, total = 5) {
    let n = 0, score = 0, cur;
    const next = () => {
      if (n >= total) {
        el.innerHTML = `<div class="result-card"><div class="big">${score}/${total}</div><p>${score >= total - 1 ? 'Өте жақсы! Тренажер орындалды ✅' : 'Тағы бір рет жаттығып көріңіз.'}</p><button class="btn" id="again">Қайтадан</button></div>`;
        if (score >= total - 1) done();
        $('#again', el).onclick = () => { n = 0; score = 0; next(); };
        return;
      }
      cur = gen();
      el.innerHTML = `<div class="muted" style="font-size:14px">Сұрақ ${n + 1} / ${total} · Ұпай: ${score}</div>
        <div style="margin:10px 0 12px;font-size:17px">${cur.q}</div>
        ${cur.options ? `<div id="opts">${cur.options.map((o, i) => `<span class="chip" data-i="${i}">${o}</span>`).join('')}</div>`
          : `<div class="row"><input class="num-in" id="ans" placeholder="Жауап" inputmode="decimal"> <span>${cur.unit || ''}</span><button class="btn sm" id="ok">Тексеру</button></div>`}
        <div id="fb"></div><div id="nx" class="hidden" style="margin-top:10px"><button class="btn ghost sm" id="nextB">Келесі →</button></div>`;
      const finish = (ok, msg) => {
        if (ok) score++;
        fb($('#fb', el), ok, (ok ? '✔ Дұрыс! ' : '✘ Қате. ') + (msg || ''));
        $('#nx', el).classList.remove('hidden'); n++;
        $('#nextB', el).onclick = next;
      };
      if (cur.options) {
        $$('.chip', el).forEach(c => c.onclick = () => {
          if (!$('#nx', el).classList.contains('hidden')) return;
          const i = +c.dataset.i; const ok = i === cur.answer;
          c.classList.add(ok ? 'right' : 'wrong'); $$('.chip', el)[cur.answer].classList.add('right');
          finish(ok, cur.explain);
        });
      } else {
        const go = () => {
          if (!$('#nx', el).classList.contains('hidden')) return;
          const v = num($('#ans', el).value); if (isNaN(v)) return;
          const ok = Math.abs(v - cur.answer) <= (cur.tol != null ? cur.tol : 0.01);
          finish(ok, cur.explain);
        };
        $('#ok', el).onclick = go; $('#ans', el).onkeydown = e => e.key === 'Enter' && go(); $('#ans', el).focus({ preventScroll: true });
      }
    };
    next();
  }

  T.push({
    id: 'dpi', section: 'on1', topics: ['1.2'], icon: '🖨️', title: 'Баспаға арналған пиксель есептегіші',
    desc: 'Формат пен dpi бойынша кескіннің ең аз пиксель өлшемін есептеңіз: px = мм / 25,4 × dpi.',
    render(el, done) {
      const F = [['А4', 210, 297], ['А5', 148, 210], ['А6 ашықхат', 105, 148], ['визитка', 90, 50], ['фото 10×15 см', 100, 150], ['А3 плакат', 297, 420]];
      series(el, done, () => {
        const [n, w, h] = pick(F), dpi = pick([150, 300, 300, 600]), side = pick(['ені', 'биіктігі']);
        const mm = side === 'ені' ? w : h, ans = Math.round(mm / 25.4 * dpi);
        return { q: `${n} (${w}×${h} мм) ${dpi} dpi-да басылады. Кескіннің <b>${side}</b> неше пиксель болуы керек?`, unit: 'px', answer: ans, tol: 3,
          explain: `${mm} / 25,4 × ${dpi} ≈ <b>${ans} px</b>` };
      });
    }
  });

  T.push({
    id: 'scale', section: 'on1', topics: ['1.3', '4.4'], icon: '📏', title: 'Масштаб тренажері',
    desc: 'Нақты өлшемнен сызбадағы өлшемді және керісінше табыңыз. Есіңізде болсын: сызбада әрқашан нақты өлшем жазылады.',
    render(el, done) {
      series(el, done, () => {
        const sc = pick([[1, 2], [1, 5], [1, 10], [1, 20], [1, 50], [1, 100], [2, 1], [5, 1]]);
        const k = sc[0] / sc[1];
        if (Math.random() < .5) {
          const real = sc[1] >= 50 ? rnd(2, 15) * 1000 : sc[0] > 1 ? rnd(4, 30) : rnd(3, 30) * sc[1] * 2;
          return { q: `Нақты өлшемі <b>${real} мм</b>. ${sc[0]}:${sc[1]} масштабта сызбада неше мм болып сызылады?`, unit: 'мм', answer: real * k, tol: 0.05,
            explain: `${real} × ${sc[0]}/${sc[1]} = <b>${fmt(real * k, 2)} мм</b>` };
        }
        const draw = rnd(2, 20) * 5;
        return { q: `${sc[0]}:${sc[1]} масштабта сызылған кесінді <b>${draw} мм</b>. Нақты өлшемі қанша?`, unit: 'мм', answer: draw / k, tol: 0.05,
          explain: `${draw} × ${sc[1]}/${sc[0]} = <b>${fmt(draw / k, 2)} мм</b>` };
      });
    }
  });

  T.push({
    id: 'lines', section: 'on1', topics: ['1.3'], icon: '〰️', title: 'Сызба сызықтарын тану (ГОСТ 2.303)',
    desc: 'Суреттегі сызық түрін анықтаңыз және оның қолданылуын есте сақтаңыз.',
    render(el, done) {
      const L = [
        { n: 'Тұтас жуан негізгі', use: 'көрінетін контур', sw: 3.2, da: '' },
        { n: 'Тұтас жіңішке', use: 'өлшем және шығару сызықтары, штрихтау', sw: 1.2, da: '' },
        { n: 'Тұтас толқынды', use: 'үзу сызығы, көрініс пен тіліктің шекарасы', sw: 1.2, wave: true },
        { n: 'Үзік', use: 'көрінбейтін контур', sw: 1.6, da: '12 6' },
        { n: 'Жіңішке штрих-пунктир', use: 'осьтік және центр сызықтары', sw: 1.2, da: '26 5 3 5' },
        { n: 'Ажыратылған', use: 'қима мен тілік жазықтығының ізі', sw: 3.4, da: '', open: true }
      ];
      series(el, done, () => {
        const i = rnd(0, L.length - 1), l = L[i];
        let path = l.wave ? 'M10 40 ' + Array.from({ length: 12 }, (_, k) => `Q ${30 + k * 40} ${k % 2 ? 60 : 20} ${50 + k * 40} 40`).join(' ') : 'M10 40 H 490';
        const svg = l.open ? `<svg viewBox="0 0 500 80" style="width:100%;max-width:520px;background:#fff;border:1px solid var(--line);border-radius:10px"><path d="M20 40 H 90 M410 40 H 480" stroke="#111" stroke-width="${l.sw}"/></svg>`
          : `<svg viewBox="0 0 500 80" style="width:100%;max-width:520px;background:#fff;border:1px solid var(--line);border-radius:10px"><path d="${path}" fill="none" stroke="#111" stroke-width="${l.sw}" stroke-dasharray="${l.da || ''}"/></svg>`;
        const opts = shuffle(L.map((x, k) => k)).slice(0, 4);
        if (!opts.includes(i)) opts[rnd(0, 3)] = i;
        return { q: `${svg}<br>Бұл қандай сызық?`, options: opts.map(k => L[k].n), answer: opts.indexOf(i), explain: `«${l.n}» — ${l.use}.` };
      }, 6);
    }
  });

  // ---------- ОН 14.2 ----------
  T.push({
    id: 'bezier', section: 'on2', topics: ['1.2', '2.1', '2.2'], icon: '✒️', title: 'Безье қисығы',
    desc: 'Тірек нүктелер (P0, P3) мен бағыттаушы тұтқаларды (P1, P2) сүйреп, қисықты пунктир үлгіге сәйкестендіріңіз.',
    render(el, done) {
      el.innerHTML = `<canvas class="tr-canvas" width="900" height="420"></canvas>
        <div class="row" style="margin-top:10px"><button class="btn ghost sm" id="nt">Жаңа үлгі</button><button class="btn sm" id="ck">Тексеру</button><span class="muted" style="font-size:14px">Векторлық редакторларда (Inkscape, Figma, Illustrator) «Қалам/Pen» құралы осылай жұмыс істейді.</span></div><div id="fb"></div>`;
      const cv = $('canvas', el), ctx = cv.getContext('2d');
      let P = [[120, 320], [260, 80], [620, 80], [780, 320]], tgt, drag = -1;
      const newT = () => { tgt = [[rnd(60, 200), rnd(100, 360)], [rnd(150, 450), rnd(30, 390)], [rnd(450, 750), rnd(30, 390)], [rnd(700, 840), rnd(100, 360)]]; $('#fb', el).innerHTML = ''; draw(); };
      const bz = (Q, t) => [0, 1].map(k => (1 - t) ** 3 * Q[0][k] + 3 * (1 - t) ** 2 * t * Q[1][k] + 3 * (1 - t) * t * t * Q[2][k] + t ** 3 * Q[3][k]);
      function draw() {
        ctx.clearRect(0, 0, 900, 420);
        ctx.strokeStyle = '#eef0f7'; ctx.lineWidth = 1;
        for (let x = 0; x < 900; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 420); ctx.stroke(); }
        for (let y = 0; y < 420; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(900, y); ctx.stroke(); }
        if (tgt) { ctx.setLineDash([10, 8]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(...tgt[0]); ctx.bezierCurveTo(...tgt[1], ...tgt[2], ...tgt[3]); ctx.stroke(); ctx.setLineDash([]); }
        ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(...P[0]); ctx.lineTo(...P[1]); ctx.moveTo(...P[3]); ctx.lineTo(...P[2]); ctx.stroke();
        ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(...P[0]); ctx.bezierCurveTo(...P[1], ...P[2], ...P[3]); ctx.stroke();
        P.forEach((p, i) => {
          ctx.fillStyle = i === 0 || i === 3 ? '#4f46e5' : '#fff'; ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2.5;
          ctx.beginPath(); i === 0 || i === 3 ? ctx.rect(p[0] - 8, p[1] - 8, 16, 16) : ctx.arc(p[0], p[1], 8, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1b1f3b'; ctx.font = '15px Segoe UI'; ctx.fillText('P' + i, p[0] + 12, p[1] - 10);
        });
      }
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 420 / r.height]; };
      cv.onpointerdown = e => { const m = pos(e); drag = P.findIndex(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < 22); if (drag >= 0) cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (drag < 0) return; P[drag] = pos(e).map((v, k) => Math.max(5, Math.min(k ? 415 : 895, v))); draw(); };
      cv.onpointerup = () => drag = -1;
      $('#nt', el).onclick = newT;
      $('#ck', el).onclick = () => {
        let s = 0; for (let i = 0; i <= 40; i++) { const a = bz(P, i / 40), b = bz(tgt, i / 40); s += Math.hypot(a[0] - b[0], a[1] - b[1]); }
        const avg = s / 41;
        if (avg < 14) { fb($('#fb', el), true, `Керемет! Орташа ауытқу ${fmt(avg)} px.`); done(); }
        else fb($('#fb', el), false, `Орташа ауытқу ${fmt(avg)} px. 14 px-тен аз болуы керек.`);
      };
      newT();
    }
  });

  T.push({
    id: 'circle', section: 'on2', topics: ['2.2'], icon: '⭕', title: 'Шеңберді тең бөліктерге бөлу',
    desc: 'Бөліктер санын өзгертіп, хорданың (циркуль ерітіндісінің) ұзындығын бақылаңыз: a = 2R·sin(180°/n). n = 6 болғанда a = R.',
    render(el, done) {
      el.innerHTML = `<div class="grid g2"><div>
        <div class="slider-row"><b>n</b><input type="range" min="3" max="12" value="6" id="n"><span id="nv"></span></div>
        <div class="slider-row"><b>R, мм</b><input type="range" min="20" max="60" value="40" id="r"><span id="rv"></span></div>
        <div class="box task" id="inf"></div><hr style="border:0;border-top:1px solid var(--line)"><b>Тексеру</b><div id="quiz"></div></div>
        <svg viewBox="-70 -70 140 140" id="svg" style="width:100%;max-width:380px;background:#fff;border:1px solid var(--line);border-radius:12px"></svg></div>`;
      const upd = () => {
        const n = +$('#n', el).value, R = +$('#r', el).value;
        $('#nv', el).textContent = n; $('#rv', el).textContent = R;
        const a = 2 * R * Math.sin(Math.PI / n);
        const pts = Array.from({ length: n }, (_, i) => [R * Math.sin(2 * Math.PI * i / n), -R * Math.cos(2 * Math.PI * i / n)]);
        $('#svg', el).innerHTML = `<path d="M-66 0H66M0 -66V66" stroke="#94a3b8" stroke-width=".5" stroke-dasharray="6 2 1 2"/>
          <circle r="${R}" fill="none" stroke="#1b1f3b" stroke-width=".6"/>
          <polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="rgba(79,70,229,.08)" stroke="#4f46e5" stroke-width="1.2"/>
          ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.6" fill="#f59e0b"/>`).join('')}`;
        $('#inf', el).innerHTML = `n = ${n}, R = ${R} мм → хорда a = 2·${R}·sin(${fmt(180 / n, 1)}°) ≈ <b>${fmt(a, 1)} мм</b>${n === 6 ? '<br>👉 n = 6: циркуль ерітіндісі радиусқа тең!' : ''}`;
      };
      $('#n', el).oninput = upd; $('#r', el).oninput = upd; upd();
      series($('#quiz', el), done, () => {
        const n = pick([3, 4, 5, 6, 8, 12]), R = rnd(3, 12) * 5, a = 2 * R * Math.sin(Math.PI / n);
        return { q: `R = ${R} мм шеңберді ${n} тең бөлікке бөлу үшін циркуль ерітіндісі (хорда) қанша мм? (0,1 дәлдікпен)`, unit: 'мм', answer: a, tol: 0.15, explain: `a = 2·${R}·sin(${fmt(180 / n)}°) ≈ <b>${fmt(a)} мм</b>` };
      }, 4);
    }
  });

  T.push({
    id: 'views', section: 'on2', topics: ['2.4', '4.3'], icon: '🧊', title: 'Үш көрініс және аксонометрия (3D)',
    desc: 'Бөлшекті айналдырып қараңыз. Батырмалар арқылы алдынан, үстінен, сол жақтан көріністерге және изометрияға ауысыңыз.',
    render(el, done) {
      el.innerHTML = `<div class="row" style="margin-bottom:10px">
        <button class="btn light sm" data-v="front">Алдынан (бас көрініс)</button><button class="btn light sm" data-v="top">Үстінен</button>
        <button class="btn light sm" data-v="left">Сол жақтан</button><button class="btn light sm" data-v="iso">Изометрия</button><button class="btn light sm" data-v="free">Еркін (перспектива)</button></div>
        <div class="three-box" id="tb"></div><div class="box example" id="vinfo" style="margin-top:12px">Бас көрініс (алдынан) — сызбадағы негізгі кескін. Үстінен көрініс оның астында, сол жақтан көрініс оң жағында орналасады.</div>`;
      const seen = new Set();
      threeScene($('#tb', el), { ortho: true }).then(S => {
        const { THREE, scene } = S;
        const mat = new THREE.MeshStandardMaterial({ color: 0x8b9cf7, roughness: .5, metalness: .1 });
        const edgeMat = new THREE.LineBasicMaterial({ color: 0x1b1f3b });
        const g = new THREE.Group();
        const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat); e.position.copy(m.position); g.add(e); };
        add(new THREE.BoxGeometry(4, 1, 2.4), 0, .5, 0);
        add(new THREE.BoxGeometry(1.2, 2, 2.4), -1.4, 2, 0);
        add(new THREE.CylinderGeometry(.55, .55, 1.2, 32), 1.1, 1.6, 0);
        scene.add(g);
        const views = {
          front: [[0, 1.5, 20], 'Бас көрініс (алдынан): ені мен биіктігі көрінеді.'],
          top: [[0, 20, 0.001], 'Үстінен көрініс: ені мен тереңдігі. Сызбада бас көріністің астында орналасады.'],
          left: [[-20, 1.5, 0], 'Сол жақтан көрініс: биіктігі мен тереңдігі. Сызбада бас көріністің оң жағында орналасады.'],
          iso: [[12, 12 * Math.tan(Math.PI / 6) * Math.SQRT2 * .816, 12], 'Изометрия: осьтер арасы 120°, барлық осьтер бойынша коэффициент бірдей (1).']
        };
        $$('[data-v]', el).forEach(b => b.onclick = () => {
          const v = b.dataset.v; seen.add(v);
          if (v === 'free') { S.useCamera(S.persp); S.persp.position.set(6, 5, 7); $('#vinfo', el).textContent = 'Перспектива: параллель сызықтар жоғалу нүктесіне жиналады.'; }
          else { S.useCamera(S.ortho); S.ortho.position.set(...views[v][0]); S.ortho.up.set(0, 1, 0); if (v === 'top') S.ortho.up.set(0, 0, -1); S.controls.target.set(0, 1.2, 0); S.ortho.lookAt(0, 1.2, 0); S.controls.update(); $('#vinfo', el).textContent = views[v][1]; }
          if (seen.size >= 4) done();
        });
        S.ortho.position.set(...views.iso[0]); S.controls.target.set(0, 1.2, 0);
      }).catch(e => $('#tb', el).innerHTML = '<div class="info" style="margin:20px">3D жүктелмеді: интернет байланысын тексеріңіз.</div>');
    }
  });

  T.push({
    id: 'bleed', section: 'on2', topics: ['2.2', '2.3'], icon: '🪪', title: 'Визитка және bleed (шығыңқы аймақ)',
    desc: 'Макеттің соңғы өлшеміне әр жағынан bleed қосып, құжат өлшемін есептеңіз.',
    render(el, done) {
      series(el, done, () => {
        const it = pick([['Визитка', 90, 50], ['Визитка (евро)', 85, 55], ['А6 ашықхат', 105, 148], ['А5 мәзір', 148, 210], ['DL флаер', 99, 210]]);
        const b = pick([2, 3]), side = pick(['ені', 'биіктігі']), v = (side === 'ені' ? it[1] : it[2]) + 2 * b;
        return { q: `${it[0]} ${it[1]}×${it[2]} мм, bleed ${b} мм. Құжаттың <b>${side}</b> қанша мм?`, unit: 'мм', answer: v, tol: 0.01, explain: `${side === 'ені' ? it[1] : it[2]} + 2·${b} = <b>${v} мм</b>` };
      }, 4);
    }
  });

  // ---------- ОН 14.3 ----------
  T.push({
    id: 'studio', section: 'on3', topics: ['3.1', '3.2', '3.4'], icon: '🧱', title: '3D студия: примитивтер, трансформация, бейнелеу режимдері',
    desc: 'Қарапайым денелерді қосып, оларды жылжытыңыз (G), бұраңыз (R), масштабтаңыз (S). Каркас, тұтас, материал режимдерін салыстырыңыз. Тапсырма: 3 дене қосып, кемінде біреуін түрлендіріп, 3 режимді қараңыз.',
    render(el, done) {
      el.innerHTML = `<div class="row" style="margin-bottom:10px">
        <button class="btn light sm" data-add="box">＋ Куб</button><button class="btn light sm" data-add="sphere">＋ Сфера</button>
        <button class="btn light sm" data-add="cyl">＋ Цилиндр</button><button class="btn light sm" data-add="cone">＋ Конус</button>
        <button class="btn light sm" data-add="torus">＋ Тор</button><button class="btn light sm" data-add="del">🗑 Өшіру</button></div>
        <div class="grid" style="grid-template-columns:1fr 260px">
        <div class="three-box" id="tb"></div>
        <div><b>Таңдалған: <span id="selN">—</span></b>
          <div id="tf"></div>
          <div style="margin-top:12px"><b>Бейнелеу режимі</b><br>
          ${[['wire', 'Каркас'], ['solid', 'Тұтас'], ['mat', 'Материал'], ['render', 'Рендер']].map(m => `<span class="chip" data-mode="${m[0]}">${m[1]}</span>`).join('')}</div>
          <div class="muted" style="font-size:13px;margin-top:10px">Тінтуірмен: сол батырма — айналдыру, дөңгелек — жақындату, оң батырма — жылжыту. Нысанды басып таңдаңыз.</div>
          <div id="chk" style="font-size:14px;margin-top:10px"></div></div></div>`;
      const box = $('#tb', el);
      threeScene(box).then(S => {
        const { THREE, scene } = S;
        const objs = []; let sel = null, mode = 'mat';
        const st = { added: 0, transformed: false, modes: new Set(['mat']) };
        const colors = [0xf472b6, 0x60a5fa, 0xfbbf24, 0x34d399, 0xa78bfa];
        const geos = { box: () => new THREE.BoxGeometry(1.4, 1.4, 1.4), sphere: () => new THREE.SphereGeometry(.9, 32, 20), cyl: () => new THREE.CylinderGeometry(.8, .8, 1.6, 32), cone: () => new THREE.ConeGeometry(.9, 1.7, 32), torus: () => new THREE.TorusGeometry(.8, .3, 20, 48) };
        const names = { box: 'Куб', sphere: 'Сфера', cyl: 'Цилиндр', cone: 'Конус', torus: 'Тор' };
        const applyMode = m => {
          objs.forEach(o => {
            o.material.wireframe = m === 'wire'; o.material.flatShading = m === 'solid';
            o.material.color.set(m === 'solid' || m === 'wire' ? 0xbfc4d6 : o.userData.color);
            o.material.roughness = m === 'render' ? .25 : .6; o.material.needsUpdate = true;
          });
          S.renderer.shadowMap.enabled = m === 'render'; S.light.intensity = m === 'render' ? 2.2 : 1.6;
          scene.background = new THREE.Color(m === 'render' ? 0x20243f : 0xeef0f7);
          $$('[data-mode]', el).forEach(c => c.classList.toggle('sel', c.dataset.mode === m));
        };
        const tfUI = () => {
          if (!sel) { $('#tf', el).innerHTML = '<div class="muted" style="font-size:14px">Нысанды таңдаңыз</div>'; $('#selN', el).textContent = '—'; return; }
          $('#selN', el).textContent = sel.userData.name;
          const row = (k, lab, min, max, stp, val) => `<div class="slider-row" style="grid-template-columns:60px 1fr 40px"><span style="font-size:13px">${lab}</span><input type="range" min="${min}" max="${max}" step="${stp}" value="${val}" data-k="${k}"><span style="font-size:12px"></span></div>`;
          $('#tf', el).innerHTML = row('px', 'X', -5, 5, .1, sel.position.x) + row('py', 'Y', 0, 5, .1, sel.position.y) + row('pz', 'Z', -5, 5, .1, sel.position.z)
            + row('ry', 'Бұру°', 0, 360, 1, Math.round(sel.rotation.y * 180 / Math.PI)) + row('s', 'Масштаб', .3, 3, .05, sel.scale.x);
          $$('#tf input', el).forEach(i => {
            const show = () => i.nextElementSibling.textContent = (+i.value).toFixed(i.step < 1 ? 1 : 0);
            show();
            i.oninput = () => {
              const v = +i.value, k = i.dataset.k; show(); st.transformed = true;
              if (k === 'px') sel.position.x = v; if (k === 'py') sel.position.y = v; if (k === 'pz') sel.position.z = v;
              if (k === 'ry') sel.rotation.y = v * Math.PI / 180; if (k === 's') sel.scale.setScalar(v);
              check();
            };
          });
        };
        const select = o => { if (sel) sel.material.emissive.set(0); sel = o; if (o) o.material.emissive.set(0x222266); tfUI(); };
        const check = () => {
          $('#chk', el).innerHTML = `${st.added >= 3 ? '✅' : '⬜'} 3 дене қосу (${st.added})<br>${st.transformed ? '✅' : '⬜'} Түрлендіру<br>${st.modes.size >= 3 ? '✅' : '⬜'} 3 режимді қарау (${st.modes.size})`;
          if (st.added >= 3 && st.transformed && st.modes.size >= 3 && !st.done) { st.done = true; done(); }
        };
        $$('[data-add]', el).forEach(b => b.onclick = () => {
          const t = b.dataset.add;
          if (t === 'del') { if (sel) { scene.remove(sel); objs.splice(objs.indexOf(sel), 1); select(null); } return; }
          const c = colors[objs.length % colors.length];
          const m = new THREE.Mesh(geos[t](), new THREE.MeshStandardMaterial({ color: c, roughness: .6 }));
          m.userData = { name: names[t] + ' ' + (objs.length + 1), color: c };
          m.castShadow = m.receiveShadow = true;
          m.position.set(rnd(-30, 30) / 10, t === 'torus' ? .3 : .9, rnd(-25, 25) / 10);
          if (t === 'torus') m.rotation.x = Math.PI / 2;
          scene.add(m); objs.push(m); st.added++; select(m); applyMode(mode); check();
        });
        $$('[data-mode]', el).forEach(c => c.onclick = () => { mode = c.dataset.mode; st.modes.add(mode); applyMode(mode); check(); });
        const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down;
        S.renderer.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
        S.renderer.domElement.addEventListener('pointerup', e => {
          if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
          const r = S.renderer.domElement.getBoundingClientRect();
          mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
          ray.setFromCamera(mv, S.camera); const h = ray.intersectObjects(objs)[0]; select(h ? h.object : null);
        });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: .25 }));
        floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
        $('[data-add=box]', el).click(); st.added = 1; applyMode('mat'); check();
      }).catch(() => box.innerHTML = '<div class="info" style="margin:20px">3D жүктелмеді: интернет байланысын тексеріңіз.</div>');
    }
  });

  T.push({
    id: 'lathe', section: 'on3', topics: ['3.3'], icon: '🏺', title: 'Revolve (айналдыру): профильден кесе/ваза жасау',
    desc: 'Сол жақтағы профиль нүктелерін сүйреңіз — 3D модель ось айналасында айналу арқылы бірден жаңарады. Сегмент санын өзгертіп, полигон торын бақылаңыз.',
    render(el, done) {
      el.innerHTML = `<div class="grid" style="grid-template-columns:minmax(200px,300px) 1fr">
        <div><canvas class="tr-canvas" width="300" height="400"></canvas>
        <div class="slider-row" style="grid-template-columns:80px 1fr 36px"><span>Сегмент</span><input type="range" min="3" max="64" value="40" id="seg"><span id="sv">40</span></div>
        <label style="font-size:14px"><input type="checkbox" id="wf"> Каркас (тор) режимі</label></div>
        <div class="three-box" id="tb"></div></div>`;
      const cv = $('canvas', el), ctx = cv.getContext('2d');
      let P = [[10, 380], [120, 380], [135, 330], [110, 240], [130, 120], [150, 40]], drag = -1, moved = 0, S, mesh;
      const draw = () => {
        ctx.clearRect(0, 0, 300, 400);
        ctx.setLineDash([8, 4, 2, 4]); ctx.strokeStyle = '#94a3b8'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(10, 400); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#64748b'; ctx.font = '12px Segoe UI'; ctx.fillText('айналу осі', 16, 14);
        ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 3; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke();
        P.forEach(p => { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.fill(); ctx.stroke(); });
      };
      const rebuild = () => {
        if (!S) return; const { THREE } = S;
        const pts = P.map(p => new THREE.Vector2((p[0] - 10) / 90, (400 - p[1]) / 90));
        const geo = new THREE.LatheGeometry(pts, +$('#seg', el).value);
        if (mesh) { mesh.geometry.dispose(); mesh.geometry = geo; }
        else { mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: .25, side: THREE.DoubleSide })); mesh.castShadow = true; S.scene.add(mesh); }
        mesh.material.wireframe = $('#wf', el).checked;
      };
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 400 / r.height]; };
      cv.onpointerdown = e => { const m = pos(e); drag = P.findIndex(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < 16); if (drag >= 0) cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (drag < 0) return; const m = pos(e); P[drag] = [Math.max(10, Math.min(290, m[0])), Math.max(5, Math.min(395, m[1]))]; draw(); rebuild(); if (++moved === 30) done(); };
      cv.onpointerup = () => drag = -1;
      $('#seg', el).oninput = () => { $('#sv', el).textContent = $('#seg', el).value; rebuild(); };
      $('#wf', el).onchange = rebuild;
      draw();
      threeScene($('#tb', el)).then(s => { S = s; S.persp.position.set(6, 5.5, 8); S.controls.target.set(0, 2, 0); rebuild(); })
        .catch(() => $('#tb', el).innerHTML = '<div class="info" style="margin:20px">3D жүктелмеді: интернет байланысын тексеріңіз.</div>');
    }
  });

  T.push({
    id: 'array', section: 'on3', topics: ['3.3'], icon: '🎂', title: 'Массив модификаторы: торттағы жидектер',
    desc: 'Бір жидекті шеңбер бойымен көшіріп (Array/Circular array), торттың безендіруін жасаңыз. Көшірмелер санын және радиусын өзгертіңіз. Тапсырма: 12 жидек орналастырыңыз.',
    render(el, done) {
      el.innerHTML = `<div class="slider-row"><span>Саны</span><input type="range" min="1" max="24" value="6" id="n"><span id="nv">6</span></div>
        <div class="slider-row"><span>Радиус</span><input type="range" min="0.6" max="1.8" step="0.05" value="1.4" id="r"><span id="rv">1.4</span></div>
        <div class="three-box" id="tb"></div><div id="fb"></div>`;
      threeScene($('#tb', el)).then(S => {
        const { THREE, scene } = S;
        const cake = new THREE.Group();
        const l1 = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0xfde7c8, roughness: .7 }));
        l1.position.y = .6; const l2 = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, .15, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .15 }));
        l2.position.y = 1.25; cake.add(l1, l2); l1.castShadow = true; scene.add(cake);
        const berries = new THREE.Group(); scene.add(berries);
        const bgeo = new THREE.SphereGeometry(.18, 24, 16), bmat = new THREE.MeshStandardMaterial({ color: 0xd61f45, roughness: .2 });
        const upd = () => {
          const n = +$('#n', el).value, r = +$('#r', el).value; $('#nv', el).textContent = n; $('#rv', el).textContent = r;
          berries.clear();
          for (let i = 0; i < n; i++) { const b = new THREE.Mesh(bgeo, bmat); const a = i / n * Math.PI * 2; b.position.set(Math.cos(a) * r, 1.48, Math.sin(a) * r); berries.add(b); }
          if (n === 12) { fb($('#fb', el), true, 'Дұрыс! Blender-де бұл Array модификаторы + Empty нысанының бұрылысы (360°/12 = 30°) арқылы жасалады.'); done(); }
          else $('#fb', el).innerHTML = `<div class="fb" style="background:var(--brand-soft)">Көшірмелер арасындағы бұрыш: 360° / ${n} = ${fmt(360 / n)}°</div>`;
        };
        $('#n', el).oninput = upd; $('#r', el).oninput = upd; upd();
        S.persp.position.set(3.5, 4.5, 5);
      }).catch(() => $('#tb', el).innerHTML = '<div class="info" style="margin:20px">3D жүктелмеді.</div>');
    }
  });

  T.push({
    id: 'pbr', section: 'on3', topics: ['3.4', '3.5'], icon: '✨', title: 'PBR материал зертханасы',
    desc: 'Base Color, Roughness, Metallic және мөлдірлік параметрлерін өзгертіп, материалдың қалай өзгеретінін көріңіз. Дайын үлгілерді салыстырыңыз, соңында сұрақтарға жауап беріңіз.',
    render(el, done) {
      el.innerHTML = `<div class="grid" style="grid-template-columns:1fr 280px"><div class="three-box" id="tb"></div><div>
        <div>${[['Глазурь', '#7c2d12', .12, 0, 0], ['Фарфор', '#f8fafc', .25, 0, 0], ['Болат кастрюль', '#cbd5e1', .3, 1, 0], ['Нан қыртысы', '#b45309', .85, 0, 0], ['Желе', '#ef4444', .05, 0, .8], ['Алтын', '#facc15', .2, 1, 0]].map(p => `<span class="chip" data-p='${JSON.stringify(p)}'>${p[0]}</span>`).join('')}</div>
        <div style="margin-top:8px">Base Color <input type="color" id="c" value="#f472b6"></div>
        <div class="slider-row" style="grid-template-columns:90px 1fr 36px"><span>Roughness</span><input type="range" id="ro" min="0" max="1" step=".01" value=".4"><span></span></div>
        <div class="slider-row" style="grid-template-columns:90px 1fr 36px"><span>Metallic</span><input type="range" id="me" min="0" max="1" step=".01" value="0"><span></span></div>
        <div class="slider-row" style="grid-template-columns:90px 1fr 36px"><span>Мөлдірлік</span><input type="range" id="tr" min="0" max="1" step=".01" value="0"><span></span></div>
        <div class="muted" style="font-size:13px">Roughness: 0 – айна, 1 – күңгірт. Metallic: 1 – металл, 0 – металл емес.</div></div></div>
        <h3 style="margin-top:18px">Тексеру</h3><div id="quiz"></div>`;
      threeScene($('#tb', el), { bg: 0x2a2e4a }).then(S => {
        const { THREE, scene } = S;
        const env = new THREE.PMREMGenerator(S.renderer);
        import('three/addons/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => { scene.environment = env.fromScene(new RoomEnvironment(), .04).texture; });
        const mat = new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: .4, metalness: 0 });
        const sph = new THREE.Mesh(new THREE.SphereGeometry(1.4, 64, 40), mat); sph.position.y = 1.5; scene.add(sph);
        const tor = new THREE.Mesh(new THREE.TorusKnotGeometry(.5, .17, 128, 24), mat); tor.position.set(2.6, 1.2, 0); scene.add(tor);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x22c55e })); back.position.set(-.2, .5, -2.2); scene.add(back);
        const sync = () => {
          mat.color.set($('#c', el).value); mat.roughness = +$('#ro', el).value; mat.metalness = +$('#me', el).value;
          const t = +$('#tr', el).value; mat.transmission = t; mat.thickness = 1.5; mat.ior = 1.35;
          $$('.slider-row input', el).forEach(i => i.nextElementSibling.textContent = (+i.value).toFixed(2));
        };
        $$('input', el).forEach(i => i.oninput = sync); sync();
        $$('[data-p]', el).forEach(c => c.onclick = () => {
          const p = JSON.parse(c.dataset.p); $('#c', el).value = p[1]; $('#ro', el).value = p[2]; $('#me', el).value = p[3]; $('#tr', el).value = p[4]; sync();
          $$('[data-p]', el).forEach(x => x.classList.toggle('sel', x === c));
        });
        S.onFrame = () => { tor.rotation.y += .01; };
      }).catch(() => $('#tb', el).innerHTML = '<div class="info" style="margin:20px">3D жүктелмеді.</div>');
      const Q = [
        { q: 'Глазурьдің жылтыр беті үшін Roughness мәні қандай болуы керек?', options: ['0,1–0,2', '0,7–0,9', '1,0'], answer: 0 },
        { q: 'Кастрюльдің (болат) Metallic мәні:', options: ['0', '0,5', '1'], answer: 2 },
        { q: 'Желе, ірімшік, жүзім шынайы көрінуі үшін маңызды параметр:', options: ['Metallic', 'Subsurface Scattering (жарықтың ішкі шашырауы)', 'Normal map'], answer: 1 },
        { q: 'Нан қыртысының күңгірт беті үшін Roughness:', options: ['0,05', '0,3', '0,7–0,9'], answer: 2 }
      ];
      let qi = 0; series($('#quiz', el), done, () => Q[qi++ % Q.length], 4);
    }
  });

  // ---------- ОН 14.4 ----------
  function sorter(el, done, items, note) {
    let order = shuffle(items.map((_, i) => i));
    while (order.every((v, i) => v === i)) order = shuffle(order);
    el.innerHTML = `<ul class="sort-list"></ul><div class="row" style="margin-top:10px"><button class="btn sm" id="ck">Тексеру</button><button class="btn ghost sm" id="mix">Араластыру</button></div><div id="fb"></div>`;
    const ul = $('ul', el);
    const draw = () => {
      ul.innerHTML = order.map((k, pos) => `<li draggable="true" data-pos="${pos}"><span class="h">⠿</span><span style="flex:1">${items[k]}</span>
        <button class="btn light sm" data-up="${pos}">▲</button><button class="btn light sm" data-dn="${pos}">▼</button></li>`).join('');
      let from = null;
      $$('li', ul).forEach(li => {
        li.ondragstart = () => { from = +li.dataset.pos; li.classList.add('drag'); };
        li.ondragend = () => li.classList.remove('drag');
        li.ondragover = e => e.preventDefault();
        li.ondrop = e => { e.preventDefault(); const to = +li.dataset.pos; const [x] = order.splice(from, 1); order.splice(to, 0, x); draw(); };
      });
      $$('[data-up]', ul).forEach(b => b.onclick = () => { const p = +b.dataset.up; if (p > 0) { [order[p - 1], order[p]] = [order[p], order[p - 1]]; draw(); } });
      $$('[data-dn]', ul).forEach(b => b.onclick = () => { const p = +b.dataset.dn; if (p < order.length - 1) { [order[p + 1], order[p]] = [order[p], order[p + 1]]; draw(); } });
    };
    draw();
    $('#mix', el).onclick = () => { order = shuffle(order); draw(); $('#fb', el).innerHTML = ''; };
    $('#ck', el).onclick = () => {
      const right = order.filter((v, i) => v === i).length;
      $$('li', ul).forEach((li, i) => li.style.borderColor = order[i] === i ? 'var(--ok)' : 'var(--bad)');
      if (right === items.length) { fb($('#fb', el), true, 'Барлығы дұрыс! ' + (note || '')); done(); }
      else fb($('#fb', el), false, `${right} / ${items.length} орында тұр. Қызыл жолдардың орнын ауыстырыңыз.`);
    };
  }
  function classify(el, done, cats, items) {
    let cur = null, ok = 0;
    const list = shuffle(items);
    el.innerHTML = `<div class="muted" style="font-size:14px">Алдымен нысанды, содан кейін санатты таңдаңыз.</div>
      <div id="it" style="margin:10px 0">${list.map((x, i) => `<span class="chip" data-i="${i}">${x[0]}</span>`).join('')}</div>
      <div class="grid g3" id="cats">${cats.map((c, k) => `<div class="card" data-c="${k}" style="padding:12px;cursor:pointer;min-height:90px"><b>${c}</b><div class="got" style="margin-top:6px"></div></div>`).join('')}</div><div id="fb"></div>`;
    $$('#it .chip', el).forEach(ch => ch.onclick = () => { $$('#it .chip', el).forEach(x => x.classList.remove('sel')); ch.classList.add('sel'); cur = +ch.dataset.i; });
    $$('#cats [data-c]', el).forEach(cd => cd.onclick = () => {
      if (cur == null) return;
      const it = list[cur], k = +cd.dataset.c, chip = $(`#it .chip[data-i="${cur}"]`, el);
      if (it[1] === k) {
        chip.classList.remove('sel'); chip.classList.add('done'); ok++;
        cd.querySelector('.got').insertAdjacentHTML('beforeend', `<span class="chip right" style="font-size:12px">${it[0]}</span>`);
        fb($('#fb', el), true, it[2] || 'Дұрыс!');
        if (ok === list.length) { fb($('#fb', el), true, 'Барлығы дұрыс жіктелді! ✅'); done(); }
      } else { chip.classList.add('wrong'); setTimeout(() => chip.classList.remove('wrong'), 600); fb($('#fb', el), false, 'Қате санат. Анықтаманы еске түсіріңіз.'); }
      cur = null;
    });
  }

  T.push({
    id: 'product', section: 'on4', topics: ['4.1'], icon: '🔩', title: 'Бұйым түрлері (ГОСТ 2.101)',
    desc: 'Бұйымдарды санаттарға жіктеңіз: бөлшек, құрастыру бірлігі, кешен, жиынтық.',
    render(el, done) {
      classify(el, done, ['Бөлшек', 'Құрастыру бірлігі', 'Кешен', 'Жиынтық'], [
        ['Бір болат табақтан жасалған пышақ жүзі', 0, 'Бөлшек — бір маркалы материалдан құрастырусыз жасалған.'],
        ['Бұранда (болт)', 0], ['Кесу тақтасы (бір ағаштан)', 0],
        ['Пышақ (жүз + тұтқа + тойтармалар)', 1, 'Құрастыру бірлігі — бөліктері құрастыру арқылы қосылған.'],
        ['Ет тартқыш', 1], ['Қабырға сөресі (бұрандамен қосылған)', 1],
        ['Ас үйдің технологиялық желісі (бірнеше машина бірге жұмыс істейді)', 2, 'Кешен — өзара байланысты функцияларды орындайтын бірнеше бұйым.'],
        ['Автоматты нан пісіру желісі', 2],
        ['Миксердің қосалқы саптамалар жинағы', 3, 'Жиынтық — көмекші сипаттағы бұйымдар жиыны.'],
        ['Аспаздың құралдар жиынтығы (қаптамада)', 3]
      ]);
    }
  });

  T.push({
    id: 'thread', section: 'on4', topics: ['4.2'], icon: '🪛', title: 'Бұранда белгісін оқу',
    desc: 'Метрлік бұранданың белгісін оқып үйреніңіз: M12 — номиналды диаметр 12 мм, ірі қадам; M12×1,25 — ұсақ қадам 1,25 мм.',
    render(el, done) {
      const coarse = { 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 16: 2, 20: 2.5 };
      const fine = { 6: .75, 8: 1, 10: 1.25, 12: 1.25, 16: 1.5, 20: 1.5 };
      series(el, done, () => {
        const d = pick([6, 8, 10, 12, 16, 20]), isFine = Math.random() < .6, p = isFine ? fine[d] : coarse[d];
        const lab = isFine ? `M${d}×${fmt(p, 2)}` : `M${d}`;
        const t = rnd(0, 2);
        if (t === 0) return { q: `<b style="font-size:22px">${lab}</b> белгісіндегі номиналды диаметр қанша?`, unit: 'мм', answer: d, explain: `M әрпінен кейінгі сан — сыртқы (номиналды) диаметр: ${d} мм.` };
        if (t === 1 && isFine) return { q: `<b style="font-size:22px">${lab}</b> белгісіндегі ${fmt(p, 2)} нені білдіреді?`, options: ['Бұранда ұзындығы', 'Бұранда қадамы (ұсақ)', 'Ішкі диаметр', 'Бұранда кірістерінің саны'], answer: 1, explain: 'Көбейту белгісінен кейін ұсақ қадам жазылады (мм).' };
        return { q: `<b style="font-size:22px">${lab}</b> — бұранданың қадамы қандай?`, options: ['Ірі (белгіленбейді)', 'Ұсақ (белгіде көрсетілген)'], answer: isFine ? 1 : 0, explain: isFine ? `Қадам ${fmt(p, 2)} мм — ұсақ қадам белгіде жазылады.` : `Ірі қадам белгіде жазылмайды (M${d} үшін ${fmt(coarse[d], 2)} мм).` };
      }, 5);
    }
  });

  T.push({
    id: 'spec', section: 'on4', topics: ['4.2', '5.4'], icon: '📋', title: 'Спецификация бөлімдерінің реті',
    desc: 'Спецификация бөлімдерін ГОСТ 2.106 бойынша дұрыс ретпен орналастырыңыз (сүйреңіз немесе ▲▼ батырмаларын басыңыз).',
    render(el, done) {
      sorter(el, done, ['Құжаттама', 'Кешендер', 'Құрастыру бірліктері', 'Бөлшектер', 'Стандартты бұйымдар', 'Басқа бұйымдар', 'Материалдар', 'Жиынтықтар'],
        '«Бөлшектер» бөлімінен кейін «Стандартты бұйымдар» келеді.');
    }
  });

  T.push({
    id: 'chart', section: 'on4', topics: ['4.5'], icon: '📊', title: 'Диаграмма түрін таңдау',
    desc: 'Жағдаятқа ең қолайлы диаграмма түрін таңдаңыз. Таңдағаннан кейін үлгі диаграмма көрсетіледі.',
    render(el, done) {
      const types = ['Бағанды', 'Сызықтық', 'Дөңгелек', 'Шашыраңқы (нүктелі)'];
      const S = [
        ['Кафенің 6 ай бойынша сатылым көлемінің өзгерісі', 1], ['Тағамдағы ақуыз / май / көмірсу үлесі', 2],
        ['5 тағамның калориялылығын салыстыру', 0], ['Тағам бағасы мен сатылым саны арасындағы байланыс', 3],
        ['Апта күндері бойынша келушілер санының динамикасы', 1], ['Мәзірдегі санаттардың (салат, ыстық, десерт) үлесі', 2],
        ['Үш филиалдың айлық табысын салыстыру', 0]
      ];
      const svg = t => {
        const d = [40, 65, 52, 80, 70, 90];
        if (t === 0) return `<svg viewBox="0 0 300 140" style="width:100%;max-width:360px">${d.slice(0, 5).map((v, i) => `<rect x="${20 + i * 55}" y="${130 - v * 1.3}" width="38" height="${v * 1.3}" rx="4" fill="#6366f1"/>`).join('')}<line x1="10" y1="130" x2="295" y2="130" stroke="#999"/></svg>`;
        if (t === 1) return `<svg viewBox="0 0 300 140" style="width:100%;max-width:360px"><polyline points="${d.map((v, i) => `${20 + i * 52},${130 - v * 1.3}`).join(' ')}" fill="none" stroke="#6366f1" stroke-width="3"/>${d.map((v, i) => `<circle cx="${20 + i * 52}" cy="${130 - v * 1.3}" r="4" fill="#f59e0b"/>`).join('')}<line x1="10" y1="130" x2="295" y2="130" stroke="#999"/></svg>`;
        if (t === 2) { const v = [30, 25, 45], c = ['#6366f1', '#f59e0b', '#10b981']; let a = 0; return `<svg viewBox="-70 -70 140 140" style="width:100%;max-width:200px">${v.map((x, i) => { const a0 = a; a += x / 100 * Math.PI * 2; const l = x > 50 ? 1 : 0; return `<path d="M0 0 L${60 * Math.cos(a0)} ${60 * Math.sin(a0)} A60 60 0 ${l} 1 ${60 * Math.cos(a)} ${60 * Math.sin(a)}Z" fill="${c[i]}"/>`; }).join('')}</svg>`; }
        return `<svg viewBox="0 0 300 140" style="width:100%;max-width:360px">${Array.from({ length: 18 }, (_, i) => `<circle cx="${20 + i * 15 + rnd(-5, 5)}" cy="${120 - i * 5 + rnd(-14, 14)}" r="4" fill="#6366f1"/>`).join('')}<line x1="10" y1="130" x2="295" y2="130" stroke="#999"/><line x1="10" y1="5" x2="10" y2="130" stroke="#999"/></svg>`;
      };
      const order = shuffle(S); let k = 0;
      series(el, done, () => { const s = order[k++ % order.length]; return { q: `«${s[0]}»`, options: types, answer: s[1], explain: '<br>' + svg(s[1]) }; }, 6);
    }
  });

  T.push({
    id: 'hall', section: 'on4', topics: ['4.4', '5.2'], icon: '🏛️', title: 'Жоспар есептері: орын саны және масштаб',
    desc: 'Зал ауданы мен бір орынға келетін нормадан орын санын, жоспардағы өлшемнен нақты өлшемді есептеңіз.',
    render(el, done) {
      series(el, done, () => {
        if (Math.random() < .5) { const per = pick([1.4, 1.6, 1.8]), seats = rnd(20, 60), A = Math.round(seats * per); const ans = Math.floor(A / per);
          return { q: `Зал ауданы <b>${A} м²</b>, бір орынға <b>${fmt(per)} м²</b>. Неше орын орналастыруға болады? (бүтін сан)`, unit: 'орын', answer: ans, tol: 0, explain: `${A} / ${fmt(per)} = ${fmt(A / per, 2)} → <b>${ans}</b> орын` }; }
        const sc = pick([50, 100, 200]), mm = rnd(20, 120);
        return { q: `Жоспар 1:${sc} масштабта. Қабырға жоспарда ${mm} мм. Нақты ұзындығы неше метр?`, unit: 'м', answer: mm * sc / 1000, tol: 0.01, explain: `${mm} × ${sc} = ${mm * sc} мм = <b>${fmt(mm * sc / 1000, 2)} м</b>` };
      }, 5);
    }
  });

  // ---------- ОН 14.5 ----------
  T.push({
    id: 'dt', section: 'on5', topics: ['5.1'], icon: '💡', title: 'Дизайн-ойлау және жобалау кезеңдері',
    desc: 'Алдымен дизайн-ойлау (d.school) кезеңдерін, содан кейін жобалау кезеңдерін дұрыс ретпен қойыңыз.',
    render(el, done) {
      el.innerHTML = '<h4 style="margin:0 0 6px">1. Дизайн-ойлау</h4><div id="a"></div><h4 style="margin:18px 0 6px">2. Жобалау кезеңдері</h4><div id="b"></div>';
      let c = 0; const fin = () => { if (++c === 2) done(); };
      sorter($('#a', el), fin, ['Эмпатия (пайдаланушыны түсіну)', 'Мәселені анықтау', 'Идеялар генерациясы', 'Прототип', 'Тестілеу']);
      sorter($('#b', el), fin, ['Техникалық тапсырма', 'Эскиздік жоба', 'Техникалық жоба', 'Жұмыс құжаттамасы']);
    }
  });

  T.push({
    id: 'morph', section: 'on5', topics: ['5.1'], icon: '🧩', title: 'Морфологиялық жәшік',
    desc: 'Жобаның белгілері мен нұсқаларын енгізіп, комбинациялар санын есептеңіз және кездейсоқ идея алыңыз (мысал: кафе мәзірінің дизайны).',
    render(el, done) {
      const rows = [['Пішіні', 'Буклет', 'Бір парақ', 'QR / цифрлық'], ['Стилі', 'Минимализм', 'Ұлттық ою', 'Эко'], ['Түсі', 'Ақ-жасыл', 'Қара-алтын', 'Көк-сары'], ['Материалы', 'Қағаз', 'Ағаш', 'Экран']];
      el.innerHTML = `<div class="tbl-wrap"><table class="tbl" id="mt"></table></div><div class="row"><button class="btn ghost sm" id="addR">＋ Белгі</button><button class="btn ghost sm" id="addC">＋ Нұсқа</button><button class="btn sm" id="gen">🎲 Идея</button></div><div id="out" style="margin-top:10px"></div>`;
      const draw = () => {
        $('#mt', el).innerHTML = rows.map((r, i) => `<tr>${r.map((c, j) => `<${j ? 'td' : 'th'} contenteditable data-r="${i}" data-c="${j}">${c}</${j ? 'td' : 'th'}>`).join('')}</tr>`).join('');
        $$('[contenteditable]', el).forEach(c => c.oninput = () => { rows[c.dataset.r][c.dataset.c] = c.textContent; calc(); });
        calc();
      };
      const calc = () => { const n = rows.reduce((a, r) => a * (r.length - 1), 1); $('#out', el).innerHTML = `<div class="box task">Комбинация саны: ${rows.map(r => r.length - 1).join(' × ')} = <b>${n}</b></div>`; };
      $('#addR', el).onclick = () => { rows.push(['Жаңа белгі', ...Array(rows[0].length - 1).fill('нұсқа')]); draw(); };
      $('#addC', el).onclick = () => { rows.forEach(r => r.push('нұсқа')); draw(); };
      $('#gen', el).onclick = () => {
        $$('#mt td', el).forEach(td => td.style.background = '');
        const ch = rows.map((r, i) => { const j = rnd(1, r.length - 1); $(`#mt [data-r="${i}"][data-c="${j}"]`, el).style.background = 'var(--ok-soft)'; return r[0] + ': ' + r[j]; });
        $('#out', el).insertAdjacentHTML('beforeend', `<div class="box example">💡 ${ch.join(' · ')}</div>`); done();
      };
      draw();
    }
  });

  T.push({
    id: 'palette', section: 'on5', topics: ['5.3', '5.6'], icon: '🛋️', title: '60–30–10 түс ережесі',
    desc: 'Негізгі (60%), қосымша (30%) және акцент (10%) түстерді таңдап, интерьерге қалай әсер ететінін көріңіз.',
    render(el, done) {
      el.innerHTML = `<div class="grid g2"><div>
        <div class="row"><label>60% негізгі <input type="color" id="c1" value="#f1ede4"></label><label>30% қосымша <input type="color" id="c2" value="#3f6b5a"></label><label>10% акцент <input type="color" id="c3" value="#e0a526"></label></div>
        <div class="row" style="margin-top:10px">${[['Скандинав', '#f4f4f2', '#b8c4c2', '#2f3e46'], ['Ұлттық', '#f3e6d0', '#8b1e2d', '#d4a017'], ['Эко', '#eef2e6', '#6b8f71', '#c86b3c'], ['Лофт', '#d9d4ce', '#3b3b3b', '#c2410c']].map(p => `<span class="chip" data-p='${JSON.stringify(p)}'>${p[0]}</span>`).join('')}</div>
        <div style="display:flex;height:26px;border-radius:8px;overflow:hidden;margin-top:14px"><i id="b1" style="flex:60"></i><i id="b2" style="flex:30"></i><i id="b3" style="flex:10"></i></div>
        <p class="muted" style="font-size:14px">60% — қабырға, еден; 30% — жиһаз, тоқыма; 10% — декор, шамдар, акценттер.</p></div>
        <svg viewBox="0 0 400 260" id="room" style="width:100%;border-radius:12px;border:1px solid var(--line)"></svg></div>`;
      let ch = 0;
      const draw = () => {
        const [a, b, c] = ['#c1', '#c2', '#c3'].map(s => $(s, el).value);
        $('#b1', el).style.background = a; $('#b2', el).style.background = b; $('#b3', el).style.background = c;
        $('#room', el).innerHTML = `<rect width="400" height="200" fill="${a}"/><rect y="200" width="400" height="60" fill="${a}" opacity=".7"/><rect x="250" y="30" width="110" height="90" fill="#cfe8ff" stroke="${b}" stroke-width="6"/>
          <rect x="40" y="130" width="180" height="60" rx="10" fill="${b}"/><rect x="30" y="150" width="20" height="50" rx="6" fill="${b}"/><rect x="210" y="150" width="20" height="50" rx="6" fill="${b}"/>
          <rect x="70" y="120" width="40" height="30" rx="6" fill="${c}"/><rect x="150" y="120" width="40" height="30" rx="6" fill="${c}"/>
          <line x1="300" y1="0" x2="300" y2="150" stroke="#555"/><path d="M280 150 h40 l-8 -20 h-24z" fill="${c}"/><rect x="260" y="190" width="90" height="12" fill="${b}"/><rect x="290" y="165" width="30" height="25" rx="4" fill="${c}"/>`;
        if (++ch === 5) done();
      };
      $$('input[type=color]', el).forEach(i => i.oninput = draw);
      $$('[data-p]', el).forEach(c => c.onclick = () => { const p = JSON.parse(c.dataset.p); $('#c1', el).value = p[1]; $('#c2', el).value = p[2]; $('#c3', el).value = p[3]; draw(); });
      draw();
    }
  });

  T.push({
    id: 'ergo', section: 'on5', topics: ['5.2', '5.5', '5.6'], icon: '♿', title: 'Эргономика және өлшем есептері',
    desc: 'Пандус ұзындығы (еңіс 1:12), ас үйдің «жұмыс үшбұрышы» (4–8 м) және кітап қорабының ішкі өлшемі (+1,5 мм) бойынша есептер.',
    render(el, done) {
      series(el, done, () => {
        const t = rnd(0, 2);
        if (t === 0) { const h = rnd(2, 9) * .05; return { q: `Пандус биіктігі <b>${fmt(h, 2)} м</b>, еңісі 1:12. Пандустың көлденең ұзындығы неше метр?`, unit: 'м', answer: h * 12, tol: .01, explain: `${fmt(h, 2)} × 12 = <b>${fmt(h * 12, 2)} м</b>` }; }
        if (t === 1) { const a = rnd(10, 30) / 10, b = rnd(10, 30) / 10, c = rnd(10, 30) / 10, s = a + b + c, ok = s >= 4 && s <= 8;
          return { q: `Тоңазытқыш–раковина ${fmt(a)} м, раковина–плита ${fmt(b)} м, плита–тоңазытқыш ${fmt(c)} м. Жұмыс үшбұрышы нормаға (4–8 м) сай ма?`, options: ['Иә, сай', 'Жоқ, сай емес'], answer: ok ? 0 : 1, explain: `Қосынды ${fmt(s)} м.` }; }
        const L = rnd(180, 240), W = rnd(120, 170), H = rnd(15, 45);
        const side = pick([['ұзындығы', L], ['ені', W], ['биіктігі', H]]);
        return { q: `Кітап ${L}×${W}×${H} мм. Қораптың ішкі <b>${side[0]}</b> (әр жаққа +1,5 мм)?`, unit: 'мм', answer: side[1] + 3, tol: .01, explain: `${side[1]} + 2·1,5 = <b>${side[1] + 3} мм</b>` };
      }, 5);
    }
  });

  T.push({
    id: 'prompt', section: 'on5', topics: ['5.7', '3.4'], icon: '🤖', title: 'Генеративті ЖИ үшін промпт құрастырушы',
    desc: 'Промпттың құрылымын (нысан + стиль + материал + жарық + ракурс + формат) жинап, дайын сұрауды көшіріп алыңыз.',
    render(el, done) {
      const parts = {
        'Нысан': ['колледжге кіру алаңы, гүлзарлар мен орындықтар', 'шағын кафенің интерьері', 'кітапқа арналған сыйлық қорабы', 'үш қабатты торт'],
        'Стиль': ['заманауи минимализм', 'қазақ ұлттық оюларымен', 'эко-стиль', 'скандинав стилі'],
        'Материал': ['ағаш пен бетон', 'табиғи тас', 'крафт картон', 'шыны мен металл'],
        'Жарық': ['күндізгі жұмсақ жарық', 'кешкі жылы жарық', 'студиялық жарық'],
        'Ракурс': ['адам көзі деңгейінен', 'құс ұшқан биіктіктен', 'жақын план (макро)', 'изометриялық көрініс'],
        'Формат': ['фотошынайы, 16:9', 'эскиз-иллюстрация, 4:3', 'сәулеттік визуализация, 3:2']
      };
      el.innerHTML = Object.entries(parts).map(([k, v]) => `<div style="margin:6px 0"><b style="display:inline-block;width:90px">${k}</b>${v.map(x => `<span class="chip" data-k="${k}">${x}</span>`).join('')}</div>`).join('')
        + `<div class="box task" id="pr" style="font-family:Consolas,monospace"></div><div class="row"><button class="btn sm" id="cp">📋 Көшіру</button><span class="muted" style="font-size:13px">Есепте ЖИ құралының атауын және промптты көрсетуді ұмытпаңыз (ЖИ декларациясы).</span></div><div id="fb"></div>`;
      const sel = {};
      const upd = () => { const ks = Object.keys(parts); $('#pr', el).textContent = ks.filter(k => sel[k]).map(k => sel[k]).join(', ') || 'Бөліктерді таңдаңыз…'; };
      $$('[data-k]', el).forEach(c => c.onclick = () => { $$(`[data-k="${c.dataset.k}"]`, el).forEach(x => x.classList.remove('sel')); c.classList.add('sel'); sel[c.dataset.k] = c.textContent; upd(); });
      $('#cp', el).onclick = () => {
        const n = Object.keys(sel).length;
        if (n < 5) return fb($('#fb', el), false, `Кемінде 5 бөлік таңдаңыз (қазір ${n}).`);
        navigator.clipboard && navigator.clipboard.writeText($('#pr', el).textContent);
        fb($('#fb', el), true, 'Промпт көшірілді! Оны Adobe Firefly, Microsoft Designer т.б. құралдарда сынап көріңіз.'); done();
      };
      upd();
    }
  });

  window.TRAINERS = T;
  window.Trainers = {
    forSection: id => T.filter(t => t.section === id),
    forTopic: id => T.filter(t => t.topics.includes(id)),
    get: id => T.find(t => t.id === id)
  };
})();
