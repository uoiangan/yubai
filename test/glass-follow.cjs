const {page,run,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
  const log=[];
  for(const [w,h,theme] of [[393,851,'light'],[320,646,'dark']]){
    const p=await page(browser,w,h,{dpr:2,html:process.env.ENTRY||'build/v03assets/index.html'});
    const samples=await p.evaluate(async theme=>{
      if(leapSession)endLeap(true);
      const tick=()=>new Promise(requestAnimationFrame);await tick();
      if(sheet==='guide')act('guideDone');
      db.theme=theme;render(false);done();
      const sample=async(sel,start)=>{
        const host=$(sel),button=host.querySelector(start),r=host.getBoundingClientRect();
        const fire=(type,x,y)=>button.dispatchEvent(new PointerEvent(type,{isPrimary:true,bubbles:true,pointerId:20,button:0,pointerType:'touch',clientX:r.x+r.width*x,clientY:r.y+r.height*y}));
        if(sel==='[data-segment=mode]'){
          // A vertical move belongs to the sheet scroller, even on narrow screens.
          fire('pointerdown',.14,.53);fire('pointermove',.20,.12);
          if(segmentDrag||host.classList.contains('pressedGlass'))throw Error('vertical scroll kept a reflection');
          fire('pointercancel',.20,.12);
        }
        fire('pointerdown',.14,.53);fire('pointermove',.21,.53);
        const light=host.querySelector('.glassBeam>span');
        if(!light)throw Error('Moving contact reflection missing in '+sel);
        const frames=[];
        for(const [x,y] of [[.20,.21],[.22,.74],[.32,.42],[.49,.58],[.68,.49],[.86,.22],[.86,.74],[.65,.6],[.36,.5],[.18,.34]]){
          fire('pointermove',x,y);
          await tick();await tick();
          const g=getComputedStyle(light),a=host.getBoundingClientRect(),b=light.getBoundingClientRect();
          const px=(b.x+b.width/2-a.x)/a.width,py=(b.y+b.height/2-a.y)/a.height;
          frames.push({x,y,px,py,dx:Math.abs(px-x),dy:Math.abs(py-y),transform:g.transform,gradient:g.backgroundImage.includes('gradient')});
        }
        fire('pointercancel',.18,.34);await tick();done();
        if(+getComputedStyle(light.parentElement).opacity>.001||host.classList.contains('pressedGlass'))throw Error('reflection left after cancel');
        return {sel,frames};
      };
      const samples=[await sample('nav','button'),await sample('#actionBar','button')];
      act('settings');done();await tick();
      samples.push(await sample('[data-segment=mode]','button'));act('dismiss');done();
      return {samples,tab,sheet:!!sheet,gesture:!!(dockGesture||toolGlide||segmentDrag||lightTouch)};
    },theme);
    for(const s of samples.samples){
      const drift=Math.max(...s.frames.map(x=>Math.max(x.dx,x.dy)));
      assert.ok(drift<.055 && s.frames.every(f=>f.gradient),s.sel+': '+drift);
      console.log(theme,s.sel,'tracked',s.frames.length,'positions, max normalized offset',drift.toFixed(4));
    }
    assert.equal(samples.tab,'home');assert.equal(samples.sheet,false);assert.equal(samples.gesture,false);assert.deepEqual(p.errors,[]);
    log.push(samples);await p.close();
  }
  save('glass-follow-'+(process.argv[2]||'latest'),log);
  console.log('PASS contact highlights, reversals and cancellation');
}).catch(err);
