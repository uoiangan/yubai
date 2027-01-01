// Sample above the sheets while the background is scrolled. A base-color
// read misses the gradient, its blur strip, and the adjoining paper.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require(require('node:path').join(require('node:path').dirname(require.resolve('playwright-core')),'lib/utilsBundle.js'));
const fs=require('node:fs');
run(async b=>{
 const p=await page(b,393,1080,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  const rows=Array.from({length:90},(_,i)=>({id:'r'+i,date:today,cat:'餐饮',type:'out',time:'10:30',from:'a',amount:356,note:'虚构'}));
  // The mobile webpage has no native status inset. Fill both shortcut
  // rows so the paper can reach the top with a measurable exposed strip.
  const quick=Array.from({length:6},(_,i)=>({note:'测试'+i,from:'a',cat:'餐饮',amount:3100}));
  if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:91000}],rows,quick},true))throw Error('save');
  render(false);done();
  window.advance=ms=>{
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
    a.pause();a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
   }
  };
 });
 const results=[];
 for(const path of ['top','scroll','lip','feed','calendar','report','wallet']){
  await p.setViewportSize({width:393,height:['lip','feed'].includes(path)?940:1080});
  await p.evaluate(path=>{
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   go(['calendar','report','wallet'].includes(path)?path:'home');done();
   const m=$('#main');
   const target=path==='scroll'?180:path==='lip'?$('.hero').offsetHeight-30:path==='feed'?$('.hero').offsetHeight+18:0;
   m.scrollTop=target;scrollChanged();done();
   if(Math.abs(m.scrollTop-target)>2)throw Error('scroll setup '+m.scrollTop+' '+target);
  },path);
  for(const mode of ['dark','light'])for(const dest of ['budget','back']){
   const setup=await p.evaluate(({mode})=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());
    act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
    const y=$('#layer .sheet').getBoundingClientRect().top;
    act('mode:'+mode);advance(92);
    return {y,scroll:$('#main').scrollTop};
   },{mode});
   const limit=Math.floor(setup.y)-24;
   assert.ok(limit>=27,'no exposed band '+limit);
   const sample=async stamp=>{
    const raw=await p.screenshot({animations:'allow'});
    if(process.env.DRAWER_PROOF&&mode==='dark'&&dest==='budget')
     fs.writeFileSync(process.env.DRAWER_PROOF+'-'+path+'-'+stamp+'.png',raw);
    const {data,width}=PNG.sync.read(raw),bands=[];
    for(let top=3;top+8<=limit;top+=8){
     const values=[];
     for(let y=top;y<top+8;y++)for(let x=10;x<width-10;x++)values.push(data[4*(y*width+x)+1]);
     values.sort((a,b)=>a-b);bands.push(values[values.length>>1]);
    }
    return bands;
   };
   const before=await sample('before');
   await p.evaluate(dest=>{act(dest);advance(0)},dest);
   const first=await sample('first');
   await p.evaluate(()=>advance(80));
   const mid=await sample('mid');
   await p.evaluate(()=>advance(200));
   const end=await sample('end');
   const after=await p.evaluate(()=>({scroll:$('#main').scrollTop,sheet}));
   const jump=Math.max(...first.map((v,i)=>Math.abs(v-before[i])));
   const reverse=Math.max(...mid.map((v,i)=>Math.max((v-first[i])*(mode==='dark'?1:-1),(end[i]-v)*(mode==='dark'?1:-1))));
   const travel=Math.min(...end.map((v,i)=>(v-before[i])*(mode==='dark'?-1:1)));
   results.push({path,mode,dest,limit,jump,reverse,travel,setup,after,before,first,mid,end});
  }
 }
 assert.deepEqual(p.errors,[]);await p.close();
 save('palette-seam-'+(process.argv[2]||'current'),results);
 const bad=results.filter(r=>r.jump>6||r.reverse>6||r.travel<68||r.setup.scroll!==r.after.scroll||r.after.sheet!==(r.dest==='back'?'':r.dest));
 console.table(results.map(({path,mode,dest,jump,reverse,travel})=>({path,mode,dest,jump,reverse,travel})));
 console.log(results.length,'exposed strips,',bad.length,'failures');
 assert.equal(bad.length,0,'discontinuity when reparenting a setting over a scrolled screen');
}).catch(err);
