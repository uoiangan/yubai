const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
let nativeMotion=true,mediaReduced=motionQuery.matches,lastReduced=null;
const reduce=()=>mediaReduced||!nativeMotion;
function syncMotion(fromMedia=null){
  const allowed=!NATIVE||window.Yubai?.motionEnabled?.()!==false;
  nativeMotion=allowed;
  mediaReduced=fromMedia!==null?fromMedia:matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reduced=reduce();
  if(lastReduced===reduced)return;
  lastReduced=reduced;
  document.documentElement.classList.toggle('noMotion',reduced);
  if(!reduced)return;
  // Finishing each animation alone queues its cleanup for a later frame.
  // Release every palette holder before an immediate resume or new drawer.
  appearancePass?.finish();
  if(leapSession)endLeap(true);
  if(deckFrame&&finishDeck){cancelAnimationFrame(deckFrame);finishDeck()}
  if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0}
  if(drag?.calendar)releaseCalendar(drag);
  if(typeof rowFrame!=='undefined'&&rowFrame){cancelAnimationFrame(rowFrame);rowFrame=0}
  if(typeof dockGesture!=='undefined'&&dockGesture?.raf){cancelAnimationFrame(dockGesture.raf);dockGesture.raf=0}
  if(typeof toolGlide!=='undefined'&&toolGlide?.frame){cancelAnimationFrame(toolGlide.frame);toolGlide.frame=0}
  if(typeof segmentDrag!=='undefined'&&segmentDrag?.frame){cancelAnimationFrame(segmentDrag.frame);segmentDrag.frame=0}
  for(const a of document.getAnimations()){
    if(a.effect?.getTiming().iterations===1&&(a.playState==='running'||a.playState==='paused'))a.finish();
  }
  $$('.leaving,.monthGhost').forEach(x=>x.remove());
  $$('.awaiting').forEach(x=>x.classList.remove('awaiting'));
}
motionQuery.addEventListener('change',e=>syncMotion(e.matches));
const ease='cubic-bezier(.3,.53,.23,1)',spring='cubic-bezier(.27,.72,.26,1.15)',settle='cubic-bezier(.28,.66,.23,1.09)';
// Respond on the changed element. Masked values already replaced the originals.
function respond(el,dx=0,dy=4,ms=420,scale=.985,delay=0,alpha=.56){
  if(!el||reduce())return;
  const prev=el.getAnimations().find(a=>a.id==='response');
  const from=prev?getComputedStyle(el).transform:`translate3d(${dx}px,${dy}px,0) scale(${scale})`;
  const start=prev?+getComputedStyle(el).opacity:alpha;
  prev?.cancel();
  const a=animate(el,[{opacity:start,transform:from},{opacity:1,transform:'none'}],ms,spring,delay);
  a.id='response';
}
function revealChanges(selector,dx=0,dy=5,ms=410){
  if(reduce())return;
  const els=$$(selector);
  if(!els.length)return;
  const reads=els.map(el=>{
    const prev=el.getAnimations().find(a=>a.id==='response');
    if(!prev)return null;
    const cs=getComputedStyle(el);
    return {prev,from:cs.transform,start:+cs.opacity};
  });
  for(let i=0;i<els.length;i++){
    const el=els[i],r=reads[i];
    r?.prev.cancel();
    const a=animate(el,[{opacity:r?r.start:.56,transform:r?r.from:`translate3d(${dx}px,${dy}px,0) scale(.985)`},{opacity:1,transform:'none'}],ms,spring,Math.min(4,i)*20);
    a.id='response';
  }
}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
function animate(el,frames,ms=400,easing=ease,delay=0){
  if(!el||reduce())return;
  return el.animate(frames,{duration:ms,easing,delay,fill:'backwards'});
}
// Pin the visible pose to the full window before the IME changes the flex parent.
// Preserve the actual size as well as the origin, including interrupted transitions.
function surfacePose(el){
  const style=getComputedStyle(el),height=style.height,matrix=new DOMMatrix(style.transform);
  matrix.m42=(el.getBoundingClientRect().top-$('#app').getBoundingClientRect().bottom)/screenScale()+parseFloat(height);
  return {height,transform:matrix.toString(),filter:style.filter,bot:style.getPropertyValue('--bot'),
          keyboard:parseFloat(style.getPropertyValue('--keyboard'))||0};
}
// A quick second opening may overlap the previous closing animation.
// Continue from the exact visible alpha instead of stacking two scrims.
function continueVeil(parent){
  const olds=$$('.leaving[data-owner="'+parent.id+'"] > .scrim');
  if(!olds.length)return;
  const latest=olds[olds.length-1];
  const alpha=+getComputedStyle(latest).opacity,veil=parent.querySelector('.scrim');
  for(const old of olds)old.remove();
  if(reduce()||!veil)return;
  veil.style.animation='none';
  animate(veil,[{opacity:alpha},{opacity:1}],365,ease);
}
// An exit owns its surface until a new drawer takes over the same layer.
// Catch a reversal at the painted pose. An older sibling may finish below
// the incoming sheet, but never in front of its new controls.
function handoffDrawer(parent,panel,key){
  const exits=$$('.leaving[data-owner="'+parent.id+'"]');
  const latest=exits.pop();
  for(const old of exits)old.remove();
  if(!latest)return;
  const leaving=latest.lastElementChild;
  // The finish event can be one frame behind a fully settled exit.
  if(leaving&&leaving.getBoundingClientRect().top>=$('#app').getBoundingClientRect().bottom){
    latest.remove();return;
  }
  latest.classList.add('retiring');
  if(!leaving||leaving.dataset.screen!==key||
     panel.classList.contains('child')!==leaving.classList.contains('child'))return;
  if(!reduce()){
    const top=leaving.getBoundingClientRect().top;
    const pose=new DOMMatrix(getComputedStyle(leaving).transform);
    panel.classList.remove('slide','nested','reverse');
    pose.m42=(top-panel.getBoundingClientRect().top)/screenScale();
    animate(panel,[{transform:pose.toString()},{transform:'none'}],500,settle);
  }
  latest.remove();
}
function exitLayer(parent,instant=false,panelOnly=false){
  if(!parent.firstElementChild)return;
  const main=parent.id==='layer';
  if(main)uncoverWallet();
  if(instant||reduce()){
    if(main)yieldKeyboard();
    if(panelOnly)parent.lastElementChild.remove();else parent.replaceChildren();
    return;
  }
  // A second back can arrive before the preceding exit has finished.
  const exits=$$('.leaving[data-owner="'+parent.id+'"]');
  for(const old of exits.slice(0,-1))old.remove();
  const ghost=document.createElement('div');ghost.inert=true;ghost.className='leaving'+(main&&!panelOnly?' dismissed':'');ghost.dataset.owner=parent.id;
  ghost.setAttribute('aria-hidden','true');
  const box=parent.lastElementChild,veil=parent.firstElementChild;
  if(box.dataset.screen==='settings')handoffAppearance(box);
  const scroll=panelScroll(box).scrollTop,pose=surfacePose(box),alpha=getComputedStyle(veil).opacity;
  const color=getComputedStyle(veil).backgroundColor,previous=box.getAnimations();
  if(main&&$('#app').classList.contains('typing')&&box.querySelector('.entryPage #note:focus')){
    box.querySelector('.entryPage').classList.add('keypadHidden');
  }
  if(main)yieldKeyboard();
  // Detaching a focused panel can dispatch blur and synchronously measure
  // its page. Move it before changing dimensions or removing the scrim.
  ghost.append(box);
  Object.assign(ghost.style,{bottom:'0px'});
  ghost.style.setProperty('--bot',pose.bot);ghost.style.setProperty('--keyboard','0px');
  Object.assign(box.style,{height:pose.height,maxHeight:'none'});
  if(box.querySelector('#secret'))box.querySelector('#secret').value='';
  if(!panelOnly)ghost.prepend(veil);
  if(pose.keyboard&&!panelOnly){
    const tail=document.createElement('div');
    tail.className='imeTail';tail.style.height=pose.keyboard+'px';
    box.before(tail);animate(tail,[{opacity:1},{opacity:0}],430);
  }
  for(const node of ghost.querySelectorAll('[id],[data-a]')){
    node.removeAttribute('id');node.removeAttribute('data-a');
  }
  appearancePass?.follow(ghost);
  $('#app').append(ghost);
  box.classList.remove('slide','reverse','nested');
  previous.forEach(a=>a.cancel());
  const timing={duration:panelOnly?420:455,easing:'cubic-bezier(.39,.01,.32,1)',fill:'both'};
  // The final state survives through compositor cleanup. Do not let CSS opacity return to 1.
  box.style.transform='translate3d(0,105%,0)';
  const end=box.animate([{transform:pose.transform,opacity:1,filter:pose.filter},{transform:box.style.transform,opacity:.96,filter:'none'}],timing);
  if(scroll)panelScroll(box).scrollTop=scroll;
  if(!panelOnly){
    Object.assign(veil.style,{animation:'none',backgroundColor:color,opacity:'0'});
    veil.animate([{opacity:alpha},{opacity:0}],timing);
  }
  end.oncancel=end.onfinish=()=>ghost.remove();
}
let revealObserver;
function setupReveals(){
  watchDayRows();
  revealObserver?.disconnect();revealObserver=null;
  if(reduce()||$('#app').classList.contains('nativeCover'))return;
  const els=$$('#main .panel .swipeLine,#main .panel .shortcuts button,#main .ranking .row');
  if(!els.length)return;
  const main=$('#main'),edge=main.getBoundingClientRect().bottom-65;
  const pendingEls=[];
  for(const el of els)if(el.getBoundingClientRect().top>=edge)pendingEls.push(el);
  if(!pendingEls.length)return;
  revealObserver=new IntersectionObserver(entries=>{
    let visible=0;
    for(const e of entries){
      if(e.isIntersecting){
        revealObserver.unobserve(e.target);
        e.target.classList.remove('awaiting');
        animate(e.target,[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],560,settle,Math.min(visible++,4)*53);
      }
    }
  },{root:main,threshold:.06});
  for(const el of pendingEls){el.classList.add('awaiting');revealObserver.observe(el)}
}
let fanRide=null,turnBase=0,railPosition=0,railView='',railPitchWidth=0;
let drag=null,blockClick=0,deckFrame=0,dragFrame=0,finishDeck=null,railOrigin='',railPitch=42,railIndex=20,railMarks=[],leaves=[];
const leafState=new WeakMap();
function enterPage(){
  if(reduce())return;
  if(tab==='home'){
    for(const el of leaves){
      const distance=Math.abs(+el.dataset.rel);
      const end=el.style.transform;
      if(distance<3)animate(el,[{transform:'translate3d(0,8px,0) scale(.96)'},{transform:end}],550+distance*65,spring,distance*22);
    }
  }else if(tab==='wallet'&&!walletId){
    const edge=$('#main').clientHeight,large=db.accounts.length>14;
    for(const [index,card] of $$('.stack .plastic').entries()){
      if(+card.dataset.y>edge||large&&index>=3||card.classList.contains('parked'))break;
      const rest=card.style.transform;
      // Each card rises from its own slot. Offscreen cards start at rest.
      animate(card,[{transform:'translateY(14px) '+rest},{transform:rest}],550,spring,Math.min(index,5)*25);
    }
  }
}
function resetMotion(){
  uncoverWallet();forgetRecent();
  cancelAnimationFrame(deckFrame);cancelAnimationFrame(dragFrame);
  drag=null;deckFrame=dragFrame=0;finishDeck=fanRide=null;turnBase=0;
  revealObserver?.disconnect();revealObserver=null;
}
function measureRailPitch(){
  if(!railMarks.length)return;
  const ow=$('#app')?.offsetWidth||0;
  if(!ow)return;
  const w=railMarks[0].getBoundingClientRect().width/screenScale();
  if(w>0){railPitch=w;railPitchWidth=ow}
}
function setupDeck(){
  turnBase=0;fanRide=null;
  leaves=$$('#fan .leaf');
  railOrigin=railView=deckDate();railIndex=20;railMarks=$$('#scale .rail button');
  poseFan(0);
  const ow=$('#app')?.offsetWidth||0;
  if(!railPitchWidth||ow&&ow!==railPitchWidth)measureRailPitch();
  offsetRail(0);
}
const fanFmt=v=>v<=0?'0':v>=1?'1':String(+v.toFixed(3));
function poseFan(delta,stage=0,settling=false){
  const n=leaves.length,dir=Math.sign(delta),t=Math.abs(delta);
  for(const el of leaves){
    let home=Number(el.dataset.rel)-stage;
    if(n>1)home-=Math.round(home/n)*n;
    let rel=home-delta;
    if(n===2&&home!==0)rel=1-t;
    else if(n>2&&Math.abs(rel)>n/2)rel-=Math.sign(rel)*n;
    const depth=Math.abs(rel),sign=Math.sign(rel);
    const first=Math.min(depth,1),second=clamp(depth-1,0,1);
    let x=sign*(first*29+second*18),y=first*4.8+second*4.6,angle=sign*(first*10+second*7);
    let scale=1-first*.062-second*.069,opacity=n===2?1:clamp((n/2-depth)*2,0,1)*clamp(3-depth,0,1);
    if(n===2&&home===0){x=Math.abs(x);angle=Math.abs(angle)}
    if(home===0&&dir&&!settling){
      const lift=Math.sin(Math.PI*t);
      const arc=lift*(.66+.34*lift);
      x-=dir*arc*(n===2?77:54);y-=arc*5.4;angle-=dir*arc*6.4;scale+=arc*.034;
    }
    if(settling&&home===0){x=-delta*39;y=0;angle=-delta*9;scale=1+t*.082}
    let st=leafState.get(el);
    if(!st){
      // Keep per-frame style changes local to the ink, logo and tint that move.
      st={shade:el.querySelector('.ticketShade'),brand:el.querySelector('.stub .brand'),
          date:el.querySelector('.sidePrint'),labels:el.querySelectorAll('.stub>b,.stubPrice,.ticketPrint')};
      leafState.set(el,st);
    }
    el.style.transform=`translate3d(${x.toFixed(3)}%,${y.toFixed(3)}%,0) rotate(${angle.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    const z=String(Math.round(100-25*depth));
    if(st.z!==z){st.z=z;el.style.zIndex=z}
    const op=fanFmt(opacity);
    if(st.op!==op){st.op=op;el.style.opacity=op}
    const dStr=fanFmt(Math.min(1,depth));
    if(st.depth!==dStr){st.depth=dStr;st.shade.style.setProperty('--depth',dStr)}
    const sStr=String(n===2?(Math.sign(x)||sign):sign);
    if(st.side!==sStr){st.side=sStr;el.style.setProperty('--side',sStr)}
    const eStr=fanFmt(clamp((depth-.3)*1.58,0,1));
    if(st.edge!==eStr){st.edge=eStr;st.brand.style.setProperty('--edge',eStr)}
    const fStr=fanFmt(1-clamp((depth-.51)*3.25,0,1));
    if(st.face!==fStr){st.face=fStr;for(const label of st.labels)label.style.opacity=fStr}
    const sdStr=fanFmt(clamp((depth-.81)*5.5,0,1)*clamp((2.19-depth)*6,0,1));
    if(st.sideDate!==sdStr){st.sideDate=sdStr;st.date.style.opacity=sdStr}
    const hide=opacity<.25;
    if(st.hide!==hide){
      st.hide=hide;
      el.style.pointerEvents=hide?'none':'auto';
      el.setAttribute('aria-hidden',hide?'true':'false');
      el.tabIndex=hide?-1:0;
    }
  }
}
function offsetRail(offset,buzz=false){
  railPosition=offset;
  const rail=$('#scale .rail');if(!rail)return;
  const idx=clamp(20+Math.round(offset),0,railMarks.length-1);
  rail.style.transform=`translate3d(${-offset*railPitch}px,0,0)`;
  if(idx===railIndex)return;
  railMarks[railIndex]?.classList.remove('chosen');railMarks[idx]?.classList.add('chosen');
  railIndex=idx;
  const label=$('.pagers.isDate');
  if(label)label.textContent=md(F.shift(railOrigin,idx-20));
  if(buzz)haptic('ruler');
}
function tweenDeck(ms,update,done,curve=u=>glide(u,.7,.018)){
  cancelAnimationFrame(deckFrame);deckFrame=0;finishDeck=null;
  if(reduce()){update(1);done();return}
  const finish=()=>{deckFrame=0;finishDeck=null;done()};
  finishDeck=()=>{update(1);finish()};
  let start=performance.now();
  const step=now=>{
    if(reduce()){update(1);finish();return}
    const t=clamp((now-start)/ms,0,1);
    update(curve(t));
    if(t<1)deckFrame=requestAnimationFrame(step);
    else finish();
  };
  deckFrame=requestAnimationFrame(step);
}
function redrawDeck(moving=false){
  if(tab!=='home'||!$('#deck'))return;
  $('#deck').innerHTML=deck();setupDeck();
  if(moving)animate($('#fan'),[{opacity:.28,transform:'translateY(9px) scale(.966)'},{opacity:1,transform:'none'}],510,spring);
}
function setDate(date,live=false){
  deckAnchor='';const list=getStack().upcoming;
  let idx=list.findIndex(x=>x.date===date);
  if(idx<0&&date>today){
    const range=schedules(date);
    if(range.upcoming[0]?.date===date){deckAnchor=date;deckCache={...range,anchor:date};idx=0}
  }
  if(idx>=0){slot=idx;atDate=''}else atDate=date;
  redrawDeck(true);if(!live)haptic('select');
}
// Over a long gap two short runs meet at a soft dissolve. Never race through
// an entire year, and keep the date under the needle honest during a reversal.
function travelRail(date){
  const rail=$('#scale .rail'),from=railPosition,base=railView;
  const diff=F.days(base,date),direction=Math.sign(diff-from);
  const alpha=rail.style.opacity===''?1:+rail.style.opacity;
  const far=Math.abs(diff-from)>9||Math.abs(diff)>15;
  return k=>{
    if(!far){
      if(alpha<1)rail.style.opacity=String(Math.min(1,alpha+k*2));
      offsetRail(from+(diff-from)*k);return;
    }
    const incoming=k>=.5,center=incoming?date:base;
    if(railView!==center){
      railView=center;
      rail.innerHTML=tickContent(center);
      railMarks=[...rail.querySelectorAll('button')];railIndex=20;
    }
    const mix=clamp((Math.abs(k-.5)-.05)/.43,0,1);
    rail.style.opacity=String(mix*mix*(3-2*mix)*(incoming?1:alpha));
    offsetRail((incoming?0:from)+direction*3.4*(incoming?k-1:k));
  };
}
function chooseDate(date){
  if(railOrigin===date&&!deckFrame)return;
  tweenDeck(555,travelRail(date),()=>setDate(date));
}
// Sample an ease with a continuous release velocity and one small, damped rebound.
// The handoff and the date ruler share the same clock.
function glide(u,velocity=.52,bounce=.031){
  const settle=.735;
  if(u>=settle){
    const t=(u-settle)/(1-settle);
    return 1+bounce*(1-t)*(1-t)*(1+2*t);
  }
  const t=u/settle;
  return (1+bounce)*t*t*(3-2*t)+velocity*settle*t*(1-t)*(1-t);
}
function renderTurn(value,limit){
  const distance=Math.min(Math.abs(value),Math.max(0,Math.abs(limit)));
  const stage=Math.trunc(distance)*Math.sign(value);
  // A soft overrun moves only the new top few pixels. Never start another throw.
  let fraction=value-stage;
  const n=getStack().upcoming.length;
  scrubPager(value,n);
  if(n>7 && stage!==turnBase){
    turnBase=stage;
    $('#fan').innerHTML=fanContent(((slot+stage)%n+n)%n);
    leaves=$$('#fan .leaf');
  }
  poseFan(fraction,n>7?0:stage,Math.abs(value)>Math.abs(limit)&&Math.abs(fraction)<.1);
}
function shiftDeck(n,progress=fanRide?.value??0,speed=0){
  for(const leaf of leaves)leaf.getAnimations().forEach(a=>a.cancel());
  const list=getStack().upcoming,len=list.length;
  if(!len)return chooseDate(F.shift(atDate||today,n));
  if(atDate){
    if(!n){poseFan(0);offsetRail(0);return}
    let index=n>0?list.findIndex(b=>b.date>atDate):list.findLastIndex(b=>b.date<atDate);
    slot=index<0?(n<0?len-1:0):index;atDate='';redrawDeck(true);
    respond($('#scale .rail'),n*railPitch*.8,0,515,1);haptic();return;
  }
  if(len===1)n=0;
  const next=((slot+n)%len+len)%len,moveScale=travelRail(list[next].date);
  const from=progress,remaining=n-from;
  const ride=fanRide={value:from,target:n};
  const ms=n?Math.round(clamp(495+150*Math.min(1,Math.abs(remaining))-Math.min(115,Math.abs(speed)*62)+Math.max(0,Math.abs(remaining)-1)*155,430,1100)):440;
  const velocity=clamp(.48+Math.abs(speed)*.6,.48,1.48);
  tweenDeck(ms,k=>{
    ride.value=from+remaining*k;
    renderTurn(ride.value,Math.abs(from)>Math.abs(n)?Math.sign(from)*Math.ceil(Math.abs(from)):n);
    moveScale(k);
  },()=>{
    fanRide=null;
    if(n){slot=next;atDate='';redrawDeck();haptic('drop')}
    else{renderTurn(0,0);moveScale(1)}
  },u=>glide(u,velocity,n?.032:.07));
}
function selectSlot(index){
  let n=index-slot,len=getStack().upcoming.length;
  if(n===0)return;
  if(Math.abs(n)>len/2)n-=Math.sign(n)*len;
  shiftDeck(n);
}
function screenScale(){
  const app=$('#app'),ow=app?.offsetWidth;
  return ow?app.getBoundingClientRect().width/ow:1;
}
function cancelDrag(){
  if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0}
  if(!drag)return;
  const d=drag;
  stopGesture({pointerId:d.id,clientX:d.x+d.dx*d.scale,clientY:d.y+d.dy*d.scale,timeStamp:performance.now(),isTrusted:false},true);
}
function beginGesture(e){
  if(e.isPrimary){
    blockClick=0;
    if(rowTouch&&rowTouch.id!==e.pointerId)cancelRecent();
    if(drag&&drag.id!==e.pointerId)cancelDrag();
  }
  if(pointRecent(e))return;
  let el=e.target.closest('#fan,#scale,.handle,.calendarHead,.monthClip,.entryHead,.sheetHead,.pickerHead,.trendPlot');
  if(!el||!e.isPrimary||e.button!==0)return;
  if(el.id==='scale'||el.id==='fan'){
    for(const leaf of leaves)leaf.getAnimations().forEach(a=>a.cancel());
    // The previous flick has already passed its threshold. Settle that selection
    // before measuring a new drag, also when the first animation is still active.
    if(deckFrame&&finishDeck&&!(el.id==='fan'&&fanRide)){
      const id=el.id;cancelAnimationFrame(deckFrame);finishDeck();
      el=document.getElementById(id);
      if(!el)return;
    }
  }
  const scale=screenScale();
  drag={el,segment:!!e.target.closest('[data-segment]'),x:e.clientX,y:e.clientY,id:e.pointerId,dx:0,dy:0,base:$('#main').scrollTop,scale,
        velocity:0,stamp:e.timeStamp,span:Math.max(110,el.offsetWidth*.395),progress:0,active:false};
  if(el.matches('.trendPlot'))drag.box=el.getBoundingClientRect();
}
function moveGesture(e){
  if(rowTouch)return slideRecent(e);
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag,prev=d.dx,el=d.el,dt=e.timeStamp-d.stamp;
  d.dx=(e.clientX-d.x)/d.scale;d.dy=(e.clientY-d.y)/d.scale;
  if(dt>0){d.velocity=dt>95?0:.64*d.velocity+.36*(d.dx-prev)/dt;d.stamp=e.timeStamp}
  if(!d.active){
    const vertical=el.matches('.handle,.entryHead,.sheetHead,.pickerHead');
    // Touch targeting can snap the handle to the nearest segment, even
    // a few pixels outside it. Let the initial direction choose one owner.
    if(d.segment){
      if(Math.max(Math.abs(d.dx),Math.abs(d.dy))<6)return;
      if(Math.abs(d.dx)>Math.abs(d.dy)){drag=null;return}
      segmentDrag=null;
    }
    if(el.matches('.trendPlot')&&Math.abs(d.dy)>=6&&Math.abs(d.dy)>Math.abs(d.dx)){drag=null;return}
    if(vertical?Math.abs(d.dy)<5:Math.abs(d.dx)<5||Math.abs(d.dx)<Math.abs(d.dy))return;
    d.active=true;
    if(vertical&&!el.matches('.handle')){
      const panel=el.closest('.sheet,.picker'),veil=panel.previousElementSibling;
      d.panel=panel;d.veil=veil;
      if(panel.dataset.screen==='settings')handoffAppearance(panel);
      if(panel.parentElement===$('#layer'))uncoverWallet();
      const m=new DOMMatrix(getComputedStyle(panel).transform);
      d.startY=m.m42;d.startScale=m.a>0&&m.a<1.5?m.a:1;
      d.startOpacity=+getComputedStyle(veil).opacity;
      panel.getAnimations().forEach(a=>a.cancel());veil.getAnimations().forEach(a=>a.cancel());
      panel.classList.remove('slide','nested','reverse');veil.style.animation='none';
      // Shrinking a form or closing the IME can leave a negative translation.
      // The finger now owns that pose, including the fill below the sheet.
      if(d.startY<0)trackSheetFill(panel,d.startY,null);
    }
    if(el.setPointerCapture&&el.isConnected){try{el.setPointerCapture(d.id)}catch{}}
    if(el.id==='scale'){
      const label=$('.pagers');label.classList.add('isDate');label.textContent=md(railOrigin);
      el.classList.add('moving');
    }
    if(el.id==='fan'&&leaves.length>1){
      if(fanRide){
        d.origin=fanRide.value;d.previous=fanRide.target;
        cancelAnimationFrame(deckFrame);deckFrame=0;finishDeck=null;
      }
      haptic('lift');
    }
  }
  if(!dragFrame)dragFrame=requestAnimationFrame(()=>{dragFrame=0;if(d===drag)applyGesture(d)});
}
// A new keyboard inset changes the resting position, not the user's drag
// distance. Keep this correction out of the dimmer and dismissal threshold.
function anchorHeldPanel(d,top){
  d.insetY=(d.insetY||0)+(top-d.panel.getBoundingClientRect().top)/screenScale();
  const minY=Math.min(0,d.startY)+d.insetY;
  if(minY<0)trackSheetFill(d.panel,minY,null);
  else d.panel.classList.remove('fitting');
  applyGesture(d);
}
function applyGesture(d){
  const {el,dx,dy}=d;
  if(el.matches('.handle')){$('#main').scrollTop=d.base-dy;return}
  if(d.panel){
    const y=Math.max(Math.min(0,d.startY),d.startY+dy);
    const s=Math.abs((d.startScale??1)-1)<.001?1:d.startScale+(1-d.startScale)*clamp(Math.abs(dy)/28,0,1);
    const offset=y+(d.insetY||0);
    d.panel.style.transform=s===1?`translate3d(0,${offset}px,0)`:`translate3d(0,${offset}px,0) scale(${s.toFixed(4)})`;
    if(!d.panel.classList.contains('child'))d.veil.style.opacity=String(d.startOpacity*clamp(1-y/560,.18,1));
  }
  if(el.id==='fan'){
    // Preserve one-to-one pickup. Even a screen-wide throw leaves a small,
    // visible run-out instead of hitting a hard stop under the finger.
    const travel=Math.abs(dx)/d.span;
    d.progress=-Math.sign(dx)*(travel<=.4?travel:.4+.49*(1-Math.exp(-((travel-.4)/.49))));
    if(!reduce()){
      const moved=(d.origin||0)+(leaves.length>1?d.progress:d.progress*.12);
      renderTurn(moved,Math.ceil(Math.abs(moved)));
    }
  }
  if(el.id==='scale'){
    d.progress=clamp(-dx/railPitch,-14,14);
    offsetRail(d.progress,true);
  }
  if(el.matches('.monthClip,.calendarHead')&&!reduce())dragCalendar(d);
  if(el.matches('.trendPlot'))inspectReport(d.x+dx*d.scale,d.box);
}
function stopGesture(e,cancel=false){
  if(rowTouch)return stopRecent(e,cancel);
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag,{el,base}=d;
  if(!cancel&&!d.segment){
    const rawDx=(e.clientX-d.x)/d.scale,rawDy=(e.clientY-d.y)/d.scale;
    if(!d.active&&el.matches('#fan,#scale,.monthClip,.calendarHead,.trendPlot')&&Math.abs(rawDx)>=5&&Math.abs(rawDx)>=Math.abs(rawDy)){
      const dt=Math.max(1,e.timeStamp-d.stamp);
      d.dx=rawDx;d.dy=rawDy;d.velocity=rawDx/dt;d.stamp=e.timeStamp;d.active=true;
      if(el.id==='fan'&&leaves.length>1&&fanRide){
        d.origin=fanRide.value;d.previous=fanRide.target;
        cancelAnimationFrame(deckFrame);deckFrame=0;finishDeck=null;
      }
      applyGesture(d);
    }else if(!d.active&&el.matches('.trendPlot')&&Math.hypot(rawDx,rawDy)<6){
      inspectReport(e.clientX,d.box);
    }else if(d.active&&e.isTrusted){
      const dt=e.timeStamp-d.stamp;
      if(dt>0){d.velocity=dt>95?(rawDx-d.dx)/dt:.64*d.velocity+.36*(rawDx-d.dx)/dt;d.stamp=e.timeStamp}
      d.dx=rawDx;d.dy=rawDy;
      applyGesture(d);
    }
  }
  const {dx,dy}=d;
  if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0;applyGesture(d)}
  drag=null;
  if(!d.active)return;
  blockClick=Date.now()+125;
  if(el.matches('.handle')){
    $('#main').scrollTo({top:base-dy*3>$('.hero').offsetHeight*.32?$('.hero').offsetHeight-20:0,behavior:reduce()?'instant':'smooth'});
  }else if(d.panel){
    const box=d.panel;
    if(!box.isConnected||box.inert)return;
    if(!cancel&&dy>Math.min(95,box.offsetHeight*.19)){
      if(el.matches('.pickerHead'))returnPicker();
      else back();
    }else{
      const pose=box.style.transform,alpha=getComputedStyle(d.veil).opacity;
      box.style.transform='';d.veil.style.opacity='';
      const rebound=animate(box,[{transform:pose},{transform:'none'}],495,spring);
      const minY=Math.min(0,d.startY)+(d.insetY||0);
      if(minY<0){
        if(rebound)trackSheetFill(box,minY,rebound);
        else box.classList.remove('fitting');
      }
      animate(d.veil,[{opacity:alpha},{opacity:1}],410);
    }
  }else if(el.id==='scale'){
    const speed=e.timeStamp-d.stamp<85&&Math.abs(dx)>2.7*railPitch?clamp(-d.velocity*.42,-1.3,1.3):0;
    let target=cancel?0:Math.round(d.progress+(Math.abs(dx)>35?speed:0));
    const start=d.progress;
    tweenDeck(440+92*Math.abs(target-start),k=>offsetRail(start+(target-start)*k,true),()=>{
      if(target)setDate(F.shift(railOrigin,target),true);
      else {offsetRail(0);el.classList.remove('moving');const p=$('.pagers');p.classList.remove('isDate');p.innerHTML=pageMarks()}
    });
  }else if(el.id==='fan'){
    const fast=e.timeStamp-d.stamp<90&&Math.sign(dx)===Math.sign(d.velocity)&&Math.abs(d.velocity)>.20;
    const commit=!cancel&&(Math.abs(dx)>=clamp(d.span*.115,16,20)||(Math.abs(dx)>=11&&fast));
    const from=(d.origin||0)+(leaves.length>1?d.progress:d.progress*.12);
    const target=(d.previous||0)+(commit?(dx<0?1:-1):0);
    shiftDeck(target,from,e.timeStamp-d.stamp<95?d.velocity:0);
  }else if(el.matches('.monthClip,.calendarHead')){
    if(!cancel&&Math.abs(dx)>24&&monthStep(dx<0?1:-1))return;
    releaseCalendar(d);
  }
}
document.addEventListener('pointerdown',beginGesture);
document.addEventListener('pointermove',moveGesture);
document.addEventListener('pointerup',e=>stopGesture(e));
document.addEventListener('pointercancel',e=>stopGesture(e,true));
document.addEventListener('lostpointercapture',e=>{
  if(rowTouch&&e.target===rowTouch.el)cancelRecent();
  if(drag&&e.target===drag.el)cancelDrag();
});
window.addEventListener('blur',()=>{cancelRecent();cancelDrag()});
document.addEventListener('keydown',e=>{
  if(e.isComposing||picker||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.closest?.('.trendPlot')&&(e.key==='Home'||e.key==='End')&&reportDays){
    e.preventDefault();inspectReport(null,null,e.key==='Home'?0:reportDays.a.length-1);
  }
});
function flushWalletLayoutIfDirty(){
  if(typeof walletLayoutDirty==='undefined'||!walletLayoutDirty||sheet||picker||tab!=='wallet')return;
  walletLayoutDirty=false;
  if($('#main .stack'))layoutWallet();
}
// Keep every account as an accessible button and a full-size scroll target.
// Only build the photo, bank artwork, masks and shadow around the viewport.
// A small buffer on either side lets a fling reveal the next strip in time.
const walletPose=(ty,rx,s,rz=0,dx=0,ry=0)=>`translate3d(${dx}px,${ty}px,0) perspective(1100px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg) scale(${s})`;
const walletFullClip='inset(-24px -24px -24px -24px)';
// A resting card paints a little extra under the rounded edge above it.
// Once lifted to the front, expose only its own lip. Invert the projected
// height of rotateX followed by the 1100px perspective in walletPose.
function walletLip(view,slot){
  if(slot.clip===walletFullClip)return walletFullClip;
  // Hit testing covers a CSS pixel. Leave the shared edge with the next
  // card when the lifted card moves to the front on a fractional boundary.
  const angle=slot.rot*Math.PI/180,p=view.pitch-1;
  const height=p/(slot.scale*(Math.cos(angle)+p*Math.sin(angle)/1100));
  return `inset(-20px -24px calc(100% - ${height}px) -24px)`;
}
function walletSlot(view,el){
  const {all,selected,pitch,base,strip}=view,i=el._index;
  const top=el===selected,folded=!!selected&&!top;
  const idx=top?0:i-(selected&&i>selected._index?1:0);
  const y=top?0:base+idx*pitch,rot=folded?-49:top?0:-7;
  const scale=folded?.944+idx/all.length*.037:top?1:.975+i/all.length*.025;
  const clip=!top&&idx<all.length-(selected?2:1)?strip:walletFullClip;
  return {idx,y,rot,scale,top,folded,clip,dest:walletPose(y,rot,scale)};
}
function placeWalletSlot(view,el,slot){
  const {idx,y,top,folded,clip,dest}=slot;
  if(el._wallet?.top!==top)el.setAttribute('aria-expanded',String(top));
  el._wallet=slot;
  el.style.clipPath=clip!==walletFullClip?clip:'';
  el.style.transform=dest;el.dataset.y=String(y);
  el.classList.toggle('open',top);el.classList.toggle('fold',folded);
  el.classList.toggle('covered',clip!==walletFullClip);
  el.classList.toggle('shown',top||!view.selected&&el._index===view.all.length-1);
  el.style.zIndex=String(top?view.all.length+5:idx+1);
}
function nearbyWalletFaces(view,y){
  const {all,offset,pitch,height,room,base,selected}=view;
  view.scroll=y;
  const start=Math.max(0,Math.floor((y-offset-height-112-base)/pitch));
  const end=Math.min(all.length-(selected?1:0),Math.ceil((y-offset+room+160-base)/pitch));
  if(start===view.start&&end===view.end)return;
  view.start=start;view.end=end;
  const nearby=new Set();
  for(let i=start;i<end;i++)nearby.add(all[i+(selected&&i>=selected._index?1:0)]);
  if(selected)nearby.add(selected);
  if(view.returning){
    // Only a scroll into the destination can end a local exit early.
    // A new selection may put its slot in the offscreen preload buffer.
    if(y>0&&nearby.has(view.returning)&&walletSlot(view,view.returning).y+offset-y<room)
      view.returning._wallet?.flight?.finish();
    nearby.add(view.returning);
  }
  return nearby;
}
function mountWalletFaces(view,nearby){
  const {live,stack,selected}=view;
  // If every empty slot is below the lift, their ranks are identical for
  // any choice on this screen. Keep their single shared CSS input stable.
  const lifted=selected&&(view.start>0||selected._index>view.end)?selected._index:0;
  if(stack._liftedSlot!==lifted){
    stack.style.setProperty('--lifted-slot',lifted);
    stack._liftedSlot=lifted;
  }
  for(const card of live){
    if(nearby.has(card))continue;
    card._wallet?.flight?.cancel();
    card._wallet?.ink?.cancel();
    if(card._wallet?.top)card.setAttribute('aria-expanded','false');
    card._wallet=null;
    card.classList.remove('open','fold','shown','covered');
    card.classList.add('parked');
    card.style.transform=card.style.zIndex=card.style.clipPath='';
    card.replaceChildren();
  }
  for(const card of nearby){
    if(live.has(card))continue;
    card.innerHTML=walletFace(card._account,card._index,view.out);
    card.classList.remove('parked');
  }
  view.live=nearby;
}
function showWalletFaces(y){
  const view=$('#main .stack.many')?._faces;
  if(!view)return;
  const nearby=nearbyWalletFaces(view,y);
  if(!nearby)return;
  mountWalletFaces(view,nearby);
  for(const card of nearby)if(!card._wallet)placeWalletSlot(view,card,walletSlot(view,card));
}
// A fully opaque form can hide an entire 3-D stack. Release its backing
// layers only once the form has settled, and restore them before any drag.
let walletShield=null;
function uncoverWallet(){
  if(!walletShield)return;
  walletShield.stack.style.visibility='';
  walletShield=null;
}
function checkWalletCover(panel){
  if(tab!=='wallet')return;
  const stack=$('#main .stack');
  if(!stack||!stack.children.length)return;
  const state={stack};
  walletShield=state;
  const settled=()=>{
    if(walletShield!==state||panel.parentElement!==$('#layer')||!stack.isConnected)return;
    const sheetBox=panel.getBoundingClientRect(),cards=stack.getBoundingClientRect();
    const scale=screenScale();
    if(sheetBox.top+34*scale<=cards.top&&sheetBox.left<=cards.left&&sheetBox.right>=cards.right&&
       sheetBox.bottom>=$('#main').getBoundingClientRect().bottom-1)stack.style.visibility='hidden';
  };
  const rise=panel.getAnimations().find(a=>a.effect.getKeyframes().some(f=>f.transform));
  if(rise)rise.finished.then(settled,()=>{if(walletShield===state)uncoverWallet()});
  else settled();
}
function layoutWallet(moving=false,origin=null){
  const stack=$('.stack');if(!stack)return;
  if(typeof walletLayoutDirty!=='undefined')walletLayoutDirty=false;
  const previous=stack._faces,all=previous?.all||Array.from(stack.children);
  if(!all.length){stack.style.height="";return}
  const byId=previous?.byId||new Map(all.map((el,i)=>{el._index=i;return [el.dataset.a,el]}));
  const selected=byId.get('expand:'+walletId);
  const main=$('#main'),motion=moving&&!reduce();
  const limit=main.clientHeight,scroll=main.scrollTop;
  const many=stack.classList.contains('many');
  const hasFx=cachedWalletStats().fx;
  let width=0,max=0,w;
  if(hasFx){
    const app=$('#app'),viewport=app.clientHeight,navH=$('#navigation').offsetHeight;
    const actions=viewport<=680?52:viewport<=750?57:viewport<=850?63:81;
    const pocketRoom=$('#walletLead .purseRail')?0:36;
    let top=stack.offsetTop;
    for(let parent=stack.offsetParent;parent&&parent!==app;parent=parent.offsetParent)top+=parent.offsetTop;
    const space=viewport-navH-top-pocketRoom-actions-7;
    const under=Math.max(0,Math.min(5,all.length)-2);
    const heightAt=val=>all.length===1?val*.63:val*.63*1.539+12+under*clamp(val*.121,40,48);
    // A resize/inset change remeasures the natural width. Tapping a card
    // must not stretch a fitted stack to 100% just to measure it again.
    if(!moving||!stack._naturalWidth){
      if(stack.style.width)stack.style.width='';
      stack._naturalWidth=stack.clientWidth;
    }
    max=stack._naturalWidth;
    width=max;
    if(heightAt(max)>space){
      const c=.63*1.539,minW=Math.floor(max*.81);
      let est;
      if(all.length===1)est=Math.floor(space/.63);
      else if(space>=heightAt(48/.121))est=Math.floor((space-12-under*48)/c);
      else if(space>=heightAt(40/.121))est=Math.floor((space-12)/(c+under*.121));
      else est=Math.floor((space-12-under*40)/c);
      width=clamp(est,minW,max);
      while(width>max*.81&&heightAt(width)>space)width--;
    }
    w=width;
  }else{
    if(stack.style.width)stack.style.width='';
    w=stack.clientWidth;
  }
  const h=w*.63,openPitch=clamp(w*.168,54,66),foldPitch=clamp(w*.121,40,48);
  // One coordinate space for both the card and its header. Native smooth
  // scrolling and a second independent card flight used to fight each other.
  const rect=main.getBoundingClientRect(),zoom=rect.width/main.offsetWidth||1;
  const bounds=stack.getBoundingClientRect(),details=$('#walletDetails');
  const delta=motion&&origin?(origin.top-bounds.top)/zoom:0;
  const nextWidth=hasFx&&width<max?width+'px':'';
  const fit=motion&&origin&&nextWidth!==stack.style.width?origin.width/(w*zoom):1;
  const inset=(bounds.top-rect.top)/zoom+scroll;
  const next=selected?(all.length>1?h+12+(all.length-2)*foldPitch+h*.539:h):(all.length-1)*openPitch+h*.955;
  const detailShift=motion&&origin&&Math.min(bounds.height/zoom,next)<limit
    ?(origin.details-details.getBoundingClientRect().top+bounds.height)/zoom-next:0;
  const edge=many?limit-inset+70:limit;
  const updates=[],pose=walletPose,full=walletFullClip;
  // Only the exposed lip and a little overlap under the next rounded edge
  // need painting. Keep the full backing on the last card and on the lift.
  const peek=Math.max(foldPitch/.57+25,openPitch/.96+22);
  const strip=`inset(-20px -24px calc(100% - ${peek}px) -24px)`;
  const view={stack,all,byId,selected,strip,offset:inset,room:limit,height:h,
    pitch:selected?foldPitch:openPitch,base:selected?h+12:0,
    live:previous?.live||new Set(),out:cachedMonthStats(month).acctOut};
  // The source can be several screens above its final slot. Keep that
  // surface until its local exit finishes, even after resetting scroll.
  const former=previous?.selected;
  const underReturn=former&&former!==selected
    ?all[former._index-(selected?._index===former._index-1?2:1)]:null;
  if(motion&&former&&former!==selected&&delta>=-h&&delta<edge&&walletSlot(view,former).y>=edge){
    view.returning=former;
  }else if(motion&&previous?.returning&&previous.returning!==selected&&
           walletSlot(view,previous.returning).y>=edge){
    view.returning=previous.returning;
  }
  const pickup=former?._wallet?.flight;
  // When switching cards, the former top card crosses the pickup path.
  // Keep the current ordering until their projected edges have separated.
  const returnDeck=motion&&former&&!selected&&!view.returning&&former._index+1<all.length&&
    (!pickup||pickup.playState==='finished'||pickup.currentTime>=(former._wallet.behind?240:320));
  const nearby=many?nearbyWalletFaces(view,scroll):all;
  for(const el of nearby){
    // A second tap need not restart a visible exit. Keep its timeline and
    // resolve the new offscreen slot when it lands. Rebase only if resized.
    if(el===view.returning&&el===previous?.returning&&!delta&&fit===1)continue;
    const slot=walletSlot(view,el),{y,rot,scale,idx,top,clip}=slot;
    const state=el._wallet||(previous&&walletSlot(previous,el)),was=!!state?.top;
    if(el._wallet&&state.clip===clip&&state.y===y&&state.scale===scale&&state.rot===rot&&state.idx===idx&&state.top===top&&!delta&&fit===1)continue;
    const oldY=state?.y||0;
    const inRange=el===view.returning||y<edge||oldY<edge&&oldY+delta>=-h&&oldY+delta<edge;
    const fly=motion&&state&&inRange&&(view.returning===el||y<limit+h||Math.abs(y-oldY)<limit);
    const running=el._wallet?el.getAnimations():[];
    let prev=oldY,from=state?.dest;
    if(fly&&(running.length||delta||fit!==1)){
      // Translate the whole perspective matrix. Changing m42 alone stretched
      // the bottom edge of a card picked far down a long, scrolled stack.
      const current=new DOMMatrix(getComputedStyle(el).transform);
      const matrix=delta||fit!==1?new DOMMatrix().translate(0,delta).multiply(current).scale(fit):current;
      prev=matrix.m42;
      from=matrix.toString();
      // A deep scroll puts the original top cards several screens away.
      // Bring them in locally instead of sweeping across the whole ledger.
      if(!top&&(prev<-h||prev>limit+h)){
        prev=y+12;from=pose(prev,rot,scale);
      }
    }
    let fromClip=fly&&top?walletLip(previous,state):state?.clip||full;
    if(fly&&running.length&&(top||was)){
      const clipping=getComputedStyle(el).clipPath;
      fromClip=clipping==='none'?full:clipping;
      // An FX header can resize the card while its lip is moving. Percentage
      // insets track the new face, but fixed distances need the inverse fit.
      if(fit!==1&&fromClip!==full)fromClip=fromClip.replace(/[\d.]+px/g,v=>parseFloat(v)/fit+'px');
    }
    // An interrupted return can still be moving after its label faded out.
    // Sample in the read phase, before changing the stack or cancelling ink.
    const inkFrom=fly&&running.length&&state.ink&&(top||was)
      ?+getComputedStyle(state.ink.effect.target).opacity:null;
    updates.push({el,slot,was,running,fly,from,prev,fromClip,inkFrom});
  }
  stack._faces=view;
  if(stack.style.width!==nextWidth)stack.style.width=nextWidth;
  if(many){
    if(!previous){
      const accounts=new Map(db.accounts.map(a=>['expand:'+a.id,a]));
      stack.style.setProperty('--cards',all.length);
      for(const el of all){
        el._account=accounts.get(el.dataset.a);
        el.style.setProperty('--slot',el._index);
        el.setAttribute('aria-expanded','false');
      }
    }
    if(previous?.height!==h){
      stack.style.setProperty('--spread',openPitch+'px');
      stack.style.setProperty('--fold',foldPitch+'px');
      stack.style.setProperty('--under',(h+12)+'px');
    }
    mountWalletFaces(view,nearby);
  }
  for(const {el,slot,was,running,fly,from,prev,fromClip,inkFrom} of updates){
    const {idx,top,y,rot,scale,clip,dest}=slot;
    const first=el._index===0&&all.length>1;
    // A direct switch rises in front. Reverse it there if interrupted.
    const relift=top&&running.length&&el._wallet?.tucking;
    const tuck=was&&!selected&&(returnDeck||el._wallet?.behind||first&&!running.length);
    const tail=returnDeck&&el._index>former._index;
    const oldScale=tail&&(el._wallet||walletSlot(previous,el)).scale;
    el._wallet?.ink?.cancel();
    for(const a of running)a.cancel();
    placeWalletSlot(view,el,slot);
    if(fly){
      const side=el._index%2===0?1:-1;
      if(top){
        // The first card can stay behind the deck as it opens. Its actual
        // rounded face is revealed by the moving cards, with no animated cut.
        const reveal=!former&&(first||relift);
        if(inkFrom!==null&&inkFrom<1){
          const body=el.querySelector('.cardBody,.inkFooter');
          slot.ink=animate(body,[{opacity:inkFrom},{opacity:1}],168,'ease-out');
        }
        const frames=[
          {transform:from,offset:0},
          {transform:pose(prev*.74-19,-12,.99,side*3.3,side*13,side*-6),offset:.28},
          {transform:pose(-8,3,1.01,-side*.75,-side*2,0),offset:.78},
          {transform:dest}
        ];
        if(reveal){slot.behind=true;el.style.zIndex=first?'0':String(el._index+1)}
        else if(fromClip!==full){frames[0].clipPath=fromClip;frames[1].clipPath=full}
        slot.flight=animate(el,frames,610,'cubic-bezier(.32,.08,.17,1)');
        if(reveal)slot.flight.onfinish=()=>{
          if(el._wallet===slot)el.style.zIndex=String(all.length+5);
        };
      }else if(tail){
        const end=520+Math.min(85,idx*16);
        const curve='cubic-bezier(.25,.5,.26,1)';
        const follow=(bottom)=>pose(bottom+(idx-1)*foldPitch,-49,oldScale);
        const at=former._index;
        const landing=Math.min(h+12,h*.91+14+delta*.125+at*(openPitch*.86-foldPitch));
        const frames=[{transform:from,easing:at?'ease-out':'cubic-bezier(.5,.2,.72,.63)'}];
        if(!at)frames.push({transform:follow(h*.8+28+delta*.48),offset:76/end,easing:'cubic-bezier(.1,.5,.45,1)'});
        frames.push({transform:follow(landing),offset:200/end,easing:curve},{transform:dest});
        slot.flight=animate(el,frames,end,'linear');
      }else{
        if(tuck)slot.tucking=true;
        // Fade only the descending face's numbers. The next edge will cross
        // this region, but must never cut through a readable amount.
        if(was&&!selected&&clip!==full&&el!==view.returning){
          const body=el.querySelector('.cardBody,.inkFooter');
          if(body)slot.ink=animate(body,[{opacity:inkFrom??1},{opacity:0}],148,'ease-out');
        }
        const exit=el===view.returning,target=exit?Math.min(y,edge+36):y;
        // A tap during pickup can reverse the card while it still overlaps
        // its neighbor. Return it in front until its exact lip is back in place.
        const reverse=was&&running.length&&!selected&&!exit&&!tuck&&clip!==full;
        const landing=reverse?walletLip(view,slot):clip;
        const trim=was&&!exit&&!tuck&&(fromClip!==full||clip!==full);
        if(reverse){
          el.style.zIndex=String(all.length+5);
          el.style.clipPath=landing;
        }
        slot.flight=animate(el,[
          {transform:from,offset:0,...(trim?{clipPath:fromClip}:{})},
          {transform:pose(prev*.48+target*.52+(was?20:7),was?-26:rot*.85,scale*.974,was?-side*2:0),offset:.42},
          {transform:exit?pose(target,rot,scale):dest,...(trim?{clipPath:landing}:{})}
        ],520,'cubic-bezier(.25,.62,.17,1)',exit?0:Math.min(85,idx*16));
        // The one card directly behind the vacated slot is briefly visible
        // across two rows. Trim it again only after the return has landed.
        if((el===underReturn||exit||reverse||tuck)&&clip!==full){
          if(was&&!selected)el.classList.remove('covered');
          if(!reverse)el.style.clipPath='';
          slot.flight.onfinish=()=>{
            if(el._wallet!==slot)return;
            el.style.clipPath=clip;
            if(was&&!selected)el.classList.add('covered');
            if(reverse)el.style.zIndex=String(idx+1);
          };
        }
        if(exit){
          const release=()=>{
            const current=stack._faces;
            if(current.returning!==el||el._wallet!==slot||!stack.isConnected)return;
            current.returning=null;current.start=-1;
            if(many)showWalletFaces(current.scroll);
            if(current!==view&&el._wallet===slot)placeWalletSlot(current,el,walletSlot(current,el));
          };
          slot.flight.finished.then(release,release);
        }
      }
    }
  }
  stack.style.height=next+'px';stack.classList.toggle('selected',!!selected);
  // At its middle keyframe the last card straightens and dips below its
  // final edge. Give the incoming bill heading room for that same motion.
  const folding=motion&&former&&!selected&&all.length>1&&inset+next<limit;
  const tailTravel=folding?h+12+(all.length-2)*foldPitch-(all.length-1)*openPitch:0;
  const shift=folding?Math.max(detailShift,0,tailTravel*.48+7):detailShift;
  if(folding||Math.abs(shift)>1){
    const delay=folding?130:65;
    animate(details,[{transform:'translateY('+shift+'px)',opacity:origin.alpha},{transform:'none',opacity:1}],565-delay,ease,delay);
  }
}
function switchWallet(id){
  if(!bank(id))return;
  const changed=walletId!==id;walletId=changed?id:'';
  const main=$('#main'),lead=$('#walletLead'),details=$('#walletDetails'),stack=$('.stack');
  const flights=details.getAnimations(),{top,width}=stack.getBoundingClientRect();
  const origin={top,width,details:details.getBoundingClientRect().top,
    alpha:flights.length?+getComputedStyle(details).opacity:.22};
  if(main.scrollTop>0)main.scrollTo({top:0,behavior:'instant'});
  for(const a of flights)a.cancel();
  lead.innerHTML=walletLead();details.innerHTML=walletDetails();
  layoutWallet(true,origin);
  animate(lead.querySelector('.digits'),[{transform:'translateY(4px)'},{transform:'none'}],385,settle);
  haptic(changed?'lift':'drop');
}
function entryTint(){
  const head=$('#layer .entryHead');
  if(!head||reduce())return '';
  const tint=getComputedStyle(head).backgroundColor;
  head._tint?.cancel();
  return tint;
}
function blendEntryTint(from){
  const head=$('#layer .entryHead');
  if(!head||!from||reduce())return;
  // Finish at the live CSS colour, including the current theme.
  head._tint=animate(head,[{backgroundColor:from},{}],420);
}
function updateEntry(kind,value){
  const prev=draft.type,order=['out','in','move'];
  const slide=kind==='type',swap=kind==='swap';
  if(slide?value===prev:!swap&&draft.cat===value)return;
  const tint=swap?'':entryTint();
  if(slide){
    if(value==='move'&&db.accounts.length<2){drawSheet();return notify('转账需要两个账户，请先在钱包添加另一个账户')}
    if(value==='move'&&isFx(draft))clearCurrency();
    else if(isFx(draft)&&draft.quote){delete draft.amount;delete draft.quote}
    draft.type=value;draft.cat=value==='move'?'转账':F.cats[value][0];
    if(draft.type==='move'&&(!bank(draft.to)||draft.from===draft.to))draft.to=(db.accounts.find(a=>a.id!==draft.from)||db.accounts[0]).id;
  }else if(swap)[draft.from,draft.to]=[draft.to,draft.from];
  else{
    draft.cat=value;
    if(patchEntryCategory(value,tint)){
      haptic('select');return;
    }
  }
  drawSheet();
  if(slide){
    const delta=order.indexOf(value)-order.indexOf(prev);
    animate($('#layer .categories,#layer .transfers'),[{transform:'translateX('+Math.sign(delta)*18+'px)',opacity:.58},{transform:'none',opacity:1}],485,settle);
  }
  if(swap){
    const ends=$$('#layer .transferEnd'),diff=ends[1].offsetLeft-ends[0].offsetLeft;
    ends.forEach((el,i)=>animate(el.querySelector('.brand'),[
      {transform:'translateX('+(i?-diff:diff)+'px)'},
      {transform:'translate('+(i?-diff:diff)/2+'px,'+(i?23:-23)+'px) scale(.9)'},
      {transform:'none'}
    ],505,'cubic-bezier(.31,.44,.21,1.04)'));
    animate($('.transfers .iconbtn'),[{transform:'rotate(-180deg)'},{transform:'none'}],485,spring);
  }else{
    animate($('#layer .entryKind'),[{opacity:.68,transform:'translateY(4px)'},{opacity:1,transform:'none'}],415,settle);
    blendEntryTint(tint);
    if(!slide)animate($('.categories .selected .category'),[{transform:'scale(.8)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],385,ease);
  }
  haptic('select');
}
