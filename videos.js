(() => {
  const player = document.getElementById('player');
  const screen = player.querySelector('.screen');
  for (const button of document.querySelectorAll('[data-filmstart]')) {
    button.onclick = () => {
      const { video, title } = button.closest('[data-video]').dataset;
      player.querySelector('strong').textContent = title;
      player.querySelector('a').href = 'https://www.youtube.com/watch?v=' + video;
      player.showModal();
      showFilm(screen, 0, title, () => player.close(), video);
    };
  }
  player.querySelector('[data-close]').onclick = () => player.close();
  player.onclose = () => screen.replaceChildren();
})();
