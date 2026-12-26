// Verify the contents of a descending face, not just its outer bounds.
// Its amount or footer must fade as a unit before another card reaches it.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,851,{dpr:2.625,html:process.env.ENTRY});
 await p.waitForSelector('.guide');
 const results=await p.evaluate(async()=>{
   act('guideDone');done();const tick=()=>new Promise(requestAnimationFrame),results=[];
   const seek=ms=>{for(const a of document.getAnimations()){a.pause();a.currentTime=ms}};
   for(const [index,pickup,design] of [[0,680],[1,680],[2,680,true],[3,680],[1,215],[0,215],[1,120],[5,680]]){
     const n=6;
     db={...F.emptyBook(),accounts:Array.from({length:n},(_,i)=>({id:'a'+i,name:'卡'+(i+1),desc:'个人',balance:1000*(i+1),...(design&&i===index?{skin:'atelier',design:starterDesign('cmb')}:{})}))};
     validateBook(db);walletId='';go('wallet');done();await tick();
     const cards=$$('.plastic'),card=cards[index],ink=card.querySelector('.cardBody,.inkFooter');
     const content=ink.querySelector('.digits,.networkIcon,.netWord')||ink;
     card.click();if(pickup>620){done();await tick()}else seek(pickup);
     card.click();seek(0);
     const samples=[],sliced=[],peek=[];
     const hit=(c,target)=>{
       const r=target.getBoundingClientRect();
       if(r.width<1||r.height<1)return 0;
       const x=r.x+Math.min(r.width/2,35);
       return [.21,.5,.79].filter(t=>document.elementFromPoint(x,r.top+r.height*t)?.closest('.plastic')===c).length;
     };
     for(let i=0;i<=74;i++){
       const ms=i*1000/120;seek(ms);
       const style=getComputedStyle(ink),alpha=style.visibility==='hidden'?0:+style.opacity;
       samples.push(alpha);
       if(alpha>.08){const visible=hit(card,content);if(visible>0&&visible<3)sliced.push([ms,alpha]);}
       for(const c of cards.slice(0,index)){
         const back=c.querySelector('.cardBody,.inkFooter'),s=getComputedStyle(back);
         if(s.visibility==='visible'&&+s.opacity>.06&&hit(c,back.querySelector('.digits')||back)>0)peek.push(ms);
       }
     }
     const faded=samples.findIndex(v=>v<=.01);
     results.push({index,pickup,design:!!design,sliced,peek,fadedMs:faded*1000/120,maxStep:Math.max(...samples.slice(1).map((v,i)=>Math.abs(v-samples[i]))),start:samples[0],end:samples.at(-1)});
     done();await tick();
   }
   return results;
 });
 save('wallet-content-'+(process.argv[2]||'current'),results);
 for(const x of results)console.log(x.index,x.pickup,'sliced',x.sliced.length,'rear',x.peek.length,'hidden at',Math.round(x.fadedMs),'step',x.maxStep.toFixed(2));
 assert.deepEqual(p.errors,[]);await p.close();
 for(const x of results){
   const tag=x.index+' @ '+x.pickup;
   assert.equal(x.sliced.length,0,tag+' visible glyphs cannot be sliced');
   assert.equal(x.peek.length,0,tag+' no flashes of rear amounts');
   if(x.index===5)assert.ok(x.end>.99,'the last card stays readable');
   else if(x.pickup>=210){
     assert.ok(x.start>.98&&x.end<.01&&x.maxStep<=.18,tag+' smooth fade');
     assert.ok(x.fadedMs>55&&x.fadedMs<=210,tag+' before overlap');
   }
 }
}).catch(err);
