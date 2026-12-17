// Country summaries only. No tile server or site-level data.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const {data,colours,cuts,water}=JSON.parse($('summary').textContent);
const fmt=n=>n.toLocaleString('en-GB');
const svg=$('world'), menu=$('country'), list=$('list');
const feature=new Map([...svg.querySelectorAll('[data-code]')].map(p=>[p.dataset.code,p]));
const metric=water?'Median hardness':'Listed capacity', unit=water?'mg/L':'MW', noun=water?'stations':'plants';
let field=3,active='',view=[0,0,1200,565],drag=null;
function setView(x,y,w){
 w=Math.min(1200,Math.max(95,w));
 const h=w*565/1200;
 view=[Math.max(0,Math.min(x,1200-w)),Math.max(0,Math.min(y,565-h)),w,h];
 svg.setAttribute('viewBox',view.join(' '));
 svg.style.touchAction=w<1200?'none':'pan-y';
 $('minus').disabled=w>=1200;$('plus').disabled=w<=95;
}
function zoom(z){
 const [x,y,w,h]=view, nw=Math.min(1200,Math.max(95,w*z));
 setView(x+(w-nw)/2,y+h*(1-nw/w)/2,nw);
}
$('plus').onclick=()=>zoom(0.62);
$('minus').onclick=()=>zoom(1/0.62);
$('reset').onclick=()=>{setView(0,0,1200);select('')};
$('europe').onclick=()=>setView(501,28,299);
function select(code,scroll=true){
 active=code;menu.value=code;
 for(const [k,p] of feature) p.classList.toggle('pick',k===code);
 for(const b of list.children)b.setAttribute('aria-pressed',b.dataset.code===code?'true':'false');
 const row=data.find(r=>r[0]===code);
 if(!row){
  $('selection').innerHTML='<div class="big">'+data.length+' <span>countries</span></div>Choose a coloured country or select a name below to see its figures.';
  list.scrollTop=0;return;
 }
 const [k,name,n,v]=row;
 const all=[...data].sort((a,b)=>b[field]-a[field]);
 const rank=all.findIndex(r=>r[field]===row[field])+1;
 $('selection').innerHTML='<div class="big">'+fmt(row[field])+' <span>'+(field===3?unit:noun)+'</span></div>'+
  (field===3?fmt(n)+' '+noun:metric+' of '+fmt(v)+' '+unit)+'<br>'+name+' ranks '+rank+' of '+data.length+' shown.';
 const b=list.querySelector('[data-code="'+code+'"]');
 if(scroll&&b)list.scrollTop+=b.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2+20;
 if(scroll&&view[2]<1200){
  const box=feature.get(code).getBBox();
  if(box.x>view[0]+view[2]||box.x+box.width<view[0]||box.y>view[1]+view[3]||box.y+box.height<view[1])setView(0,0,1200);
 }
}
function paint(col){
 field=col;
 const bins=col===3?cuts:water?[50,100,200,500,1000]:[30,60,150,350,700];
 const shade=v=>colours[bins.filter(c=>v>=c).length];
 $('value').setAttribute('aria-pressed',col===3);
 $('count').setAttribute('aria-pressed',col===2);
 const label=col===3?metric+(water?' (mg/L as CaCO₃)':' (MW)'):'Number of '+noun;
 $('legend').innerHTML='<span id="scale">'+label+'</span>'+colours.map((c,i)=>
 '<span class="key"><i style="background:'+c+'"></i>'+(i===0?'&lt;'+fmt(bins[0]):i===5?fmt(bins[4])+'+':fmt(bins[i-1])+'–'+fmt(bins[i]-1))+'</span>').join('')+'<span class="key"><i style="background:#d6dddc"></i>Fewer than 20 or no data</span>';
 $('ranking').textContent=label+' · highest first';
 list.replaceChildren();
 const rows=[...data].sort((a,b)=>b[col]-a[col]);
 for(const row of rows){
  const [k,name,n,v]=row;
  const el=feature.get(k), c=shade(row[col]);el.setAttribute('fill',c);
  let t=el.querySelector('title');
  if(!t){t=document.createElementNS(svg.namespaceURI,'title');el.append(t)}
  t.textContent=name+' · '+fmt(v)+' '+unit+' · '+fmt(n)+' '+noun;
  const btn=document.createElement('button');btn.dataset.code=k;
  btn.style.setProperty('--bar',(92*row[col]/rows[0][col])+'%');btn.style.setProperty('--shade',c);
  btn.innerHTML='<span>'+name+'</span><b>'+fmt(row[col])+'</b>';
  btn.onclick=()=>select(k);
  list.append(btn);
 }
 select(active);
}
$('value').onclick=()=>paint(3);$('count').onclick=()=>paint(2);
menu.onchange=()=>select(menu.value);
svg.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 drag={x:e.clientX,y:e.clientY,code:e.target.dataset.code,view:[...view],moved:false};
 svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove',e=>{
 if(!drag||!e.isPrimary)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;
 if(!drag.moved)return;
 const [x,y,w]=drag.view,f=svg.getScreenCTM().a;
 setView(x-dx/f,y-dy/f,w);
});
svg.addEventListener('pointerup',e=>{
 if(!drag||!e.isPrimary)return;
 if(!drag.moved&&drag.code)select(drag.code);
 drag=null;
});
svg.addEventListener('pointercancel',()=>{drag=null});
setView(0,0,1200);paint(3);
})();
