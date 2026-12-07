(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- cube mark: scrambled, solves itself while hovered ---- */
  const COLORS = ['--c-w', '--c-y', '--c-r', '--c-o', '--c-b', '--c-g'];
  const stickers = [...document.querySelectorAll('.cube i')];
  const scramble = () => stickers.forEach((s, i) => {
    s.style.background = i === 4 ? 'var(--c-b)' : `var(${COLORS[Math.floor(Math.random() * 6)]})`;
  });
  const solve = () => stickers.forEach(s => { s.style.background = 'var(--c-b)'; });
  scramble();
  const mark = document.querySelector('.mark');
  if (mark) {
    mark.addEventListener('mouseenter', solve);
    mark.addEventListener('focus', solve);
    mark.addEventListener('mouseleave', scramble);
    mark.addEventListener('blur', scramble);
  }

  /* ---- video helpers ---- */
  const visible = new WeakMap();
  const userPaused = new WeakSet();

  function syncButton(video) {
    const btn = video.parentElement.querySelector('.playpause');
    if (!btn) return;
    const paused = video.paused;
    btn.dataset.state = paused ? 'paused' : 'playing';
    btn.setAttribute('aria-label', paused ? 'Play video' : 'Pause video');
  }

  function tryPlay(video) {
    if (reduceMotion || userPaused.has(video) || video.hidden) return;
    const p = video.play();
    if (p && p.catch) p.catch(() => syncButton(video));
  }

  document.querySelectorAll('.clip-frame').forEach(frame => {
    const btn = frame.querySelector('.playpause');
    const current = () => frame.querySelector('video:not([hidden])');
    btn && btn.addEventListener('click', () => {
      const v = current();
      if (v.paused) { userPaused.delete(v); v.play(); }
      else { userPaused.add(v); v.pause(); }
    });
    frame.querySelectorAll('video').forEach(v => {
      v.addEventListener('play', () => syncButton(v));
      v.addEventListener('pause', () => syncButton(v));
    });
  });

  // play only while on screen
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const v = e.target.querySelector('video:not([hidden])');
      visible.set(e.target, e.isIntersecting);
      if (!v) return;
      if (e.isIntersecting) tryPlay(v); else v.pause();
    });
  }, { threshold: 0.35 });
  document.querySelectorAll('.clip-frame').forEach(f => io.observe(f));

  /* ---- roomtour clip tabs ---- */
  document.querySelectorAll('[data-clips]').forEach(root => {
    const frame = root.querySelector('.clip-frame');
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const vids = Object.fromEntries([...root.querySelectorAll('video')].map(v => [v.dataset.clip, v]));
    let auto = !reduceMotion;   // cycles through clips until the visitor picks one

    tabs.forEach(t => {
      const bar = document.createElement('i');
      bar.className = 'bar';
      t.appendChild(bar);
    });

    function show(name, fromUser) {
      if (fromUser) { auto = false; Object.values(vids).forEach(v => { v.loop = true; }); }
      tabs.forEach(t => {
        const on = t.dataset.for === name;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        t.querySelector('.bar').style.setProperty('--p', 0);
      });
      Object.entries(vids).forEach(([k, v]) => {
        if (k === name) {
          v.hidden = false;
          v.loop = !auto;   // while cycling, 'ended' moves on to the next clip
          if (v.preload === 'none') v.preload = 'auto';
          v.currentTime = 0;
          if (visible.get(frame)) tryPlay(v);
          syncButton(v);
        } else { v.pause(); v.hidden = true; }
      });
    }

    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t.dataset.for, true));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const next = tabs[(i + d + tabs.length) % tabs.length];
        next.focus(); show(next.dataset.for, true);
      });
    });

    // progress bars + auto-advance after each clip plays once
    Object.entries(vids).forEach(([name, v]) => {
      const bar = tabs.find(t => t.dataset.for === name).querySelector('.bar');
      v.addEventListener('timeupdate', () => {
        if (!v.duration) return;
        bar.style.setProperty('--p', (v.currentTime / v.duration).toFixed(3));
      });
      v.addEventListener('ended', () => {
        const i = tabs.findIndex(t => t.dataset.for === name);
        show(tabs[(i + 1) % tabs.length].dataset.for, false);
      });
    });

    show('visit', false);
  });
})();
