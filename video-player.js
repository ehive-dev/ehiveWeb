// The privacy-enhanced player is created only on a user click.
function showFilm(container, start, title, onEnd, videoId = 'zfNJP1pp494') {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return;
  const origin = 'https://www.youtube-nocookie.com';
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.setAttribute('fetchpriority', 'high');
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const params = new URLSearchParams({autoplay:1, playsinline:1, rel:0, start, enablejsapi:1, origin:location.origin});
  frame.src = origin + '/embed/' + videoId + '?' + params;
  const command = (func, ...args) => frame.contentWindow?.postMessage(
    JSON.stringify({event:'command', func, args}), origin
  );
  let ready = false;
  let state;
  let started = false;
  let fallbackTimer;
  let triedMuted = false;
  const startMuted = () => {
    if (started || triedMuted || !frame.isConnected) return;
    triedMuted = true;
    command('mute');
    command('playVideo');
  };
  const receive = event => {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message?.event === 'onReady' && !ready) {
      ready = true;
      command('addEventListener', 'onAutoplayBlocked');
      if (!started) {
        command('playVideo');
        // A block before the listener was attached can leave the player unstarted.
        fallbackTimer = setTimeout(() => {
          if (state === -1 || state === 5) startMuted();
        }, 1200);
      }
    }
    if (message?.event === 'onAutoplayBlocked') startMuted();
    if (message?.event === 'infoDelivery' || message?.event === 'initialDelivery') {
      if (message.info?.playerState == null) return;
      state = message.info.playerState;
      if (state === 1) started = true;
      if (state === 0) onEnd();
    }
  };
  window.addEventListener('message', receive);
  frame.onload = () => {
    frame.classList.remove('loading');
    frame.contentWindow?.postMessage(JSON.stringify({event:'listening', id:1}), origin);
  };
  frame.classList.add('loading');
  container.replaceChildren(frame);
  const observer = new MutationObserver(() => {
    if (frame.isConnected) return;
    clearTimeout(fallbackTimer);
    window.removeEventListener('message', receive);
    observer.disconnect();
  });
  observer.observe(container, {childList:true});
}
(() => {
  const film = document.getElementById('hausfilm');
  if (!film) return;
  const scene = film.parentElement;
  const start = scene.querySelector('.filmstart');
  const screen = film.querySelector('.screen');
  const close = film.querySelector('button');
  function reset() {
    screen.replaceChildren();
    film.hidden = true;
    scene.classList.remove('playing');
    start.focus({preventScroll:true});
  }
  start.onclick = () => {
    film.hidden = false;
    scene.classList.add('playing');
    showFilm(screen, 0, 'eHive One – Erste Inbetriebnahme', reset);
    close.focus({preventScroll:true});
  };
  close.onclick = reset;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !film.hidden && !document.fullscreenElement) reset();
  });
})();
