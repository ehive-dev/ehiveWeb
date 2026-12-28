(() => {
  const frame = document.getElementById('katalog');
  const fallback = document.getElementById('fallback');
  const loading = document.getElementById('loading');
  const shop = new URL('https://ehive-shop.de/');
  const page = new URL(location.href);
  const slug = /^[a-z0-9][a-z0-9_-]{0,120}$/;
  const product = page.searchParams.get('artikel') || '';
  const category = page.searchParams.get('kategorie') || '';
  if (slug.test(product)) shop.pathname = '/produkt/' + product + '/';
  else shop.searchParams.set('kategorie', slug.test(category) ? category : 'alle');
  const license = page.searchParams.get('attribute_lizenz');
  if (product === 'ehive-one' && ['Ohne evcc-Lizenz', 'Mit evcc-Lizenz'].includes(license)) {
    shop.searchParams.set('attribute_lizenz', license);
  }
  fallback.querySelector('a').href = shop.href;
  shop.searchParams.set('eh_katalog', '1');

  function updateHeader() {
    document.querySelector('.eh-head')?.classList.toggle('is-scrolled', scrollY > 40);
  }
  window.addEventListener('scroll', updateHeader, {passive:true});
  window.addEventListener('pageshow', updateHeader);
  const retry = document.getElementById('retry');
  retry?.addEventListener('click', () => location.reload());
  const timer = setTimeout(() => {
    loading.classList.add('is-waiting');
    loading.textContent = 'Der Katalog lädt noch. Du kannst hier warten oder den Shop direkt öffnen.';
    fallback.hidden = false;
  }, 8000);
  const retryTimer = setTimeout(() => {
    loading.textContent = 'Der Katalog hat noch nicht geantwortet. Du kannst die Seite neu laden oder den Shop direkt öffnen.';
    if (retry) retry.hidden = false;
  }, 30000);
  let first = true;
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.origin !== shop.origin || event.source !== frame.contentWindow ||
        data?.type !== 'ehive:catalog' || !Number.isInteger(data.height) ||
        data.height < 80 || data.height > 100000) return;
    clearTimeout(timer);
    clearTimeout(retryTimer);
    fallback.hidden = true;
    loading.hidden = true;
    frame.classList.add('ready');
    frame.style.height = data.height + 'px';
    updateHeader();
    if (typeof data.category === 'string' && slug.test(data.category)) {
      if (data.category === 'alle') page.searchParams.delete('kategorie');
      else page.searchParams.set('kategorie', data.category);
      history.replaceState(history.state, '', page.href);
    }
    if ((data.jump || (first && location.hash === '#kategorien')) &&
        Number.isFinite(data.offset) && data.offset > 0 && data.offset < data.height) {
      window.scrollTo({top:data.offset, behavior:'instant'});
    }
    first = false;
  });
  fallback.hidden = true;
  loading.hidden = false;
  frame.src = shop.href;
  frame.hidden = false;
})();
