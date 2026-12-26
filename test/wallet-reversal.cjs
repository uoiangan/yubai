// Freeze a lift or return, reverse it, and compare the actually exposed
// pixels on both sides of that input. A stable transform alone is not enough:
// changing z-index or clip-path can still remove a strip of the moving face.
const {page,run,save,err,assert}=require('./lab6.cjs');
run(async browser=>{
 const results=[];
 for(const [w,h,fx] of [[393,851,false],[520,1170,true],[320,646,true]]){
  const p=await page(browser,w,h,{dpr:2.625,html:process.env.ENTRY});
  await p.waitForSelector('.guide');
  const rows=await p.evaluate(async fx=>{
   const tick=()=>new Promise(r=>requestAnimationFrame(r)),rows=[];
   act('guideDone');done();
   db={...F.emptyBook(),accounts:Array.from({length:6},(_,i)=>({id:'a'+i,name:'账户 '+i,desc:'测试',balance:100*i}))};
   if(fx)db.accounts[1].fx={USD:500};
   validateBook(db);walletId='';go('wallet');done();await tick();await tick();
   const cards=$$('.plastic');
   const seek=ms=>{for(const a of document.getAnimations()){a.pause();a.currentTime=ms}};
   function reverse(c,i,prior,ms,phase){
    seek(ms);
    const r=c.getBoundingClientRect(),positions=[];
    for(const x of [.1,.5,.9]){
     const col=r.left+r.width*x;
     for(let y=r.top+8;y<Math.min(innerHeight,r.bottom);y+=2)positions.push([col,y]);
    }
    const scan=()=>positions.map(([x,y])=>document.elementFromPoint(x,y)?.closest('.plastic')===c);
    const before=scan();c.click();const after=scan();
    const change=before.filter((v,k)=>v!==after[k]).length;
    rows.push({i,prior,ms,phase,change});
   }
   for(const i of [0,1,2,4]){
    const c=cards[i];
    for(const ms of [42,100,210,240,250,270,290,320,400,510]){
     for(const prior of [-1,i+1]){
      if(prior!==-1){cards[prior].click();done()}
      c.click();reverse(c,i,prior,ms,'close');done();
     }
     c.click();done();c.click();reverse(c,i,-1,ms,'reopen');done();c.click();done();
    }
   }
   return rows;
  },fx);
  const worst=Math.max(...rows.map(r=>r.change));
  console.log(w,h,fx?'FX':'CNY','cases',rows.length,'worst',worst,'first mismatch',rows.find(r=>r.change>2)||'-');
  results.push({w,h,fx,rows});assert.deepEqual(p.errors,[]);await p.close();
 }
 save('wallet-reversal-'+(process.argv[2]||'current'),results);
 // Allow a single boundary sample on either side of a fractional edge.
 for(const row of results)assert.ok(row.rows.every(r=>r.change<=2),'The visible edge jumps when the motion is reversed, width '+row.w);
}).catch(err);
