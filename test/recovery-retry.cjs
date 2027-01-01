const {run,assert,save,err}=require('./lab6.cjs');
const path=require('node:path'),{pathToFileURL}=require('node:url'),F=require('../src/core.js');
const entry=process.env.ENTRY||'build/v03assets/index.html';
run(async browser=>{
 const records=[];
 for(const width of [320,430]){
  for(const target of ['light','dark','corrupt','empty']){
   const p=await browser.newPage({viewport:{width,height:width===320?640:932},reducedMotion:width===320?'reduce':'no-preference'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const snapshot=JSON.stringify({...F.emptyBook(),theme:target==='light'?'light':'dark',budget:90123,
     accounts:[{id:'test',name:'离线测试',balance:60000}]});
   await p.addInitScript(({snapshot,native})=>{
    if(native)window.Yubai={dark(){},insets:()=>'[0,39,0,24,0]',motionEnabled:()=>true,tap(){},systemDark:()=>false};
    const k='yubai-ledger-v1',get=Storage.prototype.getItem,set=Storage.prototype.setItem;
    localStorage.setItem(k,snapshot);window.unread=true;window.writes=0;
    Storage.prototype.getItem=function(key){
     if(this===localStorage&&key===k&&unread)throw new DOMException('模拟暂时不可读','NotReadableError');
     return get.call(this,key);
    };
    Storage.prototype.setItem=function(key,val){
     if(this===localStorage&&key===k)writes++;
     return set.call(this,key,val);
    };
    window.change=text=>text===null?localStorage.removeItem(k):set.call(localStorage,k,text);
   },{snapshot,native:entry.endsWith('index.html')});
   await p.goto(pathToFileURL(path.resolve(entry)).href);
   await p.waitForSelector('#main .hero',{state:'attached',timeout:4000});
   const r=await p.evaluate(({target,snapshot})=>{
    const finish=()=>{for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished')a.finish()};
    const retry=()=>$('#layer [data-a="recover:retry"]');
    if(leapSession)endLeap(true);
    finish();act('settings');finish();
    if(!loadError||!retry())return {missing:true};
    const shown=!!$('#layer [data-a="recover:reset"]')||!!$('#layer [data-a="backup:confirmImport"]');
    const card=$('#layer .recoverCard');
    const clipped=card.scrollWidth>card.clientWidth+1||Array.from(card.querySelectorAll('button')).some(b=>b.scrollWidth>b.clientWidth+1);
    retry().click();finish();
    const stopped=!!loadError&&!!retry()&&writes===0;
    unread=false;
    const disk=target==='empty'?null:target==='corrupt'?'{bad':snapshot;
    change(disk);
    pendingDiskSync=true;
    retry().click();finish();
    const after={sheet,writes,view:displayMode,open:!!loadError,retry:!!retry(),canReset:!!$('#layer [data-a="recover:reset"]'),
      latest:lastSavedRaw===disk,pendingDiskSync,raw:loadErrorRaw===disk,kept:localStorage.getItem(key)===disk,
      budget:db.budget,count:db.accounts.length,stored:document.documentElement.dataset.theme,stale:!!$('#layer .leaving')};
    if(target==='corrupt'){
     change(snapshot);retry()?.click();finish();
     after.repaired=!loadError&&db.budget===90123&&displayMode==='dark'&&writes===0;
    }else{
     after.canEdit=saveBook({...db,budget:1500},true)&&writes===1;
    }
    return {target,shown,clipped,stopped,after};
   },{target,snapshot});
   assert.deepEqual(errors,[]);
   assert.ok(!r.missing,'need a retry action after a failed read');
   records.push({...r,width});await p.close();
  }
 }
 save('recovery-retry-'+(process.argv[2]||'current'),records);
 for(const r of records){
  const a=r.after,broken=r.target==='corrupt',empty=r.target==='empty';
  assert.equal(r.shown,false);assert.equal(r.clipped,false,r.width+' buttons');assert.equal(r.stopped,true);
  assert.equal(a.sheet,'settings');assert.equal(a.writes,0);assert.equal(a.kept,true);
  assert.equal(a.pendingDiskSync,false);assert.equal(a.open,broken);assert.equal(a.retry,broken);assert.equal(a.canReset,broken);
  assert.equal(a.stored,a.view);assert.equal(a.stale,false);
  if(broken){assert.equal(a.raw,true);assert.equal(a.repaired,true)}
  else{
   assert.equal(a.view,empty?'light':r.target);
   assert.equal(a.latest,true);assert.equal(a.budget,empty?0:90123);assert.equal(a.count,empty?0:1);
   assert.equal(a.canEdit,true);
  }
 }
 console.log('PASS',records.length,'failed reads, retries, read-only repair, blank storage, themes and button fit');
}).catch(err);
