'use strict';
const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
const codes = Object.keys(atlas).sort((a,b)=>atlas[a].name.localeCompare(atlas[b].name));
const fmt = v => v.toLocaleString('en-US');
const pct = v => v.toFixed(1)+'%';
const food = {colors:['#fbe0bf','#fac293','#f79969','#f47644','#e64b25','#b32a14'], breaks:[70,75,80,85,90], units:'Fast-food restaurants per 100,000 people',short:'Restaurants per 100k'};
const health = {colors:['#d4ece3','#a8d8c7','#75c2b4','#42a89e','#1e837e','#075452'],breaks:[28,31,34,37,40],units:'Adults with obesity (%)',short:'Adults with obesity (%)'};
const chart = $('#states'), slider = $('#slider'), maptip=$('#maptip'), plottip=$('#plottip');
const sections = all('.step');
const atMobile = matchMedia('(max-width: 850px)');
const labels = {AZ:[206,382],CA:[79,287],CO:[330,289],MI:[683,194],HI:[277,587],AK:[103,523],FL:[784,530],LA:[563,472],ID:[196,157],OK:[483,379],NV:[143,244],KY:[690,324],WV:[763,282],NY:[835,177],IL:[616,268],MN:[515,133],ME:[920,98],TX:[437,463],VA:[805,308],WI:[590,167],TN:[679,359],NC:[802,349],WA:[121,62],OR:[101,135],GA:[732,431],AR:[563,391],SC:[779,393],NH:[894,142],VT:[872,132],NJ:[862,224],CT:[882,192],MA:[895,171],RI:[905,185],MD:[838,257],DE:[856,260],DC:[828,267]};
const callouts = {VT:[827,92,854,92], NH:[864,60,891,60], MA:[969,149,937,149],RI:[969,182,937,182],CT:[964,214,922,214],NJ:[954,247,897,247],DE:[945,280,883,280],MD:[936,313,876,313],DC:[927,346,867,346]};
const anchor = c => labels[c] || atlas[c].xy;
let active = -1, mode='food', position=50, pinned=null, dragging=false, plotPin=null;
function bucket(v,k){return k.breaks.filter(b=>v>=b).length}
function paint(c,k){let v=k===food?atlas[c].food:atlas[c].obesity;return k.colors[bucket(v,k)]}
function textColor(c,k){return !callouts[c] && c!=='HI' && bucket(k===food?atlas[c].food:atlas[c].obesity,k)>=4 ? '#fffdf6' : callouts[c]||c==='HI'?'#515149':k===food?'#542716':'#153c3a'}
function short(c){const d=atlas[c];return d.name+', '+d.food.toFixed(1)+' restaurants per 100,000, '+pct(d.obesity)+' adult obesity'}
function drawMap(){
  const geometry = codes.map(c=>'<path id="shape-'+c+'" fill-rule="evenodd" d="'+atlas[c].d+'"/>').join('');
  const mapLayer = (k,obesity) => '<g '+(obesity?'clip-path="url(#reveal)"':'')+' aria-hidden="true" style="pointer-events:none">'+codes.map(c=>'<use class="map-paint" fill="'+paint(c,k)+'" href="#shape-'+c+'"/>').join('')+'</g>';
  const lines=Object.entries(callouts).map(([c,[x,y,m,n]])=>'<path d="M'+anchor(c)+' L'+m+','+n+' H'+(x+(c==='VT'||c==='NH'?19:-20))+'"/>').join('');
  const names=codes.map(c=>{
    const [x,y]=callouts[c]||anchor(c);
    return '<text class="map-label" aria-hidden="true" id="label-'+c+'" x="'+x+'" y="'+y+'">'+c+'</text>'
  }).join('');
  const events=codes.map(c=>{
    const [x,y]=callouts[c]||anchor(c);
    return '<g class="target" data-state="'+c+'" role="button" tabindex="'+(c==='AL'?'0':'-1')+'" aria-label="'+short(c)+'"><use class="hit" href="#shape-'+c+'"/>'+(callouts[c]||c==='HI'?'<rect class="hit" x="'+(x-24)+'" y="'+(y-16)+'" width="48" height="32"/>':'')+'</g>'
  }).join('');
  chart.innerHTML='<defs>'+geometry+'<clipPath id="reveal" clipPathUnits="userSpaceOnUse"><rect id="cut" width="1100" height="660" x="1020" y="-10"/></clipPath></defs>'+mapLayer(food,false)+mapLayer(health,true)+'<g class="leaders" aria-hidden="true">'+lines+'<circle cx="828" cy="267" r="4.2" id="dc-symbol" stroke="#24221e"/></g><g id="emphasis"></g>'+names+'<use class="state-stroke" id="active-outline" visibility="hidden" aria-hidden="true"/>'+events;
  for(const el of all('.target')){
    const c=el.dataset.state;
    el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!pinned&&!dragging){stateTip(c)}});
    el.addEventListener('pointerleave',()=>{if(!pinned&&!dragging){hideTip()}});
    el.addEventListener('click',e=>{e.stopPropagation();enterCounties(c)});
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible')&&!pinned)stateTip(c)});
    el.addEventListener('blur',()=>{if(!pinned)hideTip()});
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();enterCounties(c);return}
      if(!['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Home','End'].includes(e.key))return;
      e.preventDefault();unpin();
      let i=codes.indexOf(c)+(e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1);
      i=e.key==='Home'?0:e.key==='End'?codes.length-1:(i+codes.length)%codes.length;
      el.setAttribute('tabindex',-1);
      const next=$('[data-state="'+codes[i]+'"]');next.setAttribute('tabindex',0);next.focus({preventScroll:true});
    })
  }
}
function legend(el,k,both){
  const b=k.breaks;
  const ranges=b;
  el.innerHTML='<div>'+(both?k.short:k.units)+'</div><div class="bands" aria-hidden="true">'+k.colors.map(v=>'<i style="background:'+v+'"></i>').join('')+'</div><div class="scale">'+ranges.map(v=>'<span>'+v+'</span>').join('')+'</div>'
}
function setLayer(next,reset=false){
  mode=next; if(reset)position=50;
  const both=mode==='compare';
  all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)));
  slider.hidden=!both;$('#foodlegend').hidden=mode==='obesity';$('#obesitylegend').hidden=mode==='food';
  $('.legend-block').classList.toggle('both',both);
  legend($('#foodlegend'),food,both);legend($('#obesitylegend'),health,both);
  $('#map-hint').textContent=both?'Drag to compare or select a state for counties':'Select a state to explore its counties';
  chart.setAttribute('aria-label','2022 US map. '+(both?'Fast food on left, adult obesity on right.':mode==='food'?food.units+'.':health.units+'.')+' Arrow keys move alphabetically, Enter opens county maps.');
  moveCut();if(pinned)stateTip(pinned,true)
}
function moveCut(){
  const x=mode==='food'?1030:mode==='obesity'?-65:position*995/100;
  $('#dc-symbol').setAttribute('fill',paint('DC',828>=x?health:food));
  $('#cut').setAttribute('x',x);
  slider.style.left=position+'%';slider.setAttribute('aria-valuenow',Math.round(position));
  slider.setAttribute('aria-valuetext',Math.round(position)+'% fast food, '+Math.round(100-position)+'% obesity');
  codes.forEach(c=>$('#label-'+c).setAttribute('fill',textColor(c,anchor(c)[0]>=x?health:food)))
}
function slideTo(e){
  const r=chart.getBoundingClientRect();
  position=Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100));moveCut()
}
slider.addEventListener('pointerdown',e=>{e.preventDefault();dragging=true;unpin();chart.classList.add('dragging');slider.setPointerCapture(e.pointerId);slideTo(e)});
slider.addEventListener('pointermove',e=>{if(dragging)slideTo(e)});
slider.addEventListener('lostpointercapture',()=>{dragging=false;chart.classList.remove('dragging')});
slider.addEventListener('keydown',e=>{
  let next=({ArrowRight:position+3,ArrowLeft:position-3,ArrowUp:position+3,ArrowDown:position-3,Home:0,End:100})[e.key];
  if(next===undefined)return;e.preventDefault();position=Math.min(100,Math.max(0,next));moveCut()
});
function tipContent(c,keep){
  const d=atlas[c];
  return (keep?'<button aria-label="Close state details"><svg class="icon"><use href="#close"/></svg></button>':'')+'<h3>'+d.name+'</h3><p><span>Restaurants per 100k</span><b class="food-text">'+d.food.toFixed(1)+'</b></p><p><span>Adult obesity</span><b class="health-text">'+pct(d.obesity)+'</b></p>'+(keep?'<small>95% CI '+pct(d.low)+'–'+pct(d.high)+'</small><a href="#explore">Compare with another state</a>':'')
}
function placeTip(tip,x,y){
  const frame=tip.parentElement,w=frame.clientWidth,h=frame.clientHeight,tw=tip.offsetWidth,th=tip.offsetHeight;
  let left=x+22+tw<=w?x+22:x-22-tw;
  let top=y-th*.52;
  if(w<tw*1.9){left=(w-tw)/2;top=y<h/2?y+18:y-th-18}
  tip.style.left=Math.max(0,Math.min(left,w-tw))+'px';
  tip.style.top=Math.max(-22,Math.min(top,h-th+20))+'px'
}
function showTip(tip,c,x,y,keep){
  tip.hidden=false;tip.classList.toggle('pinned',keep);tip.innerHTML=tipContent(c,keep);placeTip(tip,x,y);
  if(keep){
    tip.querySelector('button').onclick=()=>{unpin();hidePlot()};
    tip.querySelector('a').onclick=()=>{setComparison(c);unpin();hidePlot()}
  }
}
function stateTip(c,keep=false){
  const [x,y]=callouts[c]||anchor(c);
  const outline=$('#active-outline');outline.setAttribute('href','#shape-'+c);outline.setAttribute('visibility','visible');
  showTip(maptip,c,x*chart.clientWidth/995,y*chart.clientHeight/621,keep)
}
function hideTip(){maptip.hidden=true;$('#active-outline').setAttribute('visibility','hidden')}
function unpin(){pinned=null;hideTip()}
function enterCounties(c){
  if(window.countyExplorer){unpin();window.countyExplorer.open(c)}else pinState(c)
}
function pinState(c){if(c===pinned){unpin();return} pinned=c;stateTip(c,true)}
function hidePlot(){plotPin=null;plottip.hidden=true}
document.addEventListener('click',e=>{
  if(!e.target.closest('.floating,.target,.switch'))unpin();
  if(!e.target.closest('.dot,.floating'))hidePlot();
  if(!e.target.closest('.menu'))closeMenu()
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){unpin();hidePlot();closeMenu()}});
all('[data-mode]').forEach(b=>b.addEventListener('click',()=>setLayer(b.dataset.mode)));
function activate(index){
  if(active===index)return;
  active=index;unpin();const step=sections[index];
  setLayer(step.dataset.layer,true);
  $('#emphasis').innerHTML=(step.dataset.emphasis||'').split(' ').filter(Boolean).map(c=>'<use class="state-highlight" href="#shape-'+c+'"/>').join('');
}
function scrollUpdate(){
  const top=$('.sitehead').offsetHeight;
  const focusLine=atMobile.matches?Math.min(innerHeight*.87,$('.graphic').getBoundingClientRect().bottom+(innerHeight-$('.graphic').getBoundingClientRect().bottom)*.55):top+(innerHeight-top)*.51;
  let idx=0;
  for(let i=1;i<sections.length;i++){
    const r=sections[i].getBoundingClientRect();
    if(r.top+(atMobile.matches?Math.min(50,r.height*.1):0)<focusLine)idx=i
  }
  activate(idx);
  const nav=$('#methods').getBoundingClientRect().top<=top+30||Math.ceil(scrollY+innerHeight)>=document.documentElement.scrollHeight-2?'#methods':$('#explore').getBoundingClientRect().top<=top+35?'#explore':'#story';
  all('nav a').forEach(a=>{if(a.hash===nav)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  $('.read-progress').style.width=Math.min(100,Math.max(0,scrollY/(document.documentElement.scrollHeight-innerHeight)*100))+'%'
}
let scheduled=false;
window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;scrollUpdate()})}},{passive:true});
function closeMenu(){$('.head-inner').classList.remove('open');$('.menu').setAttribute('aria-expanded','false');$('.menu').setAttribute('aria-label','Open navigation')}
$('.menu').addEventListener('click',()=>{
  if($('.head-inner').classList.contains('open'))return closeMenu();
  $('.head-inner').classList.add('open');$('.menu').setAttribute('aria-expanded','true');$('.menu').setAttribute('aria-label','Close navigation')
});
function storyText(){
  for(const node of all('[data-stats]')){
    const k=node.classList.contains('health')?'obesity':'food';
    node.innerHTML=node.dataset.stats.split(' ').map(c=>{
      const d=atlas[c],v=d[k],value=k==='food'?v.toFixed(1)+' per 100k':pct(v);
      return '<div><span>'+d.name+'</span><b>'+value+'</b><i aria-hidden="true" style="--len:'+v/(k==='food'?100:50)*100+'%"></i></div>'
    }).join('')
  }
  $('.example-table').innerHTML='<div><span>State</span><span>Per 100k</span><span>Obesity</span></div>'+['CA','OH'].map(c=>'<div><span>'+atlas[c].name+'</span><span class="food-text">'+atlas[c].food.toFixed(1)+'</span><span class="health-text">'+pct(atlas[c].obesity)+'</span></div>').join('')
}
function renderPlot(){
  hidePlot();
  const valid=codes.filter(c=>c!=='DC'||$('#include').checked),n=valid.length;
  const avg=k=>valid.reduce((a,c)=>a+atlas[c][k],0)/n;
  const mx=avg('food'),my=avg('obesity');
  let xx=0,xy=0,yy=0;
  for(const c of valid){const a=atlas[c].food-mx,b=atlas[c].obesity-my;xx+=a*a;xy+=a*b;yy+=b*b}
  const r=xy/Math.sqrt(xx*yy),slope=xy/xx;
  $('#coefficient').textContent='Pearson’s r = '+r.toFixed(2).replace('-','−');
  const plot=$('#plot'),w=Math.max(275,Math.round(plot.parentElement.clientWidth)),h=Math.min(450,Math.max(275,w*.61));
  const small=w<475,left=small?36:46,right=w-12,top=28,bottom=h-37;
  const x=v=>left+(right-left)*(v-60)/70,y=v=>bottom-(bottom-top)*(v-22)/21;
  const label=(a,b,t,d='middle')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+d+'" font-size="'+(small?12:14)+'">'+t+'</text>';
  const line=(a,b,c,d,stroke='#d9d8cc',other='')=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+stroke+'" '+other+'/>';
  let html='';
  for(let v=25;v<=40;v+=5)html+=line(left,y(v),right,y(v))+label(left-7,y(v)+4,v+'%','end');
  for(let v=60;v<=130;v+=10)html+=label(x(v),bottom+22,v);
  html+=line(left,bottom,right,bottom,'#9a998f');
  const min=Math.min(...valid.map(c=>atlas[c].food)),max=Math.max(...valid.map(c=>atlas[c].food));
  const trend=v=>my+slope*(v-mx);
  html+=line(x(min),y(trend(min)),x(max),y(trend(max)),'#434038','stroke-width="1.8" stroke-dasharray="6 5"');
  for(const c of valid){
    const d=atlas[c],a=x(d.food),b=y(d.obesity),marked=['DC','HI','WY','CA','OH'].includes(c);
    html+='<circle class="dot" cx="'+a+'" cy="'+b+'" r="'+(marked?(small?5:7):(small?4:5.5))+'" fill="'+(marked?'#df4824':'#24877e')+'" stroke="#f1f0e9" stroke-width="1.3" data-code="'+c+'" tabindex="'+(c===valid[0]?0:-1)+'" role="button" aria-label="'+short(c)+'"/>';
    if(marked)html+=label(a+(c==='DC'?-9:c==='HI'||c==='CA'||c==='OH'?10:0),b+(c==='WY'?-11:4),c,c==='WY'?'middle':c==='DC'?'end':'start')
  }
  plot.setAttribute('viewBox','0 0 '+w+' '+h);plot.innerHTML=html;
  const dots=all('#plot .dot');
  dots.forEach((dot,i)=>{
    const c=dot.dataset.code;
    const show=keep=>showTip(plottip,c,+dot.getAttribute('cx'),+dot.getAttribute('cy'),keep);
    dot.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!plotPin)show(false)});
    dot.addEventListener('pointerleave',()=>{if(!plotPin)hidePlot()});
    dot.addEventListener('focus',()=>{if(!plotPin)show(false)});
    dot.addEventListener('blur',()=>{if(!plotPin)hidePlot()});
    dot.addEventListener('click',()=>{if(plotPin===c)hidePlot();else{plotPin=c;show(true)}});
    dot.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();dot.dispatchEvent(new MouseEvent('click'));return}
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();hidePlot();const to=dots[(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+n)%n];dot.setAttribute('tabindex',-1);to.setAttribute('tabindex',0);to.focus({preventScroll:true})
    })
  })
}
$('#include').addEventListener('change',renderPlot);
const first=$('#first'),second=$('#second');
function updateComparison(){
  const list=[atlas[first.value],atlas[second.value]];
  ['#county-open-a','#county-open-b'].forEach((s,i)=>{
    const c=i?second.value:first.value;
    $(s).textContent='Explore '+(c==='DC'?'DC':atlas[c].name)+(c==='DC'?' district data':' counties');
    $(s).onclick=()=>enterCounties(c)
  });
  for (const a of [first,second])Array.from(a.options).forEach(o=>o.disabled=o.value===(a===first?second:first).value);
  const row=(label,note,content,cls='')=>'<div class="metric-row '+cls+'"><div class="row-title">'+label+(note?'<small>'+note+'</small>':'')+'</div>'+list.map(d=>'<div class="metric-value">'+content(d)+'</div>').join('')+'</div>';
  const bar=(v,max)=>'<i class="value-bar" style="--len:'+(v/max*100)+'%" aria-hidden="true"></i>';
  $('.compare-values').innerHTML=row('Fast-food density','Restaurants per 100,000 people',d=>d.food.toFixed(1)+bar(d.food,130))+row('Adult obesity','Estimate and 95% confidence interval',d=>pct(d.obesity)+'<small>'+pct(d.low)+' – '+pct(d.high)+'</small>'+bar(d.obesity,50),'health')+row('Restaurant count','Limited-service establishments',d=>fmt(d.count))+row('Resident population','July 1, 2022',d=>fmt(d.pop))
}
function setComparison(c){
  if(c===second.value)second.value=first.value;first.value=c;updateComparison()
}
let sort='name',asc=true;
function publicTable(){
  const term=$('#filter').value.trim().toLowerCase();
  const rows=codes.filter(c=>atlas[c].name.toLowerCase().includes(term)||c.toLowerCase()===term||(c==='DC'&&'washington, dc'.includes(term))).sort((a,b)=>(asc?1:-1)*(sort==='name'?atlas[a].name.localeCompare(atlas[b].name):atlas[a][sort]-atlas[b][sort]));
  all('[data-sort]').forEach(b=>{if(b.dataset.sort===sort)b.parentElement.setAttribute('aria-sort',asc?'ascending':'descending');else b.parentElement.removeAttribute('aria-sort')});
  $('#all tbody').innerHTML=rows.map(c=>{
    const d=atlas[c];return '<tr><td><button data-place="'+c+'" aria-label="Compare '+d.name+'">'+d.name+'</button></td><td>'+fmt(d.count)+'</td><td>'+d.food.toFixed(1)+'</td><td>'+pct(d.obesity)+'</td></tr>'
  }).join('');
  $('#no-rows').hidden=!!rows.length
}
function explorer(){
  first.innerHTML=second.innerHTML=codes.map(c=>'<option value="'+c+'">'+atlas[c].name+'</option>').join('');
  first.value='CA';second.value='OH';
  for(const s of [first,second])s.addEventListener('change',updateComparison);
  updateComparison();
  all('[data-sort]').forEach(b=>b.addEventListener('click',()=>{
    if(sort===b.dataset.sort)asc=!asc;else{sort=b.dataset.sort;asc=sort==='name'} publicTable()
  }));
  $('#all tbody').addEventListener('click',e=>{const el=e.target.closest('button');if(el){setComparison(el.dataset.place);$('#explore').scrollIntoView();first.focus({preventScroll:true})}});
  $('#filter').addEventListener('input',publicTable);
  publicTable()
}
drawMap();storyText();explorer();scrollUpdate();renderPlot();
let width=innerWidth;
window.addEventListener('resize',()=>{
  if(width!==innerWidth){width=innerWidth;renderPlot();closeMenu();if(pinned)stateTip(pinned,true)}scrollUpdate()
});
window.addEventListener('load',scrollUpdate);

