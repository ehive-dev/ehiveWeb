'use strict';
function distance(a,b) {
  const rad=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
function nearby(rows,origin,radius) {
  return rows.map(p=>({...p,km:distance(origin,p)}))
    .filter(p=>p.km<=Math.min(radius,p.radius_km)+1e-9)
    .sort((a,b)=>a.km-b.km);
}
if(typeof module!=='undefined') module.exports={distance,nearby};
if(typeof document!=='undefined') (()=>{
  const el=id=>document.getElementById(id);
  const input=el('place'),message=el('message'),list=el('entries'),choices=el('choices');
  const tiles=el('tiles'),controls=el('controls');
  el('km').value=el('km').querySelector('[selected]').value;
  let generation=0,origin,results=[],center,zoom;
  function add(parent,tag,text) {
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }
  function link(parent,label,href) {
    const a=add(parent,'a',label);
    a.href=href;
    a.rel='noreferrer';
  }
  function start(label) {
    origin=null;
    results=[];
    list.replaceChildren();
    choices.replaceChildren();
    message.textContent=label;
    resetMap();
    return ++generation;
  }
  async function json(url) {
    const r=await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok) throw Error();
    return r.json();
  }
  async function overview(){
    const ticket=start('Fachbetriebe werden geladen …');
    try {
      const rows=await json('https://ehive-shop.de/wp-json/ehive/v1/fachpartner');
      if(ticket!==generation)return;
      if(!Array.isArray(rows))throw Error();
      results=rows;
      message.textContent=rows.length?'Alle Standorte · Für Entfernungen bitte Ort eingeben':'Derzeit sind keine Fachbetriebe eingetragen.';
      resetMap();
    } catch {
      if(ticket===generation)message.textContent='Betriebe konnten nicht geladen werden. Bitte Suche erneut starten.';
    }
  }
  async function show(point) {
    const ticket=start('Fachbetriebe werden geladen …');
    origin=point;
    try {
      const rows=await json('https://ehive-shop.de/wp-json/ehive/v1/fachpartner');
      if(ticket!==generation)return;
      results=nearby(rows,point,Number(el('km').value));
      message.textContent=point.label+' · '+(results.length?results.length+' Treffer':'Keine Treffer. Prüfe den Ort oder erweitere den Umkreis.');
      results.forEach((p,i)=>{
        const card=add(list,'article','');
        card.tabIndex=-1;
        add(card,'h3',(i+1)+'. '+p.company);
        add(card,'p',p.address_1+', '+p.postcode+' '+p.city+' · '+p.country);
        add(card,'p',p.km.toLocaleString('de-DE',{maximumFractionDigits:1})+' km entfernt · Einsatzradius '+p.radius_km+' km');
        if(p.phone)link(card,p.phone,'tel:'+p.phone.replace(/[^+0-9]/g,''));
        if(p.email)link(card,'E-Mail','mailto:'+encodeURIComponent(p.email).replace('%40','@'));
        link(card,'Route (Google Maps)','https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lon);
        const focus=add(card,'button','Auf Karte zeigen');
        focus.hidden=tiles.hidden;
        focus.onclick=()=>{center=p;zoom=14;draw();tiles.scrollIntoView({block:'center'});};
      });
      resetMap();
    } catch {
      if(ticket===generation)message.textContent='Betriebe konnten nicht geladen werden. Bitte erneut versuchen.';
    }
  }
  input.oninput=()=>start('Suche starten');
  el('km').onchange=()=>{if(origin)show(origin);};
  el('lookup').onsubmit=async e=>{
    e.preventDefault();
    const term=input.value.trim();
    const ticket=start('Ort wird gesucht …');
    const zip=/^\d{4,5}$/.test(term);
    if(!zip&&!/^[\p{L}][\p{L} .,’'()/-]{1,79}$/u.test(term)){
      message.textContent='Bitte nur eine PLZ oder einen Ortsnamen eingeben.';return;
    }
    const query=zip?'structured?postcode='+term:'api/?layer=city&layer=locality&layer=district&q='+encodeURIComponent(term);
    try {
      const data=await json('https://photon.komoot.io/'+query+'&lang=de&limit=10');
      if(ticket!==generation)return;
      const matches=new Map();
      for(const row of data.features) {
        const p=row.properties,[lon,lat]=row.geometry.coordinates;
        if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180)continue;
        if(zip && p.postcode!==term && p.name!==term)continue;
        const label=[zip?term:null,zip?p.city||p.name:p.name,p.state,p.countrycode].filter(Boolean).join(', ');
        if(label&&!matches.has(label))matches.set(label,{lat,lon,label});
      }
      if(matches.size===1)return show(matches.values().next().value);
      message.textContent=matches.size?'Welchen Ort meinst du?':'Ort nicht gefunden. Bitte prüfe die Eingabe oder nutze den Standort.';
      matches.forEach(p=>{add(choices,'button',p.label).onclick=()=>show(p);});
    } catch {
      if(ticket===generation)message.textContent='Ortssuche nicht erreichbar. Bitte versuche es erneut oder nutze den Standort.';
    }
  };
  el('locate').onclick=()=>{
    input.value='';
    const ticket=start('Standort wird ermittelt …');
    const fail=()=>{if(ticket===generation)message.textContent='Standort nicht freigegeben oder nicht verfügbar. Bitte PLZ oder Ort eingeben.';};
    if(!navigator.geolocation)return fail();
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(ticket===generation)show({lat:coords.latitude,lon:coords.longitude,label:'Dein Standort'});
    },fail,{timeout:10000});
  };

  // Web Mercator. Only visible tiles are requested after opt-in.
  const scale=()=>256*2**zoom;
  const clamp=lat=>Math.max(-85,Math.min(85,lat));
  function project(p){
    return [(p.lon+180)/360*scale(),(1-Math.asinh(Math.tan(clamp(p.lat)*Math.PI/180))/Math.PI)/2*scale()];
  }
  function resetMap(){
    if(tiles.hidden)return;
    center=origin||{lat:51,lon:10};
    zoom=origin?12:5;
    const maxDistance=Math.max(1,...results.map(p=>p.km));
    while(zoom>2 && maxDistance*scale()/(40075*Math.cos(clamp(center.lat)*Math.PI/180))>
        Math.min(tiles.clientWidth,tiles.clientHeight)*0.39)zoom--;
    draw();
  }
  function draw(){
    if(tiles.hidden)return;
    const [cx,cy]=project(center),w=tiles.clientWidth,h=tiles.clientHeight;
    const left=cx-w/2,top=cy-h/2;
    tiles.replaceChildren();
    el('mapError').textContent='';
    for(let x=Math.floor(left/256);x*256<left+w;x++){
      for(let y=Math.floor(top/256);y*256<top+h;y++){
        if(y<0||y>=2**zoom)continue;
        const img=add(tiles,'img','');
        img.alt='';
        img.style.left=x*256-left+'px';
        img.style.top=y*256-top+'px';
        img.onerror=()=>{if(img.isConnected)el('mapError').textContent='Karte unvollständig. Bitte nutze die Liste.';};
        img.src='https://tile.openstreetmap.org/'+zoom+'/'+((x+2**zoom)%2**zoom)+'/'+y+'.png';
      }
    }
    function pin(p,i){
      const [x,y]=project(p);
      if(x<left||x>left+w||y<top||y>top+h)return;
      const marker=add(tiles,i==null?'span':'button',i==null?'':i+1);
      marker.className=i==null?'pin origin':'pin';
      marker.style.left=x-left+'px';
      marker.style.top=y-top+'px';
      marker.title=p.company||p.label;
      if(i!=null){
        marker.setAttribute('aria-label',p.company);
        marker.onclick=()=>{
          if(!origin){input.value=p.city;show({lat:p.lat,lon:p.lon,label:p.company});return;}
          list.children[i].focus();list.children[i].scrollIntoView({block:'nearest'});};
      }
    }
    if(origin)pin(origin);
    results.forEach(pin);
  }
  function toggle(open){
    tiles.hidden=controls.hidden=!open;
    el('mapInfo').hidden=open;
    list.querySelectorAll('button').forEach(b=>b.hidden=!open);
    tiles.replaceChildren();
    el('mapError').textContent='';
    resetMap();
  }
  el('loadMap').onclick=()=>{
    toggle(true);
    if(!origin && !choices.children.length && !input.value.trim())overview();
  };
  const [plus,minus,all,close]=controls.children;
  plus.onclick=()=>{zoom=Math.min(18,zoom+1);draw();};
  minus.onclick=()=>{zoom=Math.max(2,zoom-1);draw();};
  all.onclick=resetMap;
  close.onclick=()=>toggle(false);
  let drag;
  tiles.onpointerdown=e=>{
    if(e.target.closest('button'))return;
    tiles.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY];
  };
  tiles.onpointercancel=()=>{drag=null;tiles.style.transform='';};
  tiles.onpointermove=e=>{
    if(drag)tiles.style.transform='translate('+(e.clientX-drag[0])+'px,'+(e.clientY-drag[1])+'px)';
  };
  tiles.onpointerup=e=>{
    if(!drag)return;
    const [x,y]=project(center);
    center={lon:((x+drag[0]-e.clientX)/scale()*360+360)%360-180,
      lat:clamp(Math.atan(Math.sinh(Math.PI*(1-2*(y+drag[1]-e.clientY)/scale())))*180/Math.PI)};
    tiles.onpointercancel();
    draw();
  };
  new ResizeObserver(draw).observe(tiles);
  window.addEventListener('pageshow',e=>{if(e.persisted){if(origin)show(origin);else if(!tiles.hidden)overview();}});
})();
