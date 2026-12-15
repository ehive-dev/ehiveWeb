(() => {
  const gallery = document.querySelector('.one-gallery');
  if (!gallery || !window.HTMLDialogElement) return;
  const preview = gallery.querySelector('.one-preview');
  const thumbs = [...gallery.querySelectorAll('.one-thumbs a')];
  let index = thumbs.findIndex(a => a.hasAttribute('aria-current'));
  const box = document.createElement('dialog');
  box.className = 'one-zoom';
  box.setAttribute('aria-label', 'Produktbilder eHive One');
  box.innerHTML = `
    <header><strong>eHive One</strong><button type="button" aria-label="Schließen" autofocus>×</button></header>
    <img alt="">
    <footer><button type="button" aria-label="Vorheriges Bild">←</button>
      <span aria-live="polite"></span>
      <button type="button" aria-label="Nächstes Bild">→</button></footer>`;
  document.body.append(box);
  const [close, prev, next] = box.querySelectorAll('button');
  function select(i) {
    thumbs[index].removeAttribute('aria-current');
    index = (i + thumbs.length) % thumbs.length;
    const link = thumbs[index];
    link.setAttribute('aria-current', 'true');
    const label = link.querySelector('img').alt;
    preview.href = link.href;
    for (const image of [preview.querySelector('img'), box.querySelector('img')]) {
      image.src = link.href;
      image.alt = label;
    }
    box.querySelector('span').textContent = `${index+1} / ${thumbs.length} · ${label}`;
  }
  for (const link of [preview, ...thumbs]) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      select(link === preview ? index : thumbs.indexOf(link));
      if (link === preview) box.showModal();
    });
  }
  prev.onclick = () => select(index - 1);
  next.onclick = () => select(index + 1);
  close.onclick = () => box.close();
  box.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') select(index - 1);
    if (event.key === 'ArrowRight') select(index + 1);
  });
})();
