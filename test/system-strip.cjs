// The system may change color while Settings is behind another drawer.
// Check both the exposed toolbar and a completely covered deck.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {delta,captureStrip}=require('./strip-metrics.cjs');
run(async b=>{
 const cases=[];
 for(const height of [851,1080]){
  const p=await page(b,393,height,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   window.signal=dark=>{
    if(NATIVE)return window.yubaiSystemTheme(dark);
    Object.defineProperty(colorPreference,'matches',{value:dark,configurable:true});
    colorPreference.dispatchEvent(new Event('change'));
   };
   const rows=Array.from({length:600},(_,i)=>({id:'r'+i,date:today,type:'out',cat:'餐饮',amount:202,note:'测试',from:'a',time:'11:30'}));
   signal(false);if(!saveBook({...F.emptyBook(),theme:'auto',rows,accounts:[{id:'a',name:'虚构',balance:310000}]}))throw Error('fixture');
   render(false);done();
   window.advance=ms=>{
    for(const a of document.getAnimations())if(a.playState!=='finished'&&a.effect.getTiming().iterations===1){
     a.pause();a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
    }
    const s=getComputedStyle($('#deck'));
    return [s.getPropertyValue('--ink'),s.getPropertyValue('--card'),s.getPropertyValue('--muted')].join('/');
   };
  });
  for(const dest of ['budget','api','open:backup'])for(const mode of ['dark','light']){
   const pos=await p.evaluate(dest=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    act('settings');done();act(dest);done();
    const heading=$('#parents>.sheet'),deck=$('#deck'),bar=$('#actionBar').getBoundingClientRect();
    const top=heading.getBoundingClientRect().top;
    return {gap:deck.getBoundingClientRect().top-top,clip:{x:Math.floor(bar.left)-8,y:Math.floor(bar.top)-5,width:Math.ceil(bar.width)+16,height:Math.ceil(bar.height)+19}};
   },dest);
   const sample=label=>captureStrip(p,pos.clip,[height,mode,dest.split(':').at(-1),label].join('-'));
   const from=height===1080?await sample('old'):null;
   await p.evaluate(mode=>{signal(mode==='dark');advance(0)},mode);
   const start=from?await sample('start'):null;
   const result=await p.evaluate(()=>{
    const reads=[0,45,95,180,240,325,410].map(advance);
    const live=$('#parents>.sheet')?.dataset.screen==='settings'&&!!$('#layer>.sheet');
    const moving=new Set(reads).size;
    advance(465);done();
    return {moving,live,rows:db.rows.length,theme:document.documentElement.dataset.theme};
   });
   const end=from?await sample('end'):null;
   cases.push({height,mode,dest,gap:pos.gap,...result,start:from?delta(from,start):null,travel:from?delta(from,end):null});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('system-strip-'+(process.argv[2]||'current'),cases);
 const bad=cases.filter(r=>!r.live||r.rows!==600||r.theme!==r.mode||
   (r.height===851?(r.gap<22||r.moving>1):(r.gap>=0||r.moving<4||r.travel.p95<80||r.start.p95>6||r.start.area>.01)));
 console.log(cases.length,'automatic changes',bad.length,'failed, hidden deck',bad.filter(r=>r.height===851).length,'toolbar',bad.filter(r=>r.height===1080).length);
 if(bad.length)console.log(bad[0],bad.at(-1));
 assert.equal(bad.length,0,'system transitions should include visible controls and skip the covered deck');
}).catch(err);
