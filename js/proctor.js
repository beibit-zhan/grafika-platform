// =====================================================================
//  КАМЕРАСЫЗ ПРОКТОРИНГ
//  Тест кезінде беттен шығуды (басқа қойынды, басқа терезе, бетті жаңарту
//  немесе жабу, сайттың басқа бетіне өту) санайды. Камера мен микрофон қолданылмайды.
//  Күй localStorage-та тұрады, сондықтан бетті жаңарту санауышты нөлдемейді.
// =====================================================================
(function () {
  const LS = 'gr_test_v1';
  const MAX = (window.APP_CONFIG || {}).PROCTOR_MAX_EXITS || 2;
  const touch = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
  let st = null, cb = null, blurTimer = null;

  const save = () => { if (st) localStorage.setItem(LS, JSON.stringify(st)); };

  function count(away) {
    st.exits++; st.away = away; save();
    cb.onLeave(st.exits); // шек толса, onLeave ішінде тест аяқталып, stop() шақырылады
  }
  function leave() { if (st && !st.away) count(true); }
  function back() {
    if (!st || !st.away || document.hidden || (!touch && !document.hasFocus())) return;
    st.away = false; save(); cb.onBack(st.exits);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else back(); });
  // Басқа терезеге өту: 1 секундтан қысқа фокус жоғалту есептелмейді; телефонда пернетақта шатастырмауы үшін қолданылмайды
  window.addEventListener('blur', () => {
    if (!st || touch) return;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => { if (st && !document.hasFocus()) leave(); }, 1000);
  });
  window.addEventListener('focus', () => { clearTimeout(blurTimer); back(); });

  // Көшіру, басып шығару, контекст мәзірі
  const block = (e, counted) => {
    if (!st) return;
    e.preventDefault();
    if (counted) { st.copies++; save(); cb.onCopy(st.copies); }
  };
  document.addEventListener('copy', e => block(e, true));
  document.addEventListener('cut', e => block(e, true));
  document.addEventListener('contextmenu', e => block(e, false));
  document.addEventListener('dragstart', e => block(e, false));
  document.addEventListener('keydown', e => {
    if (st && (e.ctrlKey || e.metaKey) && ['KeyP', 'KeyS', 'KeyU'].includes(e.code)) block(e, e.code === 'KeyP');
  });

  window.Proctor = {
    MAX,
    active: () => st,
    /** Аяқталмай қалған тест (бет жаңартылған немесе жабылған) */
    saved(login) {
      try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); return s && s.login === login ? s : null; }
      catch (e) { return null; }
    },
    start(state, handlers) { st = state; cb = handlers; document.body.classList.add('testing'); save(); },
    /** Бет жаңартылғаннан кейін жалғастыру; кету сәтінде саналып үлгерсе, екінші рет саналмайды */
    resume() { if (st.away) { st.away = false; save(); cb.onBack(st.exits); } else { count(false); if (st) cb.onBack(st.exits); } },
    /** Сайттың ішінде басқа бетке өтуге тырысу */
    navAway() { count(false); if (st) cb.onBack(st.exits); },
    save,
    stop() { st = null; cb = null; clearTimeout(blurTimer); localStorage.removeItem(LS); document.body.classList.remove('testing'); },
    clear() { localStorage.removeItem(LS); }
  };
})();
