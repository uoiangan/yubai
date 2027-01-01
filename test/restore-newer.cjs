// Selecting a backup and confirming it may be separated by another full entry.
// A disk comparison alone does not distinguish the active window's own writes.
const {run,page,err,assert}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,800,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const cases=await p.evaluate(()=>{
  const action=(...names)=>{for(const name of names){act(name);done()}};
  action('guideDone');
  const cases=[];
  const seed={...F.emptyBook(),accounts:[{id:'a',name:'账户',balance:10100}],budget:8600};
  const older={...F.emptyBook(),budget:9900};
  const content=JSON.stringify({format:'yubai-backup',schemaVersion:1,scope:'daily',ledger:older,sha256:sha256Hex(JSON.stringify(older))});
  const pick=()=>{handleBackupImportPayload('prior.json',content);done();if(!pendingBackupImport?.ledger)throw Error('no preview')};
  const button=()=>!!$('#layer [data-a="backup:confirmImport"]');
  const read=()=>localStorage.getItem(key);
  let writes=0;
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){if(k===key)writes++;return set.call(this,k,v)};
  for(const theme of ['dark','light'])for(const kind of ['row','preference','same','failed','held','active','remote']){
   dismiss();done();go('home');done();pendingBackupImport=null;
   localStorage.removeItem(key);lastSavedRaw=null;
   if(!saveBook({...seed,theme}))throw Error('setup');
   render(false);done();action('settings','open:backup');pick();
   if(!button())throw Error('Missing confirmation');
   if(kind==='active'){
    if(!saveBook({...db,budget:20100}))throw Error('active');
   }else if(kind==='remote'){
    localStorage.setItem(key,JSON.stringify({...db,budget:21100}));
   }else{
    action('back','back');
    if(kind==='row'){
     startEntry({type:'out',from:'a',cat:'餐饮',date:today});done();
     action('num:2','num:完成');
     if(db.rows.length!==1||db.rows[0].amount!==200||F.balances(db).a!==9900)throw Error('post '+$('#toast').textContent);
    }
    if(kind==='preference')action('settings','hide','back');
    if(kind==='same'&&!saveBook({...db}))throw Error('unchanged');
    if(kind==='failed'&&saveBook({...db,rows:'invalid'},true))throw Error('invalid was saved');
    action('settings','open:backup');
   }
   const before=read(),count=writes,available=button();
   // Include a delayed click targeting a button which has since gone away.
   action('backup:confirmImport');
   const change=writes-count,restored=JSON.parse(read()).budget===9900,kept=read()===before;
   const notice=$('#toast').textContent+$('#layer').textContent;
   const warned=/重新选择|重新选取/.test(notice),expired=!button();
   const shouldProtect=['row','active','preference'].includes(kind);
   let ok=shouldProtect?kept&&!change&&warned&&expired&&(kind==='active'||!available):
    kind==='remote'?kept&&!change&&/其他窗口/.test(notice):available&&change===1&&restored;
   // Explicitly picking the file again should still work.
   if(shouldProtect&&ok){
    pick();action('backup:confirmImport');
    ok=writes===count+1&&JSON.parse(read()).budget===9900&&!pendingBackupImport;
   }
   cases.push({theme,kind,available,change,restored,kept,warned,expired,ok});
  }
  Storage.prototype.setItem=set;
  return cases;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=cases.filter(x=>!x.ok);
 console.log(cases.length,'restores,',bad.length,'failures',bad.slice(0,3));
 assert.equal(bad.length,0,'A preview must not silently override newer local entries');
}).catch(err);
