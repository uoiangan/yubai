// A new automatic debit can expire a preview without closing the active sheet.
const {run,page,err,assert}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,684,{html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const cases=await p.evaluate(()=>{
  const action=(...steps)=>{for(const s of steps){act(s);done()}};
  action('guideDone');
  const cases=[],older={...F.emptyBook(),budget:5000},oldNow=now;
  const content=JSON.stringify({format:'yubai-backup',schemaVersion:1,scope:'daily',ledger:older,sha256:sha256Hex(JSON.stringify(older))});
  for(const theme of ['dark','light'])for(const where of ['settings','budget','backup','theme','same','no-change','write-error']){
   dismiss();done();pendingBackupImport=null;go('home');done();
   today='2028-03-18';month=today.slice(0,7);now=()=>today;
   const start='2028-03-19',debit={id:'rent',name:'房租',amount:4300,start,period:1,from:'a',currency:'CNY',auto:true,autoFrom:start};
   if(!saveBook({...F.emptyBook(),budget:69000,accounts:[{id:'a',name:'测试',balance:70000}],theme,bills:[debit]}))throw Error('setup');
   render(false);done();action('settings','open:backup');
   handleBackupImportPayload('preview.json',content);done();
   if(!pendingBackupImport?.ledger)throw Error('no preview');
   if(['settings','budget','theme','same'].includes(where))action('back');
   if(where==='budget')action('budget');
   const active=$('#layer .sheet'),s=$('.sheet[data-screen=settings]:not(.leaving)');
   const segment=s.querySelector('[data-segment=mode]');
   const backup=()=>!!$('#layer [data-a="backup:confirmImport"]');
   const initial=s.textContent.includes('待确认恢复');
   if(!initial||sheet==='backup'&&!backup())throw Error('no prompt '+where);
   if(where==='write-error'){
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k===key)throw Error('simulated');return write.call(this,k,v)};
    now=()=>start;window.yubaiResume();done();
    Storage.prototype.setItem=write;
   }else if(['theme','same'].includes(where)){
    action('mode:'+(where==='same'?theme:theme==='dark'?'light':'dark'));
   }else{
    now=()=>where==='no-change'?today:start;
    window.yubaiResume();done();window.yubaiResume();done();
   }
   const changed=['settings','budget','backup','theme'].includes(where);
   const notice=s.textContent.includes('预览已失效');
   const summary=$('#layer .backupSummary')?.textContent||'';
   const retained=active===$('#layer .sheet')&&s.isConnected&&(where==='backup'||s.querySelector('[data-segment=mode]')===segment);
   const button=backup(),expired=!!pendingBackupImport?.expired;
   const ok=notice===changed&&expired===changed&&retained&&db.budget===69000
    &&db.rows.length===Number(['settings','budget','backup'].includes(where))
    &&(sheet!=='backup'||button!==changed&&summary.includes('本机账本有更新')===changed);
   cases.push({theme,where,expired,notice,button,retained,ok});
  }
  now=oldNow;return cases;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=cases.filter(x=>!x.ok);
 console.log(cases.length,'visible previews,',bad.length,'failures',bad.slice(0,4));
 assert.equal(bad.length,0,'invalid restore action or settings status remained on screen');
}).catch(err);
