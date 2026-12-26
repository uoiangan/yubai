// A second tap while returning must keep both the face and its text continuous.
// Compare the real computed opacity before and after each tap, including a
// second reversal while the label is still coming back.
const {run,page,err,assert,save}=require('./lab6.cjs');
run(async browser=>{
  const results=[];
  for(const [w,h,design,reduce] of [[393,851,false,false],[320,646,true,false],[393,851,false,true]]){
    const p=await page(browser,w,h,{dpr:2,reduce,html:process.env.ENTRY});
    await p.waitForSelector('.guide');
    const rows=await p.evaluate(async({design,reduce})=>{
      act('guideDone');done();
      db={...F.emptyBook(),accounts:Array.from({length:6},(_,i)=>({id:'a'+i,name:'卡'+(i+1),balance:(i+1)*500,
        ...(design?{skin:'atelier',design:starterDesign('cmb')}:{})}))};
      validateBook(db);walletId='';go('wallet');done();await new Promise(requestAnimationFrame);
      const stack=$('.stack'),cards=$$('.plastic'),data=[];
      const seek=t=>{for(const a of stack.getAnimations({subtree:true})){a.pause();a.currentTime=t}};
      for(const i of [0,1,3]){
        const card=cards[i],body=card.querySelector('.cardBody,.inkFooter');
        const alpha=()=>+getComputedStyle(body).opacity;
        for(const wait of [18,64,108,148,195,250,380,500]){
          card.click();done();
          card.click();seek(wait);
          const before=alpha();card.click();const up=alpha();
          const labels=()=>stack.getAnimations({subtree:true}).filter(a=>a.effect.target.matches('.cardBody,.inkFooter'));
          const count=labels().length,correct=labels().every(a=>a.effect.target===body);
          const samples=[up];
          for(let j=1;j<=24;j++){seek(j*1000/120);samples.push(alpha())}
          done();const end=alpha();card.click();done();
          card.click();done();card.click();seek(wait);card.click();seek(54);
          const mid=alpha();card.click();const down=alpha();seek(185);const gone=alpha();done();
          data.push({i,wait,before,up,end,count,correct,mid,down,gone,
            step:Math.max(...samples.slice(1).map((v,k)=>Math.abs(v-samples[k]))),
            monotone:samples.every((v,k)=>!k||v>=samples[k-1]-.001)});
        }
      }
      return data;
    },{design,reduce});
    assert.deepEqual(p.errors,[]);await p.close();
    const worst=Math.max(...rows.map(x=>Math.max(Math.abs(x.before-x.up),Math.abs(x.mid-x.down))));
    console.log(w,design?'footer':'amount',reduce?'reduced':'motion',rows.length,'cases, maximum discontinuity',worst);
    results.push({w,design,reduce,rows});
  }
  save('wallet-ink-'+(process.argv[2]||'current'),results);
  for(const {w,reduce,rows} of results)for(const x of rows){
    const tag=w+' card '+x.i+' at '+x.wait;
    if(!reduce){
      assert.ok(Math.abs(x.before-x.up)<.002,tag+' re-open should resume visible alpha');
      assert.ok(Math.abs(x.mid-x.down)<.002,tag+' second reversal should keep alpha');
      assert.ok(x.monotone&&x.step<.18,tag+' smooth fade in');
    }else assert.ok(x.up===1&&x.down===0&&x.count===0,tag+' direct change with reduced motion');
    assert.ok(x.end>.999&&x.gone<.001&&x.count<=1&&x.correct,tag+' no stale ink');
  }
}).catch(err);
