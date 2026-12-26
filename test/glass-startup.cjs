const {page,run,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const log=[];
 for(const [w,h,theme] of [[393,851,'light'],[320,646,'dark']]){
  const p=await page(browser,w,h,{dpr:2,html:process.env.ENTRY||'build/v03assets/index.html'});
  const samples=await p.evaluate(async theme=>{
    if(leapSession)endLeap(true);
    await new Promise(requestAnimationFrame);
    if(sheet==='guide')act('guideDone');
    db.theme=theme;render(false);done();
    const nav=$('#navigation'),lens=$('.navLens'),bar=$('#actionBar');
    const check=tag=>({tag,locked:nav.inert,filter:getComputedStyle($('nav'),'::before').backdropFilter,
      lens:getComputedStyle(lens).backdropFilter,tools:getComputedStyle(bar).backdropFilter,
      visible:getComputedStyle(nav).visibility==='visible'});
    const samples=[check('home')];
    $('#app').classList.add('nativeCover');
    if(!window.yubaiPrepareLanding(true))throw Error('Landing not prepared');
    for(const t of [0,205,295,410,525,630,705,820,854]){
      for(const a of leapSession.effects)a.currentTime=t;
      samples.push(check(t));
    }
    unlockLeap(leapSession);samples.push(check('unlocked'));
    endLeap(true);done();samples.push(check('dismissed'));
    replayLeap();samples.push(check('replay'));
    endLeap(true);done();
    $('#app').classList.add('nativeCover');window.yubaiPrepareLanding(false);samples.push(check('skip'));
    act('add');done();await new Promise(requestAnimationFrame);
    samples.push(check('covered'));
    act('dismiss');done();samples.push(check('back'));
    return samples;
  },theme);
  for(const s of samples){
    console.log(w,s.tag,s.locked,s.filter);
    if(s.tag==='covered'){
      assert.ok(s.locked);assert.equal(s.filter,'none');continue;
    }
    if(typeof s.tag==='number'||s.tag==='replay')assert.ok(s.locked,'intro must remain noninteractive');
    assert.ok(s.visible);
    assert.match(s.filter,/blur\(/,'the visible rail cannot expose unfiltered text during landing');
    assert.notEqual(s.lens,'none');assert.match(s.tools,/blur\(/);
  }
  assert.deepEqual(p.errors,[]);log.push({w,h,theme,samples});await p.close();
 }
 save('glass-startup-'+(process.argv[2]||'latest'),log);
 console.log('PASS glass already active at landing, skipped intro, replay, hidden sheet and dismissal');
}).catch(err);
