// A bad ledger must not reveal parse fragments or turn the error drawer
// into the opposite palette. The system setting can disagree with Android's
// last saved manual appearance.
const {run,assert,save,err}=require('./lab6.cjs');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const entry=process.env.ENTRY||'build/v03assets/index.html',native=entry.endsWith('index.html');
run(async browser=>{
 const results=[];
 for(const dark of [true,false])for(const kind of ['json','denied','structure','auto']){
  const mode=dark?'dark':'light',manual=kind!=='auto';
  const p=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce',colorScheme:native?(dark?'light':'dark'):mode});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(({mode,kind,manual,native,dark})=>{
   window.bridge=[];window.remembered=[];window.opening=[];
   if(native)window.Yubai={insets:()=>'[0,39,0,24,0]',motionEnabled:()=>false,systemDark:()=>manual?!dark:dark,
     appearanceMode:()=>manual?mode:'auto',dark:value=>bridge.push(value),rememberAppearance:v=>remembered.push(v),tap(){}};
   const observe=new MutationObserver(events=>{
    for(const ev of events)if(ev.oldValue)opening.push(ev.oldValue);
   });
   observe.observe(document,{subtree:true,attributeOldValue:true,attributeFilter:['data-opening']});
   const key='yubai-ledger-v1';
   const raw=kind==='structure'?JSON.stringify({version:1,theme:mode,accounts:null,rows:[]}):'TOKEN_PRIVATE_731';
   localStorage.setItem(key,raw);
   const get=Storage.prototype.getItem;
   window.intact=()=>get.call(localStorage,key)===raw;
   if(kind==='denied')Storage.prototype.getItem=function(k){
    if(this===localStorage&&k===key)throw new DOMException('模拟读取失败','NotReadableError');
    return get.call(this,k);
   };
  },{mode,kind,manual,native,dark});
  await p.goto(pathToFileURL(path.resolve(entry)).href);
  await p.waitForSelector('#main .hero',{state:'attached',timeout:3500});
  const result=await p.evaluate(()=>{
   const notice=$('#toast').textContent;
   act('settings');
   const panel=$('#layer .recoverCard'),start=displayMode;
   const leaked=/TOKEN_PRIVATE/.test([notice,loadError,loadErrorDetail,panel.textContent].join(' '));
   panel.querySelector('[data-a="recover:retry"]').click();
   return {start,after:displayMode,bridge,remembered,opening,leaked,
     error:!!loadError,intact:intact(),shown:!!$('#layer .recoverCard'),palette:document.documentElement.dataset.theme};
  });
  assert.deepEqual(errors,[]);results.push({mode,kind,...result});await p.close();
 }
 save('recovery-theme-'+(process.argv[2]||'current'),results);
 for(const r of results){
  assert.deepEqual(r.opening,[r.mode],r.kind+' startup');
  assert.equal(r.start,r.mode);assert.equal(r.after,r.mode);assert.equal(r.palette,r.mode);
  assert.equal(r.leaked,false,r.kind+' raw input displayed in the recovery error');
  assert.equal(r.intact,true);assert.equal(r.error,true);assert.equal(r.shown,true);
  assert.deepEqual(r.remembered,[]);
  assert.deepEqual(r.bridge,native?[r.mode==='dark']:[]);
 }
 console.log('PASS',results.length,'recovery opening, setting, retry, no raw text or appearance write');
}).catch(err);
