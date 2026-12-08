(() => {
  const player = document.getElementById('player');
  const screen = player.querySelector('.screen');
  for (const button of document.querySelectorAll('[data-filmstart]')) {
    button.onclick = () => {
      player.showModal();
      showFilm(screen, 0, 'eHive One – Erste Inbetriebnahme', () => player.close());
    };
  }
  player.querySelector('[data-close]').onclick = () => player.close();
  player.onclose = () => screen.replaceChildren();
})();
