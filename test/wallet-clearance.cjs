// Measure the real bottom of the flipping card, including the one below a
// returning last card. Header text must not peek out on either side.
const {page,run,assert,save,err}=require('./lab6.cjs');
run(async b=>{
 const result=[];
 for(const [w,h,fx] of [[412,915,false],[320,646,false],[360,800,true],[420,934,false],[520,1170,true]]){
  const p=await page(b,w,h,{dpr:1.5,html:process.env.ENTRY||'build/v03assets/index.html'});
  try{await p.waitForSelector('.guide',{timeout:6500})}
  catch(e){console.error('Startup',w,p.errors,await p.evaluate(()=>document.body.innerText.slice(0,150)));throw e}
  const rows=await p.evaluate(async fx=>{
   act('guideDone');done();
   const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve)),output=[];
   for(const n of [2,3,4,6,8]){
    db={...F.emptyBook(),accounts:Array.from({length:n},(_,i)=>({id:'t'+i,name:'账户'+(i+1),desc:'日常',balance:50000+i*1000}))};
    if(fx)db.accounts[1].fx={USD:500};
    validateBook(db);walletId='';go('wallet');done();await tick();await tick();
    const cards=$$('.plastic'),details=$('#walletDetails');
    for(const [idx,at] of [[0,650],[0,45],[0,175],[n-1,650],[n-1,190]]){
     const picked=cards[idx];picked.click();
     for(const a of document.getAnimations()){a.pause();a.currentTime=at}
     if(!walletId)throw Error('no selected card');
     picked.click();
     const flights=document.getAnimations();
     for(const a of flights)a.pause();
     const head=details.querySelector('h3');
     if(!head||walletId)throw Error('no collapsed details');
     let overlap=0,first=-1,minGap=Infinity,visible=0;
     for(let frame=0;frame<=75;frame++){
      for(const a of flights)a.currentTime=frame*1000/120;
      const box=head.getBoundingClientRect();
      if(box.top>=innerHeight)continue;
      if(Number(getComputedStyle(details).opacity)<.01)throw Error('invisible bill actions');
      visible++;
      const max=Math.max(...cards.filter(c=>!c.classList.contains('covered')||!c.style.clipPath).map(c=>c.getBoundingClientRect().bottom));
      const gap=box.top-max;
      minGap=Math.min(minGap,gap);
      if(gap<-.5){overlap++;if(first===-1)first=frame}
     }
     output.push({n,idx,at,overlap,first,minGap:Number.isFinite(minGap)?+minGap.toFixed(2):null,visible});
     done();await tick();
     if(details.getAnimations().length>1)throw Error('overlapping detail animations');
    }
   }
   return output;
  },fx);
  const fail=rows.filter(r=>r.overlap),worst=Math.min(...rows.map(r=>r.minGap??Infinity));
  console.log(w,fx?'FX':'CNY','overlaps',fail.length,'min gap',worst,'first problem',fail[0]||'-');
  result.push({w,h,fx,rows});save('wallet-clearance-'+(process.argv[2]||'current'),result);
  assert.deepEqual(p.errors,[]);await p.close();
 }
 assert.ok(result.every(r=>r.rows.every(x=>x.overlap===0&&(x.minGap===null||x.minGap>=4))),'a card overlaps visible text below the wallet');
}).catch(err);
