// Only synthetic data in a fresh browser context. Simulate a read failure
// followed by a storage area that becomes readable again before confirmation.
const {run,assert,save,err}=require('./lab6.cjs');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const F=require('../src/core.js');
const entry=process.env.ENTRY||'build/v03assets/index.html';
const native=entry.endsWith('index.html');
run(async browser=>{
 const records=[];
 for(const action of ['reset','import']){
  for(const kind of ['transient','secondRead','persistent','corrupt','changed','invalid','valid']){
   const p=await browser.newPage({viewport:{width:393,height:851},reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const good=JSON.stringify({...F.emptyBook(),theme:'dark',accounts:[{id:'wx',name:'合成账户',balance:81100}]});
   const text=kind==='corrupt'||kind==='changed'?'{bad':kind==='invalid'?'{"theme":"dark","accounts":7}':good;
   await p.addInitScript(({text,kind,native})=>{
    if(native)window.Yubai={insets:()=>'[0,39,0,24,0]',motionEnabled:()=>false,dark(){},tap(){},systemDark:()=>false};
    const key='yubai-ledger-v1',get=Storage.prototype.getItem,set=Storage.prototype.setItem,parse=JSON.parse;
    localStorage.setItem(key,text);
    window.trace={reads:0,writes:0,decodes:0};
    Storage.prototype.getItem=function(k){
     if(this===localStorage&&k===key){
      trace.reads++;
      if(kind==='persistent'||(kind==='transient'&&trace.reads===1)||(kind==='secondRead'&&trace.reads===2))throw new DOMException('模拟读取失败','NotReadableError');
     }
     return get.call(this,k);
    };
    Storage.prototype.setItem=function(k,value){
     if(this===localStorage&&k===key)trace.writes++;
     return set.call(this,k,value);
    };
    JSON.parse=function(raw,...args){
     if(raw===text)trace.decodes++;
     return parse(raw,...args);
    };
    window.readRaw=()=>get.call(localStorage,key);
    window.replaceRaw=raw=>set.call(localStorage,key,raw);
   },{text,kind,native});
   await p.goto(pathToFileURL(path.resolve(entry)).href);
   await p.waitForSelector('#main .hero',{state:'attached',timeout:3500});
   const result=await p.evaluate(({kind,action,good})=>{
    const before={error:!!loadError,unchanged:loadErrorRaw===readRaw(),decodes:trace.decodes,
      valid:db.accounts[0]?.balance===81100,mode:displayMode,empty:db.accounts.length===0};
    if(kind==='valid')return {kind,action,before,...trace};
    const unsafe=saveBook(F.emptyBook(),true);
    if(kind==='changed')replaceRaw(good);
    const prior=readRaw();
    if(action==='import'){
     const replacement={...F.emptyBook(),budget:17800};
     const backup={format:'yubai-backup',scope:'daily',schemaVersion:1,ledger:replacement,sha256:sha256Hex(JSON.stringify(replacement))};
     handleBackupImportPayload('sample.json',JSON.stringify(backup));
     if(!pendingBackupImport)throw Error('Missing backup');
     act('backup:confirmImport');
    }else act('recover:confirmReset');
    return {kind,action,before,...trace,unsafe,kept:prior===readRaw(),error:!!loadError,code:lastSaveIssue?.code,
      pending:!!pendingBackupImport,budget:db.budget,message:$('#toast').textContent};
   },{kind,action,good});
   assert.deepEqual(errors,[]);records.push(result);await p.close();
  }
 }
 save('opening-recovery-'+(process.argv[2]||'current'),records);
 for(const r of records){
  const name=r.kind+' '+r.action;
  if(r.kind==='valid'){
   assert.equal(r.before.valid,true);assert.equal(r.before.decodes,1);assert.equal(r.before.mode,'dark');
   assert.equal(r.before.error,false);assert.equal(r.writes,0);continue;
  }
  assert.equal(r.before.error,true,name);assert.equal(r.before.empty,true,name);assert.equal(r.unsafe,false);
  if(['corrupt','invalid'].includes(r.kind)){
   assert.equal(r.before.unchanged,true,name);assert.equal(r.before.decodes,1,name);
   assert.equal(r.writes,1,name);assert.equal(r.error,false,name);assert.equal(r.budget,r.action==='import'?17800:0,name);
  }else{
   assert.equal(r.kept,true,name+' overwrote an unread or changed ledger');
   assert.equal(r.writes,0,name);assert.equal(r.error,true,name);
   assert.equal(r.pending,r.action==='import',name);
   assert.match(r.message,/读取|核对|刷新/,name);
  }
 }
 console.log('PASS',records.length,'startup, single parse, refusal to overwrite, explicit recovery and backup confirmation cases');
}).catch(err);
