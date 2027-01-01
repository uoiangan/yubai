// Keep one optical surface mounted across page changes. Coordinates are always
// measured in unscaled tab widths, even if we catch a spring mid-flight.
let dockGesture=null,dockAt=-1;
const lensTransform=(x,y=0,w=1,h=1,slant=0)=>
  `translate3d(${x*100}%,${y}px,0) skewX(${slant}deg) scale(${w},${h})`;
function lensPose(lens){
  const style=getComputedStyle(lens),m=new DOMMatrix(style.transform);
  return {x:m.e/parseFloat(style.width),y:m.f,w:m.a,h:m.d,slant:Math.atan2(m.c,m.d)*180/Math.PI};
}
// One clock for the optical center and the elastic leading/trailing edges.
// The middle of the journey has a constant speed, independent of tab count.
// Only the last few pixels overshoot. Identical transform lists allow the
// compositor to run the entire sequence without any intermediate JS work.
function glassJourney(p,index,unit=lensTransform,flex=1){
  const delta=index-p.x,travel=Math.abs(delta),pull=Math.min(1,travel*.95),dir=Math.sign(delta);
  const extra=dir*Math.min(.068,travel*.039)*flex;
  const mix=(a,b,v)=>a+(b-a)*v;
  const blend=v=>.5-.5*Math.cos(Math.PI*v);
  // Width, height, elevation and shear share a smooth tangent at each turn.
  const shape=[
    [0,p.w,p.h,p.y,p.slant],
    [.31,Math.max(1+(.045+pull*.235)*flex,1+(p.w-1)*.67),1+(.077-.135*pull)*flex,-1.65*flex,-dir*2.8*pull*flex],
    [.63,1-.035*flex,1+.042*flex,.52*flex,dir*1.1*pull*flex],
    [.79,1+.022*flex,1-.014*flex,-.24*flex,0],
    [.91,1-.005*flex,1+.005*flex,.06*flex,0],
    [1,1,1,0,0]
  ];
  let k=1;
  return Array.from({length:61},(_,i)=>{
    const t=i/60,u=Math.min(1,t/.66),r=.285;
    const linear=u<r?u*u/(2*r):u>1-r?1-r-(1-u)*(1-u)/(2*r):u-r/2;
    const x=t<=.66?p.x+(delta+extra)*linear/(1-r):
      t<=.835?index+mix(extra,-.21*extra,blend((t-.66)/.175)):
        index+mix(-.21*extra,0,blend((t-.835)/.165));
    while(shape[k][0]<t)k++;
    const a=shape[k-1],b=shape[k],q=blend((t-a[0])/(b[0]-a[0]));
    return {offset:t,transform:unit(x,mix(a[3],b[3],q),mix(a[1],b[1],q),mix(a[2],b[2],q),mix(a[4],b[4],q))};
  });
}
// The shortcut is a separate optical surface. Transfer a soft highlight
// across it in tab coordinates, never a distorted copy of its rim.
const dockGlint=x=>'translate3d('+((x-2)*100)+'%,0,0)';
function dockPose(lens,x,y,w,h,slant){
  lens.style.transform=lensTransform(x,y,w,h,slant);
  lens._glint.style.transform=dockGlint(clamp(x,1,3));
}
function pinDock(lens,p){
  for(const a of lens.getAnimations())if(a.id==='dockTrip')a.cancel();
  lens._glintTrip?.cancel();
  lens._glintTrip=null;
  dockPose(lens,p.x,p.y,p.w,p.h,p.slant);
}
function moveLens(index,released=false){
  const lens=$('.navLens');
  if(!lens||index<0)return;
  const p=lensPose(lens),travel=Math.abs(index-p.x);
  // Leave color and optical transitions alone when catching a moving lens.
  pinDock(lens,{x:index});
  if(dockAt!==-1&&(index!==dockAt||released)&&!reduce()){
    const ms=500+Math.min(4,travel)*36;
    // The reflection is clipped to the middle button. Skip its keyframes
    // entirely for trips that stay on the same side of that button.
    const crosses=Math.min(index,p.x)<3&&Math.max(index,p.x)>1,light=[];
    const trip=glassJourney(p,index,(x,y,w,h,slant)=>{
      if(crosses)light.push({transform:dockGlint(x)});
      return lensTransform(x,y,w,h,slant);
    });
    animate(lens,trip,ms,'linear').id='dockTrip';
    if(crosses)lens._glintTrip=animate(lens._glint,light,ms,'linear');
  }
  dockAt=index;
}
function renderNavigation(){
  const index=pathsTabs.indexOf(tab);
  let nav=$('#navigation nav');
  if(!nav){
    $('#navigation').innerHTML=`<nav aria-label="主要功能"><i class="navShade" aria-hidden="true"></i><i class="navCore" aria-hidden="true"></i><i class="navLens" aria-hidden="true"></i>${pathsTabs.map((n,i)=>n==='add'?btn('assistant',I('ai',26,2.1),'add','一句话记账'):btn('tab:'+n,dockIcon(n)+'<span>'+tabs[i]+'</span>','')).join('')}</nav>`;
    nav=$('#navigation nav');
    const glint=document.createElement('i');
    nav.querySelector('.navCore').append(glint);
    nav.querySelector('.navLens')._glint=glint;
    attachOptics(nav);
    nav.addEventListener('pointerdown',dockDown);
    nav.addEventListener('pointermove',dockMove);
    nav.addEventListener('pointerup',e=>dockUp(e,false));
    nav.addEventListener('pointercancel',e=>dockUp(e,true));
    nav.addEventListener('lostpointercapture',e=>{if(e.target===nav)dockUp(e,true)});
  }
  if(index===dockAt)return;
  moveLens(index);
  nav.querySelectorAll('button').forEach((b,i)=>{
    b.classList.toggle('active',i===index);
    if(i===index)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
}
// A WebView can coalesce an entire short swipe into pointerup. Resolve from
// raw release coordinates, never from the delayed optical surface or last move.
function horizontalRelease(d,e){
  const x=e.clientX-d.x,y=e.clientY-d.y;
  return Math.abs(x)>=6&&Math.abs(x)>=Math.abs(y);
}
function releaseIndex(d,e,first,step,count,selected){
  const dx=e.clientX-d.x,dy=e.clientY-d.y,dt=Math.max(1,e.timeStamp-d.down);
  const fast=horizontalRelease(d,e)&&Math.abs(dx)>=Math.min(18,step*.28)&&
    dt<=260&&Math.abs(dx)/dt>=.15&&Math.abs(dx)>=Math.abs(dy)*1.3;
  const pad=fast?Math.max(18,step*.8):12;
  if(e.clientX<d.rect.left-pad||e.clientX>d.rect.right+pad||
    e.clientY<d.rect.top-15||e.clientY>d.rect.bottom+15)return -1;
  const start=clamp(Math.round((d.x-first)/step),0,count-1);
  let end=clamp(Math.round((e.clientX-first)/step),0,count-1);
  if(fast&&end===start&&start===selected&&(!d.farthest||d.farthest<=Math.abs(dx)+step*.23))
    end=clamp(start+Math.sign(dx),0,count-1);
  return end;
}
// A pre-painted reflection is clipped by the rail. Convert the contact to
// rail coordinates from the pointer-down box, without measuring during drag.
function beginBeam(d,rail,e){
  let clip=rail.querySelector(':scope>.glassBeam');
  if(!clip){
    clip=document.createElement('span');clip.className='glassBeam';
    clip.setAttribute('aria-hidden','true');clip.append(document.createElement('span'));
    if(rail===d.rail)rail.insertBefore(clip,rail.querySelector('button'));
    else rail.append(clip);
  }
  d.beam=clip.firstElementChild;
  placeBeam(d,e);
}
function placeBeam(d,e){
  const r=d.rect,x=clamp((e.clientX-r.left)/r.width,0,1),y=clamp((e.clientY-r.top)/r.height,0,1);
  if(d.beamX===x&&d.beamY===y)return;
  d.beamX=x;d.beamY=y;
  d.beam.style.transform='translate3d('+((x-.5)*100)+'cqw,'+((y-.5)*100)+'cqh,0)';
}
function dockDown(e){
  if(!e.isPrimary||e.button!==0||sheet||picker||dockGesture)return;
  const nav=e.currentTarget,rect=nav.getBoundingClientRect(),lens=$('.navLens');
  const buttons=Array.from(nav.querySelectorAll('button')),button=e.target.closest('button');
  const part=parseFloat(getComputedStyle(lens).width)*screenScale();
  const start=rect.left+rect.width/2-2.5*part,initial=lensPose(lens);
  const index=buttons.indexOf(button),shortcut=index===2;
  const lift=index===dockAt&&!shortcut;
  const d=dockGesture={down:e.timeStamp,id:e.pointerId,x:e.clientX,y:e.clientY,nav,lens,rect,part,start,over:dockAt,lift,
    touch:e.pointerType==='touch',button,buttons,initial,shortcut,
    at:performance.now(),target:initial.x,tail:initial.x,vertical:0,clock:performance.now()};
  // Touching a distant tab gives contact feedback there. Travel only
  // starts once the gesture resolves to a tap or a drag, never both.
  if(lift){
    pinDock(lens,initial);
    if(!reduce())paintDock(d,d.at);
  }
  beginBeam(d,nav,e);
  nav.classList.add('tracking');
  nav.classList.toggle('assistantPress',shortcut);
}
function queueDock(d){
  if(!d.raf)d.raf=requestAnimationFrame(now=>{d.raf=0;paintDock(d,now)});
}
// Android sends touch positions in batches. When a batch spans several
// refreshes, sample the short path between measured positions instead of
// spending the next step all at once. The delay is zero on a continuous
// stream, otherwise at most 34 ms and never more than 0.21 of a tab.
function followDock(d,now,dt){
  if(!d.dragging)return d.target;
  const path=d.samples;
  const last=path[path.length-1];
  if(!last||last.x!==d.target){
    const gap=last?now-last.t:0;
    const turn=last&&(d.target-last.x)*d.direction<0;
    if(gap>68||turn){
      // A pause or a reversal cancels the previous path immediately.
      path.length=0;
      d.delay=0;
    }else if(gap>dt+.5){
      d.delay=Math.max(d.delay,Math.min(34,gap-dt));
    }
    if(last)d.direction=Math.sign(d.target-last.x);
    if(path.length&&gap===0)last.x=d.target;
    else path.push({x:d.target,t:now});
  }
  const time=now-d.delay;
  while(path.length>1&&path[1].t<=time)path.shift();
  const a=path[0],b=path[1];
  if(!b)return a.x;
  const fraction=clamp((time-a.t)/(b.t-a.t),0,1);
  const pos=a.x+(b.x-a.x)*fraction;
  return d.target-clamp(d.target-pos,-.21,.21);
}
function paintDock(d,now){
  if(d!==dockGesture||(!d.dragging&&!d.lift))return;
  if(d.raf)cancelAnimationFrame(d.raf);
  d.raf=0;
  if(reduce()){dockPose(d.lens,d.target);return}
  now=Math.max(d.clock,now);
  const t=clamp((now-d.at)/220,0,1),press=1-Math.pow(1-t,3);
  // The leading edge follows the finger. The trailing edge is a damped
  // follower. Integrate in elapsed time so 60 / 90 / 120 Hz feel alike.
  const dt=clamp(now-d.clock,0,80);
  d.clock=now;
  d.head=followDock(d,now,dt);
  // Keep the long elastic trail in motion. After the finger stops, settle
  // before the next tap or release instead of creeping across a held frame.
  const stillFor=now-(d.samples?.at(-1)?.t??now);
  const decay=84-48*clamp((stillFor-55)/75,0,1);
  d.tail+=(d.head-d.tail)*(1-Math.exp(-dt/decay));
  const lag=clamp(d.head-d.tail,-1,1),stretch=Math.sqrt(Math.abs(lag));
  // Pick a moving bead up at its rendered position. The finger's small
  // displacement applies immediately, while any previous travel eases out.
  const remaining=d.catchOffset?Math.pow(1-clamp((now-d.catchTime)/d.catchDuration,0,1),3):0;
  const x0=d.dragging?d.head+(d.catchOffset||0)*remaining-lag*.17:
    d.initial.x+(d.target-d.initial.x)*press;
  const reach=Math.min(1,Math.abs(d.catchOffset||0)*.72)*remaining*(1-remaining)*4;
  const w=d.initial.w+(1.145-d.initial.w)*press+.36*stretch+.18*reach;
  const h=d.initial.h+(1.238-d.initial.h)*press-.144*stretch-.07*reach;
  // Protect the specular rim at every screen size. Allow an elastic pull at
  // the ends while keeping the full capsule and contact shadow in view.
  const overscan=Math.max(.01,(d.start-5)/d.part-(w-1)/2);
  const x=clamp(x0,-overscan,4+overscan);
  const y=(1-press)*d.initial.y+press*(-1.55+d.vertical*3.4);
  const slant=(1-press)*d.initial.slant-4.4*lag;
  dockPose(d.lens,x,y,w,h,slant);
  if(t<1||remaining>0||Math.abs(lag)>.0003||d.head!==d.target)queueDock(d);
}
function dockMove(e){
  const d=dockGesture;if(!d||d.id!==e.pointerId)return;
  const {nav,rect,lens,part,start}=d;
  if(e.type==='pointermove')placeBeam(d,e);
  d.farthest=Math.max(d.farthest||0,Math.abs(e.clientX-d.x));
  const where=clamp((e.clientX-start)/part-.5,-.16,4.16);
  if(!d.dragging){
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
    const origin=clamp((d.x-start)/part-.5,-.16,4.16);
    const caught=lensPose(lens),now=performance.now();
    d.dragging=true;
    d.catchTime=now;
    d.catchOffset=caught.x-where+clamp(where-origin,-.17,.17);
    d.catchDuration=108+Math.min(1,Math.abs(d.catchOffset)/3)*85;
    if(!d.lift){d.initial=caught;d.at=d.clock=now}
    if(e.type!=='pointerup'){try{nav.setPointerCapture(e.pointerId)}catch{}}nav.classList.add('scrub');
    nav.classList.remove('assistantPress');
    pinDock(lens,caught);
    d.samples=[];d.delay=0;d.direction=0;
    d.tail=where+clamp(origin-where,-.17,.17);
  }
  const near=Math.round(where);
  d.out=e.clientY<rect.top-rect.height*.58||e.clientY>rect.bottom+rect.height*.42||e.clientX<rect.left-10||e.clientX>rect.right+10;
  const target=d.out||near===2?-1:near;
  // A crossing has no discrete event. Do not call the native bridge,
  // repaint a shadow or dim the lens while passing the center shortcut.
  d.over=target;
  nav.classList.toggle('away',d.out);
  d.target=where;d.vertical=clamp((e.clientY-rect.top)/rect.height*2-1,-1,1);
  queueDock(d);
}
function dockUp(e,cancel){
  const d=dockGesture;if(!d||d.id!==e.pointerId)return;
  if(!cancel&&(d.dragging||horizontalRelease(d,e))){
    dockMove(e);
    const target=releaseIndex(d,e,d.start+d.part*.5,d.part,5,dockAt);
    d.over=target===2?-1:target;
  }
  if(d.raf)cancelAnimationFrame(d.raf);
  const hitTap=!d.dragging&&d.touch&&!cancel&&d.button&&!sheet&&!picker&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7&&d.button.contains(document.elementFromPoint(e.clientX,e.clientY));
  dockGesture=null;
  d.nav.classList.remove('tracking','scrub','away','assistantPress');
  if(!d.dragging){
    if(d.lift)moveLens(dockAt,true);
    // A real touch ending on its own button is still a tap after a fling.
    if(hitTap){
      blockClick=Date.now()+320;
      act(d.button.dataset.a);
    }
    return;
  }
  blockClick=Date.now()+280;
  if(!cancel&&!sheet&&!picker&&d.over!==-1&&d.over!==dockAt)act('tab:'+pathsTabs[d.over]);
  else moveLens(dockAt,true);
}
// Keep each switch's actual rendered pose, including a halfway reversal.
// Several independent groups can coexist on the bank design screen.
function captureSegments(root){
  const poses=new Map();
  for(const rail of root.querySelectorAll('[data-segment]')){
    poses.set(rail.dataset.segment,lensPose(rail.querySelector('i')));
  }
  return poses;
}
function settleSegment(rail,p){
  const lens=rail.querySelector('i'),index=+rail.style.getPropertyValue('--which');
  for(const a of lens.getAnimations())if(a.id==='segmentTrip')a.cancel();
  lens.style.removeProperty('transform');
  if(!p||index<0||reduce())return;
  const distance=Math.abs(index-p.x);
  if(distance<.001&&Math.abs(p.w-1)+Math.abs(p.h-1)<.001)return;
  const ms=435+Math.min(3,distance)*40;
  animate(lens,glassJourney(p,index,lensTransform,.62),ms,'linear').id='segmentTrip';
}
function restoreSegments(root,poses){
  if(!poses?.size)return;
  for(const rail of root.querySelectorAll('[data-segment]')){
    const p=poses.get(rail.dataset.segment);
    if(p)settleSegment(rail,p);
  }
}
function selectSegment(rail,action){
  const p=lensPose(rail.querySelector('i'));
  const buttons=Array.from(rail.querySelectorAll('button'));
  const index=buttons.findIndex(b=>b.dataset.a===action);
  if(index<0)throw Error('找不到切换选项');
  rail.style.setProperty('--which',index);
  buttons.forEach((b,i)=>{
    b.classList.toggle('chosen',i===index);
    b.setAttribute('aria-pressed',String(i===index));
  });
  settleSegment(rail,p);
}
// Read the exposed strip once, before modifying any styles. A small
// overlap includes the toolbar shadow and rounded corners of the sheet.
function markAppearanceEdges(panel){
  const top=$('#app').getBoundingClientRect().top,limit=panel.getBoundingClientRect().top;
  const candidates=$$('#actionBar,#main .homehead,#deck,#main>.panel>.totals,#main>.page>.pagehead,#main .calendarHead,#main .reportSummary,#walletLead');
  const exposed=candidates.map(el=>{
    const box=el.getBoundingClientRect();
    return box.top<limit+12&&box.bottom>top-12;
  });
  candidates.forEach((el,i)=>el.classList.toggle('paletteEdge',exposed[i]));
  return candidates.filter((el,i)=>exposed[i]);
}
// The same settings surface must be visible throughout the change. A new
// translucent copy can arrive a frame late in WebView, briefly painting the
// target palette and then the previous one. The registered CSS colors already
// interpolate on the live drawer and reverse from their current values.
function handoffAppearance(panel,openingChild=false){
  // Moving a drawer can cancel its transitions. Read the current colors
  // before either surface moves, including a partially reversed transition.
  const effects=panel.getAnimations().filter(a=>a.transitionProperty?.startsWith('--'));
  const paper=effects.find(a=>a.transitionProperty==='--sheet');
  if(!paper||reduce())return;
  const root=document.documentElement,app=$('#app');
  const live=getComputedStyle(panel),from={};
  for(const a of effects)from[a.transitionProperty]=live.getPropertyValue(a.transitionProperty);
  const progress=paper.effect.getComputedTiming().progress??0;
  // A child covers the dashboard. Only carry the exposed header colors
  // across, without propagating every intermediate value to every row.
  const holders=openingChild?[$('#layer'),$('#parents')]:[app];
  const edges=[],stale=[];
  for(const a of app.getAnimations({subtree:true})){
    const key=a.transitionProperty,el=a.effect?.target;
    if(!el||!(key==='color'||key==='background-color'||key?.startsWith('--')))continue;
    if(!panel.contains(el)){
      if(key!=='--settings-night'&&!el.matches('#app,#main,#main>.hero,#deck,#main>.panel,#main>.panel>.handle,#main .reportSummary,#actionBar,#status,#scrollEdge'))continue;
      if(openingChild){
        const pseudoElement=a.effect.pseudoElement||null;
        const value=getComputedStyle(el,pseudoElement).getPropertyValue(key);
        // One animation per exposed element, with its values sampled
        // before moving either drawer.
        let edge=edges.find(item=>item.el===el&&item.pseudoElement===pseudoElement);
        if(!edge){edge={el,pseudoElement,from:{}};edges.push(edge)}
        edge.from[key==='background-color'?'backgroundColor':key]=value;
      }
    }
    stale.push(a);
  }
  root.classList.remove('paletteReady');
  // transition-property:all can otherwise keep a previous transition alive.
  for(const a of stale)a.cancel();
  const options={duration:Math.max(64,190*(1-progress)),easing:'cubic-bezier(.29,.31,.28,1)'};
  const tracks=holders.map(el=>{
    el.classList.add('palettePass');
    return el.animate([from,{}],options);
  });
  for(const edge of edges){
    if('--settings-night' in edge.from){
      edge.el.classList.add('palettePass');
      holders.push(edge.el);
    }
    tracks.push(edge.el.animate([edge.from,{}],{...options,pseudoElement:edge.pseudoElement}));
  }
  runAppearancePass(tracks,holders);
}
// A system or desktop change can arrive on any page, with a picker over
// another sheet. Keep the colors on their common ancestor while it changes.
function startWindowAppearance(dark){
  const app=$('#app'),style=getComputedStyle(app);
  const fields=style.getPropertyValue('--palette-surfaces').trim().split(',');
  const from={};
  if(CSS.supports('color','color-mix(in srgb, black, white)'))from['--settings-night']=dark?1:0;
  else fields.push('--ink','--muted','--deep','--warn','--accent');
  for(const field of fields)from[field]=style.getPropertyValue(field);
  // When Settings is behind a second drawer, only the top of the
  // dashboard is exposed. Leave its fully covered ledger at the endpoint.
  const parent=$('#parents>.sheet[data-screen=settings]'),hero=$('#main>.hero');
  const covered=parent&&hero&&!app.classList.contains('scrolled')&&
    hero.getBoundingClientRect().bottom>parent.getBoundingClientRect().top+32;
  const holders=covered?
    [$('#layer'),$('#parents'),$('#pickerLayer'),$('#status'),$('#scrollEdge'),...markAppearanceEdges(parent),...$$('.leaving')].filter(Boolean):[app];
  const options={duration:460,easing:'cubic-bezier(.5,.025,.58,.82)'};
  const tracks=holders.map(el=>{
    el.classList.add('palettePass');
    return el.animate([from,{}],options);
  });
  if(covered){
    // The exposed backdrop must move with the sheets, but inheriting the
    // whole palette here would also repaint a fully covered ticket deck.
    for(const el of [app,hero]){
      tracks.push(el.animate([{backgroundColor:getComputedStyle(el).backgroundColor},{}],options));
    }
  }
  runAppearancePass(tracks,holders);
}
function runAppearancePass(tracks,holders){
  const fade=tracks[0];
  let paced=false;
  // Finish events are queued. Even a paused effect can already have
  // reached the end of its active interval.
  const active=()=>fade.effect.getComputedTiming().progress!==null;
  function release(){
    if(appearancePass!==pass)return;
    appearancePass=null;
    for(const el of holders)el.classList.remove('palettePass');
  }
  const pass=appearancePass={
    // An exiting child moves out of #layer into its own inert surface.
    // Keep the original clock, including any skipped-frame correction.
    follow(el){
      if(holders[0].id==='app'||!active())return;
      el.classList.add('palettePass');
      holders.push(el);
      const effect=new KeyframeEffect(fade.effect);
      effect.target=el;
      const copy=new Animation(effect,fade.timeline);
      copy.currentTime=fade.currentTime;
      if(!paced&&fade.playState==='running'){
        if(fade.startTime===null)copy.play();
        else copy.startTime=fade.startTime;
      }
      tracks.push(copy);
    },
    redirect(){
      if(reduce()||document.hidden||!active()){
        pass.finish();return false;
      }
      // The page is about to change its base colors again. Start each
      // surface at its own rendered color, not either mode's end point.
      const frames=tracks.map(a=>{
        const effect=a.effect,style=getComputedStyle(effect.target,effect.pseudoElement);
        const from={};
        for(const key of Object.keys(effect.getKeyframes()[0])){
          if(key.startsWith('--')||key==='color'||key==='backgroundColor')from[key]=style.getPropertyValue(key==='backgroundColor'?'background-color':key);
        }
        return from;
      });
      for(const [i,a] of tracks.entries()){
        a.effect.setKeyframes([frames[i],{}]);
        a.effect.updateTiming({duration:190});
        a.currentTime=0;
        if(!paced)a.play();
      }
      shown=0;last=performance.now();deadline=last+510;
      return true;
    },
    finish(){for(const a of tracks)a.finish();release()}
  };
  fade.onfinish=fade.oncancel=release;
  // The first draw may cost several refresh intervals. Limit the advance
  // on a late frame, but keep the whole handoff within a normal theme change.
  let last=performance.now(),deadline=last+510,shown=0;
  const pace=stamp=>{
    if(appearancePass!==pass)return;
    if(!paced&&fade.playState!=='running')return;
    // The frame timestamp can predate construction of the new sheet.
    const now=Math.max(stamp,performance.now());
    // Keep the native timeline while draws are on time. After a stall,
    // the animation can start and finish between two visible frames.
    if(!paced){
      const elapsed=fade.currentTime??0;
      if(!document.hidden&&!reduce()&&now-last<=32&&elapsed-shown<=32&&now-(deadline-510)-elapsed<=32){
        last=now;shown=elapsed;
        requestAnimationFrame(pace);return;
      }
      paced=true;
      for(const a of tracks)a.pause();
    }
    shown+=clamp(now-last,0,43);
    last=now;
    if(now>=deadline||document.hidden||reduce()||!active()||shown>=fade.effect.getComputedTiming().endTime){
      pass.finish();return;
    }
    for(const a of tracks)a.currentTime=shown;
    requestAnimationFrame(pace);
  };
  requestAnimationFrame(pace);
}
function applyAppearance(value){
  const panel=$('#layer>.sheet[data-screen=settings]'),rail=panel?.querySelector('[data-segment=mode]');
  if(!saveBook({...db,theme:value}))return;
  refreshExpiredPreview();
  theme();
  if(rail)selectSegment(rail,'mode:'+value);
}
function styleFilters(root,motion=false){
  for(const button of root.querySelectorAll('.filterRail button,.networkChoices button')){
    const chosen=button.classList.contains('chosen');
    button.setAttribute('aria-pressed',String(chosen));
    if(chosen&&motion)respond(button,0,-1,432,.934,0,.72);
  }
}
// Keep tracking the finger immediately. Relax the stretch over time even
// if Android sends no more move events while the finger rests.
function followChoice(d,x){
  d.goal=x;
  if(!d.frame)relaxChoice(d,performance.now());
}
function relaxChoice(d,t){
  if(d!==toolGlide&&d!==segmentDrag)return;
  d.frame=0;
  const dt=clamp(t-(d.lastPaint??t),0,64);
  d.lastPaint=t;
  d.tail+=(d.goal-d.tail)*(1-Math.exp(-dt/78));
  const lag=reduce()?0:clamp(d.goal-d.tail,-1,1);
  const s=Math.sqrt(Math.abs(lag)),top=d===toolGlide;
  d.lens.style.transform=lensTransform(d.goal,-s,1+s*(top?.36:.24),1+s*.1,-lag*3);
  if(Math.abs(lag)>.001)d.frame=requestAnimationFrame(t=>relaxChoice(d,t));
}
// Action bar is momentary: no icon stays selected after release.
let toolGlide=null;
document.addEventListener('pointerdown',e=>{
  const bar=e.target.closest('#actionBar'),button=e.target.closest('button');
  if(!bar||bar.inert||!button||sheet||picker||toolGlide||!e.isPrimary||e.button!==0)return;
  const buttons=[...bar.querySelectorAll('button')],index=buttons.indexOf(button);
  const rect=bar.getBoundingClientRect(),unit=buttons[0].getBoundingClientRect();
  let lens=bar.querySelector('.toolLens');
  if(!lens){
    lens=document.createElement('i');lens.className='toolLens';
    lens.setAttribute('aria-hidden','true');bar.append(lens);
  }
  for(const a of lens.getAnimations())a.cancel();
  const d=toolGlide={bar,buttons,rect,lens,id:e.pointerId,index,x:e.clientX,y:e.clientY,
    first:unit.x+unit.width/2,step:unit.width,tail:index};
  lens.style.transform=lensTransform(index);
  beginBeam(d,bar,e);
  bar.classList.add('holding');
  if(!reduce())animate(lens,[{opacity:0,scale:'.77'},{opacity:1,scale:'1.12',offset:.68},{opacity:1,scale:'1'}],345,settle);
});
function slideTools(e){
  const d=toolGlide;if(!d||e.pointerId!==d.id)return;
  if(e.type==='pointermove')placeBeam(d,e);
  if(!d.dragging&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
  if(!d.dragging){
    d.dragging=true;
    if(e.type==='pointermove'&&e.buttons){try{d.bar.setPointerCapture(d.id)}catch{}}
  }
  if(e.type==='pointermove')followChoice(d,clamp((e.clientX-d.first)/d.step,0,d.buttons.length-1));
  const r=d.rect;
  d.out=e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
  d.bar.classList.toggle('away',d.out);
}
function finishTools(e,cancel=false){
  const d=toolGlide;if(!d||e.pointerId!==d.id)return;
  if(!cancel)slideTools(e);
  toolGlide=null;
  cancelAnimationFrame(d.frame);
  const {bar,lens}=d,stop=cancel||d.out||bar.inert||sheet||picker;
  const at=stop?d.index:clamp(Math.round((e.clientX-d.first)/d.step),0,2);
  const pose=lensPose(lens),s=getComputedStyle(lens),opacity=s.opacity,scale=s.scale;
  const hitTap=!stop&&!d.dragging&&e.pointerType==='touch'&&d.buttons[at].contains(document.elementFromPoint(e.clientX,e.clientY));
  for(const a of lens.getAnimations())a.cancel();
  bar.classList.remove('holding','away');
  if(!reduce()){
    animate(lens,glassJourney(pose,at,lensTransform,.65),440,'linear');
    animate(lens,[{opacity,scale},{opacity:stop?0:1,scale:'1.08',offset:.27},{opacity:0,scale:'.9'}],365,'ease-out');
  }
  if(d.dragging||cancel||e.pointerType==='touch'){
    blockClick=Date.now()+280;
    if(!stop&&(d.dragging||hitTap))act(d.buttons[at].dataset.a);
  }
}
document.addEventListener('pointermove',slideTools,{passive:true});
document.addEventListener('pointerup',e=>finishTools(e));
document.addEventListener('pointercancel',e=>finishTools(e,true));
document.addEventListener('lostpointercapture',e=>{if(e.target===toolGlide?.bar)finishTools(e,true)});
window.addEventListener('blur',()=>{if(toolGlide)finishTools({pointerId:toolGlide.id},true)});
// A vertical gesture stays with the native scroller. Do not commit a mode
// change until the finger lifts inside the control, even under a keyboard.
let segmentDrag=null;
document.addEventListener('pointerdown',e=>{
  const rail=e.target.closest('[data-segment]');
  if(!rail||rail.closest('[inert]')||segmentDrag||!e.isPrimary||e.button!==0)return;
  const buttons=Array.from(rail.querySelectorAll('button')),lens=rail.querySelector('i');
  const rect=rail.getBoundingClientRect(),first=buttons[0].getBoundingClientRect();
  segmentDrag={rail,lens,buttons,rect,down:e.timeStamp,id:e.pointerId,x:e.clientX,y:e.clientY,first:first.left+first.width/2,step:first.width};
  beginBeam(segmentDrag,rail,e);
  rail.classList.add('pressedGlass');
});
function slideSegment(e){
  const d=segmentDrag;if(!d||e.pointerId!==d.id)return;
  if(!d.rail.isConnected||d.rail.closest('[inert]')){finishSegment(e,true);return}
  placeBeam(d,e);
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  d.farthest=Math.max(d.farthest||0,Math.abs(dx));
  if(!d.active){
    if(Math.abs(dy)>6&&Math.abs(dy)>Math.abs(dx)){finishSegment(e,true);return}
    if(Math.abs(dx)<6)return;
    d.active=true;
    try{d.rail.setPointerCapture(d.id)}catch{}
    d.rail.classList.add('gliding');
    d.start=lensPose(d.lens);d.tail=d.start.x;
    for(const a of d.lens.getAnimations())if(a.id==='segmentTrip')a.cancel();
    d.origin=(d.x-d.first)/d.step;
  }
  const x=clamp((e.clientX-d.first)/d.step,0,d.buttons.length-1);
  const reach=reduce()?1:clamp(Math.abs(dx)/Math.min(74,d.step*.92),0,1);
  const bias=(d.start.x-d.origin)*(1-reach)**2;
  followChoice(d,clamp(x+bias,0,d.buttons.length-1));
}
function finishSegment(e,cancel=false){
  const d=segmentDrag;if(!d||e.pointerId!==d.id)return;
  segmentDrag=null;
  d.rail.classList.remove('pressedGlass');
  cancelAnimationFrame(d.frame);
  if(!d.active&&(cancel||!horizontalRelease(d,e)))return;
  blockClick=Date.now()+290;
  d.rail.classList.remove('gliding');
  if(!d.rail.isConnected)return;
  const p=lensPose(d.lens);
  const i=cancel?-1:releaseIndex(d,e,d.first,d.step,d.buttons.length,+d.rail.style.getPropertyValue('--which'));
  if(i>=0&&!d.rail.closest('[inert]')&&d.buttons[i]&&!d.buttons[i].classList.contains('chosen')){
    act(d.buttons[i].dataset.a);
  }
  // A refused settlement change or a cancelled drag returns to the old
  // choice. A successful update either replaced this element or reset it.
  if(d.lens.isConnected&&d.lens.style.transform)settleSegment(d.rail,p);
}
document.addEventListener('pointermove',slideSegment,{passive:true});
document.addEventListener('pointerup',e=>finishSegment(e));
document.addEventListener('pointercancel',e=>finishSegment(e,true));
document.addEventListener('lostpointercapture',e=>{if(e.target===segmentDrag?.rail)finishSegment(e,true)});
window.addEventListener('blur',()=>{if(segmentDrag)finishSegment({pointerId:segmentDrag.id},true)});
function updateTopEdge(y,heroHeight){
  const edge=$('#scrollEdge');if(!edge)return;
  const alpha=clamp(y/24,0,1),visible=alpha>0;
  if(edge.style.opacity!==String(alpha))edge.style.opacity=String(alpha);
  const vis=visible?'visible':'hidden';
  if(edge.style.visibility!==vis)edge.style.visibility=vis;
  edge.classList.toggle('active',visible);
  if(!visible)return;
  const h=heroHeight!==undefined?heroHeight:(tab==='home'?$('#main .hero')?.offsetHeight||0:0);
  const paper=tab==='home'&&h?clamp((y-h+36)/59,0,1):1;
  const tone=Math.round(paper*100)+'%';
  if(edge.style.getPropertyValue('--paper')!==tone)edge.style.setProperty('--paper',tone);
}
document.addEventListener('scroll',event=>{
  const el=event.target;
  if(el.matches?.('.sheet,.picker,.formScroll,.skinBody,.matches,.serviceGrid,.choiceList,.moneyList,.safeView')){
    el.classList.toggle('edgeFade',el.scrollTop>2);
  }
},{capture:true,passive:true});
// Move a small reflection with the point of contact instead of flashing the whole control.
let lightTouch=null;
function markLight(el,e,rect){
  if(!rect||!rect.width||!rect.height)return;
  el.style.setProperty('--sx',clamp((e.clientX-rect.left)/rect.width*100,0,100)+'%');
  el.style.setProperty('--sy',clamp((e.clientY-rect.top)/rect.height*100,0,100)+'%');
  el.classList.add('pressedGlass');lightTouch={id:e.pointerId,el};
}
document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||lightTouch?.id===e.pointerId)return;
  const el=e.target.closest('.actions:not(#actionBar),.segment:not([data-segment]),.sheetHead .iconbtn,.pickerHead .iconbtn,.keypad button,.manualLink,.primary,.secondary,.rowTools button,.pickInfo');
  if(!el||el.closest('[inert]')||el.disabled)return;
  markLight(el,e,el.getBoundingClientRect());
});
function clearLight(e){
  if(lightTouch&&(e.type==='blur'||e.pointerId===lightTouch.id)){
    lightTouch.el.classList.remove('pressedGlass');lightTouch=null;
  }
}
document.addEventListener('pointerup',clearLight);
document.addEventListener('pointercancel',clearLight);
window.addEventListener('blur',e=>{
  if(dockGesture)dockUp({pointerId:dockGesture.id},true);
  clearLight(e);
});
let edgeCanvas=null;
function makeEdgeMap(w,h){
  // A 2-D displacement field in CSS pixels, normal to the capsule. Exploits
  // 4-quadrant symmetry and the uniform central strip to avoid redundant trig.
  const factor=2,W=Math.ceil(w)*factor,H=Math.ceil(h)*factor;
  if(!edgeCanvas)edgeCanvas=document.createElement('canvas');
  edgeCanvas.width=W;edgeCanvas.height=H;
  const ctx=edgeCanvas.getContext('2d'),pixels=ctx.createImageData(W,H),data=pixels.data;
  const radius=H/2,lip=Math.min(14*factor,radius*.55),halfH=H>>1,halfW=W>>1;
  const capW=Math.min(halfW,Math.ceil(radius));
  for(let y=0;y<halfH;y++){
    const dy=y+.5-radius,ry=H-1-y,rowTop=y*W*4,rowBot=ry*W*4;
    const dm=Math.abs(dy),qm=clamp((radius-dm)/lip,0,1);
    const byM=dm&&qm<1?dy*(115*Math.sin(Math.PI*Math.pow(qm,.65))*(1-qm*.46)/dm):0;
    const gTopM=Math.round(127.5-byM),gBotM=Math.round(127.5+byM);
    for(let x=capW;x<W-capW;x++){
      const o1=rowTop+x*4,o2=rowBot+x*4;
      data[o1]=128;data[o1+1]=gTopM;data[o1+2]=128;data[o1+3]=255;
      data[o2]=128;data[o2+1]=gBotM;data[o2+2]=128;data[o2+3]=255;
    }
    for(let x=0;x<capW;x++){
      const dx=x+.5-clamp(x+.5,radius,W-radius);
      const d=Math.hypot(dx,dy),q=clamp((radius-d)/lip,0,1);
      const bend=d&&q<1?115*Math.sin(Math.PI*Math.pow(q,.65))*(1-q*.46)/d:0;
      const bx=dx*bend,by=dy*bend;
      const rL=Math.round(127.5-bx),rR=Math.round(127.5+bx);
      const gT=Math.round(127.5-by),gB=Math.round(127.5+by);
      const rx=W-1-x;
      let o=rowTop+x*4;data[o]=rL;data[o+1]=gT;data[o+2]=128;data[o+3]=255;
      o=rowTop+rx*4;data[o]=rR;data[o+1]=gT;data[o+2]=128;data[o+3]=255;
      o=rowBot+x*4;data[o]=rL;data[o+1]=gB;data[o+2]=128;data[o+3]=255;
      o=rowBot+rx*4;data[o]=rR;data[o+1]=gB;data[o+2]=128;data[o+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  return edgeCanvas.toDataURL();
}
// Rebuild only after a size change. The compositor samples what is currently
// behind the nav, so there is no screen capture and no per-frame pixel loop.
function attachOptics(nav){
  if(!window.ResizeObserver||!CSS.supports('backdrop-filter','url(#rimLens)'))return;
  const motionless=matchMedia('(prefers-reduced-transparency: reduce)');
  const defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
  defs.setAttribute('width','0');defs.setAttribute('height','0');
  defs.style.cssText='position:absolute;pointer-events:none';
  defs.setAttribute('aria-hidden','true');
  const units=[
    {node:nav,id:'rimLens',key:'--optics',strength:40},
    {node:$('#actionBar'),id:'toolLens',key:'--toolOptics',strength:28},
    {node:nav.querySelector('.navLens'),id:'selectionLens',key:'--lensOptics',strength:31}
  ];
  // A very small separation of red/blue on the fixed toolbar bends only
  // light arriving from behind it. Never split the glyphs, or multiply the
  // per-frame cost of the travelling lens by processing three channels.
  const displace=(power,result)=>`<feDisplacementMap in="SourceGraphic" in2="bend" scale="${power}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
  const split=power=>displace(power-1.45,'warm')+
    '<feColorMatrix in="warm" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="red"/>'+
    displace(power+1.45,'cool')+
    '<feColorMatrix in="cool" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" result="cyan"/>'+
    '<feBlend in="red" in2="cyan" mode="screen"/>';
  const surfaces=[...units,{id:'toolBeadLens',strength:24},{id:'switchLens',strength:17}];
  defs.innerHTML='<defs>'+surfaces.map(u=>`<filter id="${u.id}" width="100%" height="100%" x="0%" y="0%" color-interpolation-filters="sRGB"><feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="bend"/>${u.id==='toolLens'?split(u.strength):displace(u.strength,'surface')}</filter>`).join('')+'</defs>';
  defs.querySelector('#switchLens feImage').setAttribute('href',makeEdgeMap(82,35));
  document.body.append(defs);
  const sizes=new Map();
  function update(entries){
    if(Array.isArray(entries)){
      for(const entry of entries){
        const box=entry.borderBoxSize?.[0];
        if(box)sizes.set(entry.target,[Math.round(box.inlineSize),Math.round(box.blockSize)]);
      }
    }
    document.documentElement.style.setProperty('--switchOptics',motionless.matches?'brightness(1)':'url(#switchLens)');
    for(const u of units){
      const {node,id,key}=u,sz=sizes.get(node);
      const w=sz?sz[0]:node.offsetWidth,h=sz?sz[1]:node.offsetHeight;
      if(motionless.matches||!w||!h){
        node.style.removeProperty(key);
        if(id==='toolLens')node.style.removeProperty('--toolBeadOptics');
        u.last='';continue;
      }
      if(u.last===w+':'+h)continue;
      u.last=w+':'+h;
      const field=defs.querySelector('#'+id+' feImage');
      field.setAttribute('width',w);field.setAttribute('height',h);
      field.setAttribute('href',makeEdgeMap(w,h));
      node.style.setProperty(key,'url(#'+id+')');
      if(id==='toolLens'){
        const bw=Math.max(24,Math.round((w-6)/3)),bh=Math.max(24,h-6);
        const bead=defs.querySelector('#toolBeadLens feImage');
        bead.setAttribute('width',bw);bead.setAttribute('height',bh);
        bead.setAttribute('href',makeEdgeMap(bw,bh));
        node.style.setProperty('--toolBeadOptics','url(#toolBeadLens)');
      }
    }
  }
  const observer=new ResizeObserver(update);
  for(const u of units)observer.observe(u.node);
  motionless.addEventListener('change',update);
}
