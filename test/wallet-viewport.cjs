const {run,page,err,assert,save}=require('./lab6.cjs'),fs=require('node:fs');
run(async b=>{
 const results=[];
 for(const [w,h,dpr,reduce] of [[360,800,3,false],[412,915,2.625,false],[320,646,1,true]]){
  const p=await page(b,w,h,{dpr,reduce});
  await p.waitForSelector('.guide');
  const data=await p.evaluate(async()=>{
   const tick=()=>new Promise(ok=>requestAnimationFrame(ok));
   act('guideDone');done();
   const canvas=document.createElement('canvas');canvas.width=380;canvas.height=230;
   const g=canvas.getContext('2d');g.fillStyle='#215e87';g.fillRect(0,0,380,230);
   const photo=canvas.toDataURL('image/jpeg');
   db={...F.emptyBook(),accounts:Array.from({length:120},(_,i)=>({id:'a'+i,name:'测试卡 '+(i+1),balance:1000*(i+1),desc:'设备测试',...([{}, {skin:'atelier',design:starterDesign('cmb')},{skin:'sunflower'},{skin:'indigo'},{skin:'panda1'},{skin:'photo',photo}][i%6])}))};
   validateBook(db);go('wallet');done();await tick();await tick();
   const main=$('#main'),cards=$$('.plastic'),observations=[],blanks=[],misses=[];
   const visible=el=>el?.getClientRects().length&&getComputedStyle(el).visibility==='visible'&&getComputedStyle(el).contentVisibility!=='hidden';
   function sample(){
     const surfaces=cards.filter(el=>visible(el.querySelector('.surface'))).length;
     observations.push(surfaces);
     const frame=main.getBoundingClientRect();
     for(const card of cards){
      const rect=card.getBoundingClientRect();
      if(rect.top<frame.top||rect.top>frame.bottom-120)continue;
      if(!visible(card.querySelector('.surface')))blanks.push([main.scrollTop,card.dataset.a]);
      if(document.elementFromPoint(innerWidth/2,rect.top+18)?.closest('.plastic')!==card)misses.push([main.scrollTop,card.dataset.a]);
     }
   }
   for(const y of [0,150,597,815,1495,2355,3900,1260,6000,1e5]){
    main.scrollTop=y;await tick();await tick();sample();
   }
   const card=cards.at(-1);
   main.scrollTop+=card.getBoundingClientRect().top-350;await tick();await tick();sample();
   const rect=el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height]};
   const before=rect(card);act(card.dataset.a);const first=rect(card);
   done();await tick();await tick();sample();
   const last=rect(card);const active=walletId;
   const n=cards[2],neighbor=cards[3];
   const neighborY=rect(neighbor)[1]+17;
   const hit=()=>document.elementFromPoint(innerWidth/2,neighborY)?.closest('.plastic')?.dataset.a;
   const prior=hit();
   act(n.dataset.a);
   const overlap=hit()!==prior;
   const activeCount=$$('.stack .plastic').filter(card=>card.getAnimations().length).length;
   for(const a of n.getAnimations()){a.pause();a.currentTime=170}
   const mid=rect(n);
   act(cards[4].dataset.a);const next=rect(n);done();await tick();sample();
   const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
   return {max:Math.max(...observations),blanks,misses,active,overlap,activeCount,settled:last,firstDelta:delta(before,first),interrupt:delta(mid,next),before,first,selected:walletId};
  });
  results.push({w,reduce,...data});
  console.log(w,'active faces',data.max,'blank/miss',data.blanks.length,data.misses.length,'first Δ',data.firstDelta.toFixed(2),'interrupt Δ',data.interrupt.toFixed(2));
  if(w===360)await p.screenshot({path:'build/check07/mixed-wallet.png'});
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('mixed-wallet-'+(process.argv[2]||'current'),results);
 for(const r of results){
  assert.ok(r.max<=32,'The compositor must not paint 120 masked surfaces for one viewport');
  assert.deepEqual(r.blanks,[]);assert.deepEqual(r.misses,[]);
  assert.equal(r.active,'a119');assert.equal(r.selected,'a4');
  if(!r.reduce)assert.equal(r.overlap,false,'Lifting a strip should not replace its neighbor before motion starts');
  if(!r.reduce)assert.ok(r.firstDelta<1.5&&r.interrupt<1.5,'The complete card rectangle must survive pickup and interruption');
 }
}).catch(err);
