(() => {
  const player = document.getElementById('player');
  const screen = player.querySelector('.screen');
  for (const button of document.querySelectorAll('[data-filmstart]')) {
    button.onclick = () => {
      const episode = button.closest('.episode');
      const { video, title } = episode.dataset;
      const link = player.querySelector('a');
      player.querySelector('strong').textContent = title;
      const local = episode.querySelector('template');
      if (local) {
        const film = local.content.querySelector('video').cloneNode(true);
        link.href = episode.querySelector('.actions a').href;
        link.textContent = 'Video mit Kapiteln →';
        screen.replaceChildren(film);
        player.showModal();
        film.play().catch(() => film.focus());
        return;
      }
      link.textContent = 'Auf YouTube ansehen ↗';
      link.href = 'https://www.youtube.com/watch?v=' + video;
      player.showModal();
      showFilm(screen, 0, title, () => player.close(), video);
    };
  }
  player.querySelector('[data-close]').onclick = () => player.close();
  player.onclose = () => {
    screen.querySelector('video')?.pause();
    screen.replaceChildren();
  };
})();
