// A newly composited settings clone flashed in Android before it could hide
// the new theme. The existing surface must make one continuous, reversible trip.
const {page,run,save,assert,err}=require('./lab6.cjs');
run(async b=>{
 const records=[];
 for(const [w,h,reduce] of [[393,851,false],[320,658,false],[430,955,true]]){
  const p=await page(b,w,h,{reduce,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const rows=await p.evaluate(reduce=>{
   act('guideDone');done();act('mode:light');done();act('settings');done();
   const panel=$('#layer .sheet'),head=panel.querySelector('.sheetHead'),rail=panel.querySelector('[data-segment=mode]');
   panel.scrollTop=32;
   const scroll=panel.scrollTop,buttons=[...panel.querySelectorAll('button')],records=[];
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   function color(){
    ctx.clearRect(0,0,1,1);ctx.fillStyle=getComputedStyle(panel).backgroundColor;ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data];
   }
   for(const mode of ['dark','light','dark','light']){
    const before=color();act('mode:'+mode);
    const after=color();
    const motion=panel.getAnimations().filter(a=>a.playState!=='finished'&&a.transitionProperty==='--sheet');
    const samples=[],all=panel.getAnimations().filter(a=>a.transitionProperty?.startsWith('--'));
    let paired=true;
    for(const f of [0,.07,.16,.3,.45,.6,.76,.9,1]){
     for(const a of all){a.pause();a.currentTime=a.effect.getTiming().duration*f}
     samples.push(color());
     const live=getComputedStyle(panel),pick=getComputedStyle(rail);
     paired&&=live.color===live.getPropertyValue('--ink').trim()&&
       ['--ink','--sheet','--muted'].every(k=>live.getPropertyValue(k)===pick.getPropertyValue(k));
    }
    const same=panel===$('#layer .sheet')&&head===panel.querySelector('.sheetHead')&&rail===panel.querySelector('[data-segment=mode]')&&
     buttons.every((el,i)=>el===panel.querySelectorAll('button')[i])&&panel.scrollTop===scroll;
    const copies=panel.querySelectorAll('.paletteVeil,.sheetHead').length-1;
    done();const final=color();
    records.push({mode,before,after,samples,final,same,paired,copies,count:motion.length});
   }
   return records;
  },reduce);
  records.push(...rows.map(r=>({w,reduce,...r})));assert.deepEqual(p.errors,[]);await p.close();
 }
 save('appearance-path-'+(process.argv[2]||'current'),records);
 const bad=records.filter(r=>{
  const dir=r.mode==='dark'?-1:1;
  const stopped=r.samples.every(v=>v.every((x,i)=>Math.abs(x-r.final[i])<=1));
  const smooth=r.samples.every((v,k)=>v[3]===255&&v.slice(0,3).every((x,i)=>
   k?(x-r.samples[k-1][i])*dir>=-1:Math.abs(x-r.before[i])<=1));
  return !r.same||!r.paired||r.copies||r.final[3]!==255||dir*(r.final[1]-r.before[1])<170||
   (r.reduce?r.count||!stopped:r.count!==1||stopped||!smooth||Math.abs(r.after[1]-r.before[1])>1||
      Math.abs(r.samples.at(-1)[1]-r.final[1])>1||new Set(r.samples.map(v=>v[1])).size<7);
 });
 console.log('Palette trips',records.length,'bad',bad.length,'duplicate settings layers',records.filter(r=>r.copies).length);
 assert.deepEqual(bad.slice(0,1),[]);
}).catch(err);
