# eHive One Shop (GitHub Pages)

Dieses Projekt ist ein **statischer** Online‑Shop (HTML/CSS/JS) für **GitHub Pages**.
Ein Klick auf den Warenkorb öffnet direkt die Artikelübersicht bei PayPal. Der Shop und der alte Direktlink `cart.html` laden das PayPal-Skript beim Aufruf. Alle anderen Seiten laden es erst beim Klick auf den Warenkorb.

## 1) Konfiguration

Öffne `config.js` und setze:

- `paypal.env`: `live` oder `sandbox`
- `paypal.business`: PayPal Merchant ID (empfohlen) oder bestätigte Business‑E-Mail
- `paypal.hostedButtons`: Für **jede Variante / jedes Add‑on** die `hosted_button_id` eintragen

> PayPal empfiehlt, pro Produkt einen eigenen „Add to Cart“-Button zu erstellen und einen „View Cart“-Button für die gesamte Site zu verwenden.

### URL-Empfehlung (Return/Cancel)
Setze in `config.js` am besten **absolute** URLs (mit https://…), z. B.:
- `return_url`: `https://<user>.github.io/<repo>/success.html`
- `cancel_return_url`: `https://<user>.github.io/<repo>/cancel.html`
- `shopping_url`: `https://<user>.github.io/<repo>/shop.html`

## 2) Wie Stückzahl & Summe funktionieren

- Die **Stückzahl** wird als `quantity` an PayPal übergeben (oder kann im PayPal‑Warenkorb angepasst werden, je nach Button‑Einstellung).
- Die **Summe** berechnet PayPal im Warenkorb/Checkout anhand deiner PayPal‑Button‑Konfiguration.

## 3) GitHub Pages veröffentlichen (2 Varianten)

### Variante A (ohne Actions, am simpelsten)
1. Repo pushen
2. GitHub → **Settings → Pages**
3. **Build and deployment → Source: Deploy from a branch**
4. Branch: `main`, Folder: `/ (root)`
5. Optional: `.nojekyll` ist bereits enthalten (verhindert Jekyll-Sonderbehandlung)

### Variante B (mit GitHub Actions, robust)
1. Repo pushen
2. GitHub → **Settings → Pages**
3. **Build and deployment → Source: GitHub Actions**
4. Workflow ist enthalten: `.github/workflows/pages.yml`

> Wichtig: Verwende **nicht** `actions/jekyll-build-pages`, da dieses Projekt keine Jekyll-Site ist.

## Hinweise

- `Impressum` und `Datenschutz` sind ausgefüllt und sollten bei rechtlichen Änderungen erneut geprüft werden.
- Neue oder geänderte Seiten brauchen passende `description`, Canonical, OpenGraph/Twitter-Metadaten und einen aktuellen Eintrag in `sitemap.xml`.
- Videos für die Homepage sollten vor dem Commit webtauglich komprimiert werden.
- Vor dem Push kann `powershell -ExecutionPolicy Bypass -File tools/check-site.ps1` fehlende Assets, fehlende H1 und falsches PayPal-Laden prüfen.
- Für neue Website-News und Releases gibt es die Kurzanleitung in `NEWS_PUBLISHING.md`.


## Produktdaten für Google Merchant Center

Öffentlicher Feed: `https://www.ehiv3.de/google-products.xml` (RSS 2.0 / Google-Namensraum).
Die beiden Varianten haben eigene Shoplinks mit vorausgewählter Variante.
Preise und Verfügbarkeit stammen aus `catalog.products[].variants` in `config.js`.
Nach Änderungen `node tools/build-product-feed.cjs` ausführen; `node tools/build-product-feed.cjs --check` prüft den Stand.
Die Datei wird mit der Website veröffentlicht. Google ruft die veröffentlichte Datei im im Merchant Center eingestellten Zeitplan ab.
Der Abruf bei Google aktualisiert die Datei nicht selbst: Preis- und Bestandsänderungen müssen im Katalog gepflegt, neu generiert und veröffentlicht werden.
Versand und Rückgabebedingungen werden im Merchant Center konfiguriert und müssen zum Shop passen.

### Hersteller-Artikelnummern (MPN)

Am 22.11.2026 auf ausdrücklichen Wunsch des Herstellers für Feed und Dokumentation festgelegt:

| Hersteller | Artikelnummer (MPN) | Produktvariante | Feed-ID / Shop-Variante |
|---|---|---|---|
| eHive | EHIVE-ONE-BASE | eHive One ohne evcc-Lizenz | ehive-one-no-license |
| eHive | EHIVE-ONE-EVCC | eHive One mit evcc-Lizenz | ehive-one-with-license |

Diese Artikelnummern werden dauerhaft für die jeweilige Variante verwendet und nicht wegen Preisänderungen neu vergeben.
Es sind Hersteller-Artikelnummern, keine EAN/GTIN. Eine GTIN wurde nicht vergeben und wird im Feed nicht behauptet.
Die Zahlen in `config.js`, Shop- und Produkt-Markup wurden am 22.11.2026 mit den öffentlich abrufbaren PayPal-Produktformularen abgeglichen: 369,00 EUR ohne Lizenz und 449,00 EUR mit Lizenz. PayPal-Button-IDs und Zahlungskonfiguration wurden dabei nicht geändert.
