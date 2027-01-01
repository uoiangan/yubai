// Off-screen headings must not keep the ticket deck or hidden totals
// changing colors while Settings covers them.
const {run,page,err,assert,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const results=await p.evaluate(()=>{
  act('guideDone');done();
  const accounts=[{id:'a',name:'测试',balance:350000}];
  const rows=Array.from({length:600},(_,i)=>({id:'r'+i,date:today,cat:'餐饮',type:'out',time:'10:30',from:'a',amount:356,note:'测试'}));
  if(!saveBook({...F.emptyBook(),accounts,rows},true))throw Error('setup');
  render(false);done();
  const records=[];
  for(const [tabName,probe] of [['home','#deck'],['home','.panel>.totals'],['calendar','.calendarHead'],['report','.reportSummary'],['wallet','#walletLead']]){
   for(const mode of ['dark','light']){
    dismiss();done();$$('.leaving').forEach(el=>el.remove());go(tabName);done();
    act('mode:'+(mode==='light'?'dark':'light'));done();act('settings');done();
    const el=$('#main '+probe),under=$('#layer>.sheet');
    const gap=el.getBoundingClientRect().top-under.getBoundingClientRect().top;
    if(gap<22)throw Error('not covered '+probe+' '+gap);
    const sample=ms=>{
     for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished'){
      a.pause();a.currentTime=Math.min(ms,a.effect.getComputedTiming().endTime);
     }
     const s=getComputedStyle(el);
     return {text:s.getPropertyValue('--ink')+' '+s.getPropertyValue('--muted'),paper:getComputedStyle(under).backgroundColor};
    };
    act('mode:'+mode);
    const first=[0,30,70,110,165,210].map(sample);
    act('budget');
    const next=[0,10,30,60,90,115,147].map(sample);
    const changes=frames=>new Set(frames.map(f=>f.text)).size;
    const draws=frames=>new Set(frames.map(f=>f.paper)).size;
    records.push({tabName,probe,mode,gap,first:changes(first),next:changes(next),draws:[draws(first),draws(next)],live:el.isConnected&&under.isConnected});
   }
  }
  return records;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const broken=results.filter(r=>!r.live||r.first>1||r.next>1||r.draws.some(n=>n<4));
 save('palette-covered-'+(process.argv[2]||'current'),results);
 console.log(results.length,'covered sections,',broken.length,'unnecessary animations',broken.slice(0,2));
 assert.equal(broken.length,0,'limit text animation to what is exposed');
}).catch(err);
