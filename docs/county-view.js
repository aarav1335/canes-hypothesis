'use strict';
/* Shared scales and geometry for the paired county maps. No data requests at runtime. */
const countyScales={
  food:{...food,breaks:[45,60,70,80,95]},
  obesity:{...health,breaks:[30,34,37,40,43]}
};
const countyDensity=r=>r.count===null?null:100000*r.count/r.pop;
function countyFill(row,metric){
  const k=countyScales[metric], v=metric==='food'?countyDensity(row):row.obesity;
  return v===null?'url(#county-unpublished)':k.colors[bucket(v,k)]
}
function countyReadout(d){
  const n=countyDensity(d);
  return d.name+', '+(n===null?'no published restaurant count':n.toFixed(1)+' restaurants per 100,000')+', '+pct(d.obesity)+' adult obesity'
}
function countyGeometry(list,metric){
  const pattern=metric==='food'?'<defs><pattern id="county-unpublished" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#edece6"/><path d="M-1 1L1 -1M0 6L6 0M5 7L7 5" stroke="#aaa89d" stroke-width="1.5"/></pattern></defs>':'';
  return pattern+'<g class="county-polygons">'+list.map((r,i)=>'<path class="county-shape" d="'+r.d+'" fill="'+countyFill(r,metric)+'" data-fips="'+r.id+'" tabindex="'+(i?-1:0)+'" role="button" aria-pressed="false" aria-label="'+countyReadout(r)+'"/>').join('')+'</g><g class="county-labels" aria-hidden="true"></g><g class="county-markup" aria-hidden="true"></g>'
}
function countyLabels(ranked,metric,zoom,dx,dy,selected,small){
  const used=[],nodes=[],fs=small?19:14;
  const external=zoom===1?ranked.filter(r=>r.callout&&!selected.includes(r.id)):[];
  const leaders=[];
  for(const r of external){
    const [x,y]=r.xy,[tx,ty,side]=r.callout;
    if(small&&r.short.length>12)continue;
    const destX=tx+(side==='end'?6:side==='start'?-6:0);
    const destY=ty+(side==='middle'?(ty<215?14:-14):0);
    const line='M'+x+','+y+' L'+destX+','+destY;
    leaders.push('<path d="'+line+'" stroke="#fffdf7" fill="none" stroke-width="2.7" opacity=".88"/><path d="'+line+'" stroke="#5c584f" fill="none" stroke-width="1.1"/><circle cx="'+x+'" cy="'+y+'" r="3.2" fill="#25231f" stroke="#fffdf7" stroke-width="1.2"/><text x="'+tx+'" y="'+ty+'" font-size="'+(small?17:14)+'" fill="#3d3a34" style="text-anchor:'+side+'">'+r.short+'</text>');
  }
  if(leaders.length>=3)return leaders.join('');
  // Place a short name only when there is room. Reserve space for the A/B markers.
  for(const r of ranked){
    const [cx,cy,radius]=r.xy,x=cx*zoom+dx,y=cy*zoom+dy;
    const selectedHere=selected.includes(r.id);
    if(selectedHere)used.push([x-18,y-18,x+18,y+18]);
  }
  for(const r of ranked){
    const [cx,cy,radius]=r.xy,x=cx*zoom+dx,y=cy*zoom+dy;
    const w=r.short.length*fs*.535+6,h=fs+5;
    if(external.includes(r)||selected.includes(r.id)||x<w/2+4||x>636-w/2||y<h/2+4||y>426-h/2||radius*zoom<Math.max(h*.53,w*.375))continue;
    const rect=[x-w/2-4,y-h/2-5,x+w/2+4,y+h/2+5];
    if(used.some(a=>a[0]<rect[2]&&a[2]>rect[0]&&a[1]<rect[3]&&a[3]>rect[1]))continue;
    used.push(rect);
    const bg=countyFill(r,metric),dark=countyScales[metric].colors.indexOf(bg)>=4;
    nodes.push('<text x="'+x+'" y="'+y+'" font-size="'+fs+'" fill="'+(dark?'#fffdf8':'#282922')+'" stroke="'+(bg.startsWith('url')?'#f5f3ed':bg)+'" stroke-opacity=".9">'+r.short+'</text>');
    if(nodes.length>=(small?6:14))break
  }
  return nodes.join('')+leaders.join('')
}
function countyDifference(a,b){
  if(!a||!b)return '';
  const f=countyDensity(a),g=countyDensity(b),difference=a.obesity-b.obesity;
  const density=(f===null||g===null)?'A restaurant count is unavailable for at least one selection.':
    Math.abs(f-g)<.05?'Both places have the same restaurant density to one decimal place.':
    (f>g?'A':'B')+' has '+Math.abs(f-g).toFixed(1)+' more restaurants per 100,000 residents.';
  const prevalence=Math.abs(difference)<.05?'Both have the same estimated adult obesity rate.':
    'Estimated adult obesity is '+Math.abs(difference).toFixed(1)+' percentage '+(Math.abs(difference).toFixed(1)==='1.0'?'point':'points')+' higher in '+(difference>0?'A':'B')+'.';
  return density+' '+prevalence
}
function nextCountyPair(selection,id,slot){
  const pair=[...selection];
  if(slot!==undefined){
    if(id!==null&&pair[1-slot]===id)pair[1-slot]=pair[slot];
    pair[slot]=id;
  }else if(pair.includes(id))pair[pair.indexOf(id)]=null;
  else pair[pair[0]===null?0:1]=id;
  return pair
}
function countySort(rows,key,up,query=''){
  const value=r=>key==='food'?countyDensity(r):r[key];
  const filter=query.toLowerCase().trim();
  return rows.filter(r=>r.name.toLowerCase().includes(filter)||r.id.includes(filter)).sort((a,b)=>{
    const x=value(a),y=value(b);
    if(x===null||y===null)return x===y?a.name.localeCompare(b.name):x===null?1:-1;
    return (up?1:-1)*(key==='name'?x.localeCompare(y):x-y)||a.name.localeCompare(b.name)
  })
}
function countyCamera(z,x,y){
  const scale=Math.max(1,Math.min(24,z));
  const bound=(n,max)=>Math.min(0,Math.max(n,max*(1-scale)));
  return {z:scale,x:bound(x,640),y:bound(y,430)}
}
function countyZoomAt(view,level,x=320,y=215){
  const z=Math.max(1,Math.min(24,level)),ratio=z/view.z;
  return countyCamera(z,x-(x-view.x)*ratio,y-(y-view.y)*ratio)
}

window.countyExplorer=(()=>{
  const dialog=$('#county-view'),select=$('#county-state'),pair=$('.county-pair'),tip=$('#county-tooltip');
  const maps=[$('#county-food'),$('#county-obesity')],metrics=['food','obesity'],pickers=[$('#county-a'),$('#county-b')];
  const compact=matchMedia('(max-width: 700px)');
  let code='CA',list=[],byId=new Map(),ranked=[],selection=[null,null],hover=null;
  let view=countyCamera(1,0,0),sortCol='name',sortUp=true,entered=false,lastFocus=null;
  let renderId=0;
  const tbody=$('#county-rows');
  const fillSelect=(s,rows)=>{s.innerHTML=rows.map(([k,name])=>'<option value="'+k+'">'+name+'</option>').join('')};
  fillSelect(select,codes.map(k=>[k,atlas[k].name]));
  function key(metric){
    const k=countyScales[metric],unit=metric==='food'?'':'%';
    return '<div class="bands" aria-hidden="true">'+k.colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</div><div class="scale">'+k.breaks.map(b=>'<span>'+b+unit+'</span>').join('')+'</div>'
  }
  function markMaps(){
    const {z,x,y}=view,sz=compact.matches?16:13;
    const marks=selection.map((id,i)=>{
      if(!id)return '';
      const r=byId.get(id),a=r.xy[0]*z+x,b=r.xy[1]*z+y;
      return '<path transform="translate('+x+' '+y+') scale('+z+')" d="'+r.d+'" stroke="#292721" stroke-width="2.3"/><circle cx="'+a+'" cy="'+b+'" r="'+sz+'" fill="#24221e" stroke="#fffdf8" stroke-width="1.8"/><text x="'+a+'" y="'+b+'" style="font-size:'+sz+'px">'+(i?'B':'A')+'</text>'
    }).join('');
    const outline=hover&&byId.has(hover)?'<path transform="translate('+x+' '+y+') scale('+z+')" d="'+byId.get(hover).d+'" stroke="#211e19" stroke-width="2.5"/>':'';
    maps.forEach(svg=>svg.querySelector('.county-markup').innerHTML=outline+marks)
  }
  function paintView(){
    const {z,x,y}=view;
    for(const [i,svg] of maps.entries()){
      svg.querySelector('.county-polygons').setAttribute('transform','translate('+x+' '+y+') scale('+z+')');
      svg.querySelector('.county-labels').innerHTML=countyLabels(ranked,metrics[i],z,x,y,selection,compact.matches);
      svg.classList.toggle('zoomed',z>1)
    }
    $('#county-unpublished').setAttribute('patternTransform','scale('+(1/z)+')');
    markMaps();
    $('#county-zoom').textContent=Math.round(100*z)+'%';
    $('#county-minus').disabled=z===1;$('#county-plus').disabled=z===24;$('#county-reset').disabled=z===1;
    $('#county-help').textContent=list.length===1?'DC is a single county equivalent.':
      z>1?'Drag either map to pan. Select a county to compare.':
      selection.every(Boolean)?'Pick another county to replace B, or select a marked county to remove it.':'Select two counties on the maps or use the lists below.'
  }
  function setView(next){
    view=next;hover=null;tip.hidden=true;
    if(!renderId)renderId=requestAnimationFrame(()=>{renderId=0;paintView()})
  }
  function zoomInOn(d,level){
    const z=Math.min(24,Math.max(1,level));
    setView(countyCamera(z,320-d.xy[0]*z,215-d.xy[1]*z))
  }
  function focusPair(){
    const rows=selection.filter(Boolean).map(id=>byId.get(id));
    if(!rows.length){setView(countyCamera(1,0,0));return}
    if(rows.length===1){zoomInOn(rows[0],Math.max(2,Math.min(10,36/rows[0].xy[2])));return}
    const [a,b]=rows.map(d=>d.xy);
    const pad=Math.max(24,Math.max(a[2],b[2])*1.4);
    const zoom=Math.min(16,590/(Math.abs(a[0]-b[0])+pad*2),375/(Math.abs(a[1]-b[1])+pad*2));
    zoomInOn({xy:[(a[0]+b[0])/2,(a[1]+b[1])/2]},zoom)
  }
  function table(){
    const rows=countySort(list,sortCol,sortUp,$('#county-search').value);
    for(const button of all('[data-csort]')){
      if(button.dataset.csort===sortCol)button.parentElement.setAttribute('aria-sort',sortUp?'ascending':'descending');
      else button.parentElement.removeAttribute('aria-sort')
    }
    tbody.innerHTML=rows.map(r=>'<tr data-row="'+r.id+'"'+(selection.includes(r.id)?' class="is-picked"':'')+'><td><button data-county="'+r.id+'" aria-pressed="'+selection.includes(r.id)+'">'+r.name+'</button></td><td>'+fmt(r.pop)+'</td><td>'+(r.count===null?'Unavailable':fmt(r.count))+'</td><td>'+(r.count===null?'Unavailable':countyDensity(r).toFixed(1))+'</td><td>'+pct(r.obesity)+'</td></tr>').join('');
    $('#county-empty').hidden=rows.length>0
  }
  function valuePanel(r){
    if(!r)return '';
    const density=countyDensity(r);
    return '<div class="county-value"><span>Restaurants per 100k</span>'+(density===null?'<strong class="no-data">No published count</strong><small>'+fmt(r.pop)+' residents</small>':'<strong class="food-text">'+density.toFixed(1)+'</strong><small>'+fmt(r.count)+' restaurants · '+fmt(r.pop)+' residents</small>')+'</div><div class="county-value"><span>Adult obesity</span><strong class="health-text">'+pct(r.obesity)+'</strong><small>95% CI '+pct(r.low)+' – '+pct(r.high)+'</small></div>'
  }
  function renderSelection(){
    pickers.forEach((sel,i)=>{
      sel.value=selection[i]||'';
      const wrap=sel.closest('.county-choice');
      wrap.querySelector('.county-values').innerHTML=valuePanel(byId.get(selection[i]));
      for(const o of sel.options)o.disabled=Boolean(o.value)&&o.value===selection[1-i]
    });
    const diff=$('#county-difference');
    diff.textContent=countyDifference(...selection.map(id=>byId.get(id)));diff.hidden=!diff.textContent;
    $('#county-clear').disabled=!selection.some(Boolean);
    $('#county-focus').disabled=!selection.some(Boolean);
    all('.county-shape').forEach(path=>path.setAttribute('aria-pressed',String(selection.includes(path.dataset.fips))));
    all('#county-rows tr').forEach(row=>{
      const chosen=selection.includes(row.dataset.row);row.classList.toggle('is-picked',chosen);
      row.querySelector('button').setAttribute('aria-pressed',String(chosen))
    });
    paintView()
  }
  function choose(id,slot){
    selection=nextCountyPair(selection,id,slot);
    hover=null;tip.hidden=true;renderSelection();
    const outOfView=selection.filter(Boolean).some(k=>{
      const [a,b]=byId.get(k).xy,x=view.x+view.z*a,y=view.y+view.z*b;
      return x<10||x>630||y<10||y>420
    });
    if(outOfView)focusPair()
  }
  function pointTip(id,clientX,clientY){
    if(!id||!byId.has(id)){leave();return}
    const r=byId.get(id);
    if(hover!==id){
      hover=id;markMaps();
      tip.innerHTML='<h3>'+r.name+'</h3><p><span>Restaurants per 100k</span><b class="food-text">'+(r.count===null?'N/A':countyDensity(r).toFixed(1))+'</b></p><p><span>Adult obesity</span><b class="health-text">'+pct(r.obesity)+'</b></p><small>'+(r.count===null?'No published restaurant count':fmt(r.count)+' restaurants · '+fmt(r.pop)+' residents')+'</small>';
    }
    tip.hidden=false;
    const frame=pair.getBoundingClientRect();
    placeTip(tip,clientX-frame.left,clientY-frame.top)
  }
  function leave(){if(hover){hover=null;markMaps()}tip.hidden=true}
  function loadState(next){
    code=next;list=countyAtlas[next];byId=new Map(list.map(r=>[r.id,r]));ranked=[...list].sort((a,b)=>b.pop-a.pop);
    view=countyCamera(1,0,0);hover=null;tip.hidden=true;sortCol='name';sortUp=true;
    selection=[list.length===1?list[0].id:null,null];
    select.value=code;$('#county-state-name').textContent=atlas[code].name;
    $('#county-benchmark-food').textContent=' · '+(code==='DC'?'District':'Statewide')+' '+atlas[code].food.toFixed(1);
    $('#county-benchmark-health').textContent=' · '+(code==='DC'?'District':'State')+' survey '+pct(atlas[code].obesity);
    const amount=list.length,missing=list.filter(d=>d.count===null).length;
    const unit=({LA:'parishes',AK:'boroughs and census areas',CT:'planning regions',DC:'county equivalent',VA:'counties and independent cities',MD:'counties and equivalents',MO:'counties and equivalents',NV:'counties and equivalents'})[code]||'counties';
    $('#county-coverage').textContent='2022 · '+amount+' '+unit+' · '+(amount-missing)+' with restaurant counts';
    if(amount===1)$('#county-coverage').textContent='2022 · One county equivalent · CDC PLACES estimate';
    $('#county-compare-heading').textContent=amount===1?'District estimates':'Compare counties';
    $('#no-count').hidden=!missing;
    $('.county-list').open=false;$('.county-list').hidden=amount===1;
    $('#county-list-title').textContent='View all '+amount+' '+unit;
    $('#county-search').value='';
    pickers.forEach((sel,i)=>{
      fillSelect(sel,[['',i?'Choose a second county':'Choose a county'],...list.map(r=>[r.id,r.name])]);
      sel.closest('.county-choice').hidden=i===1&&amount===1;
      sel.disabled=amount===1
    });
    $('#county-clear').hidden=amount===1;
    $('#county-focus').hidden=amount===1;
    maps.forEach((svg,i)=>{
      svg.innerHTML=countyGeometry(list,metrics[i]);
      svg.setAttribute('aria-label',atlas[code].name+(i?' adult obesity.':' restaurant density.')+' Use the arrow keys to browse and Enter to select.');
      $('#county-'+metrics[i]+'-key').innerHTML=key(metrics[i])
    });
    table();renderSelection();dialog.scrollTop=0
  }
  function wireMap(svg){
    const touches=new Map();
    let start=null,initialDistance=0,startView=null,moved=false,downId=null;
    const xy=e=>{const r=svg.getBoundingClientRect();return {x:(e.clientX-r.left)*640/r.width,y:(e.clientY-r.top)*430/r.height}};
    const county=e=>e.target.closest('.county-shape')?.dataset.fips;
    const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    svg.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const p=xy(e);touches.set(e.pointerId,p);
      if(touches.size===1){
        downId=county(e);start=p;startView=view;moved=false;
        if(view.z>1)svg.classList.add('pan-active')
      }else if(touches.size===2){
        const [a,b]=touches.values();start=midpoint(a,b);initialDistance=Math.max(1,distance(a,b));startView=view;moved=true
      }
      svg.setPointerCapture(e.pointerId);leave()
    });
    svg.addEventListener('pointermove',e=>{
      if(!touches.has(e.pointerId)){
        if(e.pointerType!=='touch'&&!touches.size)pointTip(county(e),e.clientX,e.clientY);
        return
      }
      const p=xy(e);touches.set(e.pointerId,p);
      if(touches.size===2){
        const [a,b]=touches.values(),middle=midpoint(a,b),next=countyZoomAt(startView,startView.z*distance(a,b)/initialDistance,start.x,start.y);
        setView(countyCamera(next.z,next.x+middle.x-start.x,next.y+middle.y-start.y));return
      }
      if(touches.size!==1||!start)return;
      if(distance(p,start)>5)moved=true;
      if(moved&&startView.z>1)setView(countyCamera(startView.z,startView.x+p.x-start.x,startView.y+p.y-start.y))
    });
    function end(e){
      if(!touches.has(e.pointerId))return;
      touches.delete(e.pointerId);
      if(touches.size===0){
        if(!moved&&downId&&e.type==='pointerup'&&list.length>1)choose(downId);
        svg.classList.remove('pan-active');start=null;downId=null
      }else{moved=true;start=touches.values().next().value;startView=view}
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,end);
    svg.addEventListener('pointerleave',leave);
    svg.addEventListener('click',e=>{if(e.detail===0&&county(e)&&list.length>1)choose(county(e))});
    svg.addEventListener('wheel',e=>{
      if(!e.ctrlKey&&!e.metaKey)return;
      e.preventDefault();const p=xy(e);setView(countyZoomAt(view,view.z*Math.exp(-e.deltaY*.012),p.x,p.y))
    },{passive:false});
    svg.addEventListener('focusin',e=>{
      if(!county(e)||!e.target.matches(':focus-visible'))return;
      const row=byId.get(county(e)),[x,y]=row.xy;
      if(view.z*x+view.x<5||view.z*x+view.x>635||view.z*y+view.y<5||view.z*y+view.y>425){
        view=countyCamera(view.z,320-view.z*x,215-view.z*y);paintView()
      }
      const r=svg.getBoundingClientRect();
      pointTip(row.id,r.left+(view.z*x+view.x)*r.width/640,r.top+(view.z*y+view.y)*r.height/430)
    });
    svg.addEventListener('focusout',leave);
    svg.addEventListener('keydown',e=>{
      const id=county(e);if(!id)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(list.length>1)choose(id);return}
      if(['+','=','-','0'].includes(e.key)){
        e.preventDefault();
        if(e.key==='0')setView(countyCamera(1,0,0));else zoomInOn(byId.get(id),view.z*(e.key==='-'?1/1.6:1.6));
        return
      }
      if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();
      const i=list.indexOf(byId.get(id)),n=list.length;
      const j=e.key==='Home'?0:e.key==='End'?n-1:(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+n)%n;
      const next=svg.querySelector('[data-fips="'+list[j].id+'"]');
      e.target.setAttribute('tabindex',-1);next.setAttribute('tabindex',0);next.focus({preventScroll:true})
    })
  }
  function show(state){
    if(!dialog.open){
      lastFocus=document.activeElement;
      closeMenu();unpin();hidePlot();dialog.showModal()
    }
    loadState(state)
  }
  function open(state){
    if(!Object.hasOwn(countyAtlas,state))state='CA';
    const hash='#counties/'+state;
    if(!dialog.open){entered=true;location.hash=hash}
    else if(location.hash!==hash){try{history.replaceState(null,'',hash)}catch{location.replace(hash)}}
    show(state)
  }
  function dismiss(){
    if(!dialog.open)return;
    leave();dialog.close();
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    lastFocus=null
  }
  function close(){
    if(entered){entered=false;history.back();dismiss()}
    else{try{history.replaceState(null,'','#story')}catch{location.replace('#story')}dismiss()}
  }
  function route(){
    const match=location.hash.match(/^#counties(?:\/([A-Z]{2}))?$/);
    if(match){
      const dest=Object.hasOwn(countyAtlas,match[1])?match[1]:'CA';
      if(!dialog.open||code!==dest)show(dest)
    }else{entered=false;dismiss()}
  }
  maps.forEach(wireMap);
  $('#county-start').addEventListener('click',e=>{e.preventDefault();open(code)});
  select.addEventListener('change',()=>open(select.value));
  $('#county-exit').addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  window.addEventListener('hashchange',route);
  window.addEventListener('resize',()=>{if(dialog.open){leave();paintView()}});
  $('#county-plus').addEventListener('click',()=>setView(countyZoomAt(view,view.z*1.6)));
  $('#county-minus').addEventListener('click',()=>setView(countyZoomAt(view,view.z/1.6)));
  $('#county-reset').addEventListener('click',()=>setView(countyCamera(1,0,0)));
  $('#county-focus').addEventListener('click',focusPair);
  $('#county-clear').addEventListener('click',()=>{selection=[null,null];view=countyCamera(1,0,0);renderSelection()});
  for(const b of all('[data-cview]'))b.addEventListener('click',()=>{
    pair.dataset.view=b.dataset.cview;
    all('[data-cview]').forEach(btn=>btn.setAttribute('aria-pressed',String(b===btn)));
    leave();paintView()
  });
  pickers.forEach((sel,i)=>sel.addEventListener('change',()=>choose(sel.value||null,i)));
  for(const button of all('[data-csort]'))button.addEventListener('click',()=>{
    const key=button.dataset.csort;
    if(key===sortCol)sortUp=!sortUp;else{sortCol=key;sortUp=key==='name'}
    table();$('.county-scroll').scrollTop=0
  });
  $('#county-search').addEventListener('input',()=>{table();$('.county-scroll').scrollTop=0});
  tbody.addEventListener('click',e=>{
    const el=e.target.closest('[data-county]');if(!el)return;
    choose(el.dataset.county);
    const target=$('.county-compare');
    dialog.scrollTo({top:dialog.scrollTop+target.getBoundingClientRect().top-$('.county-top').offsetHeight-16,behavior:'instant'})
  });
  route();return {open}
})();

