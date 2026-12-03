const components = {
 pv:{title:'Dein Solarstrom. Gezielt genutzt.',description:'eHive One verbindet kompatible Wechselrichter und Energiezähler mit evcc. So lässt sich verfügbarer PV-Überschuss für dein Auto und weitere Verbraucher nutzen.',href:'pv-ueberschussladen-evcc.html'},
 heat:{title:'Wärme im richtigen Moment.',description:'Kompatible Wärmepumpen und Heizstäbe lassen sich in dein Energiemanagement einbinden. Welche Steuerung möglich ist, hängt vom Modell und der Schnittstelle ab. Die Eigenregelung deiner Wärmepumpe bleibt dabei maßgeblich.',href:'wallbox-waermepumpe-energiemanagement.html'},
 car:{title:'Sonne im Tank. Alltag im Blick.',description:'evcc passt die Ladeleistung deiner kompatiblen Wallbox an den PV-Überschuss an. Ladeplanung und dynamische Stromtarife helfen, deine gewünschten Ladezeiten zu berücksichtigen.',href:'pv-ueberschussladen-evcc.html'}
};
const panels = {
  "car": {
    "eyebrow": "DEIN BEDARF GIBT DEN TAKT VOR",
    "title": "200 km pro Tag.\nPassend geladen.",
    "text": "Du bestimmst, wie viel du brauchst: zum Beispiel täglich 200 km für deinen Tesla. Der Optimizer plant die nötige Ladung zur Abfahrt – mit Solarstrom und günstigen Netzzeiten.",
    "bullets": [
      "Wunschreichweite und Abfahrtszeit festlegen",
      "Tägliche Ladeziele automatisch wiederholen",
      "Solarstrom und günstiges Netzladen verbinden"
    ],
    "image": "tesla-daily-plan.png",
    "width": 1700,
    "height": 560,
    "alt": "evcc-Ladeplanung für den Tesla Model Y: Montag bis Sonntag um 07:00 Uhr, Ladeziel 45 Prozent mit geschätzten 203 km Reichweite",
    "caption": "Tesla-Beispiel: täglich 07:00 Uhr, 45 % ≈ 203 km.",
    "link": "pv-ueberschussladen-evcc.html",
    "label": "Mehr zur intelligenten Ladeplanung"
  },
  "heat": {
    "eyebrow": "WÄRME NACH BEDARF",
    "title": "Viele Wärmepumpen.\nEin gemeinsamer Plan.",
    "text": "Wir unterstützen eine breite Auswahl an Wärmepumpen. Der Optimizer plant und steuert ihren Betrieb nach Wärmebedarf, Außentemperatur und Energiepreisen – passend zur jeweiligen Anbindung.",
    "bullets": [
      "Viele Hersteller und Schnittstellen einbinden",
      "Bedarf und Umgebung berücksichtigen",
      "Die Eigenregelung der Wärmepumpe erhalten"
    ],
    "image": "heatpump-ctc.png",
    "width": 1288,
    "height": 853,
    "alt": "Originalansicht der CTC-Wärmepumpe in evcc mit Smart-Modus, Leistungsaufnahme, Temperatur und Temperaturlimit",
    "caption": "Aus unserer Anlage: die CTC-Wärmepumpe in evcc.",
    "link": "wallbox-waermepumpe-energiemanagement.html",
    "label": "Mehr zur Wärmepumpensteuerung"
  },
  "battery": {
    "eyebrow": "NETZLADEN MIT DEM OPTIMIZER",
    "title": "Im Winter laden.\nGünstige Stunden nutzen.",
    "text": "Im Winter bleibt oft kaum PV-Überschuss für deinen Speicher. Trotzdem kann er sich nützlich machen: Mit einem passenden Tarif wie Octopus Go lädst du nachts günstig und nutzt die Energie tagsüber. Der Optimizer plant anhand von Preisen, PV-Prognose und Bedarf.",
    "bullets": [
      "Vorhandenen Speicher auch im Winter nutzen",
      "Günstigen Netzstrom für teurere Stunden speichern",
      "Nur laden, wenn es sich nach Verlusten lohnt"
    ],
    "example": {
      "title": "Rund 1 € pro Tag im Rechenbeispiel",
      "text": "12 kWh nachts laden, 10,8 kWh tagsüber nutzen – bei 11 ct/kWh Preisunterschied und 90 % Gesamtwirkungsgrad.",
      "note": "Angenommene Arbeitspreise: nachts 19 ct/kWh, tagsüber 30 ct/kWh. Rechnung: 10,8 × 0,30 € − 12 × 0,19 € = 0,96 €. Ohne Batterieverschleiß und zusätzliche Fixkosten. Der tatsächliche Vorteil hängt von Tarif, Verbrauch und Speicher ab."
    },
    "image": "optimizer-winter-battery.png",
    "width": 1436,
    "height": 900,
    "alt": "evcc-Optimizer-Plan mit nächtlichem Netzladen des Solis-Hausspeichers und geplanter Entladung am Tag, dargestellt durch grüne Balken",
    "caption": "Optimizer-Plan: Grün zeigt Laden und Entladen des Speichers.",
    "link": "news-optimizer-speicher-waermepumpe-winter.html",
    "label": "Mehr zum Netzladen im Winter"
  },
  "pv": {
    "eyebrow": "MEHR AUS DEINEM SOLARSTROM",
    "title": "Deine Sonne.\nVorausschauend genutzt.",
    "text": "Der Optimizer verbindet die PV-Prognose mit Strompreisen und deinem Bedarf. So werden Autoladen, Wärme und Hausspeicher aufeinander abgestimmt – bevor der Strom gebraucht wird.",
    "bullets": [
      "Den erwarteten Solarertrag einplanen",
      "Verbraucher gemeinsam statt einzeln betrachten",
      "Netzstrom bei Bedarf gezielt ergänzen"
    ],
    "image": "solar-forecast.png",
    "width": 1436,
    "height": 760,
    "alt": "Originalansicht der PV-Prognose in evcc mit dem erwarteten Solarertrag für die kommenden Tage",
    "caption": "Die PV-Prognose in evcc als Grundlage der Planung.",
    "link": "evcc.html",
    "label": "Mehr über evcc und den Optimizer"
  }
};
const dialog=document.querySelector('#component-dialog');
document.querySelectorAll('[data-component]').forEach(button=>button.addEventListener('click',()=>{const c=components[button.dataset.component];document.querySelector('#component-title').textContent=c.title;document.querySelector('#component-description').textContent=c.description;document.querySelector('#component-link').href=c.href;document.querySelector('#component-photo').hidden=button.dataset.component!=='car';dialog.showModal();}));
document.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
// Reuse the manufacturer lists from the former #INTEGRATION section.
const integrationDialog = document.querySelector('#integration-dialog');
document.querySelectorAll('[data-integration]').forEach(button => {
  button.addEventListener('click', () => {
    const template = document.querySelector(`#integration-${button.dataset.integration}`);
    document.querySelector('#integration-title').textContent = template.dataset.title;
    integrationDialog.querySelector('[data-integration-icon]').src = template.dataset.icon;
    integrationDialog.querySelector('[data-integration-content]').replaceChildren(template.content.cloneNode(true));
    integrationDialog.querySelector('[data-integration-link]').href = template.dataset.href;
    integrationDialog.showModal();
    integrationDialog.scrollTop = 0;
  });
});
integrationDialog.querySelector('.integration-close').addEventListener('click', () => integrationDialog.close());
integrationDialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const targets = [...integrationDialog.querySelectorAll('button, [tabindex="0"], a[href]')];
  const first = targets[0], last = targets[targets.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
integrationDialog.addEventListener('click', event => {
  if (event.target !== integrationDialog) return;
  const rect = integrationDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) integrationDialog.close();
});
const tabs=[...document.querySelectorAll('[data-tab]')];
function selectTab(tab){const p=panels[tab.dataset.tab];tabs.forEach(b=>{const selected=b===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;});document.querySelector('#system-panel').setAttribute('aria-labelledby',tab.id);document.querySelector('[data-panel-eyebrow]').textContent=p.eyebrow;const heading=document.querySelector('[data-panel-title]');heading.replaceChildren();p.title.split('\n').forEach((line,i)=>{if(i)heading.append(document.createElement('br'));heading.append(document.createTextNode(line));});document.querySelector('[data-panel-text]').textContent=p.text;document.querySelector('[data-panel-list]').replaceChildren(...p.bullets.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));const example=document.querySelector('[data-panel-example]');example.hidden=!p.example;if(p.example){document.querySelector('[data-panel-example-title]').textContent=p.example.title;document.querySelector('[data-panel-example-text]').textContent=p.example.text;document.querySelector('[data-panel-example-note]').textContent=p.example.note;}const image=document.querySelector('[data-panel-image]');image.src='img/evcc-screenshots/'+p.image;image.width=p.width;image.height=p.height;image.alt=p.alt;document.querySelector('[data-panel-image-link]').href=image.getAttribute('src');document.querySelector('[data-panel-caption]').textContent=p.caption;const link=document.querySelector('[data-panel-link]');link.href=p.link;link.textContent=p.label;}
tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>selectTab(tab));tab.addEventListener('keydown',e=>{let target;if(e.key==='ArrowRight')target=(index+1)%tabs.length;if(e.key==='ArrowLeft')target=(index+tabs.length-1)%tabs.length;if(e.key==='Home')target=0;if(e.key==='End')target=tabs.length-1;if(target!==undefined){e.preventDefault();selectTab(tabs[target]);tabs[target].focus();}});});

// Keep the device markers on their image coordinates as the photo is cropped.
const heroImage = document.querySelector('.hero-image');
const heroCharger = document.querySelector('.hero-charger-oem');
const heroScene = document.querySelector('.hero-scene');
const heroProductPhoto = document.querySelector('.hero-product-photo');
const imagePoints = {
  pv: [[.66, .39]],
  heat: [[.476, .747], [.455, .76], [.49, .747], [.438, .747]],
  car: [[.917, .787]]
};
function positionDeviceMarkers() {
  if (!heroImage.naturalWidth) return;
  const frame = heroImage.getBoundingClientRect();
  const hero = heroScene.getBoundingClientRect();
  const scale = Math.max(frame.width / heroImage.naturalWidth, frame.height / heroImage.naturalHeight);
  const width = heroImage.naturalWidth * scale;
  const height = heroImage.naturalHeight * scale;
  const position = getComputedStyle(heroImage).objectPosition.split(' ');
  const fraction = value => ({left:0,top:0,center:.5,right:1,bottom:1}[value] ?? parseFloat(value)/100);
  const offsetX = (frame.width - width) * fraction(position[0]);
  const offsetY = (frame.height - height) * fraction(position[1] || '50%');
  // Use the door as a scale reference and keep the charger centered on the cable.
  const snapPixel = value => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
  const chargerWidth = snapPixel(width * (19 / 1671));
  const chargerHeight = snapPixel(chargerWidth * 1750 / 1088);
  const cableX = frame.left - hero.left + offsetX + width * (1320.5 / 1671);
  const cableY = frame.top - hero.top + offsetY + height * (685 / 941);
  heroCharger.style.left = `${snapPixel(cableX - chargerWidth / 2)}px`;
  heroCharger.style.top = `${snapPixel(cableY - chargerHeight)}px`;
  heroCharger.style.width = `${chargerWidth}px`;
  heroCharger.style.height = `${chargerHeight}px`;
  heroCharger.style.setProperty('--charger-scale', chargerWidth / 31);
  // Measure the visible text, rather than hiding devices behind empty copy space.
  const obstacles = [...document.querySelectorAll('.hero-content h1, .hero-product-label, .hero-product-description, .hero-actions a')].flatMap(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return [...range.getClientRects()].filter(rect => rect.width && rect.height);
  });
  obstacles.push(heroProductPhoto.getBoundingClientRect());
  let hasHiddenDevices = false;
  document.querySelectorAll('.hotspot[data-component]').forEach(button => {
    // Measure labels even when a previous crop hid their marker.
    button.hidden = false;
    const plus = button.querySelector('.hotspot-plus');
    const textGap = 8;
    const label = button.querySelector('.hotspot-label');
    const labelWidth = label.getBoundingClientRect().width;
    const labelHeight = label.getBoundingClientRect().height;
    const halfWidth = parseFloat(getComputedStyle(plus).width) / 2;
    const halfHeight = parseFloat(getComputedStyle(plus).height) / 2;
    const candidates = imagePoints[button.dataset.component].map(point => ({
      x: frame.left - hero.left + offsetX + width * point[0],
      y: frame.top - hero.top + offsetY + height * point[1]
    }));
    const labelCenter = x => Math.max(frame.left - hero.left + labelWidth / 2 + 8,
      Math.min(x, frame.right - hero.left - labelWidth / 2 - 8));
    const inFrame = ({x, y}) =>
      x >= frame.left - hero.left + halfWidth + 8 && x <= frame.right - hero.left - halfWidth - 8 &&
      y >= frame.top - hero.top + halfHeight + 8 && y + halfHeight + 6 + labelHeight <= frame.bottom - hero.top - 4;
    const overlapsCopy = ({x, y}) => {
      const markerRects = [
        {left:x-halfWidth, right:x+halfWidth, top:y-halfHeight, bottom:y+halfHeight},
        {left:labelCenter(x)-labelWidth/2, right:labelCenter(x)+labelWidth/2,
          top:y+halfHeight+6, bottom:y+halfHeight+6+labelHeight}
      ];
      return markerRects.some(marker => obstacles.some(rect =>
        marker.right + textGap > rect.left - hero.left && marker.left - textGap < rect.right - hero.left &&
        marker.bottom + textGap > rect.top - hero.top && marker.top - textGap < rect.bottom - hero.top
      ));
    };
    const marker = candidates.find(point => inFrame(point) && !overlapsCopy(point));
    button.hidden = !marker;
    const shortcut = document.querySelector(`.device-control[data-component="${button.dataset.component}"]`);
    shortcut.hidden = !!marker;
    hasHiddenDevices ||= !marker;
    const point = marker || candidates[0];
    label.style.left = `${labelCenter(point.x) - point.x + halfWidth}px`;
    button.style.left = `${point.x - halfWidth}px`;
    button.style.top = `${point.y - halfHeight}px`;
    button.style.right = 'auto';
    button.style.bottom = 'auto';
  });
  document.querySelector('.device-controls').hidden = !hasHiddenDevices;
}
heroImage.addEventListener('load', positionDeviceMarkers);
new ResizeObserver(positionDeviceMarkers).observe(heroImage);
positionDeviceMarkers();
document.fonts.ready.then(positionDeviceMarkers);

const siteHeader = document.querySelector('.eh-head');
function updateHeaderAppearance(){ siteHeader.classList.toggle('is-scrolled',window.scrollY > 40); }
window.addEventListener('scroll', updateHeaderAppearance, {passive:true});
updateHeaderAppearance();
document.querySelectorAll('[data-overview-tab]').forEach(link => link.addEventListener('click', () => {
  const tab = document.querySelector(`[data-tab="${link.dataset.overviewTab}"]`);
  if(tab) selectTab(tab);
}));

const portPoints = document.querySelectorAll('.port-point');
portPoints.forEach(point => {
  point.addEventListener('click', () => {
    const open = point.getAttribute('aria-expanded') === 'false';
    portPoints.forEach(control => {
      const selected = open && control === point;
      control.setAttribute('aria-expanded', String(selected));
    });
  });
});
