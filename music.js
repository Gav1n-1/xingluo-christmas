// The animation runs independently, even if autoplay or the media request fails.
(() => {
  const track = document.getElementById('bgm');
  const button = document.getElementById('music');
  const label = button.querySelector('span');
  const pref = 'xingluo.music';
  let enabled = true;
  let pending = false;
  let timer;
  let attempt = 0;
  try { enabled = localStorage.getItem(pref) !== 'off'; } catch {}

  function notify(message) {
    label.textContent = message;
    button.classList.add('notify');
    clearTimeout(timer);
    timer = setTimeout(() => button.classList.remove('notify'), 5000);
  }

  function update() {
    const playing = !track.paused && !track.error;
    const action = playing ? '暂停背景音乐' : '播放背景音乐';
    button.classList.toggle('playing', playing);
    button.setAttribute('aria-label', action);
    button.title = action;
    if (playing) button.classList.remove('notify');
  }

  async function start(explicit = false) {
    if (!enabled || document.hidden || pending || !track.paused) return;
    if (track.error && !explicit) return;
    if (track.error) track.load();
    pending = true;
    const id = ++attempt;
    try {
      await track.play();
    } catch (err) {
      if (id !== attempt || !enabled || document.hidden) return;
      if (err.name === 'NotAllowedError') notify('轻点开启音乐');
      else if (explicit) notify('音乐加载失败，轻点重试');
    } finally {
      if (id === attempt) { pending = false; update(); }
    }
  }

  function stop() {
    ++attempt;
    pending = false;
    track.pause();
    update();
  }

  track.volume = 0.45;
  for (const type of ['play', 'playing', 'pause', 'error']) {
    track.addEventListener(type, update);
  }
  button.addEventListener('click', () => {
    enabled = track.paused || !!track.error;
    try { localStorage.setItem(pref, enabled ? 'on' : 'off'); } catch {}
    button.classList.remove('notify');
    if (enabled) start(true);
    else stop();
  });

  // Touch browsers may grant activation only on release. Never intercept game input.
  function gesture(event) {
    if (button.contains(event.target) || event.target.closest?.('a')) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    start();
  }
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    document.addEventListener(type, gesture, {capture: true, passive: true});
  }
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => { if (event.persisted) start(); });
  start();
})();
