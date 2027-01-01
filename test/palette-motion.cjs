// Sample CSS time directly. Emulated WebView sometimes delivers the first
// color frame late. Check the first 200 ms and every sliding 50 ms window.
const {page,run,assert,save,err}=require('./lab6.cjs');
function luminance(rgb){
 const [r,g,b]=rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
function contrast(c,background){
 const x=luminance(c),y=luminance(background);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
run(async b=>{
 const results=[];
 for(const [w,h,reduce] of [[320,658,false],[412,915,false],[430,955,true]]){
  const p=await page(b,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const rows=await p.evaluate(()=>{
   act('guideDone');done();act('mode:light');done();act('settings');done();
   const panel=$('#layer>.sheet'),label=panel.querySelector('.opt b'),detail=panel.querySelector('.opt small');
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   const rgb=s=>{
    ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
   };
   const frame=()=>({
    paper:rgb(getComputedStyle(panel).backgroundColor),
    text:rgb(getComputedStyle(label).color),muted:rgb(getComputedStyle(detail).color),
    warning:rgb(getComputedStyle(panel.querySelector('.dangerOpt b')).color),
    icon:rgb(getComputedStyle(panel.querySelector('.opt svg')).color)
   });
   const rows=['dark','light'].map(mode=>{
    const from=frame();act('mode:'+mode);
    const effects=panel.getAnimations().filter(a=>a.transitionProperty?.startsWith('--')&&a.playState!=='finished');
    const sheetEffect=effects.find(a=>a.transitionProperty==='--sheet');
    const duration=sheetEffect?.effect.getComputedTiming().endTime||0,frames=[];
    for(const a of effects)a.pause();
    for(let ms=0;ms<=Math.ceil(duration/10)*10;ms+=10){
     for(const a of effects)a.currentTime=ms;
     frames.push({ms,...frame()});
    }
    done();return {mode,duration,frames,from,to:frame(),reversals:[]};
   });
   for(const row of rows){
    if(!row.duration)continue;
    const original=row.mode==='dark'?'light':'dark';
    act('mode:'+original);done();
    for(const ms of [50,175,250,280,290,300,310,320,360,460]){
     act('mode:'+row.mode);
     const effects=()=>panel.getAnimations().filter(a=>a.transitionProperty?.startsWith('--')&&a.playState!=='finished');
     for(const a of effects()){a.pause();a.currentTime=ms}
     const before=frame();
     act('mode:'+original);
     for(const a of effects()){a.pause();a.currentTime=0}
     const after=frame();
     done();
     row.reversals.push({ms,before,after,end:frame()});
    }
   }
   return rows;
  });
  results.push(...rows.map(r=>({w,reduce,...r})));assert.deepEqual(p.errors,[]);await p.close();
 }
 const readings=results.map(({w,mode,reduce,duration,frames,from,to})=>{
  const span=to.paper[1]-from.paper[1];
  assert.ok(Math.abs(span)>170);
  if(reduce){
   assert.equal(duration,0);assert.deepEqual(frames[0].paper,to.paper);
   return {w,mode,duration};
  }
  assert.ok(duration>=450&&duration<=540,'Keep palette within the existing interaction timescale');
  const travel=frames.map(f=>(f.paper[1]-from.paper[1])/span);
  assert.deepEqual(frames[0].paper,from.paper);assert.deepEqual(frames.at(-1).paper,to.paper);
  const max50=Math.max(...travel.slice(5).map((v,i)=>v-travel[i]));
  return {w,mode,duration,first200:+travel[20].toFixed(3),max50:+max50.toFixed(3)};
 });
 save('palette-motion-'+(process.argv[2]||'current'),{readings,results});
 console.table(readings);
 assert.ok(readings.every(r=>!r.duration||(r.first200<=.48&&r.max50<=.2)),
   'Avoid spending over half the palette change before a delayed first frame, or a fifth in 50 ms');
 const low=[];
 for(const {w,mode,frames,from,to,reduce} of results){
  for(const key of ['text','muted','warning','icon']){
   const ratios=frames.map(f=>contrast(f[key],f.paper));
   assert.deepEqual(frames[0][key],(reduce?to:from)[key]);
   assert.deepEqual(frames.at(-1)[key],to[key]);
   assert.ok(contrast(to[key],to.paper)>4,'Retain settled label contrast');
   if(!reduce)low.push({w,mode,key,below2:ratios.filter(r=>r<2).length*10,below3:ratios.filter(r=>r<3).length*10});
  }
 }
 console.table(low);
 assert.ok(low.every(r=>r.below2<=20&&r.below3<=40),'Text stays close to the moving panel color for too long');
 const turns=results.flatMap(row=>row.reversals.map(({ms,before,after,end})=>{
  assert.deepEqual(end,row.from,'Reversal must settle to the exact original colors');
  const jump=Math.max(...Object.keys(before).flatMap(k=>before[k].map((v,i)=>Math.abs(v-after[k][i]))));
  return {mode:row.mode,w:row.w,ms,jump};
 }));
 console.log('Reversed',turns.length,'largest channel step',Math.max(...turns.map(t=>t.jump)));
 assert.deepEqual(turns.filter(t=>t.jump>2),[]);
}).catch(err);
