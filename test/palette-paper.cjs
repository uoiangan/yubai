// Paper edges, date ink and the tints on tickets behind the front one
// must be continuous while Settings covers the lower half.
const {run,page,assert,save,err}=require('./lab6.cjs');
const {delta,captureStrip}=require('./strip-metrics.cjs');
run(async b=>{
 const records=[];
 const p=await page(b,393,1080,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  window.holdPalette=ms=>{
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
    a.pause();a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
   }
  };
 });
 for(const path of ['blank','stack','amount','scale'])for(const mode of ['dark','light'])for(const dest of ['back','budget']){
  const clip=await p.evaluate(({mode,path})=>{
   dismiss();done();$$('.leaving').forEach(el=>el.remove());const bills=path==='blank'?[]:Array.from({length:5},(_,i)=>({
    id:'plan'+i,start:F.shift(today,i+2),from:'a',name:'虚构'+i,amount:2030+i,currency:'CNY',period:1,icon:'generic'
   }));
   const rows=Array.from({length:20},(_,i)=>({id:'d'+i,note:'测量',date:today,time:'11:20',type:'out',cat:'餐饮',amount:380,from:'a'}));
   if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:300000}],bills,rows},true))throw Error('save');
   render(false);done();
   const scroll=path==='scale'?285:path==='amount'?140:0;
   $('#main').scrollTop=scroll;scrollChanged();done();
   if($('#main').scrollTop!==scroll)throw Error('scroll fixture');
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   const y=Math.ceil($('#actionBar').getBoundingClientRect().bottom)+3;
   const height=Math.floor($('#layer .sheet').getBoundingClientRect().top)-y-20;
   if(height<50||!$('#deck .paper'))throw Error('covered');
   return {x:6,y,width:381,height};
  },{mode,path});
  const sample=label=>captureStrip(p,clip,[path,mode,dest,label].join('-'));
  const old=await sample('old');
  await p.evaluate(mode=>{act('mode:'+mode);holdPalette(0)},mode);
  const zero=await sample('zero');
  await p.evaluate(()=>holdPalette(118));
  const from=await sample('from');
  await p.evaluate(dest=>{act(dest);holdPalette(0)},dest);
  const first=await sample('first');
  await p.evaluate(()=>holdPalette(210));
  const to=await sample('to');
  records.push({path,mode,dest,start:delta(old,zero),handoff:delta(from,first),travel:delta(old,to)});
 }
 assert.deepEqual(p.errors,[]);await p.close();
 save('palette-paper-'+(process.argv[2]||'current'),records);
 const bad=records.filter(r=>r.travel.p95<80||[r.start,r.handoff].some(d=>d.p95>6||d.area>.01||d.peak>14));
 console.log(records.length,'ticket changes,',bad.length,'failures',bad.slice(0,2));
 assert.equal(bad.length,0,'ticket or shadow changed at the wrong instant');
}).catch(err);
