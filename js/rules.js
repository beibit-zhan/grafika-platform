// =====================================================================
//  Бөлімді аяқтау шарттары (студент беті мен оқытушы кабинеті ортақ қолданады)
// =====================================================================
(function () {
  const VIDEO_DONE = 90; // бейненің кемінде 90%-ы көрілуі керек

  function sectionStatus(sec, p) {
    const topics = sec.topics.map(t => t.id);
    const trainers = (window.TRAINERS || []).filter(t => t.section === sec.id).map(t => t.id);
    const miss = (ids, obj) => ids.filter(id => !(obj[id] > 0 || (obj[id] && typeof obj[id] === 'string')));
    const theoryMiss = miss(topics, p.read), slidesMiss = miss(topics, p.slides), trMiss = miss(trainers, p.trainers);
    const vpct = Math.round(p.video[sec.id] || 0), hasVideo = !!sec.video;
    const st = {
      theory: { done: topics.length - theoryMiss.length, total: topics.length, missing: theoryMiss },
      slides: { done: topics.length - slidesMiss.length, total: topics.length, missing: slidesMiss },
      video: { pct: vpct, done: !hasVideo || vpct >= VIDEO_DONE, total: hasVideo ? 1 : 0 },
      trainers: { done: trainers.length - trMiss.length, total: trainers.length, missing: trMiss },
      test: p.tests[sec.id] || null
    };
    st.items = st.theory.done + st.slides.done + (st.video.done && hasVideo ? 1 : 0) + st.trainers.done;
    st.itemsTotal = st.theory.total + st.slides.total + st.video.total + st.trainers.total;
    st.ready = st.items === st.itemsTotal; // тестке дайын
    st.passed = !!(st.test && st.test.passed);
    return st;
  }

  function isUnlocked(sec, p, sections) {
    if (sec.num === 1 || (p.unlocked && p.unlocked[sec.id])) return true;
    const prev = sections[sec.num - 2];
    return !!(p.tests[prev.id] && p.tests[prev.id].passed);
  }

  window.Rules = { VIDEO_DONE, sectionStatus, isUnlocked };
})();
