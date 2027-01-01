// System motion changes can interrupt a theme handoff before the next paint.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,900,{html:process.env.ENTRY||'build/v03assets/index.html'});
 p.setDefaultTimeout(2500);
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:92000}]},true))throw Error('seed');
  render(false);done();
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const tone=value=>{
   ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data[0];
  };
  window.snapshot=()=>{
    const panels=$$('#layer .sheet,#parents .sheet');
    const colors=panels.map(el=>{
     const s=getComputedStyle(el);
     return [tone(s.backgroundColor),tone(s.color)];
    });
    const anim=document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1&&['running','paused'].includes(a.playState));
    return {colors,mode:db.theme,screen:sheet,pass:!!appearancePass,marks:$$('.palettePass').length,
     ghosts:$$('.leaving,.awaiting').length,reduced:reduce(),anim:anim.length};
  };
  motionQuery.addEventListener('change',()=>{window.immediate=snapshot()});
  window.prepare=({kind,mode})=>{
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   act('mode:'+mode);
   if(kind!=='settings')act('budget');
   if(kind==='return')back();
   window.immediate=null;
   return snapshot();
  };
 });
 const all=[];
 for(const mode of ['dark','light'])for(const kind of ['settings','budget','return']){
  const before=await p.evaluate(args=>prepare(args),{kind,mode});
  assert.ok(before.anim>0,'A real transition was required');
  if(kind!=='settings')assert.equal(before.pass,true,'Handoff did not start');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(()=>window.immediate?.reduced);
  const off=await p.evaluate(()=>({first:immediate,next:snapshot()}));
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForFunction(()=>!window.immediate?.reduced);
  const on=await p.evaluate(()=>({first:immediate,next:snapshot()}));
  const settled=s=>s.mode===mode&&s.screen===(kind==='budget'?'budget':'settings')&&
   !s.pass&&!s.marks&&!s.ghosts&&s.colors.length===(kind==='budget'?2:1)&&
   s.colors.every(([r,i])=>mode==='dark'?r<65&&i>190:r>213&&i<79);
  const ok=[off.first,off.next,on.first,on.next].every(settled)&&!off.first.anim&&!off.next.anim;
  all.push({mode,kind,before,off,on,ok});
  const bridge=await p.evaluate(args=>{
    if(!NATIVE)return null;
    const enabled=Yubai.motionEnabled,from=prepare(args);
    Yubai.motionEnabled=()=>false;yubaiResume();
    const first=snapshot();
    Yubai.motionEnabled=enabled;yubaiResume();
    return {from,first,restored:snapshot()};
  },{mode,kind});
  if(bridge){
   const {from,first,restored}=bridge;
   const good=from.anim>0&&first.reduced&&!first.anim&&!restored.reduced&&settled(first)&&settled(restored);
   all.push({mode,kind:'bridge-'+kind,before:from,off:{first},on:{next:restored},ok:good});
  }
 }
 assert.deepEqual(p.errors,[]);await p.close();
 save('palette-preference-'+(process.argv[2]||'local'),all);
 console.log(all.length,'motion preference changes',all.filter(t=>!t.ok).length,'failures',
   all.filter(t=>!t.ok).map(t=>[t.kind,t.mode,t.off.first.marks,t.off.first.anim,t.on.next.colors].join(' ')).join(' / '));
 assert.equal(all.filter(t=>!t.ok).length,0,'The interrupted palette failed to settle');
}).catch(err);
