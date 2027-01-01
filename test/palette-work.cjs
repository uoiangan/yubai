// A covered list should not follow every intermediate drawer color. Keep
// the narrow strip above the sheet on the same timeline as both panels.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const result=await p.evaluate(()=>{
  act('guideDone');done();
  const account={id:'wx',name:'合成账户',balance:200000};
  const rows=Array.from({length:600},(_,i)=>({id:'q'+i,note:'离线测试',date:today,time:'10:05',amount:153,cat:'餐饮',type:'out',from:'wx'}));
  if(!saveBook({...F.emptyBook(),accounts:[account],rows},true))throw Error('fixture');
  render(false);done();
  const ticket=$('#main .ticketrow');
  if(!ticket)throw Error('No covered rows');
  const canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const green=el=>{canvas.fillStyle=getComputedStyle(el).backgroundColor;canvas.fillRect(0,0,1,1);return canvas.getImageData(0,0,1,1).data[1]};
  const results=[];
  for(const mode of ['dark','light'])for(const action of ['budget','api','open:backup']){
   dismiss();done();$$('.leaving').forEach(el=>el.remove());
   act('mode:'+(mode==='dark'?'light':'dark'));done();act('settings');done();
   act('mode:'+mode);
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){a.pause();a.currentTime=65}
   const under=$('#layer>.sheet'),app=$('#app');
   const before=green(app);act(action);
   const child=$('#layer>.sheet');
   const frames=[],effects=document.getAnimations().filter(a=>a.effect.getTiming().iterations===1&&a.playState!=='finished');
   const t=performance.now();
   for(let time=0;time<=210;time+=14){
    for(const a of effects){a.pause();a.currentTime=Math.min(a.effect.getComputedTiming().endTime,time)}
    frames.push({time,top:green(app),paper:green(under),child:green(child),
     list:getComputedStyle(ticket).getPropertyValue('--sheet'),ink:getComputedStyle(ticket).getPropertyValue('--ink')});
   }
   const ms=performance.now()-t;
   done();results.push({mode,action,frames,ms,before,after:green(app),connected:ticket.isConnected});
  }
  return results;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 save('palette-work-'+(process.argv[2]||'current'),result);
 const summary=result.map(({mode,action,frames,ms,before,after,connected})=>({
  mode,action,ms:Math.round(ms),connected,changes:new Set(frames.map(f=>f.list+f.ink)).size,
  spread:Math.max(...frames.map(f=>Math.abs(f.child-f.paper))),
  first:Math.abs(frames[0].top-before),end:Math.abs(frames.at(-1).top-after),range:Math.abs(after-before),
  mismatch:Math.max(...frames.map(f=>Math.abs((f.top-before)/(after-before)-(f.paper-frames[0].paper)/(frames.at(-1).paper-frames[0].paper))))
 }));
 console.table(summary);
 assert.deepEqual(summary.filter(s=>!s.connected||s.changes!==1||s.first>4||s.end>3||s.range<175||s.mismatch>.05||s.spread>2).slice(0,1),[]);
}).catch(err);
