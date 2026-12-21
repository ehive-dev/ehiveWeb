"""Warm the public IONOS catalog after deployment. No login, cookies or redirects."""
from http.client import HTTPSConnection
import re
from time import monotonic, sleep


def load(route):
    connection = HTTPSConnection('ehive-shop.de', timeout=25)
    start = monotonic()
    try:
        connection.request('GET', route, headers={'Accept': 'text/html'})
        response = connection.getresponse()
        elapsed = monotonic() - start
        if response.status != 200 or response.headers.get_content_type() != 'text/html':
            raise RuntimeError(f'{route}: HTTP {response.status}')
        html = response.read().decode('utf-8')
        cache = response.getheader('X-Cache', '-')
        policy = response.getheader('Cache-Control', '').lower()
        if ('trade-out' in html or 'customer-logout' in html or
                ('eh_katalog=1' in route) != ('class="eh-embedded"' in html)):
            raise RuntimeError(f'{route}: unerwartete Konto- oder Katalogansicht')
        if 'private' in policy or 'no-store' in policy or 'no-cache' in policy:
            raise RuntimeError(f'{route}: keine öffentliche Cache-Freigabe')
        print(f'{cache:6} {elapsed:.3f}s {route}', flush=True)
        return html, cache
    finally:
        connection.close()


def warm(route):
    html, cache = load(route)
    if cache.upper() != 'HIT':
        sleep(0.5)
        html, cache = load(route)
    if cache.upper() != 'HIT':
        raise RuntimeError(f'{route}: Cache-Treffer nicht bestätigt')
    return html


if __name__ == '__main__':
    catalog = warm('/?kategorie=alle&eh_katalog=1')
    warm('/')
    # Only public product slugs, never follow form actions or URL parameters.
    slugs = dict.fromkeys(re.findall(
        r'href="https://ehive-shop\.de/produkt/([a-z0-9_-]{1,120})/', catalog))
    if not 1 <= len(slugs) <= 30:
        raise RuntimeError('Produktlinks prüfen')
    for slug in slugs:
        for suffix in ('?eh_katalog=1', ''):
            sleep(0.25)
            warm(f'/produkt/{slug}/{suffix}')
    print(f'Cache bestätigt für beide Übersichten und {len(slugs)} Produkte in beiden Ansichten.')
