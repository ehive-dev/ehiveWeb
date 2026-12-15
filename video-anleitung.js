(() => {
  const film = document.getElementById('film');
  const links = [...document.querySelectorAll('.watch nav a')];
  const starts = links.map(link => Number(new URL(link.href).searchParams.get('t')));
  function highlight() {
    const index = starts.filter(time => time <= film.currentTime).length - 1;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'time');
      else link.removeAttribute('aria-current');
    });
  }
  function seek(start) {
    if (!Number.isFinite(start) || start < 0) return;
    if (film.readyState === 0) film.preload = 'metadata';
    film.currentTime = start;
    highlight();
  }
  function seekFromUrl() {
    const t = new URLSearchParams(location.search).get('t');
    if (t !== null) seek(Number(t));
  }
  links.forEach((link, i) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.replaceState(null, '', link.href);
    seek(starts[i]);
    film.scrollIntoView({block: 'nearest'});
    film.play().catch(() => film.focus());
  }));
  film.addEventListener('timeupdate', highlight);
  seekFromUrl();
})();
