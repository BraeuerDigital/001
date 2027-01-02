(()=>{
const button=document.querySelector('.logo-light'), spot=document.querySelector('#light-b'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
button.removeAttribute("tabindex");let fixed=false, pointerDown=false;
function glow(x,y){
  const r=button.getBoundingClientRect(), clamp=n=>Math.min(1,Math.max(0,n)); if(!r.width||!r.height)return;const fx=clamp((x-r.x)/r.width),fy=clamp((y-r.y)/r.height);
  spot.setAttribute('cx',String(225+220*fx));spot.setAttribute('cy',String(46+284*fy));
  button.style.setProperty('--x',(24+52*fx)+'%');button.style.setProperty('--y',fy*100+'%');
  button.style.setProperty('--rx',reduced.matches?'0deg':((.5-fy)*9)+'deg');button.style.setProperty('--ry',reduced.matches?'0deg':((fx-.5)*12)+'deg');
}
const light=v=>button.dataset.lit=String(v);
const center=()=>{const r=button.getBoundingClientRect();glow(r.x+r.width*.51,r.y+r.height*.49)};
button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){light(true);if(!fixed)glow(e.clientX,e.clientY)}});
button.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&!fixed){glow(e.clientX,e.clientY);light(true)}});
button.addEventListener('pointerleave',()=>{if(!fixed){light(false);button.style.setProperty('--rx','0deg');button.style.setProperty('--ry','0deg')}});
button.addEventListener('pointerdown',e=>{pointerDown=true;if(!fixed)glow(e.clientX,e.clientY)});
button.addEventListener('pointercancel',()=>{pointerDown=false});
button.addEventListener('click',e=>{fixed=!fixed;button.setAttribute('aria-pressed',String(fixed));if(!pointerDown||e.detail===0)center();light(fixed||e.pointerType==='mouse');pointerDown=false});
button.addEventListener('focus',()=>{if(!fixed)center()});button.addEventListener('blur',()=>{if(!fixed)light(false)});
const welcome=document.querySelector('.welcome'), hero=document.querySelector('.hero'), sections=[...document.querySelectorAll('.chapter,#individuell')], links=[...document.querySelectorAll('.toc a')];let frame=0;
const toc=document.querySelector('.toc'), picker=document.querySelector('#wd-chapter-picker'), later=document.querySelector('#betreuung');
toc.classList.add('wd-enhanced');picker.parentElement.hidden=false;
picker.addEventListener('change',()=>{if(picker.value)location.hash=picker.value;else location.hash='willkommen';});
function update(){frame=0;const h=innerHeight, clamp=n=>Math.min(1,Math.max(0,n));
 const overview=welcome.getBoundingClientRect(), top=sections.map(el=>el.getBoundingClientRect().top), cutoff=later.getBoundingClientRect().top;
 let active='';
 const val=clamp((h*.96-overview.top)/(h*.47));welcome.style.setProperty('--p',val.toFixed(3));hero.style.setProperty('--trail',val.toFixed(3));
 sections.forEach((s,i)=>{if(s.classList.contains('chapter'))s.style.setProperty('--p',clamp((h*.96-top[i])/(h*.69)).toFixed(3));if(top[i]<=h*.44)active=s.id;});
 const visible=overview.bottom<=48&&cutoff>h*.44;
 if(!visible)active='';
 toc.toggleAttribute('data-chapters-active',visible);toc.inert=!visible;
 if(picker!==document.activeElement&&picker.value!==active)picker.value=active;
 for(const a of links){if(a.hash==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}
}
const queue=()=>{if(!frame)frame=requestAnimationFrame(update)};addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);queue();
})();
(()=>{
const pulse=document.getElementById('impuls'),stage=document.getElementById('pulse-stage'); let impulseEnd=0;
pulse.addEventListener('click',()=>{
 clearTimeout(impulseEnd); stage.classList.remove('feature-on');stage.removeAttribute('data-pulse-flash');void stage.offsetWidth;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 stage.classList.add('feature-on');stage.toggleAttribute('data-pulse-flash',!still);
 document.getElementById('motion-status').textContent=still?'Die Anfrage ist hervorgehoben.':'Der Lichtimpuls führt zur Anfrage.';
 impulseEnd=setTimeout(()=>{stage.classList.remove('feature-on');stage.removeAttribute('data-pulse-flash');document.getElementById('motion-status').textContent='Der Anfrage-Button war das Ziel.'},1000);
});
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const nav=document.querySelector('.toc'), start=document.getElementById('kompakt'), stop=document.getElementById('individuell');let id=0;function update(){id=0;const top=start.offsetTop, span=Math.max(1,stop.offsetTop-top);nav.style.setProperty('--route',String(clamp((scrollY-top+innerHeight*.45)/span,0,1)));}const queue=()=>{if(!id)id=requestAnimationFrame(update)};addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);queue();
})();
(()=>{
const halo=document.querySelector('.pointer-light'), sky=document.querySelector('.universe'), path=document.querySelector('#flight-path'), main=document.querySelector('#main'),heroBlock=document.querySelector('.hero'),flightLayer=document.querySelector('.flight-layer');
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), mouse=matchMedia('(any-hover: hover) and (any-pointer: fine)');
let x=0,y=0,aim=0;
function paint(){aim=0;halo.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';halo.setAttribute('data-active','');}
function hide(){if(aim)cancelAnimationFrame(aim);aim=0;halo.removeAttribute('data-active');}
document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!mouse.matches||reduced.matches){hide();return;}x=e.clientX;y=e.clientY;if(!aim)aim=requestAnimationFrame(paint);},{passive:true});
document.addEventListener('pointerout',e=>{if(e.relatedTarget===null)hide()},{passive:true});
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')hide()},{passive:true});
addEventListener('blur',hide);mouse.addEventListener('change',()=>{if(!mouse.matches)hide()});reduced.addEventListener('change',()=>{if(reduced.matches)hide();queue();});
const drawn=document.querySelector('#flight-travelled');
const sections=Array.from(document.querySelectorAll('#willkommen,.chapter,#individuell,#betreuung,#vergleich,#faq,#abschluss'));
let frame=0,len=0,dirty=true,samples=[];
function rebuild(){
  const r=flightLayer.getBoundingClientRect();if(!r.height)return;
  const left=innerWidth<700?45:62, right=1200-left;
  const start=Math.max(4,Math.min(2200,(heroBlock.getBoundingClientRect().bottom-r.top)/r.height*2400+4));
  const stops=[{x:right,y:start}];
  sections.slice(1).forEach((section,i)=>{
    const y=Math.min(2391,Math.max(stops[stops.length-1].y+5,(section.getBoundingClientRect().top-r.top)/r.height*2400+4));
    stops.push({x:i%2===0?left:right,y});
  });
  const a=stops.at(-1);stops.push({x:a.x===right?left:right,y:2399});
  let d='M'+stops[0].x+' '+stops[0].y.toFixed(2);
  // Sample the identical cubic curves analytically rather than forcing hundreds of SVG layout queries.
  samples=[{...stops[0],distance:0}];len=0;
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i],h=b.y-a.y,c1={x:a.x,y:a.y+h*.48},c2={x:b.x,y:b.y-h*.41};
    d+=' C'+c1.x+' '+c1.y.toFixed(2)+' '+c2.x+' '+c2.y.toFixed(2)+' '+b.x+' '+b.y.toFixed(2);
    for(let j=1;j<=32;j++){
      const t=j/32,u=1-t,curve=k=>u*u*u*a[k]+3*u*u*t*c1[k]+3*u*t*t*c2[k]+t*t*t*b[k];
      const pt={x:curve('x'),y:curve('y')},last=samples.at(-1);
      len+=Math.hypot(pt.x-last.x,pt.y-last.y);samples.push({...pt,distance:len});
    }
  }
  path.setAttribute('d',d);drawn.setAttribute('d',d);drawn.setAttribute('pathLength','1');
  sky.dataset.flightStops=JSON.stringify(stops);sky.setAttribute('data-flight-built','');
  drawn.style.strokeDasharray='1 1';dirty=false;
}
function flight(){
 frame=0;if(dirty)rebuild();
 if(reduced.matches||!len){sky.removeAttribute('data-flight-ready');return;}
 const r=flightLayer.getBoundingClientRect(),target=Math.min(2398,Math.max(samples[0].y,(innerHeight*.47-r.top)/r.height*2400));
 let l=0,h=samples.length-1;while(h-l>1){const m=(l+h)>>1;if(samples[m].y<target)l=m;else h=m;}
 const a=samples[l],b=samples[h],f=Math.min(1,Math.max(0,(target-a.y)/Math.max(.00001,b.y-a.y)));
 const travelled=a.distance+(b.distance-a.distance)*f,point={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
 drawn.style.strokeDashoffset=String(1-travelled/len);
 sky.style.setProperty('--flight-x',(point.x/12).toFixed(3)+'%');sky.style.setProperty('--flight-y',(point.y/24).toFixed(3)+'%');sky.setAttribute('data-flight-ready','');
}
function queue(){if(!frame)frame=requestAnimationFrame(flight);}
function measure(){dirty=true;queue()}
addEventListener('scroll',queue,{passive:true});addEventListener('resize',measure);if('ResizeObserver' in window)new ResizeObserver(measure).observe(main);document.fonts?.ready.then(measure);queue();
})();

/* Scroll position is the only clock for each staged entrance. */
(()=>{
 const scenes=[...document.querySelectorAll('.compact-card-scene')].map(card=>({card,section:card.closest('.chapter'),grid:card.parentElement,story:card.parentElement.querySelector('.story')}));
 const mq=matchMedia('(prefers-reduced-motion: reduce)');
 const narrow=matchMedia('(max-width:850px)');
 let pending=0;
 function draw(){
  pending=0;
  const h=innerHeight;
  for(const {card,grid,story} of scenes){
  if(mq.matches){story.style.removeProperty('--enter-text');card.style.removeProperty('--enter-card');card.style.removeProperty('--card-visibility');continue;}
  const rect=grid.getBoundingClientRect();
  const top=rect.top+parseFloat(getComputedStyle(grid).paddingTop);
  const mobile=narrow.matches;
  const progress=(pos,a,b)=>Math.max(0,Math.min(1,(h*a-pos)/(h*(a-b))));
  const flowOffset=mobile?story.offsetHeight+parseFloat(getComputedStyle(grid).rowGap||0):0;
  const text=progress(top,.99,mobile?.56:.54);
  const panel=progress(top+(mobile?flowOffset:0),mobile?.99:.94,mobile?.40:.22);
  story.style.setProperty('--enter-text',text.toFixed(4));
  card.style.setProperty('--enter-card',panel.toFixed(4));
  card.style.setProperty('--card-visibility',Math.min(1,Math.max(0,(panel-.12)/.65)).toFixed(4));
  }
 }
 function queue(){if(!pending)pending=requestAnimationFrame(draw);}
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);mq.addEventListener('change',queue);
 document.fonts?.ready.then(queue);queue();
})();


;(()=>{
const stage=document.getElementById('depth-stage'), world=stage.querySelector('.hc-world'), plane=[...stage.querySelectorAll('[data-hc-plane]')].sort((a,b)=>a.dataset.hcPlane-b.dataset.hcPlane), beams=[...stage.querySelectorAll('.hc-beam')], traveler=stage.querySelector('.hc-traveler'), mini=document.getElementById('hc-client'), toggle=document.getElementById('hc-open'), menu=document.getElementById('hc-layer-menu'), explain=document.getElementById('hc-explain'), legend=document.querySelector('#erlebnis-3d .hc-legend'), turn=document.getElementById('turn'), zoom=document.getElementById('depth-zoom'), reset=document.getElementById('turn-reset'), pause=document.getElementById('depth-pause'), mq=matchMedia('(prefers-reduced-motion: reduce)');
let opened=false, focus='all', paused=false, visible=false, gesture=null, suppressClickUntil=0, reflexShown=false, frame=0, animation=null, current=null, lastMove=0;
const cap=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>t*t*(3-2*t);
const texts={closed:'Öffne die Website und entdecke ihre drei Ebenen. Die Miniatur ist eine Demo, keine echte Anfrage.',all:'Wähle eine Ebene aus oder drehe die Website, um den Abstand zwischen den Ebenen zu sehen.',0:'Hier sieht dein Besucher dein Angebot und findet den nächsten Schritt.',1:'Von der Startseite geht es zur passenden Leistung und weiter zur Anfrage.',2:'Das Raster bestimmt, wie Überschrift, Inhalt und Button zueinander stehen.'};
function stateLayout(open,key){
 const narrow=stage.clientWidth<300;
 if(!open)return [[-39,-25,24],[13,16,0],[49,38,-30]];
 if(key==='all')return narrow?[[-19,-101,60],[0,0,0],[19,101,-60]]:[[-83,-99,67],[0,0,0],[83,99,-67]];
 return [0,1,2].map((n)=>String(n)===key?[0,0,24]:[n===0?-24:n===1?24:37,n===0?-16:n===1?17:28,n===0?-54:n===1?-70:-82]);
}
// A common model-space fit. Sample all allowed viewing angles and max zoom;
// also allow for the complete float envelope and perspective near the stage edges.
function fitFor(open,key,pos){
 const w=stage.clientWidth,h=stage.clientHeight, focused=open&&key!=='all';
 return cap(focused?Math.min((w-32)/272,(h-48)/189,1.15):
 open?Math.min((w-30)/395,(h-50)/374,1.08):
 Math.min((w-30)/345,(h-48)/238,1.12),.20,1.15);
}
function safeFit(requested,positions,focusWeight){
 // Fit all corners in the current camera, with a fixed float/entrance margin.
 // Scale stays constant until the edges would actually approach the frame.
 const W=stage.clientWidth/2-14,H=stage.clientHeight/2-20,
   syaw=mix(Number(turn.value),Number(turn.value)*.22,focusWeight)*Math.PI/180,
   pitch=mix(-12,-3,focusWeight)*Math.PI/180;
 let best=requested;
 for(const [px,py,pz] of positions)for(const vx of [-131,131])for(const vy of [-83,83]){
  const X=vx+px,Y=vy+py,Z=pz,Q=Number(zoom.value)/100;
  const rx=Math.cos(syaw)*X+Math.sin(syaw)*Z, rz=-Math.sin(syaw)*X+Math.cos(syaw)*Z;
  const ry=Math.cos(pitch)*Y-Math.sin(pitch)*rz, dz=Math.sin(pitch)*Y+Math.cos(pitch)*rz;
  const ax=(Math.abs(rx)+Math.abs(Y)*.05+9)*Q, ay=(Math.abs(ry)+Math.abs(rx)*.05+12)*Q, az=(Math.max(0,dz)+22)*Q;
  best=Math.min(best,W/(ax+W*az/980),H/(ay+H*az/980));
 }
 return Math.max(.18,best);
}
function target(){
 let pos=stateLayout(opened,focus);
 return {pos,fit:fitFor(opened,focus,pos),focusWeight:opened&&focus!=='all'?1:0, opacity:pos.map((_,n)=>opened&&focus!=='all'&&String(n)!==focus?.18:1), p:opened?1:0};
}
function write(now){
 if(!current)return;
 const t=current.focusWeight;
 world.style.setProperty('--hc-y',mix(Number(turn.value),Number(turn.value)*.22,t)+'deg');
 world.style.setProperty('--hc-x',mix(-12,-3,t)+'deg');
 world.style.setProperty('--hc-zoom',String(Number(zoom.value)/100));
 stage.style.setProperty('--hc-open-p',String(current.p));
 world.classList.toggle('hc-readable',!animation&&opened&&focus!=='all');
 stage.style.setProperty('--hc-fit',safeFit(current.fit,current.pos,t));
 stage.style.setProperty('--hc-trace',String(1-ease(cap((current.p-.24)/.54,0,1))));
 for(let n=0;n<3;n++){
   const p=current.pos[n];plane[n].style.transform='translate3d('+p.map(x=>x.toFixed(3)+'px').join(',')+')';
   plane[n].style.opacity=current.opacity[n];
 }
 for(let n=0;n<2;n++){
  const a=current.pos[n],b=current.pos[n+1],d=b.map((x,j)=>x-a[j]),m=a.map((x,j)=>(x+b[j])/2),len=Math.hypot(...d)||.01;
  const axis=[d[2],0,-d[0]], al=Math.hypot(...axis),angle=Math.acos(cap(d[1]/len,-1,1))*180/Math.PI;
  const rod=beams[n];rod.style.height=len+'px';rod.style.marginTop=(-len/2+.5)+'px';
  rod.style.transform='translate3d('+m.map(x=>x+'px').join(',')+') rotate3d('+(al>.001?axis.join(','):'1,0,0')+','+angle+'deg)';
  rod.style.opacity=(current.p*.92*(1-.48*t)).toFixed(3);
 }
 const travel=animation?.travel??null;
 if(travel!==null&&!mq.matches){
  const prog=cap(travel,0,1)*2, n=Math.min(1,Math.floor(prog)),v=prog-n;
  const pos=current.pos[n].map((x,j)=>mix(x,current.pos[n+1][j],v));
  traveler.style.transform='translate3d('+pos.map(x=>x+'px').join(',')+')';
  traveler.style.opacity=String(Math.min(1,Math.sin(Math.PI*cap(travel,0,1))*3+.15));
 }else traveler.style.opacity='0';
}
function render(now){
 frame=0;
 if(animation){
  const a=animation,u=cap((now-a.start)/a.duration,0,1),e=ease(u),v=a.to;
  // Front leads the opening, middle then back; closing returns together.
  const part=n=>a.kind==='open'?ease(cap((u-[.09,.20,.40][n])/[.69,.67,.58][n],0,1)):e;
  current={pos:v.pos.map((p,n)=>p.map((x,j)=>mix(a.from.pos[n][j],x,part(n)))),fit:mix(a.from.fit,v.fit,e),
   focusWeight:mix(a.from.focusWeight,v.focusWeight,e),opacity:v.opacity.map((x,n)=>mix(a.from.opacity[n],x,e)),p:mix(a.from.p,v.p,e)};
  a.travel=a.kind==='open'?ease(cap((u-.10)/.78,0,1)):a.kind==='close'?1-ease(u):null;
  if(u>=1){current=v;animation=null;}
 }
 write(now);
 if(animation&&!document.hidden&&visible)frame=requestAnimationFrame(render);
}
function animate(kind){
 const to=target();
 if(!current||mq.matches||document.hidden||!visible){current=to;animation=null;write();return;}
 if(frame)cancelAnimationFrame(frame);
 animation={from:current,to,kind,start:performance.now(),duration:kind==='open'?1320:kind==='close'?840:kind==='reset'?520:470,travel:null};
 frame=requestAnimationFrame(render);
}
function syncControls(){
 toggle.setAttribute('aria-expanded',String(opened));mini.setAttribute('aria-expanded',String(opened));
 toggle.innerHTML=opened?'Ebenen schließen <i aria-hidden="true">↙</i>':'Ebenen öffnen <i aria-hidden="true">↗</i>';
 menu.hidden=!opened;legend.hidden=opened;
 explain.textContent=texts[opened?focus:'closed'];
 world.dataset.focus=opened?focus:'all';
 plane.forEach((p,i)=>{p.dataset.selectable=String(opened);});
 menu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hcSelect===focus)));
 mini.setAttribute('aria-label',opened?'Demo: Oberfläche erkunden':'Demo öffnen und die drei Website-Ebenen sehen');
 mini.tabIndex=opened&&focus!=='all'&&focus!=='0'?-1:0;
}
function setOpen(value){
 if(opened===value)return;
 if(!value&&menu.contains(document.activeElement))toggle.focus({preventScroll:true});
 if(value&&!mq.matches){mini.classList.remove('hc-reflex');void mini.offsetWidth;mini.classList.add('hc-reflex');setTimeout(()=>mini.classList.remove('hc-reflex'),250);}
 opened=value;focus='all';syncControls();
 animate(value?'open':'close');
}
function select(key){
 if(!opened||key===focus)return;
 focus=key;syncControls();animate('focus');
}
function values(){
 turn.setAttribute('aria-valuetext',turn.value+' Grad');zoom.setAttribute('aria-valuetext',zoom.value+' Prozent');write();
}
function syncMotion(){
 pause.hidden=mq.matches;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Bewegung fortsetzen':'Bewegung pausieren';
 stage.toggleAttribute('data-float-ready',!mq.matches&&!document.hidden);
 stage.toggleAttribute('data-float-paused',paused);
 stage.toggleAttribute('data-float-visible',visible);
}
toggle.addEventListener('click',()=>setOpen(!opened));
stage.addEventListener('click',e=>{
 if(performance.now()<suppressClickUntil){e.preventDefault();return;}
 const p=e.target.closest('[data-hc-plane]');
 if(!p)return;
 if(!opened){if(p===plane[0])setOpen(true);}
 else select(p.dataset.hcPlane);
});
menu.addEventListener('click',e=>{const b=e.target.closest('[data-hc-select]');if(b)select(b.dataset.hcSelect)});
turn.addEventListener('input',values);zoom.addEventListener('input',values);
reset.addEventListener('click',()=>{opened=false;focus='all';turn.value=-28;zoom.value=100;values();syncControls();animate('reset')});
pause.addEventListener('click',()=>{paused=!paused;syncMotion()});
stage.addEventListener('pointerdown',e=>{if(e.button!==0)return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,a:Number(turn.value),drag:false,vertical:false};stage.classList.add('drag')});
stage.addEventListener('pointermove',e=>{
 if(!gesture||gesture.id!==e.pointerId)return;const x=e.clientX-gesture.x,y=e.clientY-gesture.y;
 if(!gesture.drag&&!gesture.vertical&&Math.hypot(x,y)>7){
  if(Math.abs(y)>Math.abs(x)){gesture.vertical=true;suppressClickUntil=performance.now()+800;}
  else{gesture.drag=true;stage.setPointerCapture(e.pointerId);}
 }
 if(gesture.drag){turn.value=String(Math.round(cap(gesture.a+x*.54,-62,62)));values();}
});
function endGesture(e){
 if(!gesture||gesture.id!==e.pointerId)return;
 if(gesture.drag||gesture.vertical)suppressClickUntil=performance.now()+450;
 gesture=null;stage.classList.remove('drag');
}
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>stage.addEventListener(ev,endGesture));
stage.addEventListener('pointerleave',e=>{if(gesture&&!gesture.drag)endGesture(e)});
function settle(){if(frame)cancelAnimationFrame(frame);frame=0;animation=null;current=target();write();}
function onVisible(v){
 visible=v;syncMotion();
 if(!v&&animation){settle();}
 if(v&&!reflexShown&&!mq.matches){reflexShown=true;mini.classList.add('hc-reflex');setTimeout(()=>mini.classList.remove('hc-reflex'),650);}
}
if('IntersectionObserver' in window)new IntersectionObserver(([e])=>onVisible(e.isIntersecting),{rootMargin:'12px'}).observe(stage);
else onVisible(true);
let lastSize=stage.clientWidth+'x'+stage.clientHeight;
 if('ResizeObserver' in window)new ResizeObserver(()=>{const size=stage.clientWidth+'x'+stage.clientHeight;if(size!==lastSize){lastSize=size;settle();}}).observe(stage);else addEventListener('resize',settle);
mq.addEventListener('change',()=>{settle();syncMotion()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)settle();syncMotion()});
stage.dataset.hcReady='';mini.disabled=false;syncControls();syncMotion();settle();values();
})();

(()=>{
 const stage=document.getElementById('pulse-stage'), toggle=document.getElementById('motion-pause');
 const path=stage.querySelector('.motion-ghost'), dot=stage.querySelector('.motion-rover'), lamp=stage.querySelector('.wave-lamp'), ribbon=stage.querySelector('.wave-ribbon');
 const mq=matchMedia('(prefers-reduced-motion: reduce)'), length=path.getTotalLength(), period=3900;
 let frame=0, last=null, elapsed=0, visible=!('IntersectionObserver' in window), paused=false;
 function draw(now){
  if(last!==null)elapsed=(elapsed+now-last)%period;
  last=now;
  const t=elapsed/period, p=path.getPointAtLength(length*t);
  dot.setAttribute('cx',p.x.toFixed(2));dot.setAttribute('cy',p.y.toFixed(2));
  const fade=Math.min(1,t*14,(1-t)*14);
  dot.setAttribute('fill-opacity',fade.toFixed(3));
  lamp.setAttribute('cx',p.x.toFixed(2));lamp.setAttribute('cy',p.y.toFixed(2));lamp.style.opacity=fade.toFixed(3);
  ribbon.style.strokeDashoffset=(.145-t).toFixed(4);ribbon.style.opacity=fade.toFixed(3);
  frame=requestAnimationFrame(draw);
 }
 function sync(){
  const enabled=!mq.matches, running=enabled&&visible&&!paused&&!document.hidden;
  stage.toggleAttribute('data-pulse-ready',enabled);toggle.hidden=!enabled;
  stage.toggleAttribute('data-pulse-running',running);
  if(running&&!frame)frame=requestAnimationFrame(draw);
  else if(!running&&frame){cancelAnimationFrame(frame);frame=0;last=null;}
 }
 toggle.addEventListener('click',()=>{paused=!paused;toggle.textContent=paused?'Bewegung fortsetzen':'Bewegung pausieren';sync();});
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(stage);
 mq.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);sync();
})();

/* One in-memory selection; details and navigation never place an order. */
(() => {
  const panel=document.querySelector('#individuell'), tool=panel.querySelector('[data-brief-tool]');
  const $=(key,root=document)=>root.querySelector(key), all=(key,root=document)=>[...root.querySelectorAll(key)];
  const fields={site:$('#bd-site-choice'),care:$('#bd-care-choice'),only:$('#bd-only-care'),pages:$('#bd-pages'),booking:$('#bd-booking'),experience:$('#bd-experience'),model:$('#bd-model'),integrate:$('#bd-service-detail'),careDetail:$('#bd-care-detail')};
  const choices=all('[data-brief-choice]',tool), steps=all('.bd-brief__steps li',tool), panels=all('[data-brief-panel]',tool);
  const extra=$('#bd-brief-extra'), output=$('#bd-brief-output'), status=$('[data-brief-status]'), next=$('[data-brief-next]'), back=$('[data-brief-back]');
  const sites={'kompakt':'Kompakt','praesenz':'Präsenz','dynamik':'Dynamik','erlebnis-3d':'3D-Erlebnis'};
  const plans={core:['Core',27,'Nur Hosting. Keine manuelle Pflege.'],service:['Service',73,'Kurzcheck und bis zu 30 Minuten Pflege pro Monat. Abstimmung zählt zur Zeit.'],focus:['Focus',137,'Kurzcheck, bis zu 75 Minuten pro Monat insgesamt für Pflege und gezielte Optimierung. Abstimmung und Analyse zählen zur Zeit.']};
  const state={site:'',care:'',step:0,begun:false,done:false,kept:false};
  const call=$('[data-close-note]'), announce=$('[data-global-status]'), choiceGroup=choices[0].closest('fieldset');
  function textFor(select){return select.value?select.options[select.selectedIndex].textContent:''}
  function applySelection(kind,value){
    if(kind==='site' && value && !Object.hasOwn(sites,value))return;
    if(kind==='care' && value && value!=='own' && !Object.hasOwn(plans,value))return;
    const prev=state[kind];state[kind]=value;
    if(kind==='site'){if(value)fields.only.checked=false;state.kept=false;}
    render();
    let msg=kind==='site'?(value?sites[value]+' für die Notiz vorgemerkt.':'Website-Paket aus der Notiz entfernt.'):(value==='own'?'Eigene Bereitstellung vorgemerkt. Kein Monatsbetrag von Bräuer.Digital ist ausgewählt.':value?plans[value][0]+' ist vorgemerkt: '+plans[value][1]+' € pro Monat inklusive Hosting.':'Monatsauswahl entfernt.');
    if(kind==='care'&&prev&&prev!==value&&value&&value!=='own')msg+=' Die vorherige Bereitstellung wurde ersetzt.';
    notify(msg);
  }
  let toastTimer;
  function notify(s){clearTimeout(toastTimer);announce.hidden=false;announce.textContent=s;toastTimer=setTimeout(()=>{announce.textContent='';announce.hidden=true;},3900)}
  function showStep(index,focus=true){
    state.step=Math.min(2,Math.max(0,index));
    if(focus)state.begun=true;
    if(state.step===2)state.done=true;
    panels.forEach((p,i)=>p.hidden=i!==state.step);
    steps.forEach((s,i)=>{if(i===state.step)s.setAttribute('aria-current','step');else s.removeAttribute('aria-current');s.toggleAttribute('data-done',i<state.step);});
    $('[data-brief-count]').textContent='Schritt '+(state.step+1)+' von 3';
    back.hidden=state.step===0;next.hidden=state.step===2;
    next.textContent=state.step===0?'Weiter zu den Details →':'Projektnotiz ansehen →';
    status.textContent='';render();
    if(focus)focusSection(panels[state.step].querySelector('h3'));
  }
  function focusSection(el){el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:'instant'});}
  function render(){
    fields.site.value=state.site;fields.care.value=state.care;
    const only=fields.only.checked, chosen=choices.map(c=>!only&&c.checked);
    const scope={pages:chosen[0],booking:chosen[1],experience:chosen[2],model:!only&&(state.site==='erlebnis-3d'||chosen[2]&&['3d','both'].includes(fields.experience.value)),integrate:chosen[3],care:only};
    choiceGroup.hidden=only;
    all('[data-conditional]').forEach(e=>e.hidden=!scope[e.dataset.conditional]);
    const optional=$('[data-optional]');optional.hidden=!Object.values(scope).some(Boolean);
    if(scope.model&&!optional.open&&!optional.hasAttribute('data-touched'))optional.open=true;
    $('#bd-extra-count').textContent=extra.value.length+' / 800 Zeichen';
    $('[data-selected-site]').textContent=state.site?'Website: '+sites[state.site]:only?'Nur Hosting oder Betreuung':'Website-Umfang noch offen';
    $('[data-selected-care]').textContent=state.care==='own'?'Eigene Bereitstellung · kein Monatsangebot':state.care?plans[state.care][0]+' · '+plans[state.care][1]+' € pro Monat inkl. Hosting':'Bereitstellung noch offen';
    all('[data-pick-web],[data-pick-care]').forEach(b=>{const key=b.dataset.pickWeb||b.dataset.pickCare;const active=(b.hasAttribute('data-pick-web')?state.site:state.care)===key;b.setAttribute('aria-pressed',String(active));});
    all('[data-care-toggle]').forEach(a=>{const s=$('[data-card-selected]',a);if(s)s.hidden=a.dataset.careToggle!==state.care;});
    const lines=['Deine Projektnotiz',''];
    if(only)lines.push('Ich möchte nur Hosting oder Betreuung besprechen.');
    else if(state.site)lines.push('Vorgemerktes Website-Paket: '+sites[state.site]+' (einmalig, individuell kalkuliert).');
    else lines.push('Website-Umfang noch offen. Ich möchte klären, was zu meinem Betrieb passt.');
    const picked=choices.filter((_,i)=>chosen[i]).map(c=>c.value);
    if(picked.length)lines.push('Gewünschte Funktionen: '+picked.join('; ')+'.');
    for(const [part,field,label] of [['pages','pages','Seitenumfang'],['booking','booking','Anfrage oder Buchung'],['experience','experience','Interaktion'],['care','careDetail','Gewünschte Unterstützung']]){
      if(scope[part]&&fields[field].value)lines.push(label+': '+textFor(fields[field])+'.');
    }
    if(scope.model)lines.push(fields.model.value==='yes'?'Ein geeignetes 3D-Modell ist nach meiner Angabe vorhanden.':'Modell und mögliche Erstellung noch klären.');
    if(scope.integrate&&fields.integrate.value.trim())lines.push('Bestehender Dienst: '+fields.integrate.value.trim());
    if(extra.value.trim())lines.push('Wünsche und Rahmenbedingungen:\n'+extra.value.trim());
    if(state.care==='own')lines.push('Eigene Bereitstellung, kein Monatsangebot von Beatrice ausgewählt. Quellcode und Einrichtungshilfe sind vorgesehen.');
    else if(state.care){const [name,price,scope]=plans[state.care];lines.push('Vorgemerktes Monatsangebot: '+name+' für '+price+' € pro Monat insgesamt, Hosting inklusive. '+scope);}
    let hint='';
    if(!only && (chosen[1]||chosen[3]))hint='Buchung, eine individuelle Anfrage oder Anbindung klären wir gesondert.';
    if(!hint&&scope.model)hint=fields.model.value==='yes'?'3D-Erlebnis kommt für das Drehen und Zoomen eines geeigneten Modells infrage.':'Die 3D-Ansicht und ein geeignetes Modell besprechen wir getrennt.';
    if(!hint&&chosen[2])hint=fields.experience.value==='motion'?'Dynamik ist sinnvoll, wenn eine Interaktion deinen Ablauf verständlicher macht.':'Gezielte Bewegung erklärt einen Ablauf; eine 3D-Ansicht lässt sich aus mehreren Blickwinkeln erkunden.';
    if(!hint&&scope.pages&&fields.pages.value==='many')hint='Präsenz passt zu mehreren Unterseiten mit Navigation und Anfrageformular.';
    if(!hint&&scope.pages&&fields.pages.value==='one')hint='Kompakt könnte reichen, wenn alles in bis zu sechs Abschnitte passt.';
    if(!hint&&only&&fields.careDetail.value==='host'&&!state.care)hint='Core ist eine mögliche Wahl für reines Hosting. Noch ist kein Angebot ausgewählt.';
    const conflict=!state.kept&&state.site==='kompakt'&&scope.pages&&fields.pages.value==='many';
    if(conflict)hint='Du hast Kompakt vorgemerkt. Für mehrere eigene Unterseiten lohnt der Blick auf Präsenz. Deine Auswahl bleibt unverändert.';
    const advice=$('[data-advice]');advice.textContent=hint?'Einordnung: '+hint:'';advice.hidden=!hint;
    $('[data-review]').hidden=!conflict;
    if(hint)lines.push('Einordnung: '+hint);
    if(!only&&!state.site&&(picked.length||extra.value.trim()))lines.push('Die Website-Erstellung wird separat und individuell kalkuliert.');
    output.value=lines.join('\n');
    call.textContent=state.done?'Projektnotiz ansehen':state.begun?'Projektnotiz fortsetzen':(state.site||state.care)?'Auswahl ergänzen':'Projekt vorbereiten';
    const closing=$('#care-intent');closing.textContent=state.site||state.care?'Deine Auswahl steht in der Projektnotiz. Du kannst sie ergänzen oder zur Kontaktseite mitnehmen. Es wird nichts automatisch verschickt.':'Für individuelle Anforderungen kannst du eine kurze Projektnotiz vorbereiten oder direkt Kontakt aufnehmen.';
  }
  all('[data-pick-web],[data-pick-care]').forEach(b=>{
    b.hidden=false;b.addEventListener('click',()=>applySelection(b.dataset.pickWeb?'site':'care',b.dataset.pickWeb||b.dataset.pickCare));
  });
  all('[data-go-note]').forEach(a=>{a.hidden=false;a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();showStep(state.done?2:state.step);});});
  $('[data-go-question]').addEventListener('click',e=>{e.preventDefault();showStep(1);focusSection(extra);});
  fields.site.addEventListener('change',()=>applySelection('site',fields.site.value));
  fields.care.addEventListener('change',()=>applySelection('care',fields.care.value));
  fields.only.addEventListener('change',()=>{if(fields.only.checked&&state.site){state.site='';notify('Website-Paket entfernt. Die Auswahl für Hosting oder Betreuung bleibt erhalten.')}render();});
  tool.addEventListener('input',e=>{if(e.target===output||e.target===fields.site||e.target===fields.care)return;state.kept=false;state.begun=true;status.textContent='';render();});
  $('[data-optional]').addEventListener('click',e=>{if(e.target.closest('summary'))$('[data-optional]').dataset.touched='';});
  $('[data-keep-choice]').addEventListener('click',()=>{state.kept=true;render();output.focus({preventScroll:true});});
  back.addEventListener('click',()=>showStep(state.step-1));next.addEventListener('click',()=>showStep(state.step+1));
  $('[data-brief-copy]').addEventListener('click',async()=>{
    try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(output.value);status.textContent='Notiz kopiert.';}
    catch{output.focus();output.select();output.setSelectionRange(0,output.value.length);let copied=false;try{copied=Boolean(document.execCommand?.('copy'));}catch{}
      status.textContent=copied?'Notiz kopiert.':'Die Notiz ist markiert. Du kannst sie manuell kopieren oder als Text speichern.';}
  });
  $('[data-brief-save]').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([output.value],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
    a.href=url;a.download='Braeuer-Digital-Projektnotiz.txt';a.hidden=true;tool.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),12000);status.textContent='Textdownload gestartet.';
  });
  const handoff=$('[data-note-contact]');
  handoff.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    try{
      sessionStorage.setItem('bd-project-note-v1',JSON.stringify({note:output.value.slice(0,6000),at:Date.now()}));
      handoff.href='kontakt.html?notiz=1#contact-form';
    }catch{
      e.preventDefault();handoff.href='kontakt.html#contact-form';
      status.textContent='Die Notiz kann nicht automatisch übernommen werden. Kopiere sie und öffne die Kontaktseite über die Navigation.';
    }
  });
  tool.hidden=false;showStep(0,false);
})();

(() => {
  const section=document.querySelector('#betreuung'), cards=[...section.querySelectorAll('[data-care-toggle]')];
  let active='';
  const names={fundament:'core',auftritt:'service',wirkung:'focus'};
  function open(key){
    active=key;for(const card of cards){const yes=key===card.dataset.careToggle;
      card.setAttribute('aria-expanded',String(yes));
      card.querySelector('[data-detail-label]').textContent=yes?'Details geöffnet':'Details';
      document.getElementById(card.getAttribute('aria-controls')).hidden=!yes;
    }
  }
  const keyFromHash=()=>{const h=location.hash;const k=h.startsWith('#umfang-')?h.slice(8):'';return names[k]||k;};
  function onHash(){open(keyFromHash());}
  onHash();
  addEventListener('popstate',onHash);addEventListener('hashchange',onHash);
  for(const card of cards)card.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button>0)return;
    e.preventDefault();const key=card.dataset.careToggle;
    if(active===key){open('');history.replaceState(null,'','#betreuung');return;}
    open(key);if(location.hash!=='#umfang-'+key)history.pushState(null,'','#umfang-'+key);
    if(innerWidth<680){const target=document.getElementById('umfang-titel-'+key);target.tabIndex=-1;target.focus({preventScroll:true});
      const box=target.getBoundingClientRect();if(box.bottom>innerHeight-35)target.scrollIntoView({block:'center',behavior:'instant'});}
  });
  section.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){const card=cards.find(x=>x.dataset.careToggle===active);open('');history.replaceState(null,'','#betreuung');card.focus();}});
})();

(()=>{
 const root=document.querySelector('#individuell');
 const grid=root.querySelector('.bd-brief__grid'), card=root.querySelector('[data-brief-tool]');
 const mobile=matchMedia('(max-width:799px)'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let pending=0;
 function draw(){
  pending=0;
  if(reduced.matches)return;
  const h=innerHeight, top=grid.getBoundingClientRect().top;
  const prog=(y,a,b)=>Math.max(0,Math.min(1,(h*a-y)/(h*(a-b))));
  const cardPos=top+(mobile.matches?card.offsetTop:0);
  const c=prog(cardPos,.98,.44);
  root.style.setProperty('--brief-intro',prog(top,.99,.67).toFixed(4));
  root.style.setProperty('--brief-copy',prog(top,.91,.56).toFixed(4));
  root.style.setProperty('--brief-card',c.toFixed(4));
  root.style.setProperty('--brief-visible',Math.max(0,Math.min(1,(c-.10)/.69)).toFixed(4));
 }
 function queue(){if(!pending)pending=requestAnimationFrame(draw);}
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);reduced.addEventListener('change',queue);document.fonts?.ready.then(queue);queue();
})();


(()=>{ const c=document.querySelector('.wd-presence-controls'),stage=document.querySelector('.presence-stage');
 if(!c||!stage)return;
 c.hidden=false;
 const buttons=[...c.querySelectorAll('button')];
 for(const button of buttons)button.addEventListener('click',()=>{
  stage.dataset.miniPage=button.dataset.miniPage;
  for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
 });
})();
