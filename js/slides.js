// =====================================================================
//  Тақырып бойынша презентация (слайдтар) автоматты құрастыру және көрсету
// =====================================================================
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Мәтінді қысқа тезистерге бөлу
  function bullets(text, max) {
    const parts = text.split(/(?<=[.!?])\s+(?=[А-ЯӘҒҚҢӨҰҮҺІA-Z«(0-9])/u).map(s => s.trim()).filter(Boolean);
    return parts.slice(0, max || 4).map(s => s.length > 190 ? s.slice(0, 185).replace(/\s\S*$/, '') + '…' : s);
  }

  function build(topic, section) {
    const slides = [];
    slides.push({ cls: 'cover', html: `<div style="font-size:.8em;opacity:.85;margin-bottom:.6em">${esc(section.code)} · Тақырып ${esc(topic.id)}</div>
      <h2>${esc(topic.title)}</h2><div style="opacity:.9;font-size:.85em;max-width:80%">Бағалау критерийі: ${esc(topic.criterion)}</div>` });
    slides.push({ html: `<h2>Сабақ жоспары</h2><ul>${topic.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` });

    // бөлімдер бойынша топтау
    let cur = null; const groups = [];
    topic.blocks.forEach(b => {
      if (b.t === 'h') { cur = { title: b.text, items: [] }; groups.push(cur); }
      else { if (!cur) { cur = { title: topic.title, items: [] }; groups.push(cur); } cur.items.push(b); }
    });
    groups.forEach(g => {
      const pts = [], imgs = [], tables = [], boxes = [];
      g.items.forEach(b => {
        if (b.t === 'p') pts.push(...bullets(b.text, 3));
        else if (b.t === 'ul') pts.push(...b.items.map(x => x.length > 170 ? x.slice(0, 165).replace(/\s\S*$/, '') + '…' : x));
        else if (b.t === 'img') imgs.push(b);
        else if (b.t === 'table') tables.push(b);
        else boxes.push(b);
      });
      const text = pts.slice(0, 5);
      if (imgs.length) {
        imgs.forEach((im, k) => slides.push({ html: `<h2>${esc(g.title)}</h2><div class="s-two">
          <ul>${(k === 0 ? text : []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
          <div class="s-img"><img src="${im.src}" alt=""></div></div>` }));
      } else if (text.length) {
        slides.push({ html: `<h2>${esc(g.title)}</h2><ul>${text.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` });
      }
      tables.forEach(t => {
        const rows = t.rows.slice(0, 8);
        slides.push({ html: `<h2>${esc(g.title)}</h2><div class="s-tbl"><table class="tbl">${rows.map((r, i) =>
          `<tr>${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c.length > 90 ? c.slice(0, 88) + '…' : c)}</td>`).join('')}</tr>`).join('')}</table></div>` });
      });
      boxes.forEach(b => {
        const title = b.t === 'note' ? '⚠️ Назар аударыңыз!' : b.t === 'task' ? '🧮 Есеп' : '✅ Мысал';
        const lines = (b.t === 'note' ? b.lines : b.lines).map(l => l.replace(/^(Мысал|Есеп)\.\s*/, ''));
        slides.push({ html: `<h2>${title}</h2><ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` });
      });
    });
    if (topic.questions.length) {
      slides.push({ html: `<h2>Өзін-өзі тексеру</h2><ul>${topic.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` });
    }
    slides.push({ cls: 'cover', html: `<h2>Рефлексия «3-2-1»</h2><ul style="font-size:1.05em">
      <li>3 — бүгін білген жаңа ұғым</li><li>2 — қызықты болған нәрсе</li><li>1 — әлі де түсініксіз сұрақ</li></ul>` });
    return slides;
  }

  function show(topic, section, onClose, onDone) {
    const slides = build(topic, section);
    let i = 0;
    const m = document.createElement('div');
    m.className = 'slides-modal';
    m.innerHTML = `<div class="slides-stage"><div class="slide" id="slideEl"></div></div>
      <div class="slides-bar"><button data-a="prev">◀ Артқа</button><span id="slideNum"></span>
      <button data-a="next">Алға ▶</button><button data-a="fs">⛶ Толық экран</button><button data-a="close">✕ Жабу</button></div>`;
    document.body.appendChild(m);
    const el = m.querySelector('#slideEl'), num = m.querySelector('#slideNum');
    const render = () => {
      const s = slides[i];
      el.className = 'slide ' + (s.cls || '');
      el.innerHTML = s.html + `<div class="s-foot"><span>Графика және жобалау · ${esc(section.code)}</span><span>${i + 1} / ${slides.length}</span></div>`;
      num.textContent = `${i + 1} / ${slides.length}`;
      if (i === slides.length - 1 && onDone) { onDone(); onDone = null; }
    };
    const go = d => { i = Math.max(0, Math.min(slides.length - 1, i + d)); render(); };
    const close = () => { document.removeEventListener('keydown', key); if (document.fullscreenElement) document.exitFullscreen(); m.remove(); onClose && onClose(); };
    const key = e => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') go(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
      else if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', key);
    m.addEventListener('click', e => {
      const a = e.target.dataset.a;
      if (a === 'prev') go(-1); else if (a === 'next') go(1); else if (a === 'close') close();
      else if (a === 'fs') { document.fullscreenElement ? document.exitFullscreen() : m.requestFullscreen(); }
      else if (e.target.closest('.slide')) go(1);
    });
    render();
  }
  window.Slides = { build, show };
})();
