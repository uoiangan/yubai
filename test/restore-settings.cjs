// An inactive settings panel remains visible underneath the import confirmation.
// It must describe the new book without making the background interactive.
const {page,run,assert,err}=require('./lab6.cjs');
run(async b=>{
 const failures=[];let total=0;
 for(const [w,h] of [[320,646],[360,800],[412,915]]){
  for(const reduced of [false,true]){
   const p=await page(b,w,h,{reduce:reduced,html:process.env.ENTRY||'build/v03assets/index.html'});
   await p.waitForSelector('.guide');
   const checks=await p.evaluate(()=>{
    const actDone=name=>{act(name);done()};
    actDone('guideDone');
    const describe=el=>{
     const segment=el.querySelector('[data-segment=mode]');
     const values=[...el.querySelectorAll('button.opt')].map(x=>x.textContent);
     return {mode:segment.querySelector('.chosen').textContent,which:segment.style.getPropertyValue('--which'),
      pressed:[...segment.querySelectorAll('button')].map(x=>x.getAttribute('aria-pressed')),
      values,fish:el.querySelector('.identity b').innerHTML};
    };
    const out=[];
    for(const dark of [false,true])for(const hidden of [true,false]){
     const target={...F.emptyBook(),theme:dark?'dark':'light',budget:68000,hidden,mark:'dawn',haptics:false,
      accounts:[{id:'a',name:'现金',balance:90200}],
      bills:[{id:'cost',from:'a',name:'月租',currency:'CNY',amount:1200,period:1,start:today,auto:false}]};
     const content=JSON.stringify({format:'yubai-backup',schemaVersion:1,scope:'daily',ledger:target,sha256:sha256Hex(JSON.stringify(target))});
     if(!saveBook({...F.emptyBook(),theme:dark?'light':'dark',hidden:!hidden,budget:37600}))throw Error('seed');
     render(false);done();actDone('settings');
     const settings=$('#layer .sheet');
     settings.scrollTop=42;
     const startY=settings.scrollTop;
     actDone('open:backup');
     const panel=$('#layer .sheet');
     const open=()=>{handleBackupImportPayload('check.json',content);done();if(!pendingBackupImport)throw Error($('#toast').textContent)};
     const pending=()=>settings.textContent.includes('待确认恢复');
     open();const preview=pending();
     actDone('backup:cancelImport');const cancel=!pending();
     open();act('backup:confirmImport');
     const first=describe(settings);
     done();
     const stable=describe(settings),locked=settings.inert&&settings.getAttribute('aria-hidden')==='true'&&
       !settings.hasAttribute('aria-modal')&&!settings.querySelector('[id],[data-a]');
     const continuous=settings===$('#parents .sheet')&&panel===$('#layer .sheet')&&Math.abs(startY-settings.scrollTop)<1;
     const theme=document.documentElement.dataset.theme;
     const applied=!pendingBackupImport&&db.hidden===hidden&&db.theme===theme&&theme===target.theme&&db.bills.length===1;
     back();done();
     const after=describe($('#layer .sheet'));
     const same=JSON.stringify(first)===JSON.stringify(after)&&JSON.stringify(stable)===JSON.stringify(after);
     const protectedBudget=!hidden||stable.values.includes('每月预算••••');
     out.push({dark,hidden,preview,cancel,continuous,locked,applied,same,protectedBudget,old:first.mode,expected:after.mode});
     dismiss();done();
    }
    return out;
   });
   total+=checks.length;
   for(const result of checks){
    if(!['preview','cancel','continuous','locked','applied','same','protectedBudget'].every(k=>result[k]))failures.push({w,reduced,...result});
   }
   assert.deepEqual(p.errors,[]);await p.close();
  }
 }
 console.log(total,'settings behind restore,',failures.length,'failed',failures.slice(0,2));
 assert.equal(failures.length,0,'Visible settings must follow pending, cancelled and applied imports before back');
}).catch(err);
