// The approved 1.5 s artwork runs once. Android draws it natively and hands
// the last frame to the same landing as browser startup and in-app replay.
let leapSession=null;
function releaseDashboard(){
  const app=$('#app');
  if(!app.classList.contains('nativeCover'))return;
  app.classList.remove('nativeCover');
  setupReveals();
}
function landingArtwork(canvas,cover){
  // The approved emblem and lettering end well before the bottom of the
  // original page. Keep the exact source pixels without a full-screen texture.
  const source=document.createElement('canvas');
  source.clearPaper=true;source.width=1080;source.height=1432;
  YubaiLeap.render(source,YubaiLeap.duration);
  const crop={x:212,y:812,w:656,h:620};
  canvas.width=crop.w;canvas.height=crop.h;
  const ctx=canvas.getContext('2d',{alpha:true});
  ctx.drawImage(source,crop.x,crop.y,crop.w,crop.h,0,0,crop.w,crop.h);
  source.width=1;source.height=1;
  const w=cover.clientWidth,h=cover.clientHeight,fit=Math.min(w/1080,h/2400);
  Object.assign(canvas.style,{width:crop.w*fit+'px',height:crop.h*fit+'px',
    left:(w/2+(crop.x-540)*fit)+'px',top:(h/2+(crop.y-1200)*fit)+'px',right:'auto',bottom:'auto'});
  return crop;
}
function prepareLeap(finalFrame=false){
  const cover=document.createElement('div');
  cover.id='leapSplash';cover.setAttribute('role','button');cover.tabIndex=0;
  cover.setAttribute('aria-label','鱼白，给生活留点余。点按跳过开屏');
  const canvas=document.createElement('canvas');canvas.clearPaper=true;canvas.width=1080;canvas.height=2400;
  cover.append(canvas);
  const blocked=Array.from($('#app').children).filter(node=>!node.inert);
  // The intro locks input while its paper is fading. The dashboard is
  // already visible, so keep the dock's backdrop active through handoff.
  $('#navigation').classList.add('behindIntro');
  blocked.forEach(node=>node.inert=true);
  $('#app').append(cover);
  cover.onclick=()=>endLeap(true);
  cover.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();endLeap(true)}};
  leapSession={canvas,cover,blocked,stop:null,timer:0,effects:[],fanEffects:[],ready:finalFrame};
  if(finalFrame)leapSession.crop=landingArtwork(canvas,cover);
  else YubaiLeap.render(canvas,0);
}
function unlockLeap(s){
  if(s.unlocked)return;
  s.unlocked=true;
  s.blocked.forEach(node=>node.inert=false);
  $('#navigation').classList.remove('behindIntro');
  s.cover.inert=true;s.cover.style.pointerEvents='none';
}
function closeLeap(s,keepFan=false){
  if(leapSession!==s)return;
  releaseDashboard();
  leapSession=null;s.stop?.();clearTimeout(s.timer);
  for(const a of s.effects){a.onfinish=null;a.cancel()}
  if(!keepFan)for(const a of s.fanEffects){a.onfinish=null;a.cancel()}
  else for(const a of s.fanEffects){a.onfinish=null;if(a.playState==='finished')a.cancel()}
  unlockLeap(s);
  s.cover.remove();s.canvas.width=1;s.canvas.height=1;
  offerGuide();
}
function leapMotion(){return !reduce()}
function endLeap(immediate=false,prime=false){
  const s=leapSession;
  if(!s)return;
  if(immediate||!leapMotion())return closeLeap(s);
  if(s.landing)return;
  s.stop?.();s.stop=null;s.landing=true;
  if(sheet==='marks'){
    // A completed replay leads home. A tap during the original animation keeps the chooser.
    dismiss();$$('.leaving').forEach(el=>el.remove());tab='home';render(false);
    setDashboardInert(true);
    s.blocked.push($('#main'),$('#navigation'),$('#actionBar'));
  }
  const aim=$('.homehead .fishMark');
  if(!aim||sheet||picker||tab!=='home')return closeLeap(s);
  $('#main').scrollTop=0;
  const {cover,canvas}=s;
  const scale=screenScale(),box=cover.getBoundingClientRect(),dest=aim.getBoundingClientRect();
  // Match renderFrame() and native LeapView's contain transform, also on a scaled desktop preview.
  const w=box.width/scale,h=box.height/scale,fit=Math.min(w/1080,h/2400);
  if(!fit||!dest.width)return closeLeap(s);
  const size=384*.965*fit,x=w/2,y=h/2+(1055-1200)*fit;
  const dx=(dest.left+dest.width/2-box.left)/scale-x;
  const dy=(dest.top+dest.height/2-box.top)/scale-y;
  const ratio=dest.width/(size*scale);
  const flight=document.createElement('div'),paper=document.createElement('div');
  flight.className='flightMark';flight.innerHTML=fish(384,'leap');
  Object.assign(flight.style,{width:size+'px',height:size+'px',left:x-size/2+'px',top:y-size/2+'px'});
  paper.className='launchPaper';cover.prepend(paper);cover.append(flight);
  // The original lettering sits below y=1250. Keep its original outlines for the fade.
  const cut=s.crop?(1250-s.crop.y)*fit:h/2+50*fit;
  canvas.style.clipPath='inset('+cut+'px 0 0 0)';
  cover.style.background='transparent';
  const motion=(el,frames,duration,delay=0,easing=ease,bucket=s.effects,fill='both')=>{
    const a=el.animate(frames,{duration,delay,easing,fill});
    if(prime){a.pause();a.currentTime=0}
    bucket.push(a);return a;
  };
  motion(canvas,[{opacity:1,transform:'none'},{opacity:0,transform:'translate3d(0,-7px,0)'}],240,0,'ease-in');
  // One part in 250 keeps the scene composited behind the opaque native artwork.
  motion(paper,[{opacity:prime?.996:1},{opacity:0}],425,205,'ease-in-out');
  const ms=855;
  // A shallow arc clears the first ticket as the paper fades, with no jump at either end.
  const path=Array.from({length:21},(_,i)=>{
    const p=i/20,bend=4*p*(1-p),k=1-(1-ratio)*(p+.085*bend);
    return {transform:`translate3d(${dx*(p+.15*bend)}px,${dy*(p-.062*bend)}px,0) scale(${k})`};
  });
  const moving=motion(flight,path,ms,0,'cubic-bezier(.39,.025,.17,1)');
  const pad=parseFloat(getComputedStyle(aim).paddingLeft)||0;
  if(pad){
    flight.classList.add('onPaper');
    motion(flight.firstElementChild,[{transform:'scale(1)'},{transform:'scale('+(1-2*pad/aim.clientWidth)+')'}],355,ms-355);
  }
  const alternate=brandMark()!=='leap',blend=alternate?135:1;
  motion(aim,[{opacity:0},{opacity:1}],blend,ms-blend,'linear');
  motion(flight,[{opacity:1},{opacity:0}],blend,ms-blend,'linear');
  motion($('.homehead .logotype'),[{opacity:0},{opacity:1}],270,ms-310);
  moving.onfinish=()=>{if(leapSession===s)unlockLeap(s)};
  // Only move the real, visible subscription leaves. Keep their order, taps and final pose intact.
  const fan=$('#fan');
  let last=motion(fan,[{transform:'translate3d(0,23px,0) scale(.976)',opacity:0},{transform:'none',opacity:1}],510,328);
  leaves.forEach(el=>{
    const depth=Math.abs(Number(el.dataset.rel));
    if(!depth||+el.style.opacity===0)return;
    const start=665+(depth-1)*125,opening=765+(depth-1)*95;
    const rise=motion(el,[
      {transform:'translate3d(0%,0%,0) rotate(0deg) scale(.957)',opacity:0},
      {opacity:+el.style.opacity,offset:.11},
      {transform:el.style.transform,opacity:+el.style.opacity}
    ],opening,start,'cubic-bezier(.26,.06,.22,1.055)',s.fanEffects,'backwards');
    if(rise.effect.getComputedTiming().endTime>last.effect.getComputedTiming().endTime)last=rise;
  });
  last.onfinish=()=>closeLeap(s);
}
window.yubaiPrepareLanding=(play=true)=>{
  if(!play||leapSession||sheet||tab!=='home'||!leapMotion()){releaseDashboard();offerGuide();return false}
  const prime=$('#app').classList.contains('nativeCover');
  releaseDashboard();
  prepareLeap(true);
  if(prime){
    // The native cover stays up while WebView composites the expensive first
    // frame. Pause all animation clocks until the actual frame commit.
    leapSession.primed=true;
    endLeap(false,true);
  }
  return true;
};
window.yubaiLand=(skip=false)=>{
  releaseDashboard();
  if(!leapSession?.ready)return;
  if(skip||!leapMotion())return closeLeap(leapSession);
  if(!leapSession.primed)return endLeap();
  leapSession.primed=false;
  for(const a of leapSession.effects)a.play();
  for(const a of leapSession.fanEffects)a.play();
};
function replayLeap(){
  if(leapSession)return;
  const still=!leapMotion();
  prepareLeap();
  const s=leapSession;
  if(still){YubaiLeap.render(s.canvas,YubaiLeap.duration);s.timer=setTimeout(()=>endLeap(true),270);return}
  s.stop=YubaiLeap.play(s.canvas,()=>endLeap());
}
function bootLeap(){
  if(!NATIVE&&leapMotion())replayLeap();
  else if(!$('#app').classList.contains('nativeCover'))offerGuide();
}
document.addEventListener('pointerdown',()=>{if(leapSession?.unlocked)closeLeap(leapSession,true)},true);
document.addEventListener('keydown',()=>{if(leapSession?.unlocked)closeLeap(leapSession,true)},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&leapSession)endLeap(true)});
window.addEventListener('resize',()=>{if(leapSession?.landing)endLeap(true)});
