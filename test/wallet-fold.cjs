// Run on the release entry point. Count real browser layout passes and button
// mutations instead of making a timing assertion on the speed of the test PC.
const {run,page,err,assert,save}=require('./lab6.cjs');
run(async browser=>{
  const p=await page(browser,393,851,{dpr:2.625,html:process.argv[3]});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Performance.enable');
  const layouts=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='LayoutCount').value;
  const results=[];
  for(const [n,kind] of [[1,'plain'],[3,'plain'],[4,'mixed'],[5,'plain'],[6,'mixed'],[8,'mixed'],[8,'fx'],[120,'mixed']]){
    await p.evaluate(async({n,kind})=>{
      const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const faces=[{},{},{skin:'sunflower'},{skin:'atelier',design:starterDesign('cmb')},{skin:'indigo'},{skin:'panda1'}];
      db={...F.emptyBook(),accounts:Array.from({length:n},(_,i)=>({
        id:'a'+i,name:'卡 '+(i+1),desc:'测试',balance:(i+1)*1000,...(kind==='plain'?{}:faces[i%faces.length])
      }))};
      if(kind==='fx')db.accounts[0].fx={USD:500};
      validateBook(db);walletId='';go('wallet');done();await tick();await tick();
      const cards=$$('.plastic');
      window.rest=cards.map(el=>box(el));
      cards[Math.min(2,n-1)].click();done();await tick();await tick();
    },{n,kind});
    const before=await layouts();
    const fold=await p.evaluate(async()=>{
      const cards=$$('.plastic'),card=$('.plastic.open'),stack=$('.stack'),start=box(card);
      const changes=new MutationObserver(()=>{});
      changes.observe(stack,{attributes:true,subtree:true,childList:true});
      const t=performance.now();card.click();
      const touched=new Set(changes.takeRecords().map(m=>m.target.closest('.plastic')).filter(Boolean)).size;
      changes.disconnect();
      const first=box(card),clickMs=+(performance.now()-t).toFixed(2);
      const effects=stack.getAnimations({subtree:true});
      const reflows=effects.filter(a=>a.effect.getKeyframes().some(k=>['height','top','maxHeight','width','left'].some(prop=>prop in k))).length;
      const moves=effects.filter(a=>cards.includes(a.effect.target)&&a.effect.getKeyframes().some(k=>k.transform));
      const ink=effects.filter(a=>card.contains(a.effect.target)&&a.effect.target.matches(".cardBody,.inkFooter")&&a.effect.getKeyframes().every(k=>Object.keys(k).every(p=>["opacity","offset","computedOffset","composite","easing"].includes(p))&&"opacity" in k));
      if(ink.length>1||moves.length+ink.length!==effects.length||moves.length!==new Set(moves.map(a=>a.effect.target)).size)throw Error("Unexpected or duplicate wallet effect");
      const returned=effects.some(a=>a.effect.target===card&&a.effect.getKeyframes().some(k=>k.transform));
      await Promise.all(effects.map(a=>a.finished));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const end=cards.map(el=>box(el));
      const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
      const overlap=Math.max(...end.slice(0,6).map(r=>document.elementsFromPoint(innerWidth/2,r[1]+18).filter(e=>e.matches('.plastic')).length));
      return {touched,clickMs,reflows,returned,overlap,totalEffects:effects.length,copyEffects:ink.length,cardEffects:moves.length,firstDelta:delta(start,first),
        restDelta:Math.max(...end.map((b,i)=>delta(b,window.rest[i]))),
        closed:walletId===''&&!$('.plastic.open')&&!$('.acctActions')&&cards.every(el=>el.getAttribute('aria-expanded')==='false')};
    });
    const count=(await layouts())-before;
    const rapid=await p.evaluate(async()=>{
      const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const cards=$$('.plastic'),pick=cards[Math.min(2,cards.length-1)];
      let jump=0,detailFlights=0;
      for(const target of [pick,pick,pick,cards[0],pick]){
        const before=box(target);
        target.click();
        const after=box(target);
        const movingMoney=$(".stack").getAnimations({subtree:true}).filter(a=>a.effect.target.matches(".cardBody,.inkFooter"));
        if(movingMoney.length>1||movingMoney.some(a=>{
          const frames=a.effect.getKeyframes(),open=target.classList.contains("open");
          const from=+frames[0].opacity,to=+frames.at(-1).opacity;
          return !target.contains(a.effect.target)||a!==target._wallet.ink||
            (open?to!==1||from>=to:to!==0||from<to);
        }))throw Error("Stale, reversed or duplicate ink animation");
        jump=Math.max(jump,...before.map((v,i)=>Math.abs(v-after[i])));
        detailFlights=Math.max(detailFlights,$('#walletDetails').getAnimations().length);
        for(const a of $('.stack').getAnimations({subtree:true})){
          a.pause();a.currentTime=145;
        }
      }
      done();await tick();await tick();
      const selected=walletId;
      $('#walletLead .collapseBtn[data-a^="expand:"]').click();
      done();await tick();await tick();
      const closeButton=!walletId&&!$('.plastic.open');
      pick.click();done();window.yubaiBack();done();await tick();await tick();
      return {jump,detailFlights,selected,closeButton,back:!walletId&&!$('.plastic.open')};
    });
    const result={n,kind,layouts:count,...fold,...rapid};
    console.log(JSON.stringify(result));results.push(result);
  }
  // Check the first lift and two returns. During those handoffs the
  // temporary crop must not leave a hole in the middle of the stack.
  const {gaps,lips}=await p.evaluate(async()=>{
    const book=db,tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    db={...db,accounts:db.accounts.slice(0,6)};walletId='';go('wallet');done();await tick();
    const counts=[],lips=[];
    for(const i of [2,5,0]){
      const card=$$('.plastic')[i];
      if(i!==0){card.click();done();await tick()}
      card.click();
      const animations=$('.stack').getAnimations({subtree:true});
      for(const a of animations)a.pause();
      for(const t of [16,32,66,100,150,210]){
        for(const a of animations)a.currentTime=t;
        const rects=$$('.plastic').map(el=>el.getBoundingClientRect());
        if(i===0){
          let lip=0;
          for(let y=rects[1].top+1;y<rects[2].top;y+=2){
            if(document.elementFromPoint(innerWidth/2,y)?.closest('.plastic')===$$('.plastic')[1])lip+=2;
          }
          lips.push(lip);
        }
        const start=Math.min(...rects.map(r=>r.top))+1;
        const end=Math.min(Math.max(...rects.map(r=>r.bottom))-1,$('nav').getBoundingClientRect().top-8);
        let blank=0;
        for(let y=start;y<end;y+=2)if(!document.elementsFromPoint(innerWidth/2,y).some(el=>el.matches('.plastic')))blank+=2;
        counts.push(blank);
      }
      done();await tick();
    }
    db=book;walletId='';go('wallet');done();await tick();return {gaps:counts,lips};
  });
  console.log('center gaps (px)',gaps);
  const ownership=await p.evaluate(async()=>{
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    // A fractional card boundary can move the hit target by one CSS pixel.
    const cards=$$('.plastic'),probe=()=>Array.from({length:530},(_,i)=>
      document.elementFromPoint(innerWidth/2,170+i)?.closest('.plastic')?.dataset.a||'');
    let stolen=0,lost=0;
    for(const i of [0,2,5]){
      const card=cards[i];
      for(const t of [0,32,85,115,700]){
        const start=probe();card.click();const first=probe();
        stolen+=start.filter((v,k)=>v&&v!==card.dataset.a&&first[k]===card.dataset.a).length;
        for(const a of $('.stack').getAnimations({subtree:true})){a.pause();a.currentTime=t}
        const up=probe();card.click();const down=probe();
        lost+=up.filter((v,k)=>v===card.dataset.a&&down[k]!==v).length;
        done();await tick();
      }
    }
    return {stolen,lost};
  });
  console.log('card ownership',ownership);
  // A sibling selector anchored to the lifted button can unexpectedly
  // invalidate the style of every empty slot, even on a nearby switch.
  const work=[];
  cdp.on('Tracing.dataCollected',e=>work.push(...e.value.filter(x=>x.name==='UpdateLayoutTree'&&x.args.elementCount)));
  await p.evaluate(async()=>{switchWallet('a1');done();await new Promise(resolve=>requestAnimationFrame(resolve))});
  await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline',transferMode:'ReportEvents'});
  await p.evaluate(()=>{switchWallet('a4');void document.body.offsetHeight;done()});
  const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');await complete;
  const styleCounts=work.map(e=>e.args.elementCount);
  console.log('nearby switch style recalculations',styleCounts);
  const interrupted=await p.evaluate(async()=>{
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve)),book=db,results=[];
    for(const count of [15,120])for(const ms of [60,112]){
      db={...book,accounts:book.accounts.slice(0,count)};walletId='';go('wallet');done();await tick();
      const main=$('#main'),cards=$$('.plastic'),last=cards.at(-1),first=cards[0];
      main.scrollTop+=box(last)[1]-320;await tick();await tick();
      last.click();done();await tick();last.click();
      for(const a of $('.stack').getAnimations({subtree:true})){a.pause();a.currentTime=ms}
      const before=box(last),tap=document.elementFromPoint(innerWidth/2,box(first)[1]+16)?.closest('.plastic');
      if(tap!==first)throw Error('First account not reachable during return');
      tap.click();
      const after=box(last),mounted=!!last.querySelector('.surface'),flights=last.getAnimations();
      const delta=Math.max(...before.map((v,i)=>Math.abs(v-after[i])));
      for(const a of flights){a.pause();a.currentTime+=50}
      const next=box(last)[1];
      done();await tick();await tick();
      const released=!last.getAnimations().length&&box(last)[1]>innerHeight&&
        (count===15||!last.querySelector('.surface'))&&walletId==='a0';
      results.push({count,ms,from:before[1],to:after[1],delta,mounted,moving:flights.length===1&&next>after[1],released});
    }
    db=book;return results;
  });
  console.log('interrupted returns',JSON.stringify(interrupted));
  const deep=[];
  for(const [count,index] of [[120,60],[120,119],[16,15],[15,14]])deep.push(await p.evaluate(async({count,index})=>{
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    db={...db,accounts:db.accounts.slice(0,count)};walletId='';go('wallet');done();await tick();
    const main=$('#main'),last=$$('.plastic')[index];
    // The desktop viewport includes the 15th slot in its preload buffer.
    // Returning to scroll zero must exactly restore the initial set of faces.
    const mounted=()=>$$('.plastic').filter(el=>el.querySelector('.surface')).map(el=>el.dataset.a);
    const cold={faces:mounted(),rect:box(last)};
    main.scrollTop+=box(last)[1]-340;await tick();await tick();
    last.click();done();await tick();await tick();
    const before=box(last);last.click();const first=box(last);
    const active=last.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>k.transform));
    const handoff=!!last.querySelector('.surface')&&active.length===1&&
      document.elementFromPoint(innerWidth/2,before[1]+before[3]*.75)?.closest('.plastic')===last;
    for(const a of active){a.pause();a.currentTime=200}
    const mid=box(last);
    done();await tick();await tick();
    const settled={faces:mounted(),rect:box(last)};
    const departed=main.scrollTop===0&&settled.rect[1]>innerHeight&&!last.getAnimations().length&&
      !$('.stack')._faces.returning;
    main.scrollTop+=box(last)[1]-340;await tick();await tick();
    const reachable=document.elementFromPoint(innerWidth/2,box(last)[1]+15)?.closest('.plastic')===last&&!!last.querySelector('.surface');
    return {count,index,before,first,mid,handoff,departed,reachable,cold,settled};
  },{count,index}));
  console.log('deep',JSON.stringify(deep));
  save('wallet-fold-'+(process.argv[2]||'current'),{results,gaps,lips,ownership,styleCounts,interrupted,deep});
  assert.deepEqual(p.errors,[]);
  for(const r of results){
    const tag=r.kind+' '+r.n;
    assert.equal(r.reflows,0,tag+' card labels should move without animating layout');
    assert.ok(r.layouts<=8,tag+' should not reflow every frame');
    assert.ok(r.touched<=32,tag+' should only rewrite buttons near the viewport');
    assert.ok(r.overlap<=2,tag+' hidden account surfaces should not extend through several other cards');
    assert.ok(r.cardEffects<=Math.min(22,r.n),tag+' each visible card needs at most one composited flight');
    assert.ok(r.returned&&r.closed&&r.closeButton&&r.back,tag+' click, collapse and back');
    assert.equal(r.selected,r.n===1?'a0':'a2');
    assert.ok(r.firstDelta<1.5&&r.jump<1.5&&r.restDelta<1.5,tag+' card rectangle must be continuous');
    assert.ok(r.detailFlights<=1,tag+' interrupted detail panels should have one owner');
  }
  for(const d of deep){
    assert.ok(d.handoff&&d.departed&&d.reachable,'A deep card should finish its local exit and remain reachable');
    assert.deepEqual(d.settled,d.cold,'A finished return must restore the cold-start faces and card rectangle');
    if(d.count>=16)assert.ok(!d.settled.faces.includes('expand:a'+d.index),'A face beyond the preload buffer must be released');
    assert.deepEqual(d.before,d.first);
    assert.ok(d.mid[1]>d.first[1]+20&&d.mid[1]<851+d.first[3],'A distant card moves out locally');
  }
  assert.ok(Math.max(...gaps)<=16,'No gap beyond the designed 12px space under the lifted card');
  assert.ok(Math.min(...lips)>12,'The next card should stay visible throughout the first pickup');
  assert.deepEqual(ownership,{stolen:0,lost:0},'A first frame must not steal or lose visible card pixels');
  assert.ok(styleCounts.length&&Math.max(...styleCounts)<120,'Nearby switches must not restyle all 120 account slots');
  for(const r of interrupted)assert.ok(r.delta<1.5&&r.mounted&&r.moving&&r.released,
    'A second tap must preserve the local exit and release it after landing: '+JSON.stringify(r));
}).catch(err);
