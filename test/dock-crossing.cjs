// Exercise the actual compositor. A moving bead must never lens the center
// button's circular rim into a second crescent beside the original.
const {page,run,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const [w,h,theme] of [[393,851,'light'],[320,646,'dark']]){
  const p=await page(browser,w,h,{dpr:2,html:process.env.ENTRY||'build/v03assets/index.html'});
  const {clip,cx,cy,r}=await p.evaluate(async theme=>{
   if(leapSession)endLeap(true);
   await new Promise(requestAnimationFrame);
   if(sheet==='guide')act('guideDone');
   db.theme=theme;render(false);go('calendar');done();
   const nav=$('nav'),lens=$('.navLens'),core=$('.navCore');
   const b=core.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   const clip={x:Math.floor(x)-60,y:Math.floor(y)-34,width:120,height:68};
   go('report');
   for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1){
    if(nav.contains(a.effect.target))a.pause();else a.finish();
   }
   const anims=nav.getAnimations({subtree:true}),trip=lens.getAnimations().find(a=>a.id==='dockTrip');
   window.seek=t=>{for(const a of anims)a.currentTime=t*trip.effect.getTiming().duration};
   return {clip,cx:x-clip.x,cy:y-clip.y,r:b.width/2};
  },theme);
  await p.waitForTimeout(180);
  const shot=async()=>(await p.screenshot({clip})).toString('base64');
  const frames=[];
  let rest;
  for(const t of [0,.17,.22,.26,.29,.32,.35,.38,.42,.47,.65]){
   await p.evaluate(t=>seek(t),t);
   const normal=await shot();rest??=normal;
   // Change only the color of the circular face, leaving all shadows and
   // other layers identical. An unaffected pixel outside its disk cannot change.
   const marker=await p.addStyleTag({content:'nav .navCore{background:#ff00b0!important}'});
   const marked=await shot();await marker.evaluate(el=>el.remove());
   frames.push(await p.evaluate(async ({cx,cy,r,normal,marked,t,rest})=>{
    async function pixels(data){
     const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
     const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
     const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return ctx.getImageData(0,0,c.width,c.height);
    }
    const A=await pixels(normal),B=await pixels(marked),s=A.width/120;
    const base=await pixels(rest);
    let leaked=0,inside=0,flare=0,bend=0,lit=0,lightX=0;
    for(let i=0;i<A.data.length;i+=4){
     const d=Math.hypot((i/4%A.width+.5)/s-cx,(Math.floor(i/4/A.width)+.5)/s-cy);
     if(d<r-3){
      const delta=A.data[i+1]-base.data[i+1];
      bend=Math.max(bend,-delta);flare=Math.max(flare,delta);
      if(delta>=8){lit++;lightX+=(i/4%A.width+.5)/s-cx}
     }
     if(Math.abs(A.data[i+1]-B.data[i+1])>35){
      if(d>r+1)leaked++;
      if(d<r-1)inside++;
     }
    }
    return {t,leaked,inside,flare,bend,lit,lightX:lightX/(lit||1)};
   },{cx,cy,r,normal,marked,t,rest}));
  }
  await p.evaluate(()=>done());
  await p.locator('nav [data-a="tab:home"]').press('Enter');
  assert.equal(await p.evaluate(()=>tab),'home');
  const scrub=await p.evaluate(()=>{
   done();
   const nav=$('nav'),lens=$('.navLens'),target=nav.querySelector('button'),light=$('.navCore i');
   const sample={count:0,over:0,drift:0,jump:0};
   const pose=()=>{
    const x=lensPose(lens).x;
    if(light&&Math.abs(x-2)<.9){
     const glow=lensPose(light).x;
     sample.drift=Math.max(sample.drift,Math.abs(glow-(x-2)));sample.over++;
    }
    sample.count++;
    return x;
   };
   // Inspect actual interpolated transforms on both sides of each keyframe,
   // including a new trip begun part-way through a previous one.
   const trip=(to,n,previous)=>{
    nav.querySelectorAll('button')[to].click();
    const animations=nav.getAnimations({subtree:true});
    const time=animations.find(a=>a.id==='dockTrip').effect.getTiming().duration;
    for(const a of animations)a.pause();
    let x;
    for(let i=0;i<=n;i++){
     for(const a of animations)a.currentTime=i*time/240;
     x=pose();
     if(!i&&previous!==undefined)sample.jump=Math.max(sample.jump,Math.abs(x-previous));
    }
    return x;
   };
   for(const [from,to] of [[0,4],[4,0]]){
    go(pathsTabs[from]);done();trip(to,240);done();
    go(pathsTabs[from]);done();const x=trip(to,78);trip(from,240,x);done();
   }
   go('home');done();
   const b=target.getBoundingClientRect(),start=b.x+b.width/2;
   const evt=i=>({currentTarget:nav,target,isPrimary:true,button:0,pointerId:50,pointerType:'touch',
    clientX:start+i*b.width,clientY:b.y+b.height/2,timeStamp:performance.now()});
   const size=()=>box('nav .add')[2]/box(nav)[2],initial=size();
   dockDown(evt(0));dockMove(evt(.17));done();
   const d=dockGesture;paintDock(d,d.at+300);
   const far=size();
   for(const end of [2.46,1.47,4,0,2]){
    const from=d.target;
    for(let i=1;i<=84;i++){
     dockMove(evt(from+(end-from)*i/84));paintDock(d,d.clock+1000/120);pose();
    }
   }
   const hold=pose();
   dockUp(evt(2),false);
   for(const a of nav.getAnimations({subtree:true})){a.pause();a.currentTime=0}
   const release=pose();done();
   return {initial,far,...sample,hold,release,tab,sheet};
  });
  checks.push({theme,w,frames,scrub});
  console.log(theme,w,frames.map(x=>x.leaked),scrub);
  await p.tap('nav .add');
  assert.equal(await p.evaluate(()=>sheet),'assistant');
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('dock-crossing',checks);
 for(const {frames,scrub} of checks){
  assert.ok(frames.every(f=>f.inside>1200),'the contrasting marker must be visible');
  assert.ok(frames.every(f=>f.leaked===0),'the center button leaked through the moving optical rim');
  assert.ok(Math.abs(scrub.initial-scrub.far)<.001,'a distant drag shrinks the shortcut before the lens ever reaches it');
  assert.ok(scrub.over>200&&scrub.drift<.001,'the highlight must follow the bead continuously, even during reversal');
  assert.ok(scrub.jump<.001&&Math.abs(scrub.hold-scrub.release)<.001,'interrupted motion lost the rendered pose');
  assert.equal(scrub.tab,'home');assert.equal(scrub.sheet,'');
  assert.ok(frames.every(f=>f.bend<9),'the dark edge of the bead cuts through the star');
  const lit=frames.filter(f=>f.lit>300);
  assert.ok(lit.length>=6&&lit.every((f,i)=>!i||f.lightX>lit[i-1].lightX),'the light should sweep in one direction');
  assert.ok(frames.every(f=>f.flare<60),'the moving reflection is washing out the shortcut');
  assert.ok(frames.some(f=>f.lit>120&&f.lightX<-3)&&frames.some(f=>f.lit>120&&f.lightX>3),'missing transmitted light on entry or exit');
 }
}).catch(err);
