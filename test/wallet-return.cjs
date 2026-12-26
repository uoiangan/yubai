// Measure the real projected card and the plane that is actually painted on top.
// Sample the 120 Hz timeline including the last instant before the resting clip.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,+(process.env.W||393),+(process.env.H||851),{dpr:2.625,html:process.env.ENTRY});
 await p.waitForSelector('.guide');await p.evaluate(()=>{act('guideDone');done()});
 const results=[];
 for(const [n,index,prior=-1] of [[6,0],[6,1],[6,2],[6,4],[6,0,2],[6,2,0],[2,0],[3,1],[6,5],[1,0]]){
  await p.evaluate(async({n,index,prior,fx})=>{
   const tick=()=>new Promise(r=>requestAnimationFrame(r));
   const faces=[{},{skin:'sunflower'},{},{skin:'atelier',design:starterDesign('cmb')},{skin:'indigo'},{skin:'panda1'}];
   db={...F.emptyBook(),accounts:Array.from({length:n},(_,i)=>({id:'a'+i,name:'账户 '+(i+1),desc:'日常',balance:500+i*1000,...faces[i%faces.length]}))};
   if(fx&&n>1)db.accounts[1].fx={USD:500};
   validateBook(db);walletId='';go('wallet');done();await tick();await tick();
   const cards=$$('.plastic');window.saved=cards.map(box);
   if(prior>=0){cards[prior].click();done();await tick()}
   cards[index].click();done();await tick();await tick();
  },{n,index,prior,fx:!!process.env.FX});
  const b=await p.evaluate(()=>box('.plastic.open'));
  await p.touchscreen.tap(b[0]+b[2]/2,b[1]+25);
  const data=await p.evaluate(async index=>{
   const cards=$$('.plastic'),card=cards[index],next=cards[index+1],stack=$('.stack');
   const flights=stack.getAnimations({subtree:true}),mine=flights.find(a=>a.effect.target===card);
   for(const a of document.getAnimations()){a.pause();a.currentTime=0}
   if(!mine||walletId!=='')throw Error('Card did not enter a return');
   const firstZ=+getComputedStyle(card).zIndex,nextZ=next?+getComputedStyle(next).zIndex:0;
   const style=getComputedStyle(card),w=parseFloat(style.width),h=parseFloat(style.height);
   const area=stack.getBoundingClientRect();
   function edge(el,y){
    const m=new DOMMatrix(getComputedStyle(el).transform);
    const point=x=>{const p=m.transformPoint({x:x-w/2,y});return [area.left+w/2+p.x/p.w,area.top+p.y/p.w]};
    const a=point(0),b=point(w);return x=>a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
   }
   const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('.plastic');
   const end=mine.effect.getTiming().duration+mine.effect.getTiming().delay;
   const times=Array.from(new Set([...Array.from({length:77},(_,f)=>f*1000/120),end-1,end,end+1])).sort((a,b)=>a-b);
   const frames=[],flashes=[];
   const behind=cards.slice(0,index).flatMap(c=>Array.from(c.querySelectorAll('.cardBody>div,.inkFooter>span')).map(el=>({c,el})));
   for(const ms of times){
    for(const a of document.getAnimations())a.currentTime=ms;
    const top=edge(card,0),bottom=edge(card,h),front=next&&edge(next,0);
    let loss=0,own=0,cut=0,gap=0,overhang=0;
    for(const f of [.12,.32,.5,.68,.88]){
     const x=area.left+w*f,y=bottom(x)-3,hitEl=hit(x,y);
     const line=front?front(x):Infinity;
     if(hitEl!==card&&y<$('nav').getBoundingClientRect().top-2){
      loss++;
      if(!document.elementsFromPoint(x,y).includes(card))own++;
     }
     const sample=Math.min(line,bottom(x))-2;
     if(sample<$('nav').getBoundingClientRect().top-2&&hit(x,sample)!==card)cut++;
     if(front&&hit(x,line+4)===card)overhang++;
     if(front)gap=Math.max(gap,line-bottom(x));
    }
    const mid=innerWidth/2;
    for(const {c,el} of behind){
      const style=getComputedStyle(el.parentNode);
      if(style.visibility!=='visible'||+style.opacity===0)continue;
      const r=el.getBoundingClientRect();
      if(hit(r.left+10,r.top+r.height/2)===c)flashes.push([ms,c._index]);
    }
    let l=top(mid)+3,r=bottom(mid)+3;
    for(let j=0;j<9;j++){const m=(l+r)/2;if(hit(mid,m)===card)l=m;else r=m}
    const height=bottom(mid)-top(mid);
    frames.push({ms:+ms.toFixed(2),top:+top(mid).toFixed(1),h:+height.toFixed(1),visible:+(l-top(mid)).toFixed(1),next:front?+front(mid).toFixed(1):null,
      loss,own,cut,overhang,gap:+gap.toFixed(1),clip:getComputedStyle(card).clipPath});
   }
   const finalVisible=frames.at(-1).visible;
   for(const a of document.getAnimations())a.finish();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const rects=cards.map(box);
   const landed=Math.max(...rects.flatMap((r,i)=>r.map((v,k)=>Math.abs(v-saved[i][k]))));
   const maxDrop=Math.max(...frames.slice(1).map((f,i)=>frames[i].visible-f.visible));
   return {firstZ,nextZ,flashes:flashes.length,firstFlash:flashes[0],firstLoss:frames.find(f=>f.loss)?.ms??null,firstCut:frames.find(f=>f.own)?.ms??null,
     early:frames.filter(f=>f.ms<=200&&f.loss>0).length,cuts:frames.filter(f=>f.cut>0).length,
     front:frames.filter(f=>f.overhang>0).length,maxDrop:+maxDrop.toFixed(1),finalVisible,
     maxGap:Math.max(...frames.map(f=>f.gap)),landed,end,flightCount:flights.filter(a=>a.effect.target.classList.contains('plastic')).length,
     z:+getComputedStyle(card).zIndex,clip:getComputedStyle(card).clipPath,frames};
  },index);
  console.log(n,index,prior,'z',data.firstZ,data.nextZ,'loss/crop',data.firstLoss,data.firstCut,'early',data.early,'selfCut',data.cuts,'flashes',data.flashes,'maxDrop',data.maxDrop,'gap',data.maxGap,'last',data.finalVisible);
  results.push({n,index,prior,...data});
 }
 save('wallet-return-'+(process.argv[2]||'current'),results);assert.deepEqual(p.errors,[]);await p.close();
 for(const r of results){
  const label=r.n+' cards, index '+r.index+' after '+r.prior;
  assert.equal(r.early,0,label+' lower deck cuts into a lifted face before its descent has settled');
  assert.equal(r.flashes,0,label+' another account amount or footer flashes through the opening');
  assert.equal(r.cuts,0,label+' the card is cropped above the next natural edge');
  assert.ok(r.maxDrop<18,label+' the card cannot abruptly jump to its resting strip');
  assert.ok(r.landed<1.5&&r.z===r.index+1,label+' must land at its resting rectangle and depth');
  assert.ok(r.flightCount<=r.n,label+' needs at most one flight per card');
 }
}).catch(err);
