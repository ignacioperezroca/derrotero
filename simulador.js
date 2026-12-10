// Recorridos didácticos. El último punto coincide con la muestra de la planilla.
const routes = {
  'Ceibo Sur': [[-46.30,-23.98],[-46.1,-24.18],[-46.5,-25.5],[-47.3,-27.1],[-48.15,-29.4],[-49.2,-31.7]],
  'Austral Uno': [[-30.4,-9.6],[-31.4,-10.5],[-32.7,-11.8],[-34.1,-12.9],[-35.5,-14.0],[-36.8,-15.4]]
};
const ports=[['Santos',-46.30,-23.98],['Itajaí',-48.65,-26.91],['Montevideo',-56.2,-34.9],['Buenos Aires',-58.37,-34.6]];
const map=$('map'), selector=$('vessels'), slider=$('timeline');
let fleet=new Map(),selected='',camera={lon:-43,lat:-25,span:50},timer=null,drag=null,selectionKey=null;
const rad=Math.PI/180, clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function latest(rows){return rows.reduce((a,b)=>(Date.parse(b.observado_utc)||0)>(Date.parse(a.observado_utc)||0)?b:a)}
function routeFor(r){
  const path=Object.hasOwn(routes,r.buque)&&routes[r.buque], sample=seed.find(s=>s.evento===r.evento&&s.buque===r.buque);
  if(!path||!sample||sample.observado_utc!==r.observado_utc)return null;
  const [x,y]=path.at(-1); return +r.lon===x&&+r.lat===y?path:null;
}
function frame(path,progress){
  const t=progress/100*(path.length-1),i=Math.min(Math.floor(t),path.length-2),f=t-i,[a,b]=[path[i],path[i+1]];
  return {lon:a[0]+f*(b[0]-a[0]),lat:a[1]+f*(b[1]-a[1]),a,b,i};
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='Reproducir'}
function size(){return [Math.max(map.clientWidth,260),map.clientHeight||365]}
function fit(points){
  if(!points.length)return;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
  camera.lon=(left+right)/2;camera.lat=(top+bottom)/2;
  const [w,h]=size();camera.span=clamp(Math.max(10,(right-left)*1.45,(top-bottom)*w/h/Math.max(.2,Math.cos(camera.lat*rad))*1.5),2,420);
}
function fleetBounds(){const points=[];for(const rows of fleet.values()){const r=latest(rows);points.push(...(routeFor(r)||[[+r.lon,+r.lat]]))}fit(points)}
function selectShip(name,center=true){
  selected=name;selector.value=name;stop();slider.value=100;
  if(center&&fleet.has(name)){const r=latest(fleet.get(name));fit(routeFor(r)||[[+r.lon,+r.lat]])}
  panelInfo();paint();
}
function drawMap(records){
  fleet=new Map();for(const r of records.filter(onShip)){if(!fleet.has(r.buque))fleet.set(r.buque,[]);fleet.get(r.buque).push(r)}
  selector.replaceChildren(...Array.from(fleet.keys(),name=>new Option(name,name)));selector.disabled=!fleet.size;
  selected=fleet.has(selected)?selected:(fleet.keys().next().value||'');
  const key=JSON.stringify(Array.from(fleet,([name,rows])=>[name,rows.map(r=>[r.id,r.lon,r.lat,r.observado_utc])]));
  if(key!==selectionKey){stop();slider.value=100;fleetBounds();selectionKey=key}
  selector.value=selected;panelInfo();paint();
}
function panelInfo(){
 const rows=fleet.get(selected),r=rows&&latest(rows),path=r&&routeFor(r);for(const el of [slider,$('play'),$('rate')])el.disabled=!path;
 if(!r){$('ship-info').textContent='Los embarques de esta vista no tienen posición de buque.';return}
 $('ship-info').innerHTML='<span class="chip '+(stale(r)?'warn':'')+'">'+(stale(r)?'Último reporte antiguo':'Posición reciente')+'</span><p>Último reporte · '+esc(date(r.observado_utc))+' UTC</p><p>'+Number(r.lat).toFixed(2)+'°, '+Number(r.lon).toFixed(2)+'°</p><h3>Carga asociada · '+rows.length+'</h3>'+rows.map(q=>'<button class="cargo" data-open="'+esc(q.id)+'"><span><b>'+esc(q.contenedor)+'</b><small>'+esc(q.destino)+'</small></span><em>'+esc(change(q))+'</em></button>').join('')+(path?'':'<p>Sin trayectoria de prueba para este reporte.</p>');
 bindLinks($('ship-info'));
}
function paint(){
 const [w,h]=size(),sx=w/camera.span,sy=sx/Math.max(.2,Math.cos(camera.lat*rad)),xy=([lo,la])=>[(lo-camera.lon)*sx+w/2,(camera.lat-la)*sy+h/2];
 map.setAttribute('viewBox','0 0 '+w+' '+h);
 const svg=(tag,attrs,txt)=>svgEl(tag,attrs,txt), scene=document.createDocumentFragment();
 const add=(tag,attrs,txt)=>scene.append(svg(tag,attrs,txt));
 const step=camera.span>90?20:camera.span>35?10:camera.span>12?5:2;
 for(let lon=-180;lon<=180;lon+=step){const [x]=xy([lon,0]);if(x>=0&&x<=w)add('line',{x1:x,x2:x,y1:0,y2:h,stroke:'#d1cee8','stroke-width':.7})}
 for(let lat=-80;lat<=80;lat+=step){const [,y]=xy([0,lat]);if(y>=0&&y<=h)add('line',{x1:0,x2:w,y1:y,y2:y,stroke:'#d1cee8','stroke-width':.7})}
 for(const poly of continents)add('polygon',{points:poly.map(p=>xy(p).join(',')).join(' '),fill:'#faf9f5',stroke:'#bcb5cd','stroke-width':1.35});
 for(const [name,x,y] of [['BRASIL',-52,-20],['ARGENTINA',-64,-35],['ATLÁNTICO SUR',-39,-28]]){const [cx,cy]=xy([x,y]);add('text',{x:cx,y:cy,fill:'#77738f','text-anchor':'middle','font-size':11,'letter-spacing':2.2},name)}
 if(camera.span<75)for(const [name,x,y] of ports){const [cx,cy]=xy([x,y]);add('rect',{x:cx-2,y:cy-2,width:4,height:4,fill:'#575269'});add('text',{x:cx-6,y:cy+(name==='Montevideo'?15:-5),class:'map-type','text-anchor':'end',fill:'#524963','font-size':11},name)}
 const r=fleet.has(selected)&&latest(fleet.get(selected)),path=r&&routeFor(r),pct=+slider.value,pos=path&&frame(path,pct);
 $('moment').textContent=path?date(new Date(Date.parse(r.observado_utc)-(1-pct/100)*24*MS).toISOString())+' UTC':'Sin recorrido';
 if(path){const line=(coords,attrs)=>add('polyline',{points:coords.map(p=>xy(p).join(',')).join(' '),fill:'none','stroke-linecap':'round','stroke-linejoin':'round',...attrs});
 line(path,{stroke:'#9374c0','stroke-width':2,'stroke-dasharray':'4 6'});line([...path.slice(0,pos.i+1),[pos.lon,pos.lat]],{stroke:'#732ed5','stroke-width':3});}
 for(const [name,rows] of fleet){const obs=latest(rows),active=name===selected,p=active?pos:null,point=p?[p.lon,p.lat]:[+obs.lon,+obs.lat],[x,y]=xy(point),source=routeFor(obs),bearing=p||(source&&frame(source,100));
 const angle=bearing?Math.atan2((bearing.b[0]-bearing.a[0])*sx,(bearing.b[1]-bearing.a[1])*sy)/rad:0;
 const color=stale(obs)?'#8a5a00':'#47247a',g=svg('g',{transform:'translate('+x+' '+y+')',class:'pin',tabindex:0,role:'button','aria-label':'Seleccionar '+name});
 g.append(svg('title',{},name+' · '+rows.length+' embarque(s)'),svg('circle',{r:active?19:15,fill:active?'#e4d4fc':'#fff4da',class:'halo',stroke:active?'#9462d5':'#d7c798'}),svg('path',{d:'M0 -13 L6 -4 L6 9 L3 12 L-4 12 L-6 9 L-6 -4 Z',transform:'rotate('+angle+')',fill:color,stroke:'white','stroke-width':1.4}));
 const label=name.slice(0,24),ww=label.length*7.5+18,lx=x+ww+17>w?-ww-15:16;
 g.append(svg('rect',{x:lx,y:-13,width:ww,height:25,rx:7,fill:active?'#321554':'white',stroke:active?'#321554':'#cec1da'}),svg('text',{x:lx+8,y:4,fill:active?'white':'#372342','font-size':12,'font-weight':650},label));
 g.onclick=()=>selectShip(name);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectShip(name);selector.focus()}};scene.append(g);
 }
 map.replaceChildren(scene);
}
selector.onchange=()=>selectShip(selector.value);
$('fit').onclick=()=>{fleetBounds();paint()};
function zoom(f){camera.span=clamp(camera.span*f,2,420);paint()}
$('plus').onclick=()=>zoom(.7);$('minus').onclick=()=>zoom(1/.7);
slider.oninput=()=>{stop();paint()};
$('play').onclick=()=>{if(timer){stop();return}if(+slider.value>=100)slider.value=0;$('play').textContent='Pausar';paint();timer=setInterval(()=>{slider.value=Math.min(100,+slider.value+Number($('rate').value));paint();if(+slider.value===100)stop()},150)};
map.onpointerdown=e=>{if(e.target.closest('.pin'))return;drag={x:e.clientX,y:e.clientY,lon:camera.lon,lat:camera.lat};map.setPointerCapture(e.pointerId)};
map.onpointermove=e=>{if(!drag)return;const unit=camera.span/size()[0];camera.lon=clamp(drag.lon-(e.clientX-drag.x)*unit,-180,180);camera.lat=clamp(drag.lat+(e.clientY-drag.y)*unit*Math.cos(drag.lat*rad),-85,85);paint()};
map.onpointerup=map.onpointercancel=()=>{drag=null};
map.onkeydown=e=>{if(e.target!==map)return;const step=camera.span/10;if(e.key==='+'||e.key==='=')zoom(.7);else if(e.key==='-')zoom(1/.7);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){camera.lon=clamp(camera.lon+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),-180,180);camera.lat=clamp(camera.lat+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0),-85,85);paint()}else return;e.preventDefault()};
new ResizeObserver(()=>{if(map.clientWidth)paint()}).observe(map);
$('lifeTab').addEventListener('click',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
