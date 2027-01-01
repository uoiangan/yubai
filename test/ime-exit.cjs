// The IME filler used to become opaque again 25 ms before its owner retired.
const {run,page,assert,err,save}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const fs=require('node:fs');
run(async browser=>{
 const reports=[];
 for(const theme of ['dark','light'])for(const [w,h,k] of [[393,851,339],[320,658,277]]){
  const p=await page(browser,w,h,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(theme=>{
   act('guideDone');done();db={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:5000}]};render(false);done();
  },theme);
  for(const scene of ['assistant','add','settings']){
   const result=await p.evaluate(({scene,k})=>{
    dismiss();done();$$('.leaving').forEach(el=>el.remove());act(scene);done();
    if(scene==='settings'){act('budget');done()}
    const field=$('#layer textarea')||$('#layer #note')||$('#layer input');
    if(!field)throw Error('Missing field in '+scene);
    field.focus();yubaiInsets(0,39,0,24,k);done();
    dismiss();yubaiInsets(0,39,0,24,0);
    const tail=$('.leaving .imeTail');
    if(!tail)throw Error('No IME fill in '+scene);
    const owner=tail.parentElement;
    const items=owner.getAnimations({subtree:true});
    const points=[0,185,350,420,429,430,436,450,454,475].map(ms=>{
     for(const a of items){a.pause();a.currentTime=ms}
     return +getComputedStyle(tail).opacity;
    });
    for(const a of items)a.currentTime=440;
    return {height:tail.clientHeight,points,tailAt440:+getComputedStyle(tail).opacity};
   },{scene,k});
   const shot=await p.screenshot({animations:'allow'});
   await p.evaluate(()=>$('.leaving .imeTail').style.visibility='hidden');
   const a=PNG.sync.read(shot),b=PNG.sync.read(await p.screenshot({animations:'allow'}));
   let changed=0;
   for(let i=(h-k)*w*4;i<a.data.length;i+=4){
    if(Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2])>6)changed++;
   }
   if(process.env.DRAWER_PROOF&&w===393&&scene==='assistant')fs.writeFileSync(process.env.DRAWER_PROOF+'-'+theme+'-ime.png',shot);
   reports.push({theme,w,scene,k,...result,changed});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('ime-exit-'+(process.argv[2]||'current'),reports);
 console.log('Samples',reports.length,'max changed pixels at 440 ms',Math.max(...reports.map(r=>r.changed)));
 for(const r of reports){
  assert.ok(r.height>0&&r.points[0]===1);
  assert.ok(r.points.every((v,i)=>i===0||v<=r.points[i-1]+.0001),JSON.stringify(r));
  assert.equal(r.tailAt440,0);assert.equal(r.changed,0);
 }
 console.log('PASS no opaque keyboard strip after the exit fade, including delayed cleanup.');
}).catch(err);
