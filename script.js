/*
  eHive One Shop (GitHub Pages) – vanilla JS
  Main functions:
    - initMobileNav(): toggles the mobile navigation panel
    - setActiveNav(): sets aria-current based on current filename
    - money(): formats EUR/other currencies for display
    - openPaypalCart(): opens the current PayPal cart from any cart link
    - renderDynamicPaypalAdd(): creates an "Add to Cart" PayPal form for a selected variant + quantity
    - wireShopCard(), wireProductPage(), wireAddonButtons(): bind UI events and render PayPal forms

  Notes:
    - This site uses a PayPal-hosted shopping cart. The cart and totals are calculated by PayPal.
    - Each variant/add-on needs its own PayPal hosted button ID (hosted_button_id).
*/

(function () {
  "use strict";

  function renderCartCount(count) {
    if (!Number.isSafeInteger(count) || count < 0) return;
    const label = count ? 'Warenkorb öffnen, ' + count + ' Artikel' : 'Warenkorb öffnen';
    for (const link of document.querySelectorAll('.eh-head .eh-cart')) {
      if (count) link.dataset.count = count > 99 ? '99+' : String(count);
      else delete link.dataset.count;
      link.title = label;
      link.setAttribute('aria-label', label);
    }
    const mobile = document.querySelector('.eh-navigation .eh-extra[href*="/warenkorb/"]');
    if (mobile) mobile.textContent = count ? 'Warenkorb (' + count + ')' : 'Warenkorb';
  }

  // The storefront has a different origin. Only its last reported quantity
  // is kept for display. It never determines the contents of a real cart.
  function initCartCount() {
    const key = 'ehive:cart-count:v1';
    const lifetime = 48 * 60 * 60 * 1000;
    let fallback = null;
    function remember(count) {
      fallback = {count, until: Date.now() + lifetime};
      try {
        if (count) localStorage.setItem(key, JSON.stringify(fallback));
        else localStorage.removeItem(key);
      } catch { /* The visible count still works without web storage. */ }
      renderCartCount(count);
    }
    function refresh() {
      let record = fallback;
      try { record = JSON.parse(localStorage.getItem(key)); } catch {}
      const valid = record?.until > Date.now() && Number.isSafeInteger(record.count) && record.count >= 0;
      renderCartCount(valid ? record.count : 0);
    }
    const shopOrigin = new URL('https://ehive-shop.de/').origin;
    const pending = 'ehive:cart-check';
    function expectReturn(ref) {
      try { sessionStorage.setItem(pending, JSON.stringify({ref, until:Date.now()+900000})); } catch {}
    }
    function clearPending() {
      try { sessionStorage.removeItem(pending); } catch {}
    }
    window.addEventListener('message', event => {
      const frame = document.getElementById('katalog');
      if (frame && event.origin === shopOrigin && event.source === frame.contentWindow &&
          event.data?.type === 'ehive:cart-check' && /^[a-f0-9]{32}$/.test(event.data.ref)) {
        expectReturn(event.data.ref);
      }
    });
    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || !crypto.randomUUID) return;
      const url = new URL(link.href);
      if (url.origin !== shopOrigin || url.pathname !== '/warenkorb/') return;
      const ref = crypto.randomUUID().replaceAll('-', '');
      expectReturn(ref);
      url.hash = 'eh-check=' + ref;
      link.href = url.href;
    });
    async function checkReturn() {
      refresh();
      try {
        const check = JSON.parse(sessionStorage.getItem(pending));
        if (!check || check.until < Date.now()) return clearPending();
        const response = await fetch(shopOrigin + '/?wc-ajax=eh_badge', {
          method:'POST', credentials:'omit', cache:'no-store',
          body:new URLSearchParams({ref:check.ref})
        });
        if (!response.ok) return;
        const count = await response.json();
        if (Number.isSafeInteger(count) && count >= 0 &&
            JSON.parse(sessionStorage.getItem(pending))?.ref === check.ref) {
          remember(count);
          clearPending();
        }
      } catch { /* Without storage, normal links still carry the count. */ }
    }
    const incoming = /^#eh-cart=(\d{1,9})(?:&(.*))?$/.exec(location.hash);
    if (incoming) {
      const clean = new URL(location.href);
      clean.hash = incoming[2] || '';
      history.replaceState(history.state, '', clean.href);
      if (document.referrer && new URL(document.referrer).origin === shopOrigin) {
        clearPending();
        remember(Number(incoming[1]));
      }
    }
    window.addEventListener('pageshow', checkReturn);
    window.addEventListener('storage', e => { if (!e.key || e.key === key) refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    return refresh;
  }

  function syncViewportWidthVar() {
    const root = document.documentElement;
    const docWidth = root && root.clientWidth ? root.clientWidth : 0;
    const winWidth = window.innerWidth || docWidth;
    const width = Math.max(0, Math.min(docWidth || winWidth, winWidth || docWidth));
    if (!width) return;

    const value = `${width}px`;
    root.style.setProperty("--ehive-viewport-w", value);

    if (!document.body || !document.body.classList.contains("shop-page")) return;

    const isMobile = width <= 760 || window.matchMedia("(max-width: 760px)").matches;
    root.style.overflowX = isMobile ? "hidden" : "";

    const bounded = document.querySelectorAll(
      ".shop-page .header, .shop-page .header > .container, .shop-page main, .shop-page main > .section, .shop-page main > .section > .container"
    );
    const content = document.querySelectorAll(
      ".shop-page .section-title, .shop-page .products[data-layout='split'], .shop-page .products[data-layout='split'] .pro"
    );
    const inner = document.querySelectorAll(
      ".shop-page .pro .des, .shop-page .addon-overview, .shop-page .addon-details, .shop-page .addon-overview ul, .shop-page .addon-details ul, .shop-page .addon-specs, .shop-page .products[data-layout='split'] .row, .shop-page .field, .shop-page .paypal-slot"
    );
    const listItems = document.querySelectorAll(
      ".shop-page .addon-overview li, .shop-page .addon-details li"
    );

    if (!isMobile) {
      [...bounded, ...content, ...inner, ...listItems].forEach(el => {
        el.style.width = "";
        el.style.maxWidth = "";
        el.style.minWidth = "";
      });
      return;
    }

    const contentWidth = `${Math.max(0, width - 24)}px`;
    const innerWidth = `${Math.max(0, width - 48)}px`;
    const listItemWidth = `${Math.max(0, width - 64)}px`;

    bounded.forEach(el => {
      el.style.width = value;
      el.style.maxWidth = value;
    });
    content.forEach(el => {
      el.style.width = contentWidth;
      el.style.maxWidth = contentWidth;
    });
    inner.forEach(el => {
      el.style.width = innerWidth;
      el.style.maxWidth = innerWidth;
      el.style.minWidth = "0";
    });
    listItems.forEach(el => {
      el.style.width = listItemWidth;
      el.style.maxWidth = listItemWidth;
      el.style.minWidth = "0";
    });
  }

  function resolveIncludePath(key) {
    if (!key) return "";
    if (key.includes("/") || key.endsWith(".html")) return key;
    return `partials/${key}.html`;
  }

  async function loadPartials() {
    const slots = document.querySelectorAll("[data-include]");
    if (!slots.length) return;

    const tasks = Array.from(slots).map(async slot => {
      const key = slot.getAttribute("data-include");
      const path = resolveIncludePath(key);
      if (!path) return;

      try {
        const res = await fetch(path, { cache: "no-store" });
        if (!res.ok) {
          console.warn(`[include] ${path} failed: ${res.status}`);
          return;
        }
        slot.innerHTML = await res.text();
      } catch (err) {
        console.warn(`[include] ${path} failed`, err);
      }
    });

    await Promise.all(tasks);
  }

  function cfg() {
    return window.EHIVE_SHOP_CONFIG || {};
  }

  function canonicalOrigin() {
    return (cfg().site && cfg().site.origin) || "https://www.ehiv3.de";
  }

  function pageKeyFromUrl(urlLike) {
    try {
      const url = new URL(urlLike, canonicalOrigin() + "/");
      const host = (url.hostname || "").toLowerCase();
      if (host && host !== "www.ehiv3.de" && host !== "ehiv3.de") return "";

      let path = (url.pathname || "/").toLowerCase();
      if (path !== "/" && path.endsWith("/")) path = path.slice(0, -1);
      if (!path || path === "/" || path === "/index" || path === "/index.html") return "index.html";

      const leaf = path.split("/").pop() || "";
      if (!leaf) return "index.html";
      return leaf.endsWith(".html") ? leaf : `${leaf}.html`;
    } catch {
      return "";
    }
  }

  function navKeyFromPageKey(pageKey) {
    if (!pageKey) return "";
    if (pageKey.startsWith("news-")) return "news.html";
    return pageKey;
  }

  function maybeRedirectToCanonicalUrl() {
    const host = (location.hostname || "").toLowerCase();
    if (host !== "www.ehiv3.de" && host !== "ehiv3.de") return;

    const origin = canonicalOrigin();
    const aliases = new Map([
      ["/", "/"],
      ["/index", "/"],
      ["/index.html", "/"],
      ["/about", "/about.html"],
      ["/cart", "/cart.html"],
      ["/cancel", "/cancel.html"],
      ["/contact", "/contact.html"],
      ["/datenschutz", "/datenschutz.html"],
      ["/evcc", "/evcc.html"],
      ["/fachbetriebe", "/fachbetriebe.html"],
      ["/impressum", "/impressum.html"],
      ["/news", "/news.html"],
      ["/shop", "/shop.html"],
      ["/success", "/success.html"]
    ]);

    let path = (location.pathname || "/").toLowerCase();
    if (path !== "/" && path.endsWith("/")) path = path.slice(0, -1);
    let canonicalPath = aliases.get(path);
    if (!canonicalPath) {
      const leaf = path.split("/").pop() || "";
      if (path !== "/" && leaf && !leaf.includes(".")) {
        canonicalPath = `${path}.html`;
      }
    }
    canonicalPath = canonicalPath || location.pathname || "/";
    const target = origin + canonicalPath + location.search + location.hash;

    if (target !== location.href) {
      location.replace(target);
    }
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function money(value, currency) {
    try {
      return new Intl.NumberFormat("de-DE", { style: "currency", currency: currency || "EUR" }).format(value);
    } catch {
      return String(value);
    }
  }

  function hostedButtonId(buttonKey) {
    const p = (cfg().paypal && cfg().paypal.hostedButtons) || {};
    return p[buttonKey] || "";
  }

  function isPlaceholderId(id) {
    return !id || /^PASTE_HOSTED_BUTTON_ID_HERE$/i.test(id) || id.length < 6;
  }

  // PayPal resolves the buyer's cart after its storage iframe loads. Clicking
  // earlier can silently do nothing or open an empty cart in another session.
  let cartFrameLoaded = false;
  document.addEventListener("load", event => {
    if (event.target.matches?.('iframe[src="https://www.paypal.com/ncp/embed/cart"]')) {
      cartFrameLoaded = true;
    }
  }, true);

  async function preparePaypalCart() {
    if (!window.cartPaypal?.Cart) {
      // The shop and legacy cart URL already include the deferred SDK.
      // On other pages, load it only after the visitor requests the cart.
      if (document.querySelector("script[src*='paypalobjects.com/ncp/cart/cart.js']")) {
        throw new Error("PayPal unavailable");
      }
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://www.paypalobjects.com/ncp/cart/cart.js";
        script.setAttribute("data-merchant-id", cfg().paypal.business);
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error("PayPal unavailable")); };
        document.head.appendChild(script);
      });
    }
    let cart = document.querySelector('paypal-cart-button[data-id="pp-view-cart"]');
    if (!cart) {
      cart = document.createElement("paypal-cart-button");
      cart.setAttribute("data-id", "pp-view-cart");
      cart.hidden = true;
      document.body.appendChild(cart);
    }
    if (!cart.querySelector("button")) await window.cartPaypal.Cart({ id: "pp-view-cart" });
    const button = cart.querySelector("button");
    if (!button) throw new Error("PayPal cart button unavailable");
    return button;
  }

  let openingCart = false;
  async function openPaypalCart() {
    if (openingCart) return;
    openingCart = true;
    let status = document.querySelector("[data-cart-status]");
    if (!status) {
      status = document.createElement("div");
      status.setAttribute("data-cart-status", "");
      status.setAttribute("role", "status");
      status.className = "eh-cart-status";
      document.body.appendChild(status);
    }
    status.textContent = "Warenkorb wird geöffnet …";
    let timeout;
    try {
      const button = await Promise.race([
        preparePaypalCart(),
        new Promise((_, reject) => {
          timeout = window.setTimeout(() => reject(new Error("PayPal timeout")), 15000);
        })
      ]);
      const deadline = Date.now() + 15000;
      while (!cartFrameLoaded || window.cartPaypal._isCartCountLoading) {
        if (Date.now() >= deadline) throw new Error("PayPal cart session timeout");
        await new Promise(resolve => window.setTimeout(resolve, 75));
      }
      button.click();
      status.textContent = "";
    } catch {
      status.textContent = "Der PayPal-Warenkorb konnte nicht geladen werden. ";
      const retry = document.createElement("a");
      retry.href = "cart.html";
      retry.textContent = "Erneut versuchen";
      status.appendChild(retry);
    } finally {
      window.clearTimeout(timeout);
      openingCart = false;
    }
  }

  function initPaypalCartLinks() {
    document.querySelectorAll('a[href="cart.html"], a[href="/cart.html"]').forEach(link => {
      link.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey) return;
        event.preventDefault();
        openPaypalCart();
      });
    });
    if (document.querySelector("[data-cart-redirect]")) {
      // Bookmarks and links opened in a new tab also go straight to PayPal.
      if (performance.getEntriesByType("navigation")[0]?.type !== "back_forward") openPaypalCart();
    }
  }

  function renderPaypalAddButton(mountEl, buttonId) {
    if (!mountEl) return;
    if (isPlaceholderId(buttonId)) {
      const warn = document.createElement("div");
      warn.className = "note";
      warn.textContent = "Der Kauf ist aktuell nicht verfügbar.";
      mountEl.replaceChildren(warn);
      return;
    }

    const btn = document.createElement("paypal-add-to-cart-button");
    btn.setAttribute("data-id", buttonId);
    mountEl.replaceChildren(btn);

    const init = () => {
      if (!window.cartPaypal || typeof window.cartPaypal.AddToCart !== "function") return false;
      try {
        window.cartPaypal.AddToCart({ id: buttonId });
      } catch (err) {
        // ignore
      }
      return true;
    };
    if (!init()) window.addEventListener("load", init, { once: true });
  }

  function fixPaypalCartQuantityLabel() {
    const translations = new Map([
      ["Quantity", "Menge"],
      ["Add to Cart", "In den Warenkorb"],
      ["View Cart", "Warenkorb"],
      ["Price", "Preis"],
      ["Subtotal", "Zwischensumme"],
      ["Total", "Summe"]
    ]);
    const hiddenLabels = new Set([
      "Quantity",
      "Menge"
    ]);
    const targets = new Set([
      "Quantity",
      "Menge",
      "Stück",
      "Add to Cart",
      "In den Warenkorb",
      "View Cart",
      "Warenkorb",
      "Price",
      "Preis",
      "Subtotal",
      "Zwischensumme",
      "Total",
      "Summe"
    ]);
    const normalizeText = value => String(value || "").replace(/\s+/g, " ").trim();
    const translatedText = value => translations.get(normalizeText(value)) || "";
    const paypalUiSelector = [
      ".paypal-slot",
      ".paypal-slot *",
      "paypal-add-to-cart-button",
      "paypal-cart-button"
    ].join(",");
    const isPaypalUiNode = el => Boolean(el && el.matches && el.matches(paypalUiSelector));

    const applyStyles = el => {
      if (!isPaypalUiNode(el)) return;
      el.style.whiteSpace = "nowrap";
      el.style.wordBreak = "normal";
      el.style.overflowWrap = "normal";
      el.style.minWidth = "max-content";
    };
    const applyInlineLayout = el => {
      el.style.display = "inline-flex";
      el.style.alignItems = "flex-end";
      el.style.flexWrap = "wrap";
      el.style.gap = "10px";
      el.style.width = "auto";
      el.style.maxWidth = "100%";
    };
    const translateElement = el => {
      if (!el || !el.childNodes || el.childNodes.length !== 1) return;
      const child = el.firstChild;
      if (!child || child.nodeType !== Node.TEXT_NODE) return;
      const replacement = translatedText(child.textContent);
      if (replacement && normalizeText(child.textContent) !== replacement) {
        child.textContent = replacement;
      }
    };
    const canTranslateValue = el => {
      const tag = String(el && el.tagName || "").toLowerCase();
      const type = String(el && el.getAttribute && el.getAttribute("type") || "").toLowerCase();
      const role = String(el && el.getAttribute && el.getAttribute("role") || "").toLowerCase();
      return tag === "button" || type === "submit" || type === "button" || role === "button";
    };
    const hideLabelIfNeeded = el => {
      if (!el || !el.querySelectorAll) return;
      const text = normalizeText(el.textContent);
      if (!hiddenLabels.has(text)) return;
      if (el.querySelector("input, select, textarea, button")) return;
      el.style.display = "none";
      el.style.margin = "0";
      el.style.padding = "0";
      el.setAttribute("aria-hidden", "true");
    };
    const translateAttributes = el => {
      if (!el || !el.getAttributeNames) return;
      ["aria-label", "title"].forEach(name => {
        const current = el.getAttribute(name);
        const replacement = translatedText(current);
        if (replacement && normalizeText(current) !== replacement) {
          el.setAttribute(name, replacement);
        }
      });
      if (canTranslateValue(el)) {
        const current = "value" in el ? el.value : el.getAttribute("value");
        const replacement = translatedText(current);
        if (replacement && normalizeText(current) !== replacement) {
          if ("value" in el) el.value = replacement;
          if (el.hasAttribute("value")) el.setAttribute("value", replacement);
        }
      }
      if (el.placeholder) {
        const replacement = translatedText(el.placeholder);
        if (replacement && normalizeText(el.placeholder) !== replacement) {
          el.placeholder = replacement;
        }
      }
    };
    const styleInteractiveNodes = root => {
      if (!root || !root.querySelectorAll) return;

      root.querySelectorAll(".paypal-slot [id^='form-container-'], .paypal-slot [id^='paypal-form-fields-container-']").forEach(applyInlineLayout);

      root.querySelectorAll(".paypal-slot input[name='quantity'], .paypal-slot input[id*='quantity'], .paypal-slot input[aria-label*='Quantity'], .paypal-slot input[aria-label*='Menge']").forEach(input => {
        const compactShop = document.body.classList.contains("shop-page") && window.matchMedia("(max-width: 760px)").matches;
        input.style.width = compactShop ? "100%" : "7.25rem";
        input.style.minWidth = compactShop ? "0" : "7.25rem";
        input.style.maxWidth = "100%";
        input.style.paddingInline = "12px";
        input.style.textAlign = "center";
        input.style.flex = compactShop ? "1 1 100%" : "0 0 auto";
        input.style.color = "var(--text)";
        input.style.background = "#fff";
        input.style.border = "1px solid var(--border)";
        input.style.lineHeight = "1.2";
        input.style.fontVariantNumeric = "tabular-nums";
      });

      root.querySelectorAll(".paypal-slot button, .paypal-slot input[type='submit'], .paypal-slot [role='button']").forEach(node => {
        const label = normalizeText(node.textContent || node.value || node.getAttribute("aria-label"));
        if (!targets.has(label)) return;
        const compactShop = document.body.classList.contains("shop-page") && window.matchMedia("(max-width: 760px)").matches;
        node.style.width = compactShop ? "100%" : "auto";
        node.style.minWidth = compactShop ? "0" : "13rem";
        node.style.maxWidth = "100%";
        node.style.whiteSpace = compactShop ? "normal" : "nowrap";
        node.style.overflowWrap = compactShop ? "anywhere" : "normal";
        node.style.flex = compactShop ? "1 1 100%" : "0 0 auto";
        node.style.paddingInline = "16px";
        node.style.transform = compactShop ? "none" : "translateY(-4px)";
      });
    };

    const scan = root => {
      if (!root || root.nodeType !== 1) return;
      // Remove product thumbnails that PayPal may inject in the add-to-cart area.
      if (root.matches && root.matches(".paypal-slot img")) {
        root.remove();
        return;
      }
      if (root.matches && root.matches(".paypal-slot [id^='carousel-container-']")) {
        root.remove();
        return;
      }
      if (root.querySelectorAll) {
        root.querySelectorAll(".paypal-slot img").forEach(img => img.remove());
        root.querySelectorAll(".paypal-slot [id^='carousel-container-']").forEach(el => el.remove());
      }
      translateAttributes(root);
      translateElement(root);
      hideLabelIfNeeded(root);
      if (root.querySelectorAll) {
        root.querySelectorAll("*").forEach(el => {
          translateAttributes(el);
          translateElement(el);
          hideLabelIfNeeded(el);
        });
      }

      const text = normalizeText(root.textContent);
      if (targets.has(text)) {
        applyStyles(root);
        if (root.parentElement) applyStyles(root.parentElement);
      }
      styleInteractiveNodes(root);
      if (!root.querySelectorAll) return;
      root.querySelectorAll("*").forEach(el => {
        const label = normalizeText(el.textContent);
        const isTarget = targets.has(label);
        const isMoney = /\d/.test(label) && /(?:€|eur|\$|usd|chf)/i.test(label);
        if (!isTarget && !isMoney) return;
        applyStyles(el);
        if (el.parentElement) applyStyles(el.parentElement);
        if (el.nextElementSibling) applyStyles(el.nextElementSibling);
        if (el.previousElementSibling) applyStyles(el.previousElementSibling);
      });
    };

    scan(document.body);

    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => scan(node));
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function createPaypalAddToCartForm(buttonKey) {
    const buttonId = hostedButtonId(buttonKey);
    const wrap = document.createElement("div");
    renderPaypalAddButton(wrap, buttonId);
    return wrap.firstChild ? wrap.firstChild : wrap;
  }
  function salesEmail() {
    return (cfg().brand && cfg().brand.contactEmail) || "";
  }

  function contactSubject() {
    return (cfg().brand && cfg().brand.contactSubject) || "[Sales] Anfrage";
  }

  function buildMailto(email, subject, body) {
    const parts = [];
    if (subject) parts.push("subject=" + encodeURIComponent(subject));
    if (body) parts.push("body=" + encodeURIComponent(body));
    return "mailto:" + String(email).trim() + (parts.length ? "?" + parts.join("&") : "");
  }

  function inquiryTemplate(type) {
    const templates = {
      general: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):
PLZ / Ort:

Anfrage
Thema:
Gewünschtes Produkt / Anzahl:
Vorhandene Geräte (Hersteller und vollständiges Modell):
Kurze Beschreibung:
Gewünschter Zeitrahmen:

Viele Grüße`,
      support: `Guten Tag eHive-Support,

Kontakt
Name:
Firma (optional):
Telefon (optional):

System
Seriennummer des eHive One:
SmartHub-Version:
Betroffene App und Version:
Angeschlossene Geräte (Hersteller / Modell / Firmware):

Fehlerbild
Was passiert genau?
Seit wann tritt der Fehler auf?
Welche Schritte wurden bereits geprüft?
Zeitpunkt des letzten Auftretens:

Bitte keine Passwörter oder Zugangsschlüssel per E-Mail senden.

Viele Grüße`,
      compatibility: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):

Anlage
Wallbox (Hersteller / Modell / Firmware):
Wechselrichter:
Batteriespeicher:
Wärmepumpe / Heizstab:
Energiezähler:
Fahrzeug:
Weitere Geräte:

Technik
Vorgesehene Schnittstellen (LAN, Modbus, EEBUS, SG Ready usw.):
Gewünschte Mess- oder Steuerfunktion:
Ist eHive One bereits vorhanden? Ja / Nein
Kurze Beschreibung der Anlage:

Viele Grüße`,
      regulation: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):
Anlagenstandort (PLZ / Ort):

Zuständige Stellen
Netzbetreiber:
Messstellenbetreiber:
Elektrofachbetrieb bereits beauftragt? Ja / Nein

Vorhaben
Thema: § 14a EnWG / § 9 EEG / EEBUS / Steuerkontakt / Sonstiges
Betroffene Geräte (Hersteller / Modell / Firmware):
Vorhandene oder geforderte Schnittstelle:
Veröffentlichte Vorgabe des Netz- oder Messstellenbetreibers:
Konkrete technische Frage:

Viele Grüße`,
      funding: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):
PLZ / Ort:

Vorhaben
Privates Wohngebäude / Unternehmen:
Gebäude oder betrieblicher Prozess:
Geplante Maßnahme:
Vorgesehene Geräte und Schnittstellen:
Projektstand: Planung / Angebot / Antrag / Umsetzung
Gewünschte technische Unterlagen:
Geplanter Zeitraum:

Hinweis: Die verbindliche Förderprüfung erfolgt durch die zuständige Förderstelle beziehungsweise eine qualifizierte Fachperson.

Viele Grüße`,
      b2b: `Guten Tag eHive-Team,

Unternehmen
Firma:
Ansprechpartner:
E-Mail:
Telefon:
Anschrift / Land:

Projekt
Geplante Stückzahl:
Gewünschte Variante:
Typische Anlagenkomponenten:
Einsatzgebiet / Projektbeschreibung:
Gewünschter Lieferzeitraum:
Benötigte technische oder kaufmännische Unterlagen:

Viele Grüße`,
      knx: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):

KNX Bridge
KNX/IP-Gateway (Hersteller / Modell):
eHive-One- und SmartHub-Version:
evcc-Version:
Gewünschte KNX-Gruppenadressen / Datenpunkte:
Nur Visualisierung oder auch Schreiben in Richtung evcc?
Kurze Beschreibung der Testanlage:

Viele Grüße`,
      chargego: `Guten Tag eHive-Team,

Kontakt
Name:
Firma (optional):
Telefon (optional):

charge&go Vorabtest
Standorttyp:
Anzahl Ladepunkte:
Wallboxen (Hersteller / Modell):
Zähler / Backend / vorhandene Abrechnung:
Öffentlich oder halböffentlich geplant:
Gewünschter Einsatz und Zeitrahmen:

Viele Grüße`,
      electrician: `Guten Tag eHive-Team,

Unternehmen
Firma:
Ansprechpartner:
Telefon:
Installateurverzeichnis / Netzgebiet (optional):

Projekt
Typische Anlagenkomponenten:
Anzahl geplanter eHive One:
Anforderungen an Fernzugriff und Service:
Gewünschte Funktionen:
Projektbeschreibung und Zeitrahmen:

Viele Grüße`
    };
    return templates[type] || templates.general;
  }

  function wireMailTemplates() {
    document.querySelectorAll("a[data-mail-template]").forEach(link => {
      const rawHref = link.getAttribute("href") || "";
      const match = rawHref.match(/^mailto:([^?]+)(?:\?(.*))?$/i);
      if (!match) return;
      const params = new URLSearchParams(match[2] || "");
      const email = decodeURIComponent(match[1]);
      const subject = params.get("subject") || "[eHive] Anfrage";
      link.href = buildMailto(email, subject, inquiryTemplate(link.dataset.mailTemplate));
    });
  }

  function newsItems() {
    return Array.isArray(window.EHIVE_NEWS)
      ? window.EHIVE_NEWS.filter(item => item && item.hidden !== true)
      : [];
  }

  function renderNewsFeeds() {
    const feeds = document.querySelectorAll("[data-news-feed]");
    if (!feeds.length) return;

    const items = newsItems();
    feeds.forEach(feed => {
      const limitRaw = Number(feed.getAttribute("data-news-limit") || "0");
      const list = limitRaw > 0 ? items.slice(0, limitRaw) : items;
      feed.replaceChildren(...list.map(createNewsCard));
    });
  }

  function createNewsCard(item) {
    const article = document.createElement("article");
    article.className = "news-card";

    const top = document.createElement("div");
    top.className = "news-card-top";

    const time = document.createElement("time");
    time.dateTime = item.date || "";
    time.textContent = item.dateLabel || item.date || "";
    top.appendChild(time);

    const tags = document.createElement("div");
    tags.className = "news-tags";
    (item.tags || []).forEach(tagLabel => {
      const tag = document.createElement("span");
      tag.className = "news-tag";
      tag.textContent = tagLabel;
      tags.appendChild(tag);
    });
    top.appendChild(tags);

    const title = document.createElement("h3");
    const titleLink = document.createElement("a");
    titleLink.className = "news-card-title-link";
    titleLink.href = (item.href || "#").replace(/^https?:\/\/(?:www\.)?ehiv3\.de\//i, "/");
    titleLink.textContent = item.title || "";
    title.appendChild(titleLink);

    const excerpt = document.createElement("p");
    excerpt.textContent = item.excerpt || "";

    const footer = document.createElement("div");
    footer.className = "news-card-footer";

    const link = document.createElement("a");
    link.className = "news-card-link";
    link.href = (item.href || "#").replace(/^https?:\/\/(?:www\.)?ehiv3\.de\//i, "/");
    link.textContent = "Weiterlesen";
    footer.appendChild(link);

    if (item.image) {
      const imageLink = document.createElement("a");
      imageLink.href = (item.href || "#").replace(/^https?:\/\/(?:www\.)?ehiv3\.de\//i, "/");
      imageLink.className = "news-card-image-link";
      const image = document.createElement("img");
      image.src = item.image;
      image.alt = item.imageAlt || item.title || "";
      image.width = 240;
      image.height = 160;
      image.loading = "lazy";
      image.decoding = "async";
      imageLink.appendChild(image);
      article.appendChild(imageLink);
      article.classList.add("news-card--illustrated");
    }
    article.appendChild(top);
    article.appendChild(title);
    article.appendChild(excerpt);
    article.appendChild(footer);
    return article;
  }

  function renderUnavailableSlot(mountEl) {
    if (!mountEl) return;

    const wrap = document.createElement("div");
    wrap.className = "unavailable-card";

    const note = document.createElement("div");
    note.className = "note";
    note.textContent = "Aktuell sind wir ausverkauft. Anfragen nehmen wir gerne entgegen und planen sie in die kommenden Produktionen ein.";

    wrap.appendChild(note);
    mountEl.replaceChildren(wrap);
  }

  function initMobileNav() {
    const button = document.querySelector(".eh-toggle");
    const nav = document.querySelector(".eh-navigation");
    if (!button || !nav) return;
    function close() {
      button.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
      nav.querySelector("details").open = false;
    }
    button.addEventListener("click", () => {
      if (nav.classList.contains("is-open")) close();
      else {
        nav.classList.add("is-open");
        button.setAttribute("aria-expanded", "true");
      }
    });
    document.addEventListener("click", event => {
      if (!button.contains(event.target) && !nav.contains(event.target)) close();
      if (event.target.closest(".eh-navigation a")) close();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !event.defaultPrevented && nav.classList.contains("is-open")) {
        close();
        button.focus();
      }
    });
    window.matchMedia("(min-width: 1101px)").addEventListener("change", close);
  }

  function initProductNavMenus() {
    const menus = Array.from(document.querySelectorAll("[data-nav-product-menu]"));
    if (!menus.length) return;

    menus.forEach(menu => {
      menu.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !menu.open) return;
        event.preventDefault();
        menu.open = false;
        menu.querySelector("summary")?.focus();
      });
      menu.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => { menu.open = false; });
      });
    });

    document.addEventListener("click", event => {
      menus.forEach(menu => {
        if (!menu.contains(event.target)) menu.open = false;
      });
    });
  }

  function setActiveNav() {
    const path = navKeyFromPageKey(pageKeyFromUrl(location.pathname));
    document.querySelectorAll(".eh-navigation a:not([href*='#']), .eh-shop, .eh-contact").forEach(a => {
      const href = navKeyFromPageKey(pageKeyFromUrl(a.getAttribute("href") || ""));
      if (href && href === path) {
        a.setAttribute("aria-current", "page");
      } else {
        a.removeAttribute("aria-current");
      }
    });
    document.querySelectorAll("[data-nav-product-menu]").forEach(menu => {
      menu.classList.toggle("is-current", Boolean(menu.querySelector('a[aria-current="page"]')));
    });
  }

  function initNewsNavHighlight() {
    const links = document.querySelectorAll(".nav-news-link[data-news-id]");
    if (!links.length) return;

    const newsId = links[0].getAttribute("data-news-id") || "";
    const cookieName = "ehive_news_seen";
    const seenId = document.cookie
      .split("; ")
      .find(entry => entry.startsWith(`${cookieName}=`))
      ?.split("=")
      .slice(1)
      .join("=");

    if (decodeURIComponent(seenId || "") !== newsId) {
      links.forEach(link => link.classList.add("is-news-unread"));
    }

    links.forEach(link => {
      link.addEventListener("click", () => {
        const secure = location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${cookieName}=${encodeURIComponent(newsId)}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
        links.forEach(item => item.classList.remove("is-news-unread"));
      });
    });
  }


  function wireFooter() {
    const y = byId("year");
    if (y) y.textContent = String(new Date().getFullYear());

    const email = (cfg().brand && cfg().brand.contactEmail) || "sales@example.com";
    const fe = byId("footerEmail");
    if (fe) {
      fe.textContent = email;
      if (fe.tagName === "A") {
        const subject = contactSubject();
        fe.href = `mailto:${email}?subject=${encodeURIComponent(subject)}`;
      }
    }
  }

  function wireContactLinks() {
    const email = salesEmail();
    if (!email) return;

    const href = buildMailto(email, contactSubject());
    document.querySelectorAll("[data-contact-link]").forEach(link => {
      if (!link || link.tagName !== "A") return;
      link.href = href;
    });
  }

  function initCommunityStats() {
    const wrap = document.querySelector("[data-community-stats]");
    if (!wrap) return;
    const endpoint = wrap.getAttribute("data-community-endpoint") || "";
    const statsFallback = (cfg().stats && typeof cfg().stats === "object") ? cfg().stats : null;

    const slots = {};
    wrap.querySelectorAll("[data-live]").forEach(el => {
      const key = el.getAttribute("data-live");
      if (!key) return;
      slots[key] = el;
      if (statsFallback && key in statsFallback) {
        el.textContent = statsFallback[key];
      }
    });

    if (!endpoint) return;

    const pick = (obj, paths) => {
      for (const path of paths) {
        let cur = obj;
        for (const key of path) {
          if (cur && Object.prototype.hasOwnProperty.call(cur, key)) {
            cur = cur[key];
          } else {
            cur = undefined;
            break;
          }
        }
        if (cur !== undefined && cur !== null && cur !== "") return cur;
      }
      return null;
    };

    const coerceNumber = (value) => {
      if (value === null || value === undefined) return null;
      if (typeof value === "string") {
        if (/[a-z%]/i.test(value)) return value;
        const cleaned = value.replace(",", ".");
        const num = Number(cleaned);
        return Number.isFinite(num) ? num : value;
      }
      return value;
    };

    const findByPatterns = (sources, patterns, exclude = []) => {
      const keys = patterns.map(p => new RegExp(p, "i"));
      const blacklist = exclude.map(p => new RegExp(p, "i"));
      for (const src of sources) {
        if (!src || typeof src !== "object") continue;
        for (const [key, raw] of Object.entries(src)) {
          if (blacklist.some(re => re.test(key))) continue;
          if (keys.some(re => re.test(key))) return raw;
        }
      }
      return null;
    };

    const findDeepByPatterns = (root, patterns, exclude = []) => {
      if (!root || typeof root !== "object") return null;
      const keys = patterns.map(p => new RegExp(p, "i"));
      const blacklist = exclude.map(p => new RegExp(p, "i"));
      const queue = [{ value: root, depth: 0 }];
      const seen = new Set();
      while (queue.length) {
        const { value, depth } = queue.shift();
        if (!value || typeof value !== "object" || seen.has(value) || depth > 3) continue;
        seen.add(value);
        for (const [key, raw] of Object.entries(value)) {
          if (blacklist.some(re => re.test(key))) continue;
          if (keys.some(re => re.test(key))) return raw;
          if (raw && typeof raw === "object") {
            queue.push({ value: raw, depth: depth + 1 });
          }
        }
      }
      return null;
    };

    const formatPower = (value) => {
      const val = coerceNumber(value);
      if (typeof val === "string") return val;
      const num = Number(val);
      if (!Number.isFinite(num)) return "—";
      const abs = Math.abs(num);
      const sign = num < 0 ? "−" : "";
      if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} MW`;
      if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)} kW`;
      return `${sign}${Math.round(abs)} W`;
    };

    const formatEnergy = (value) => {
      const val = coerceNumber(value);
      if (typeof val === "string") return val;
      const num = Number(val);
      if (!Number.isFinite(num)) return "—";
      const abs = Math.abs(num);
      if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(1)} GWh`;
      if (abs >= 1_000) return `${(abs / 1_000).toFixed(1)} MWh`;
      return `${Math.round(abs)} kWh`;
    };

    const formatPercent = (value) => {
      const val = coerceNumber(value);
      if (typeof val === "string") return val;
      let num = Number(val);
      if (!Number.isFinite(num)) return "—";
      if (num > 0 && num <= 1) num = num * 100;
      const digits = num < 10 ? 1 : 0;
      const formatted = num.toLocaleString("de-DE", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });
      return `${formatted}%`;
    };

    const formatCount = (value) => {
      const val = coerceNumber(value);
      if (typeof val === "string") return val;
      const num = Number(val);
      if (!Number.isFinite(num)) return "—";
      return Math.round(num).toLocaleString("de-DE");
    };

    const isEmptyStat = (value) => {
      const text = String(value ?? "").trim();
      return text === "" || text === "-" || text === "—";
    };

    const update = async () => {
      try {
        const res = await fetch(endpoint, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const payload = data && typeof data === "object" && "result" in data ? data.result : data;

        const candidates = [payload, payload && payload.total, payload && payload.data, payload && payload.stats];
        const mappings = {
          power: {
            fmt: formatPower,
            keys: [["power"], ["chargingPower"], ["chargePower"], ["currentPower"], ["totalPower"]],
            patterns: ["power", "charging.*power", "charge.*power"]
          },
          users: {
            fmt: formatCount,
            keys: [["users"], ["activeUsers"], ["installations"], ["activeInstallations"], ["active"]],
            patterns: ["user", "install", "active"]
          },
          solarShare: {
            fmt: formatPercent,
            keys: [["solarShare"], ["solarSharePercent"], ["solarPercent"], ["solar_share"], ["solarRatio"], ["greenShare"], ["greenPercent"], ["greenRatio"]],
            patterns: ["solar.*share", "share.*solar", "solar.*percent", "percent.*solar", "solar.*ratio", "ratio.*solar", "green.*share", "share.*green", "green.*percent", "percent.*green", "green.*ratio", "ratio.*green"]
          },
          solarEnergy: {
            fmt: formatEnergy,
            keys: [["solarEnergy"], ["energySolar"], ["solar_total"], ["solarEnergyTotal"], ["solarEnergySum"], ["greenEnergy"], ["energyGreen"], ["green_total"]],
            patterns: ["solar.*energy", "energy.*solar", "green.*energy", "energy.*green"]
          },
          energy: {
            fmt: formatEnergy,
            keys: [["energy"], ["totalEnergy"], ["chargedEnergy"], ["chargeEnergy"], ["energyTotal"], ["energySum"]],
            patterns: ["charge.*energy", "charged.*energy", "energy", "charged"],
            exclude: ["solar"]
          }
        };

        Object.entries(mappings).forEach(([key, cfgMap]) => {
          const slot = slots[key];
          if (!slot) return;
          let value = pick(payload, cfgMap.keys);
          if (value === null) {
            value = findByPatterns(candidates, cfgMap.patterns || [], cfgMap.exclude || []);
          }
          if (value === null) {
            value = findDeepByPatterns(payload, cfgMap.patterns || [], cfgMap.exclude || []);
          }
          if (value === null) return;
          slot.textContent = cfgMap.fmt(value);
        });

        const solarSlot = slots.solarShare;
        if (solarSlot && isEmptyStat(solarSlot.textContent)) {
          const solarEnergy = pick(payload, mappings.solarEnergy.keys) ??
            findByPatterns(candidates, mappings.solarEnergy.patterns || []) ??
            findDeepByPatterns(payload, mappings.solarEnergy.patterns || []);
          const totalEnergy = pick(payload, mappings.energy.keys) ??
            findByPatterns(candidates, mappings.energy.patterns || [], mappings.energy.exclude || []) ??
            findDeepByPatterns(payload, mappings.energy.patterns || [], mappings.energy.exclude || []);
          const solarNum = Number(coerceNumber(solarEnergy));
          const totalNum = Number(coerceNumber(totalEnergy));
          if (Number.isFinite(solarNum) && Number.isFinite(totalNum) && totalNum > 0) {
            const ratio = (solarNum / totalNum) * 100;
            solarSlot.textContent = formatPercent(ratio);
          }
        }
      } catch (err) {
        // keep fallback values if fetch fails
      }
    };

    update();
    window.setInterval(update, 12000);
  }

  function getCatalog() {
    const c = cfg().catalog || {};
    const products = Array.isArray(c.products) ? c.products : [];
    const addons = Array.isArray(c.addons) ? c.addons : [];
    return { products, addons };
  }

  function findProduct(id) {
    return getCatalog().products.find(p => p.id === id);
  }

  function findAddon(id) {
    return getCatalog().addons.find(a => a.id === id);
  }

  function isSoldOut(item, variant) {
    return Boolean((variant && variant.soldOut) || (item && item.soldOut));
  }

  function renderDynamicPaypalAdd(mountEl, buttonKey) {
    if (!mountEl) return;
    const buttonId = hostedButtonId(buttonKey);
    if ((buttonKey === "ehive-one-no-license" || buttonKey === "ehive-one-with-license")
      && isPlaceholderId(buttonId)) {
      // Never display a checkout button until PayPal's stored price is confirmed.
      mountEl.replaceChildren();
      return;
    }
    renderPaypalAddButton(mountEl, buttonId);
  }

  function wireShopCard() {
    // Shop page: support multiple product cards
    const selects = document.querySelectorAll("[data-variant-select]");
    if (!selects.length) return;

    selects.forEach(select => {
      const card = select.closest(".pro");
      if (!card) return;

      const productId = select.getAttribute("data-variant-select");
      const requestedVariant = new URLSearchParams(location.search).get("variant");
      const product = findProduct(productId);
      if (product?.variants?.some(variant => variant.id === requestedVariant)
        && Array.from(select.options).some(option => option.value === requestedVariant)) {
        select.value = requestedVariant;
      }
      const qtyInput = card.querySelector("[data-qty-input]");
      const slot = card.querySelector("[data-paypal-slot]");

      if (!productId || !slot) return;

      function refresh() {
        const variantId = select.value;
        const qty = qtyInput ? qtyInput.value : 1;
        const p = findProduct(productId);
        const v = p && p.variants ? p.variants.find(x => x.id === variantId) : null;
        const price = card.querySelector("[data-product-price]");
        if (price && Number.isFinite(v?.price)) {
          price.textContent = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(v.price);
        }

        // Optional: pass a visible option value to PayPal (tracking)
        const extra = v ? { on0: "variant", os0: v.label } : undefined;

        if (isSoldOut(p, v)) {
          renderUnavailableSlot(slot);
        } else {
          renderDynamicPaypalAdd(slot, variantId, qty, extra);
        }

      }

      select.addEventListener("change", refresh);
      if (qtyInput) qtyInput.addEventListener("input", refresh);
      refresh();
    });
  }

  function wireProductPage() {
    // Product detail page: variant + qty + add to cart
    const select = document.querySelector("[data-variant-select='ehive-one-detail']");
    const qtyInput = document.querySelector("[data-qty-input='ehive-one-detail']");
    const slot = document.querySelector("[data-paypal-slot='ehive-one-detail']");

    if (!select || !slot) return;

    function refresh() {
      const variantId = select.value;
      const qty = qtyInput ? qtyInput.value : 1;

      const p = findProduct("ehive-one");
      const v = p && p.variants ? p.variants.find(x => x.id === variantId) : null;

      const extra = v ? { on0: "variant", os0: v.label } : undefined;
      if (isSoldOut(p, v)) {
        renderUnavailableSlot(slot);
      } else {
        renderDynamicPaypalAdd(slot, variantId, qty, extra);
      }
    }

    select.addEventListener("change", refresh);
    if (qtyInput) qtyInput.addEventListener("input", refresh);
    refresh();
  }

  function wireAddonButtons() {
    // For each add-on card: optional qty input + paypal slot
    document.querySelectorAll("[data-addon-id]").forEach(card => {
      const addonId = card.getAttribute("data-addon-id");
      if (!addonId) return;

      const addon = findAddon(addonId);
      const qtyInput = card.querySelector("[data-addon-qty]");
      const slot = card.querySelector("[data-addon-slot]");
      if (!slot) return;

      function refresh() {
        const qty = qtyInput ? qtyInput.value : 1;
        if (isSoldOut(addon)) {
          renderUnavailableSlot(slot);
        } else {
          renderDynamicPaypalAdd(slot, addonId, qty);
        }
      }

      if (qtyInput) qtyInput.addEventListener("input", refresh);
      refresh();
    });
  }

  function initAddonDetails() {
    const cards = document.querySelectorAll("[data-addon-toggle]");
    if (!cards.length) return;

    cards.forEach(card => {
      const details = card.querySelector(".addon-details");
      if (!details) return;

      card.querySelectorAll("[data-product-detail-link]").forEach(link => {
        link.addEventListener("click", event => event.stopPropagation());
        link.addEventListener("keydown", event => event.stopPropagation());
      });

      const toggle = () => {
        const open = !card.classList.contains("is-open");
        card.classList.toggle("is-open", open);
        card.setAttribute("aria-expanded", open ? "true" : "false");
      };

      card.addEventListener("click", (event) => {
        const interactive = event.target.closest(
          "input, select, button, a, label, .addon-overview, .addon-details, .addon-specs, .addon-specs-row"
        );
        if (interactive) return;
        toggle();
      });

      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle();
        }
      });
    });
  }

  function initScrollReveal() {
    const els = document.querySelectorAll("[data-reveal-on-scroll]");
    if (!els.length) return;

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
        } else {
          entry.target.classList.remove("is-visible");
        }
      });
    }, { root: null, rootMargin: "0px 0px -10% 0px", threshold: 0.15 });

    els.forEach(el => io.observe(el));
  }

  function syncHeroPretextOffset() {
    const hero = document.querySelector(".hero-ehive");
    if (!hero) return;
    const pretext = hero.querySelector(".hero-ehive-pretext");
    const copyInner = hero.querySelector(".hero-ehive-copy-inner");
    if (!pretext || !copyInner) return;

    const gapRaw = getComputedStyle(hero).getPropertyValue("--hero-pretext-gap").trim();
    const gap = parseFloat(gapRaw) || 24;
    const offset = Math.max(0, pretext.offsetTop + pretext.offsetHeight + gap);
    hero.style.setProperty("--hero-pretext-offset", `${offset.toFixed(1)}px`);
  }

  function initScrollShift() {
    const els = document.querySelectorAll("[data-scroll-shift]");
    if (!els.length) return;

    const parseLen = (raw, vh, fallback) => {
      const v = (raw || "").toString().trim();
      if (!v) return fallback;
      if (/vh$/i.test(v)) return (parseFloat(v) || 0) * vh / 100;
      if (/px$/i.test(v)) return parseFloat(v) || 0;
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };

    const getTranslateY = (node) => {
      const t = getComputedStyle(node).transform;
      if (!t || t === "none") return 0;
      if (t.startsWith("matrix3d(")) {
        const vals = t.slice(9, -1).split(",").map(v => parseFloat(v));
        return vals[13] || 0;
      }
      const vals = t.slice(7, -1).split(",").map(v => parseFloat(v));
      return vals[5] || 0;
    };

    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight || 1;
      const scrollY = window.scrollY || window.pageYOffset || 0;

      els.forEach(el => {
        const stage = el.closest("[data-scroll-stage]");
        if (!stage) return;

        const frameForTrigger = el.closest(".hero-ehive-frame");
        const frameRectForTrigger = frameForTrigger ? frameForTrigger.getBoundingClientRect() : null;
        const rawTrigger = (el.getAttribute("data-scroll-trigger") || el.getAttribute("data-scroll-range") || "").trim();
        let triggerOffset = parseLen(rawTrigger, vh, -120);
        const triggerTop = triggerOffset;
        const frameTopNow = frameRectForTrigger ? frameRectForTrigger.top : 0;
        const triggered = frameRectForTrigger ? frameTopNow <= triggerTop : false;
        stage.classList.toggle("hero-text-active", triggered);

        const rect = el.getBoundingClientRect();
        const currentTranslate = getTranslateY(el);

        const frame = el.closest(".hero-ehive-frame");
        const bg = frame ? frame.querySelector(".hero-ehive-bg") : null;
        let frameTop = NaN;
        let frameBottom = NaN;
        let padTop = NaN;
        let padBottom = NaN;
        let minTop = 80;
        let maxTop = rect.top;
        let frameHeight = NaN;
        let minRatio = 0.18;
        let bgW = NaN;
        let bgH = NaN;
        let bgCrop = 0;
        let bgShift = 0;
        let bgDelay = NaN;
        let bgShiftMax = NaN;
        let bgShiftSpeed = NaN;

        if (frame) {
          const frameRect = frame.getBoundingClientRect();
          frameTop = frameRect.top;
          frameBottom = frameRect.bottom;
          frameHeight = frameRect.height;
          if (bg) {
            const bgRect = bg.getBoundingClientRect();
            bgW = bgRect.width;
            bgH = bgRect.height;
            const minW = 698;
            const maxW = 1400;
            const maxCrop = 10;
            if (bgW > minW) {
              const t = Math.min(1, (bgW - minW) / (maxW - minW));
              bgCrop = t * maxCrop;
            }
            bg.style.setProperty("--hero-bg-crop", `${bgCrop.toFixed(2)}%`);

            const delayRaw = getComputedStyle(stage).getPropertyValue("--hero-bg-delay").trim();
            const maxRaw = getComputedStyle(stage).getPropertyValue("--hero-bg-shift-max").trim();
            const speedRaw = getComputedStyle(stage).getPropertyValue("--hero-bg-shift-speed").trim();
            bgDelay = parseLen(delayRaw, vh, 140);
            bgShiftMax = parseLen(maxRaw, vh, 80);
            const speedNum = parseFloat(speedRaw);
            bgShiftSpeed = Number.isFinite(speedNum) ? speedNum : 0.35;
            if (triggered) {
              const triggerDelta = Math.max(0, (triggerTop - frameTopNow) - bgDelay);
              bgShift = Math.min(bgShiftMax, triggerDelta * bgShiftSpeed);
            } else {
              bgShift = 0;
            }
            bg.style.setProperty("--hero-bg-shift", `${bgShift.toFixed(2)}px`);
          }
          const padTopRaw = getComputedStyle(frame).getPropertyValue("--hero-frame-pad-top").trim();
          const padBottomRaw = getComputedStyle(frame).getPropertyValue("--hero-frame-pad-bottom").trim();
          const ratioRaw = getComputedStyle(frame).getPropertyValue("--hero-copy-top-ratio").trim();
          const padTopFallback = parseFloat(getComputedStyle(frame).paddingTop) || 0;
          const padBottomFallback = parseFloat(getComputedStyle(frame).paddingBottom) || 0;
          padTop = parseLen(padTopRaw, vh, padTopFallback);
          padBottom = parseLen(padBottomRaw, vh, padBottomFallback);
          const ratioNum = parseFloat(ratioRaw);
          minRatio = Number.isFinite(ratioNum) ? ratioNum : minRatio;

          minTop = frameTop + (frameHeight * minRatio);
          maxTop = frameBottom - padBottom - rect.height;
        }

        if (maxTop < minTop) maxTop = minTop;
        const desiredTop = triggered ? minTop : maxTop;
        const delta = desiredTop - rect.top;
        const translate = currentTranslate + delta;

        el.style.transform = `translateY(${translate.toFixed(2)}px)`;
        el.style.opacity = triggered ? "1" : "0";

        const debug = document.querySelector("[data-debug-panel]");
        if (debug) {
          debug.textContent =
            `triggerTop: ${triggerTop.toFixed(1)}px\n` +
            `frameTopNow: ${frameTopNow.toFixed(1)}px\n` +`triggered: ${triggered}\n` +
            `frameTop: ${Number.isFinite(frameTop) ? frameTop.toFixed(1) : "n/a"}px\n` +
              `frameBottom: ${Number.isFinite(frameBottom) ? frameBottom.toFixed(1) : "n/a"}px\n` +
              `bgSize:  ${Number.isFinite(bgW) ? bgW.toFixed(1) : "n/a"}x${Number.isFinite(bgH) ? bgH.toFixed(1) : "n/a"}px\n` +
              `bgCrop:  ${bgCrop.toFixed(2)}%\n` +
              `bgDelay: ${Number.isFinite(bgDelay) ? bgDelay.toFixed(1) : "n/a"}px\n` +
              `bgShift: ${bgShift.toFixed(1)}px\n` +
              `padTop:   ${Number.isFinite(padTop) ? padTop.toFixed(1) : "n/a"}px\n` +
            `padBottom:${Number.isFinite(padBottom) ? padBottom.toFixed(1) : "n/a"}px\n` +
            `minTop:   ${minTop.toFixed(1)}px\n` +
            `maxTop:   ${maxTop.toFixed(1)}px\n` +
            `desired:  ${desiredTop.toFixed(1)}px\n` +
            `textTop:  ${rect.top.toFixed(1)}px\n` +
            `transY:   ${translate.toFixed(1)}px\n` +
            `scrollY:  ${scrollY.toFixed(1)}px`;
        }
      });

    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
  }

  function initHeroHideOnScroll() {
    const hero = document.querySelector(".hero-ehive");
    if (!hero) return;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY || window.pageYOffset || 0;
      hero.classList.toggle("hide-on-scroll", y > 5);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  function initHeroProductVideo() {
    const video = document.querySelector("[data-hero-product-video]");
    if (!video) return;
    const stage = video.closest("[data-hero-video-stage]");
    const hotspotLayer = stage ? stage.querySelector("[data-hero-video-hotspots]") : null;
    const notesPanel = stage ? stage.querySelector("[data-hero-video-notes]") : null;
    const hotspots = stage ? Array.from(stage.querySelectorAll("[data-video-hotspot]")) : [];
    const noteJumpLinks = stage ? Array.from(stage.querySelectorAll("[data-open-note-jump]")) : [];
    let playbackCompleted = false;

    const ensureAutoplayAttrs = () => {
      video.muted = true;
      video.defaultMuted = true;
      video.volume = 0;
      video.playsInline = true;
      video.setAttribute("muted", "");
      video.setAttribute("autoplay", "");
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "");
      video.setAttribute("x5-playsinline", "");
      video.setAttribute("x-webkit-airplay", "deny");
      video.setAttribute("noremoteplayback", "");
      video.setAttribute("disablepictureinpicture", "");
    };

    ensureAutoplayAttrs();

    const updateStackedNotesLayout = () => {
      if (!stage || !notesPanel) return;
      const stageWidth = stage.getBoundingClientRect().width || 0;
      const shouldStack = stageWidth > 0 && stageWidth < 980;
      stage.classList.toggle("is-stacked", shouldStack);
      if (!shouldStack) {
        stage.style.removeProperty("--hero-notes-h");
        return;
      }
      const measuredHeight = Math.ceil(
        notesPanel.scrollHeight || notesPanel.getBoundingClientRect().height || 0
      );
      const notesHeight = Math.max(120, measuredHeight + 18);
      stage.style.setProperty("--hero-notes-h", `${notesHeight}px`);
    };

    const closeHotspots = () => {
      hotspots.forEach(node => node.classList.remove("is-open"));
    };

    const showHotspots = () => {
      if (stage) stage.classList.add("is-ended");
      if (hotspotLayer) hotspotLayer.setAttribute("aria-hidden", "false");
      if (notesPanel) notesPanel.setAttribute("aria-hidden", "false");
      updateStackedNotesLayout();
    };

    const hideHotspots = () => {
      if (stage) stage.classList.remove("is-ended");
      if (hotspotLayer) hotspotLayer.setAttribute("aria-hidden", "true");
      if (notesPanel) notesPanel.setAttribute("aria-hidden", "true");
      closeHotspots();
      updateStackedNotesLayout();
    };

    const freezeOnLastFrame = () => {
      if (playbackCompleted) return;
      playbackCompleted = true;
      const duration = Number(video.duration);
      if (Number.isFinite(duration) && duration > 0) {
        const endFrameTime = Math.max(0, duration - 0.04);
        try {
          video.currentTime = endFrameTime;
        } catch (_) {
          // Ignore browsers that disallow seek at end.
        }
      }
      video.pause();
      showHotspots();
      removeGestureRetry();
    };

    video.addEventListener("ended", freezeOnLastFrame);

    hotspots.forEach(hotspot => {
      hotspot.addEventListener("click", (event) => {
        event.stopPropagation();
        const shouldOpen = !hotspot.classList.contains("is-open");
        closeHotspots();
        if (shouldOpen) hotspot.classList.add("is-open");
      });
    });

    noteJumpLinks.forEach(link => {
      link.addEventListener("click", (event) => {
        const href = link.getAttribute("href");
        if (!href || href.charAt(0) !== "#") return;
        const target = document.querySelector(href);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    document.addEventListener("click", () => {
      closeHotspots();
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeHotspots();
    });

    let gestureRetryBound = false;
    const gestureEvents = ["touchstart", "pointerdown", "mousedown", "keydown"];

    const removeGestureRetry = () => {
      if (!gestureRetryBound) return;
      gestureRetryBound = false;
      gestureEvents.forEach((evt) => {
        window.removeEventListener(evt, startPlayback);
      });
    };

    const addGestureRetry = () => {
      if (gestureRetryBound) return;
      gestureRetryBound = true;
      gestureEvents.forEach((evt) => {
        window.addEventListener(evt, startPlayback, { passive: true });
      });
    };

    const startPlayback = () => {
      if (playbackCompleted) return;
      ensureAutoplayAttrs();
      hideHotspots();
      if (video.ended) return;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            removeGestureRetry();
          })
          .catch(() => {
            if (playbackCompleted) return;
            addGestureRetry();
          });
      } else if (!video.paused) {
        removeGestureRetry();
      }
    };

    const retryPlayback = () => {
      if (playbackCompleted || video.ended) return;
      if (!video.paused) return;
      startPlayback();
    };

    if (video.readyState >= 2) {
      startPlayback();
    } else {
      video.addEventListener("canplay", startPlayback, { once: true });
    }

    video.addEventListener("loadedmetadata", retryPlayback, { passive: true });
    video.addEventListener("loadeddata", retryPlayback, { passive: true });
    video.addEventListener("canplaythrough", retryPlayback, { passive: true });

    window.addEventListener("pageshow", retryPlayback);
    window.addEventListener("focus", retryPlayback);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) retryPlayback();
    });

    window.addEventListener("resize", updateStackedNotesLayout);
    window.addEventListener("orientationchange", updateStackedNotesLayout);
    window.addEventListener("pageshow", updateStackedNotesLayout);
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(updateStackedNotesLayout).catch(() => {});
    }

    // Extra retries for mobile browsers that delay media activation.
    window.setTimeout(retryPlayback, 120);
    window.setTimeout(retryPlayback, 500);
    window.setTimeout(retryPlayback, 1200);
    window.setTimeout(updateStackedNotesLayout, 60);
    window.setTimeout(updateStackedNotesLayout, 240);
  }

  function wireBrand() {
    const b = cfg().brand || {};
    const nameEls = document.querySelectorAll("[data-brand-name]");
    const subEls = document.querySelectorAll("[data-brand-subtitle]");
    nameEls.forEach(el => { el.textContent = b.name || "eHive One"; });
    subEls.forEach(el => { el.textContent = b.subtitle || "eHive Shop"; });
  }

  function syncHeaderHeight() {
    const header = document.querySelector(".eh-head");
    if (!header) return;
    const h = header.offsetHeight || 0;
    if (h) document.documentElement.style.setProperty("--header-h", `${h}px`);
  }

  function initLogoLightbox() {
    const items = document.querySelectorAll("[data-zoom-src]");
    if (!items.length) return;

    let lightbox = document.getElementById("imageLightbox");
    let img = document.getElementById("imageLightboxImg");
    let label = document.getElementById("imageLightboxLabel");
    let closeBtn = document.getElementById("imageLightboxClose");

    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "imageLightbox";
      lightbox.className = "image-lightbox";
      lightbox.setAttribute("aria-hidden", "true");
      lightbox.setAttribute("role", "dialog");
      lightbox.innerHTML = [
        '<button id="imageLightboxClose" class="lightbox-close" type="button" aria-label="Schließen">X</button>',
        '<div class="lightbox-content">',
        '<img id="imageLightboxImg" src="" alt="">',
        '<p id="imageLightboxLabel" class="lightbox-label"></p>',
        "</div>"
      ].join("");
      document.body.appendChild(lightbox);
      img = document.getElementById("imageLightboxImg");
      label = document.getElementById("imageLightboxLabel");
      closeBtn = document.getElementById("imageLightboxClose");
    }

    const open = (src, text) => {
      if (img) img.src = src;
      if (img) img.alt = text || "Bildvorschau";
      if (label) label.textContent = text || "";
      lightbox.classList.add("show");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.classList.add("lightbox-open");
    };

    const close = () => {
      lightbox.classList.remove("show");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.classList.remove("lightbox-open");
    };

    items.forEach(item => {
      item.addEventListener("click", () => {
        const src = item.getAttribute("data-zoom-src");
        const text = item.getAttribute("data-zoom-label") || "";
        if (!src) return;
        open(src, text);
      });
    });

    if (closeBtn) closeBtn.addEventListener("click", close);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) close();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  function initAppVideoRail() {
    const rail = document.querySelector("[data-app-video-rail]");
    const track = rail && rail.querySelector("[data-app-video-track]");
    if (!rail || !track) return;

    const cards = Array.from(track.querySelectorAll(".logo-item"));
    const previous = document.querySelector("[data-app-rail-prev]");
    const next = document.querySelector("[data-app-rail-next]");
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let activeIndex = 0;
    let railVisible = !("IntersectionObserver" in window);
    let resizeFrame = 0;
    let wheelDistance = 0;
    let wheelResetTimer = 0;
    let touchStartX = 0;
    let touchStartY = 0;

    cards.forEach((card) => {
      const trigger = card.querySelector("[data-video-src]");
      const src = trigger && trigger.getAttribute("data-video-src");
      if (!trigger || !src) return;

      const preview = document.createElement("video");
      preview.className = "app-card-video";
      preview.dataset.src = src;
      preview.muted = true;
      preview.defaultMuted = true;
      preview.loop = true;
      preview.playsInline = true;
      preview.preload = "none";
      preview.setAttribute("muted", "");
      preview.setAttribute("playsinline", "");
      preview.setAttribute("aria-hidden", "true");
      preview.addEventListener("loadedmetadata", () => {
        if (!Number.isFinite(preview.duration) || preview.duration <= 0.25) return;
        preview.currentTime = Math.min(1, preview.duration * 0.08);
      }, { once: true });
      trigger.appendChild(preview);
    });

    const updateVideos = () => {
      cards.forEach((card) => {
        const isActive = cards.indexOf(card) === activeIndex;
        card.classList.toggle("is-active", isActive);
        if (isActive) card.setAttribute("aria-current", "true");
        else card.removeAttribute("aria-current");
        const preview = card.querySelector(".app-card-video");
        if (!preview) return;

        if (isActive && railVisible && !preview.getAttribute("src")) {
          preview.preload = "metadata";
          preview.src = preview.dataset.src;
        }
        if (isActive && railVisible && !prefersReducedMotion.matches) {
          const playPromise = preview.play();
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(() => {});
          }
        } else {
          preview.pause();
        }
      });
    };

    const positionTrack = (animate) => {
      const activeCard = cards[activeIndex];
      if (!activeCard) return;

      if (!animate || prefersReducedMotion.matches) {
        track.classList.add("is-positioning");
      }

      const left = rail.clientWidth / 2
        - (activeCard.offsetLeft + activeCard.offsetWidth / 2);
      track.style.transform = `translate3d(${left}px, 0, 0)`;

      if (!animate || prefersReducedMotion.matches) {
        window.requestAnimationFrame(() => track.classList.remove("is-positioning"));
      }
    };

    const render = (animate) => {
      updateVideos();
      positionTrack(animate);
      if (previous) previous.disabled = activeIndex === 0;
      if (next) next.disabled = activeIndex === cards.length - 1;
    };

    const goTo = (index) => {
      const targetIndex = Math.max(0, Math.min(cards.length - 1, index));
      if (targetIndex === activeIndex) return;
      activeIndex = targetIndex;
      render(true);
    };

    if (previous) previous.addEventListener("click", () => goTo(activeIndex - 1));
    if (next) next.addEventListener("click", () => goTo(activeIndex + 1));
    rail.addEventListener("wheel", (event) => {
      // Only horizontal gestures move the cards; vertical scrolling stays with the page.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const direction = Math.sign(event.deltaX);
      if ((direction < 0 && activeIndex === 0)
        || (direction > 0 && activeIndex === cards.length - 1)) return;

      event.preventDefault();
      wheelDistance += event.deltaX;
      window.clearTimeout(wheelResetTimer);
      wheelResetTimer = window.setTimeout(() => { wheelDistance = 0; }, 180);
      if (Math.abs(wheelDistance) >= 45) {
        goTo(activeIndex + Math.sign(wheelDistance));
        wheelDistance = 0;
      }
    }, { passive: false });
    rail.addEventListener("touchstart", (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    }, { passive: true });
    rail.addEventListener("touchend", (event) => {
      if (event.changedTouches.length !== 1) return;
      const distanceX = touchStartX - event.changedTouches[0].clientX;
      const distanceY = touchStartY - event.changedTouches[0].clientY;
      if (Math.abs(distanceX) > 55 && Math.abs(distanceX) > Math.abs(distanceY)) {
        goTo(activeIndex + Math.sign(distanceX));
      }
    }, { passive: true });
    rail.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(activeIndex - 1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(activeIndex + 1);
      }
    });

    window.addEventListener("resize", () => {
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        positionTrack(false);
      });
    });
    prefersReducedMotion.addEventListener("change", () => positionTrack(false));

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        railVisible = Boolean(entries[0] && entries[0].isIntersecting);
        updateVideos();
      }, { threshold: 0.15 });
      observer.observe(rail);
    }

    render(false);
  }

  function initVideoLightbox() {
    const items = document.querySelectorAll("[data-video-src]");
    if (!items.length) return;

    let lightbox = document.getElementById("videoLightbox");
    let video = document.getElementById("videoLightboxVideo");
    let label = document.getElementById("videoLightboxLabel");
    let closeBtn = document.getElementById("videoLightboxClose");

    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "videoLightbox";
      lightbox.className = "video-lightbox";
      lightbox.setAttribute("aria-hidden", "true");
      lightbox.setAttribute("role", "dialog");
      lightbox.innerHTML = [
        '<button id="videoLightboxClose" class="lightbox-close" type="button" aria-label="Schließen">X</button>',
        '<div class="lightbox-content">',
        '<video id="videoLightboxVideo" controls playsinline preload="metadata"></video>',
        '<p id="videoLightboxLabel" class="video-label"></p>',
        "</div>"
      ].join("");
      document.body.appendChild(lightbox);
      video = document.getElementById("videoLightboxVideo");
      label = document.getElementById("videoLightboxLabel");
      closeBtn = document.getElementById("videoLightboxClose");
    }

    const open = (src, text) => {
      if (video) {
        video.src = src;
        video.load();
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {});
        }
      }
      if (label) label.textContent = text || "";
      lightbox.classList.add("show");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.classList.add("lightbox-open");
    };

    const close = () => {
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      lightbox.classList.remove("show");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.classList.remove("lightbox-open");
    };

    items.forEach(item => {
      const activate = () => {
        const src = item.getAttribute("data-video-src");
        const text = item.getAttribute("data-video-label") || "";
        if (!src) return;
        open(src, text);
      };

      const isNativeControl = item.matches("button, a");
      if (!isNativeControl && !item.hasAttribute("role")) item.setAttribute("role", "button");
      if (!isNativeControl && !item.hasAttribute("tabindex")) item.setAttribute("tabindex", "0");

      item.addEventListener("click", activate);
      if (!isNativeControl) {
        item.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activate();
          }
        });
      }
    });

    if (closeBtn) closeBtn.addEventListener("click", close);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) close();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  function initHeroDemoWindow() {
    const trigger = document.querySelector("[data-demo-open]");
    const modal = document.querySelector("[data-demo-window]");
    if (!trigger || !modal) return;

    const frame = modal.querySelector("[data-demo-frame]");
    const panel = modal.querySelector(".hero-demo-window-panel");
    const closeTargets = Array.from(modal.querySelectorAll("[data-demo-close]"));
    const demoUrl = "https://demo.evcc.io/#/";
    const baseWidth = 1366;
    const baseHeight = 900;

    const fitFrame = () => {
      if (!frame || !panel) return;
      const availableWidth = panel.clientWidth;
      const availableHeight = panel.clientHeight;
      if (!availableWidth || !availableHeight) return;

      const scale = Math.min(availableWidth / baseWidth, availableHeight / baseHeight);
      const scaledWidth = baseWidth * scale;
      const scaledHeight = baseHeight * scale;
      const offsetX = (availableWidth - scaledWidth) / 2;
      const offsetY = (availableHeight - scaledHeight) / 2;

      panel.style.setProperty("--demo-scale", scale.toFixed(5));
      panel.style.setProperty("--demo-offset-x", `${offsetX.toFixed(2)}px`);
      panel.style.setProperty("--demo-offset-y", `${offsetY.toFixed(2)}px`);
    };

    const open = () => {
      if (frame) frame.src = demoUrl;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("lightbox-open");
      requestAnimationFrame(fitFrame);
    };

    const close = () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      if (frame) frame.src = "";
      document.body.classList.remove("lightbox-open");
    };

    trigger.addEventListener("click", open);
    closeTargets.forEach((node) => {
      node.addEventListener("click", close);
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
    window.addEventListener("resize", fitFrame);
    if (frame) frame.addEventListener("load", fitFrame);
    fitFrame();
  }


  // Init
  syncViewportWidthVar();
  maybeRedirectToCanonicalUrl();
  const refreshCartCount = initCartCount();
  window.addEventListener("resize", syncViewportWidthVar);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncViewportWidthVar);
  }

  document.addEventListener("DOMContentLoaded", () => {
      loadPartials().then(() => {
        refreshCartCount();
        syncViewportWidthVar();
        syncHeaderHeight();
        syncHeroPretextOffset();
        initHeroProductVideo();
        initHeroDemoWindow();
        initMobileNav();
        initProductNavMenus();
        setActiveNav();
        initNewsNavHighlight();
        initPaypalCartLinks();
        fixPaypalCartQuantityLabel();
        wireFooter();
        wireContactLinks();
        wireMailTemplates();
        wireBrand();
        initCommunityStats();
        initScrollReveal();
        initScrollShift();
        initHeroHideOnScroll();
        initLogoLightbox();
        initAppVideoRail();
        initVideoLightbox();
        initAddonDetails();
        initAiCompatibilityForm();
        initSystemReports();
        initPrivacyFriendlyAnalytics();
        renderNewsFeeds();
        window.addEventListener("resize", syncHeaderHeight);
        window.addEventListener("resize", syncHeroPretextOffset);
        window.addEventListener("load", syncHeroPretextOffset, { once: true });

        // Page-specific bindings
        wireShopCard();
        wireProductPage();
        wireAddonButtons();
    });
  });
})();
function initAiCompatibilityForm() {
  const endpoint = "https://ehive-ai-worker.ehive.workers.dev/question";
  const answerCacheKey = "ehive-ai-answer-cache-v2";
  const answerCacheMaxAge = 7 * 24 * 60 * 60 * 1000;
  const answerCacheLimit = 20;

  const normalizeQuestion = (value) => value.normalize("NFKC").toLocaleLowerCase("de").replace(/\s+/g, " ").trim();

  const readAnswerCache = () => {
    try {
      const entries = JSON.parse(localStorage.getItem(answerCacheKey) || "[]");
      if (!Array.isArray(entries)) return [];
      const cutoff = Date.now() - answerCacheMaxAge;
      return entries.filter((entry) => entry && entry.savedAt >= cutoff && entry.question && entry.payload);
    } catch (_) {
      return [];
    }
  };

  const findCachedAnswer = (question) => readAnswerCache().find((entry) => entry.question === normalizeQuestion(question));

  const cacheAnswer = (question, payload) => {
    try {
      const normalized = normalizeQuestion(question);
      const entries = readAnswerCache().filter((entry) => entry.question !== normalized);
      entries.unshift({ question: normalized, savedAt: Date.now(), payload });
      localStorage.setItem(answerCacheKey, JSON.stringify(entries.slice(0, answerCacheLimit)));
    } catch (_) {
      // The answer still works when browser storage is unavailable.
    }
  };

  const getVisitorId = () => {
    const storageKey = "ehive-ai-visitor";
    try {
      let visitorId = localStorage.getItem(storageKey);
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(storageKey, visitorId);
      }
      return visitorId;
    } catch (_) {
      return crypto.randomUUID();
    }
  };

  const cleanAnswerText = (value) => value
    .replace(/\*\*/g, "")
    .replace(/\s*\(\[[^\]]+\]\(https?:\/\/[^)]+\)\)/g, "")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .trim();

  const revealQuestion = () => {
    const questionBlock = document.querySelector("#ki-frage");
    if (!questionBlock) return;
    requestAnimationFrame(() => {
      questionBlock.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => questionBlock.querySelector('input[name="device"]')?.focus(), 450);
    });
  };

  document.querySelectorAll("[data-ai-question-link]").forEach((link) => {
    link.addEventListener("click", revealQuestion);
  });

  if (window.location.hash === "#ki-frage") revealQuestion();

  document.querySelectorAll("[data-ai-compatibility-form]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = form.querySelector('[name="device"]');
      const button = form.querySelector('button[type="submit"]');
      const block = form.closest(".ai-question-block");
      const result = block?.querySelector("[data-ai-compatibility-result]");
      const status = result?.querySelector("[data-ai-compatibility-status]");
      const answer = result?.querySelector("[data-ai-compatibility-answer]");
      const sources = result?.querySelector("[data-ai-compatibility-sources]");
      const device = input?.value.trim();
      if (!device) {
        input?.focus();
        return;
      }

      const renderAnswer = (payload, cached = false) => {
        if (status) status.textContent = cached ? "Gespeicherte KI-Antwort" : "KI-Antwort";
        if (answer) answer.replaceChildren();
        if (sources) sources.replaceChildren();
        cleanAnswerText(payload.answer || "").split(/\n{2,}/).filter(Boolean).forEach((text) => {
          const paragraph = document.createElement("p");
          paragraph.textContent = text;
          answer?.appendChild(paragraph);
        });

        if (sources && Array.isArray(payload.sources) && payload.sources.length) {
          const heading = document.createElement("strong");
          heading.textContent = "Quellen";
          const list = document.createElement("ul");
          payload.sources.forEach((source) => {
            if (!source?.url) return;
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = source.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = source.title || source.url;
            item.appendChild(link);
            list.appendChild(item);
          });
          sources.append(heading, list);
        }
      };

      if (result) result.hidden = false;
      const cached = form.hasAttribute("data-support-form") ? null : findCachedAnswer(device);
      if (cached) {
        renderAnswer(cached.payload, true);
        return;
      }

      if (status) status.textContent = "Deine Frage wird geprüft …";
      window.eHiveTrack?.("ai_question_started");
      if (answer) answer.replaceChildren();
      if (sources) sources.replaceChildren();
      if (button) {
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
      }

      try {
        const support = form.buildSupportRequest ? await form.buildSupportRequest() : null;
        if (form.supportPreview) {
          if (status) status.textContent = "Die Angaben sind vollständig. In dieser lokalen Vorschau werden noch keine Fragen oder Fotos gesendet.";
          return;
        }
        const response = await fetch(support ? endpoint.replace("/question", "/support-question") : endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: device, visitorId: getVisitorId(), ...(support ? { support } : {}) })
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Die Anfrage ist fehlgeschlagen.");
        if (!support) cacheAnswer(device, payload);
        renderAnswer(payload);
        window.eHiveTrack?.("ai_question_answered");
      } catch (error) {
        if (status) status.textContent = error instanceof Error ? error.message : "Die KI-Antwort konnte nicht erstellt werden.";
      } finally {
        if (button) {
          button.disabled = false;
          button.removeAttribute("aria-busy");
        }
      }
    });
  });
}

function initPrivacyFriendlyAnalytics() {
  const endpoint = "https://ehive-ai-worker.ehive.workers.dev/analytics";
  const storageKey = "ehive-analytics-visitor";
  const visitorId = (() => {
    try {
      let value = localStorage.getItem(storageKey);
      if (!value) {
        value = crypto.randomUUID();
        localStorage.setItem(storageKey, value);
      }
      return value;
    } catch (_) { return crypto.randomUUID(); }
  })();
  const track = (event) => fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, path: window.location.pathname, visitorId }),
    keepalive: true
  }).catch(() => {});
  window.eHiveTrack = track;
  document.addEventListener("click", (clickEvent) => {
    const link = clickEvent.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href") || "";
    if (/eHive-One-Datenblatt\.pdf/i.test(href)) track("datasheet_download");
    else if (/ehive-dev\.github\.io\/doc|docs\.evcc\.io/i.test(href)) track("documentation_opened");
    else if (/shop\.html/i.test(href)) track("shop_opened");
  });
}

const closingCta = document.querySelector(".cta-panel");
if (closingCta) {
  const revealClosingCta = () => closingCta.classList.add("is-visible");
  if ("IntersectionObserver" in window) {
    const closingCtaObserver = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      revealClosingCta();
      observer.disconnect();
    }, { threshold: 0.35 });
    closingCtaObserver.observe(closingCta);
  } else {
    revealClosingCta();
  }
}

function initSystemReports() {
  const form = document.querySelector("[data-system-report-form]");
  const feed = document.querySelector("[data-system-report-feed]");
  if (!form && !feed) return;
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const endpoint = isLocal ? "http://127.0.0.1:8787/system-report" : "https://ehive-ai-worker.ehive.workers.dev/system-report";
  const reportsEndpoint = isLocal ? "http://127.0.0.1:8787/system-reports" : "https://ehive-ai-worker.ehive.workers.dev/system-reports";
  const siteKey = isLocal ? "1x00000000000000000000AA" : (window.EHIVE_SHOP_CONFIG?.site?.turnstileSiteKey || "");
  const ownershipKey = "ehive-report-edit-tokens-v1";
  const photoInput = form?.querySelector("[data-system-report-photos]");
  const componentsField = form?.elements.components;
  const softwareAppFields = Array.from(form?.querySelectorAll('input[name="softwareApps"]') ?? []);
  const softwareOtherField = form?.elements.softwareOther;
  const coverSelect = form?.querySelector("[data-system-report-cover]");
  const coverField = form?.querySelector("[data-system-report-cover-field]");
  const photoList = form?.querySelector("[data-system-report-photo-list]");
  const status = form?.querySelector("[data-system-report-status]");
  const button = form?.querySelector('button[type="submit"]');
  const actionNote = form?.querySelector(".system-report-actions p");
  const turnstileTarget = form?.querySelector("[data-system-report-turnstile]");
  const toggleButton = document.querySelector("[data-system-report-toggle]");
  const dialog = document.querySelector("[data-system-report-dialog]");
  const dialogCloseButton = dialog?.querySelector("[data-system-report-dialog-close]");
  let turnstileWidgetId = null;
  let turnstileTimer = null;
  let editingId = "";
  let editingToken = "";

  const knownEhiveApps = ["Administration", "HiveScope", "chargeLedger", "tenantLedger", "wattRadar", "ioManager", "TunnelManager", "HiveBus", "KNX Bridge", "charge&go"];
  const splitReportEntries = (value) => Array.from(new Set(String(value || "")
    .split(/\r?\n+/)
    .map((entry) => entry.trim().replace(/^[-•]\s*/, ""))
    .filter(Boolean)));
  const isKnownEhiveApp = (value) => knownEhiveApps.some((name) => name.toLocaleLowerCase("de") === value.toLocaleLowerCase("de"));

  const ensureTurnstile = () => {
    if (!siteKey || !turnstileTarget || turnstileWidgetId !== null || turnstileTimer !== null) return;
    if (!window.turnstile && !document.querySelector("script[data-system-report-turnstile-api]")) {
      const api = document.createElement("script");
      api.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      api.async = true;
      api.setAttribute("data-system-report-turnstile-api", "");
      api.addEventListener("error", () => {
        api.remove();
        window.clearInterval(turnstileTimer);
        turnstileTimer = null;
      }, { once: true });
      document.head.appendChild(api);
    }
    turnstileTimer = window.setInterval(() => {
      if (!window.turnstile) return;
      window.clearInterval(turnstileTimer);
      turnstileTimer = null;
      turnstileWidgetId = window.turnstile.render(turnstileTarget, { sitekey: siteKey, theme: "light" });
    }, 100);
    const pendingTimer = turnstileTimer;
    window.setTimeout(() => {
      if (turnstileTimer !== pendingTimer) return;
      window.clearInterval(pendingTimer);
      turnstileTimer = null;
    }, 10000);
  };

  const setFormOpen = (open) => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    toggleButton?.setAttribute("aria-expanded", String(open));
    if (open) ensureTurnstile();
  };

  toggleButton?.addEventListener("click", () => setFormOpen(true));
  dialogCloseButton?.addEventListener("click", () => setFormOpen(false));
  dialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    setFormOpen(false);
  });
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) setFormOpen(false);
  });
  dialog?.addEventListener("close", () => toggleButton?.setAttribute("aria-expanded", "false"));

  const readOwnership = () => {
    try {
      const value = JSON.parse(localStorage.getItem(ownershipKey) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (_) {
      return {};
    }
  };

  const saveOwnership = (reportId, editToken, email) => {
    const entries = readOwnership();
    entries[reportId] = { editToken, email };
    localStorage.setItem(ownershipKey, JSON.stringify(entries));
  };

  const removeOwnership = (reportId) => {
    const entries = readOwnership();
    delete entries[reportId];
    localStorage.setItem(ownershipKey, JSON.stringify(entries));
  };

  const resetFormMode = () => {
    editingId = "";
    editingToken = "";
    form.removeAttribute("data-editing-report");
    if (photoInput) photoInput.required = true;
    if (coverSelect) coverSelect.innerHTML = '<option value="">Zuerst Fotos auswählen</option>';
    if (coverField) coverField.hidden = true;
    if (button) button.textContent = "Senden";
    if (actionNote) actionNote.textContent = "Dein Beitrag erscheint direkt nach dem Senden.";
  };

  const startEditing = (report, ownership) => {
    setFormOpen(true);
    editingId = report.id;
    editingToken = ownership.editToken;
    form.setAttribute("data-editing-report", report.id);
    form.elements.displayName.value = report.displayName || "";
    form.elements.companyName.value = report.companyName || "";
    form.elements.city.value = report.city || "";
    form.elements.email.value = ownership.email || "";
    form.elements.title.value = report.title || "";
    form.elements.rating.value = Number.isInteger(report.rating) && report.rating >= 1 && report.rating <= 5 ? String(report.rating) : "";
    if (componentsField) componentsField.value = report.components || "";
    const softwareEntries = splitReportEntries(report.software);
    softwareAppFields.forEach((field) => {
      field.checked = softwareEntries.some((entry) => entry.toLocaleLowerCase("de") === field.value.toLocaleLowerCase("de"));
    });
    if (softwareOtherField) softwareOtherField.value = softwareEntries.filter((entry) => !isKnownEhiveApp(entry)).join("\n");
    form.elements.report.value = report.report || "";
    form.elements.consent.checked = false;
    if (photoInput) photoInput.required = false;
    if (coverSelect) {
      coverSelect.replaceChildren();
      (report.photos || []).forEach((_, index) => {
        const option = document.createElement("option");
        option.value = String(index + 1);
        option.textContent = `Vorhandenes Bild ${index + 1}`;
        coverSelect.appendChild(option);
      });
      coverSelect.value = String(report.coverPhotoPosition || 1);
    }
    if (coverField) coverField.hidden = (report.photos || []).length <= 2;
    if (button) button.textContent = "Änderungen speichern";
    if (actionNote) actionNote.textContent = "Ohne neue Bildauswahl bleiben deine bisherigen Fotos erhalten.";
    if (status) {
      status.className = "system-report-status";
      status.textContent = "Du bearbeitest deinen veröffentlichten Beitrag.";
    }
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const loadPublishedReports = async () => {
    if (!feed) return;
    try {
      const response = await fetch(reportsEndpoint).catch((error) => {
        if (!isLocal) throw error;
        return fetch("/data/preview-system-reports.json");
      });
      const payload = await response.json();
      if (!response.ok) throw new Error();
      feed.replaceChildren();
      if (!Array.isArray(payload.reports) || !payload.reports.length) {
        const empty = document.createElement("p");
        empty.className = "system-report-feed-empty";
        empty.textContent = "Noch keine Anlagenberichte veröffentlicht.";
        feed.appendChild(empty);
        return;
      }
      const ownershipEntries = form ? readOwnership() : {};
      payload.reports.forEach((report) => {
        const card = document.createElement("details");
        card.className = "system-report-card";
        const preview = document.createElement("summary");
        preview.className = "system-report-card-preview";
        const reportPhotos = Array.isArray(report.photos) ? report.photos : [];
        if (reportPhotos.length) {
          card.classList.add("has-photos");
          const imageWrap = document.createElement("div");
          imageWrap.className = "system-report-card-preview-image";
          const image = document.createElement("img");
          const coverIndex = Math.min(Math.max(Number(report.coverPhotoPosition || 1) - 1, 0), reportPhotos.length - 1);
          image.src = reportPhotos[coverIndex];
          image.alt = `Anlage von ${report.displayName}`;
          image.loading = "lazy";
          imageWrap.appendChild(image);
          preview.appendChild(imageWrap);
        }
        const previewCopy = document.createElement("div");
        previewCopy.className = "system-report-card-preview-copy";
        const meta = document.createElement("p");
        meta.className = "system-report-card-meta";
        const reportDate = new Date(`${report.createdAt.replace(" ", "T")}Z`);
        const formattedDate = Number.isNaN(reportDate.getTime()) ? "" : reportDate.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
        meta.textContent = [report.displayName, report.companyName, report.city, formattedDate].filter(Boolean).join(" · ");
        const heading = document.createElement("h4");
        heading.textContent = report.title;
        const facts = document.createElement("div");
        facts.className = "system-report-card-facts";
        const softwareEntries = splitReportEntries(report.software);
        softwareEntries.forEach((appName) => {
          const appTag = document.createElement("span");
          appTag.className = isKnownEhiveApp(appName) ? "system-report-app-tag" : "system-report-software-tag";
          appTag.textContent = appName;
          appTag.title = isKnownEhiveApp(appName) ? "eHive App" : "Software";
          facts.appendChild(appTag);
        });
        splitReportEntries(report.components).forEach((value) => {
          const fact = document.createElement("span");
          fact.className = "system-report-hardware-tag";
          fact.textContent = value;
          fact.title = "Hardware";
          facts.appendChild(fact);
        });
        const openHint = document.createElement("span");
        openHint.className = "system-report-card-open-hint";
        openHint.textContent = "Beitrag";
        previewCopy.append(meta, heading);
        if (Number.isInteger(report.rating) && report.rating >= 1 && report.rating <= 5) {
          const rating = document.createElement("p");
          rating.className = "system-report-card-rating";
          rating.textContent = `${"★".repeat(report.rating)}${"☆".repeat(5 - report.rating)} · ${report.rating} von 5 Sternen`;
          previewCopy.appendChild(rating);
        }
        previewCopy.append(facts, openHint);
        preview.appendChild(previewCopy);
        card.appendChild(preview);

        const detail = document.createElement("div");
        detail.className = "system-report-card-detail";
        if (reportPhotos.length) {
          const gallery = document.createElement("div");
          gallery.className = "system-report-card-gallery";
          reportPhotos.forEach((url, index) => {
            const image = document.createElement("img");
            image.src = url;
            image.alt = index === 0 ? `Anlage von ${report.displayName}` : `Weiteres Anlagenfoto von ${report.displayName}`;
            image.loading = "lazy";
            gallery.appendChild(image);
          });
          detail.appendChild(gallery);
        }
        const fullCopy = document.createElement("div");
        fullCopy.className = "system-report-card-full-copy";
        const body = document.createElement("p");
        body.className = "system-report-card-report";
        body.textContent = report.report;
        fullCopy.append(body);
        if (report.photoComment) {
          const comment = document.createElement("p");
          comment.className = "system-report-card-photo-comment";
          comment.textContent = report.photoComment;
          fullCopy.appendChild(comment);
        }
        const ownership = ownershipEntries[report.id];
        if (ownership?.editToken) {
          const actions = document.createElement("div");
          actions.className = "system-report-card-actions";
          const editButton = document.createElement("button");
          editButton.className = "btn link";
          editButton.type = "button";
          editButton.textContent = "Bearbeiten";
          editButton.addEventListener("click", () => startEditing(report, ownership));
          const deleteButton = document.createElement("button");
          deleteButton.className = "btn link system-report-delete";
          deleteButton.type = "button";
          deleteButton.textContent = "Löschen";
          deleteButton.addEventListener("click", async () => {
            if (!window.confirm("Möchtest du deinen Beitrag und alle Fotos wirklich löschen?")) return;
            deleteButton.disabled = true;
            try {
              const response = await fetch(`${endpoint}/${report.id}`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ editToken: ownership.editToken })
              });
              const payload = await response.json();
              if (!response.ok) throw new Error(payload.error || "Der Beitrag konnte nicht gelöscht werden.");
              removeOwnership(report.id);
              if (editingId === report.id) {
                form.reset();
                resetFormMode();
              }
              await loadPublishedReports();
            } catch (error) {
              window.alert(error instanceof Error ? error.message : "Der Beitrag konnte nicht gelöscht werden.");
              deleteButton.disabled = false;
            }
          });
          actions.append(editButton, deleteButton);
          fullCopy.appendChild(actions);
        }
        const flagButton = document.createElement("button");
        flagButton.className = "system-report-flag";
        flagButton.type = "button";
        flagButton.textContent = "Beitrag melden";
        flagButton.addEventListener("click", async () => {
          const reason = window.prompt("Warum möchtest du diesen Beitrag melden?");
          if (!reason) return;
          flagButton.disabled = true;
          try {
            const response = await fetch(`${endpoint}/${report.id}/flag`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reason, visitorId: getVisitorId() })
            });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || "Die Meldung konnte nicht gesendet werden.");
            flagButton.textContent = "Gemeldet – danke";
          } catch (error) {
            window.alert(error instanceof Error ? error.message : "Die Meldung konnte nicht gesendet werden.");
            flagButton.disabled = false;
          }
        });
        fullCopy.appendChild(flagButton);
        detail.appendChild(fullCopy);
        card.appendChild(detail);
        feed.appendChild(card);
      });
      feed.dispatchEvent(new CustomEvent("system-reports-loaded", { bubbles: true, detail: payload.reports }));
    } catch (_) {
      const empty = feed.querySelector(".system-report-feed-empty");
      if (empty) empty.textContent = "Die Anlagenberichte konnten gerade nicht geladen werden.";
    }
  };

  const getVisitorId = () => {
    const storageKey = "ehive-report-visitor";
    try {
      let value = localStorage.getItem(storageKey);
      if (!value) {
        value = crypto.randomUUID();
        localStorage.setItem(storageKey, value);
      }
      return value;
    } catch (_) {
      return crypto.randomUUID();
    }
  };

  loadPublishedReports();
  if (!form) return;

  if (!siteKey && status) {
    status.textContent = "Das Formular wird noch für die Veröffentlichung eingerichtet.";
  }

  photoInput?.addEventListener("change", () => {
    if (!photoList) return;
    photoList.replaceChildren();
    const files = Array.from(photoInput.files || []);
    if (coverSelect && (files.length || !editingId)) {
      coverSelect.replaceChildren();
      if (!files.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Zuerst Fotos auswählen";
        coverSelect.appendChild(option);
      } else {
        files.slice(0, 5).forEach((file, index) => {
          const option = document.createElement("option");
          option.value = String(index + 1);
          option.textContent = `${index + 1}. ${file.name}`;
          coverSelect.appendChild(option);
        });
        coverSelect.value = "1";
      }
    }
    if (coverField && (files.length || !editingId)) coverField.hidden = files.length <= 2;
    files.slice(0, 5).forEach((file) => {
      const item = document.createElement("span");
      item.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`;
      photoList.appendChild(item);
    });
    if (files.length > 5) {
      const warning = document.createElement("span");
      warning.textContent = "Bitte höchstens 5 Bilder auswählen.";
      photoList.appendChild(warning);
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const hasSoftware = softwareAppFields.some((field) => field.checked) || splitReportEntries(softwareOtherField?.value).length > 0;
    if (!hasSoftware) {
      if (status) {
        status.className = "system-report-status is-error";
        status.textContent = "Bitte wähle mindestens eine Software aus oder trage weitere Software ein.";
      }
      softwareAppFields[0]?.focus();
      return;
    }
    const files = Array.from(photoInput?.files || []);
    const invalidPhotoCount = editingId ? files.length > 5 : files.length < 1 || files.length > 5;
    if (invalidPhotoCount || files.some((file) => file.size > 8 * 1024 * 1024)) {
      if (status) {
        status.className = "system-report-status is-error";
        status.textContent = "Bitte wähle ein bis fünf Bilder mit jeweils maximal 8 MB aus.";
      }
      return;
    }

    const data = new FormData(form);
    data.set("visitorId", getVisitorId());
    if (editingId) data.set("editToken", editingToken);
    if (status) {
      status.className = "system-report-status";
      status.textContent = "Dein Bericht und die Fotos werden übertragen …";
    }
    if (button) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
    }

    try {
      const email = String(form.elements.email.value || "");
      const response = await fetch(editingId ? `${endpoint}/${editingId}` : endpoint, { method: editingId ? "PATCH" : "POST", body: data });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Der Bericht konnte nicht gespeichert werden.");
      if (!editingId && payload.id && payload.editToken) saveOwnership(payload.id, payload.editToken, email);
      if (!editingId) window.eHiveTrack?.("community_report_sent");
      if (status) {
        status.className = "system-report-status is-success";
        status.textContent = payload.message;
      }
      form.reset();
      photoList?.replaceChildren();
      resetFormMode();
      setFormOpen(false);
      if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
      await loadPublishedReports();
    } catch (error) {
      if (status) {
        status.className = "system-report-status is-error";
        status.textContent = error instanceof Error ? error.message : "Der Bericht konnte nicht gespeichert werden.";
      }
      if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
    } finally {
      if (button) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      }
    }
  });
}
