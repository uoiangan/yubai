const {run,page,err,assert,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,851,{dpr:2.625,html:process.env.ENTRY});await p.waitForSelector('.guide');
 const out=await p.evaluate(async()=>{
  act('guideDone');done();const tick=()=>new Promise(r=>requestAnimationFrame(r)),out=[];
  db={...F.emptyBook(),accounts:Array.from({length:6},(_,i)=>({id:'a'+i,name:'账户'+i,desc:'测试',balance:i*500}))};validateBook(db);
  const probe=card=>Array.from({length:240},(_,j)=>document.elementFromPoint(innerWidth/2,160+j*2)?.closest('.plastic')===card);
  const seek=t=>{for(const a of $('.stack').getAnimations({subtree:true})){a.pause();a.currentTime=t}};
  for(const i of [0,1,2,4]){
   for(const ms of [0,42,100,150,190,220,250,320,400,450,490,515,550,620]){
    walletId='';go('wallet');done();await tick();const c=$$('.plastic')[i];
    c.click();seek(ms);const u=probe(c),b=box(c);
    c.click();const down=probe(c),after=box(c);seek(100);const newH=probe(c).filter(Boolean).length*2;
    done();await tick();c.click();done();await tick();c.click();seek(ms);
    const d=probe(c);c.click();const up=probe(c);
    const delta=(x,y)=>x.filter((v,j)=>v!==y[j]).length*2;
    out.push({i,ms,loss:delta(u,down),gain:delta(d,up),initial:u.filter(Boolean).length*2,at100:newH,pos:Math.max(...b.map((v,j)=>Math.abs(v-after[j])))});
    done();
   }
  }return out;
 });
 save('reinterrupt-'+(process.argv[2]||'candidate'),out);
 for(const i of [0,1,2,4]){
  const rows=out.filter(r=>r.i===i);
  console.log(i,'open->close',rows.filter(r=>r.loss).map(r=>[r.ms,r.loss]),'close->open',rows.filter(r=>r.gain).map(r=>[r.ms,r.gain]),'after100',rows.map(r=>r.at100));
 }
 assert.deepEqual(p.errors,[]);await p.close();
 assert.equal(Math.max(...out.map(r=>r.loss)),0,'closing mid-lift must keep the exact visible strip');
 assert.equal(Math.max(...out.map(r=>r.gain)),0,'reopening mid-return must keep the exact visible strip');
}).catch(err);
