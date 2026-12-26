// Run with the release assets. Pause real touchscreen-initiated flights and
// sample their timelines at 120 Hz (the even frames also sample 60 Hz).
const {run,page,err,save,assert}=require('./lab6.cjs');
const path=require('node:path');
const {PNG}=require(path.join(path.dirname(require.resolve('playwright-core')),'lib/utilsBundle.js'));

// Scan the rendered margins outside the widest face. A cropped box shadow
// stops in a straight line instead of fading continuously over these rows.
async function margins(p,opened){
  const {rects,limit}=await p.evaluate(opened=>({
    rects:$$('.plastic').slice(+opened).map(box).filter(r=>r[1]<innerHeight),
    limit:$('nav').getBoundingClientRect().top-24
  }),opened);
  if(!rects.length)return [];
  const {width,data}=PNG.sync.read(await p.screenshot({scale:'css'}));
  const left=Math.floor(Math.min(...rects.map(r=>r[0])))-3;
  const right=Math.ceil(Math.max(...rects.map(r=>r[0]+r[2])))+2;
  const start=Math.ceil(rects[0][1])+22,end=Math.min(limit,rects.at(-1)[1]+66);
  return [left,right].map(x=>{
    let peak=0,at=0;
    for(let y=start;y<=end;y++){
      const k=(y*width+x)*4;
      const jump=Math.abs(data[k+1]-data[k+1-4*width]);
      if(jump>peak){peak=jump;at=y}
    }
    return {x,at,peak};
  });
}
async function tap(p,expected,index=0){
  const [x,y,w]=await p.evaluate(index=>box($$('.plastic')[index]),index);
  await p.touchscreen.tap(x+w/2,y+20);
  const picked=await p.evaluate(()=>{
    const flights=$('.stack').getAnimations({subtree:true});
    for(const a of flights){a.pause();a.currentTime=0}
    window.flights=flights;
    return walletId;
  });
  assert.equal(picked,expected,'Tap at the exposed top of card one must reach it');
}
async function sample(p,action){
  return p.evaluate(action=>{
    const cards=$$('.plastic'),[card,next]=cards,stack=$('.stack').getBoundingClientRect();
    const mine=flights.filter(a=>a.effect.target===card);
    if(mine.length!==1)throw Error('Expected one card flight during '+action);
    const duration=mine[0].effect.getTiming().duration;
    const face=getComputedStyle(card),w=parseFloat(face.width),h=parseFloat(face.height);
    // Project both genuine straight edges, including the tilt. An axis-aligned
    // bounding box would incorrectly report gaps at the low side of the card.
    function edge(el,y){
      const m=new DOMMatrix(getComputedStyle(el).transform);
      function point(x){
        const p=m.transformPoint({x:x-w/2,y});
        return [stack.left+w/2+p.x/p.w,stack.top+p.y/p.w];
      }
      const a=point(0),b=point(w);
      return x=>a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
    }
    const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('.plastic');
    const cuts=[],overlaps=[];
    let minY=Infinity,maxY=-Infinity;
    const frames=Math.ceil(duration*120/1000);
    for(let frame=0;frame<=frames;frame++){
      const time=Math.min(frame*1000/120,duration);
      for(const a of flights)a.currentTime=time;
      const bottom=edge(card,h),front=next&&edge(next,0);
      const y=card.getBoundingClientRect().top;
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      for(const f of [.12,.28,.5,.72,.88]){
        const x=stack.left+w*f;
        const seam=next?front(x):Infinity;
        const end=Math.min(bottom(x),seam);
        // The first card must reach the next one, or its own actual bottom.
        // The second label should remain visible when the two overlap.
        if(hit(x,end-2)!==card)cuts.push([frame,f]);
        if(next&&hit(x,seam+4)===card)overlaps.push([frame,f]);
      }
    }
    return {action,duration,frames:frames+1,travel:+(maxY-minY).toFixed(2),
      cuts:cuts.length,overlaps:overlaps.length,firstCut:cuts[0],firstOverlap:overlaps[0]};
  },action);
}
run(async b=>{
  const p=await page(b,393,851,{dpr:2.625,html:process.argv[3]});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{act('guideDone');done()});
  const results=[];
  for(const [n,mode,skin,w=393,h=851,fx=false] of [
    [1,'light','plain'],[2,'dark','sample'],[3,'light','custom'],
    [6,'light','plain'],[6,'dark','photo'],[120,'light','sample'],[120,'dark','custom'],
    [2,'light','plain',320,646],[6,'dark','photo',360,800,true],[6,'light','custom',393,873,true]
  ]){
    if(p.viewportSize().width!==w){
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(()=>finishWalletTest());
    }
    await p.evaluate(async({n,mode,skin,fx})=>{
      const canvas=document.createElement('canvas');canvas.width=380;canvas.height=230;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#28668c';ctx.fillRect(0,0,380,230);
      const faces={plain:{},sample:{skin:'sunflower'},custom:{skin:'atelier',design:starterDesign('cmb')},
        photo:{skin:'photo',photo:canvas.toDataURL('image/jpeg')}};
      const mix=[faces[skin],faces.sample,faces.plain,faces.custom,{skin:'indigo'},{skin:'panda1'}];
      db={...F.emptyBook(),theme:mode,accounts:Array.from({length:n},(_,i)=>({
        id:'a'+i,name:'账户 '+(i+1),desc:'日常',balance:500+i*1000,...mix[i%mix.length]
      }))};
      if(fx)db.accounts[1].fx={USD:500};
      validateBook(db);theme();walletId='';go('wallet');done();
      window.finishWalletTest=async()=>{
        done();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      };
      await finishWalletTest();
    },{n,mode,skin,fx});
    const closed=await margins(p,false);
    const motions=[];
    await tap(p,'a0');motions.push(await sample(p,'lift'));await p.evaluate(()=>finishWalletTest());
    const opened=await margins(p,true);
    await tap(p,'');motions.push(await sample(p,'return'));await p.evaluate(()=>finishWalletTest());
    await tap(p,'a0');await p.evaluate(()=>{for(const a of flights)a.currentTime=42});
    await tap(p,'');motions.push(await sample(p,'reverse'));await p.evaluate(()=>finishWalletTest());
    // Switching from a different open account lifts the first card in front
    // of the deck. A reversal must not abruptly send that card to the back.
    let changed=0;
    if(n>1){
      const prior=Math.min(n-1,2);
      await tap(p,'a'+prior,prior);await p.evaluate(()=>finishWalletTest());
      await tap(p,'a0');
      const visible=await p.evaluate(()=>{
        for(const a of flights)a.currentTime=100;
        window.firstStrip=()=>Array.from({length:innerHeight},(_,y)=>
          document.elementFromPoint(innerWidth/2,y)?.closest('.plastic')===$('.plastic'));
        return firstStrip();
      });
      await tap(p,'');
      const after=await p.evaluate(()=>firstStrip());
      changed=after.filter((hit,y)=>hit!==visible[y]).length;
      await p.evaluate(()=>finishWalletTest());
    }
    const idle=await p.evaluate(()=>!walletId&&!$('.plastic.open')&&!$('.stack').getAnimations({subtree:true}).length);
    const row={n,mode,skin,w,h,fx,closed,opened,motions,changed,idle};results.push(row);
    console.log(w,n,mode,skin,fx?'FX':'CNY','reversal',changed,'shadow steps',closed.concat(opened).map(x=>x.peak),
      'cut/overlap points',motions.map(a=>[a.cuts,a.overlaps]));
  }
  save('wallet-edges-'+(process.argv[2]||'current'),results);
  assert.deepEqual(p.errors,[]);await p.close();
  for(const row of results){
    const label=row.w+'px '+row.n+' '+row.mode+' '+row.skin+(row.fx?' FX':'');
    assert.ok(row.idle,label+' did not settle');
    assert.equal(row.changed,0,label+' first card moved behind another on a switch reversal');
    for(const m of row.motions){
      assert.ok(m.duration>=500&&m.travel>1,label+' '+m.action+' needs the full motion');
      assert.equal(m.cuts,0,label+' '+m.action+' clipped away visible artwork');
      assert.equal(m.overlaps,0,label+' '+m.action+' covered the next card');
    }
    for(const e of row.closed.concat(row.opened))assert.ok(e.peak<=3,
      label+' abrupt shadow transition at '+e.x+','+e.at+' ('+e.peak+')');
  }
}).catch(err);
