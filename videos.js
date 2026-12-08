(()=>{
const groups=['Alle','SmartHub','Energiemanagement','Geräte','Apps'];
const data=[
[0,4,1,'Erste Inbetriebnahme','Start eHive One'],[18,14,3,'Versorgung und Schnittstellen','PoE Modbus Anschlüsse'],[71,85,1,'QR-Code und Rollenwahl','Login Endnutzer'],[92,115,1,'Standort, Netzwerk und Uhrzeit','IP DHCP'],[120,131,1,'Eingänge und Neustart','Passwort'],[143,150,4,'evcc zum ersten Mal starten','Passwort Assistent'],[165,178,3,'Speicher, PV und Netzzähler','Batterie Solaranlage'],[195,203,3,'Wallbox einrichten','Garage Ladepunkt Ladestation Lastmanagement'],[242,255,2,'PV-Vorhersage','Solarprognose'],[274,280,2,'Optimizer verstehen','Ladeplanung'],[308,317,2,'Netzsteuerung','Netzbetreiber'],[322,332,1,'Einstellungen sichern','USB Backup'],[344,352,1,'Abnahme und Protokoll','Abschluss']];
const byId=id=>document.getElementById(id);
const [query,hero,filters,cards,count,heading,player,topic,direct,next]=['query','hero','filters','cards','count','heading','player','topic','direct','next'].map(byId);
const screen=player.querySelector('.screen');
document.querySelectorAll('[data-filmstart]').forEach(b=>b.onclick=()=>playAt(0));
player.querySelector('[data-close]').onclick=()=>player.close();
let selected=0;
function playAt(i){const [t,,,name]=data[i];topic.textContent=name;direct.href='https://www.youtube.com/watch?v=9cJePMHWtKk&t='+t+'s';next.hidden=i===data.length-1;next.onclick=()=>playAt(i+1);if(!player.open)player.showModal();showFilm(screen,t,name,()=>player.close());}
player.onclose=()=>screen.replaceChildren();
function draw(){
 const q=query.value.toLowerCase().trim();hero.hidden=!!q||!!selected;
 filters.replaceChildren();cards.replaceChildren();
 groups.forEach((g,i)=>{const b=document.createElement('button');b.textContent=g;b.setAttribute('aria-pressed',i===selected);b.onclick=()=>{selected=i;draw()};filters.append(b)});
 data.forEach(([t,img,g,name,tags],i)=>{
 if((selected&&g!==selected)||!q.split(/\s+/).every(w=>(name+' '+tags+' '+groups[g]+' eHive One Teil 1').toLowerCase().includes(w)))return;
 const b=document.createElement('button');b.onclick=()=>playAt(i);b.innerHTML='<figure><img alt="" src="'+(i?'img/videos/'+img+'.jpg':'img/home-energy-hero-v9-bmw-1671.webp')+'"><time>▶ '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'</time></figure><small>'+groups[g]+'</small><strong>'+name+'</strong>';cards.append(b)
 });
 const n=cards.childElementCount;count.textContent=n+' Kapitel';heading.textContent=q?'Suchergebnisse':'Direkt zum Kapitel';
 if(!n){const b=document.createElement('button');b.textContent='Keine Treffer. Alle Kapitel anzeigen →';b.onclick=()=>{query.value='';selected=0;draw()};cards.append(b)}
}
query.oninput=draw;draw();

})();
