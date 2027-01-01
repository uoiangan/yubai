// Keep in-memory edits when another intent interrupts a confirmation or the user undoes it.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const checks=[];
 for(const [w,theme] of [[320,'light'],[320,'dark'],[412,'light'],[412,'dark']]){
  const p=await page(b,w,w>400?915:646,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  await p.waitForSelector('.guide');await p.route(/^https?:/,r=>r.abort());
  await p.evaluate(()=>{act('guideDone');done()});
  for(const name of ['entry','budget','assistant'])for(const op of ['cancel','undo','during','nested-save','manual-undo']){
   const result=await p.evaluate(({name,op,theme})=>{
    const actNow=(...names)=>{for(const n of names){act(n);done()}};
    const share=s=>{yubaiShare(s);done()};
    const fill=(q,s)=>{const c=$(q);c.value=s;c.dispatchEvent(new Event('input',{bubbles:true}))};
    dismiss();done();clearSentence();
    const accounts=[{name:'微信',id:'wx',balance:12000},{name:'现金',id:'cash',balance:5000}];
    if(!saveBook({...F.emptyBook(),accounts,theme,budget:25000}))throw Error('fixture');
    render(false);done();
    if(name==='entry'){actNow('add','num:9','num:+','num:2');fill('#note','自己先写的备注')}
    if(name==='budget'){actNow('settings','budget');fill('#limit','856.93')}
    if(name==='assistant'){actNow('assistant');fill('#sentence','原来的地铁7元')}
    const back=()=>{if(!sheet)return false;actNow('back');return true};
    const first='现金过路费5元';
    const second='微信午餐9元';
    let preserved=true,undoVisible=true,undos=0;
    share(first);
    if(op==='cancel'){back()}
    else if(op==='undo'||op==='manual-undo'){
     if(op==='undo')actNow('localParse','confirmDraft');
     else actNow('manualHere','num:完成');
     if(db.rows.length!==1||db.rows[0].amount!==500)throw Error('shared transaction was not saved');
     undoVisible=!!$('#toast.up [data-a="undo"]')&&typeof undo==='function';
     if(undoVisible){actNow('undo');undos++}
    }else{
     actNow('localParse');
     if(sheet!=='draft'||current.amount!==500)throw Error('initial draft');
     share(second);
     if(op==='nested-save')actNow('localParse','confirmDraft');else back();
     preserved=sheet==='draft'&&current.amount===500&&current.from==='cash';
     if(preserved)preserved=back()&&sheet==='assistant'&&inputText===first&&$('#sentence').value===first;
     if(preserved)back();
    }
    const original=name==='entry'?expr==='9+2'&&draft.note==='自己先写的备注'&&$('#note')?.value===draft.note:
      name==='budget'?$('#limit')?.value==='856.93'&&historyStack.at(-1)?.name==='settings':
      inputText==='原来的地铁7元'&&$('#sentence')?.value===inputText;
    const stored=JSON.parse(localStorage.getItem(key)),rightLedger=stored.budget===25000&&
     (op==='nested-save'?stored.rows.length===1&&stored.rows[0].amount===900&&stored.rows[0].from==='wx':!stored.rows.length);
    const reached=sheet===name&&original;
    return {ok:reached&&rightLedger&&preserved&&undoVisible,reached,rightLedger,preserved,sheet,undoVisible,undos};
   },{name,op,theme});
   checks.push({w,theme,name,op,...result});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const failures=checks.filter(r=>!r.ok);
 console.log(checks.length,'editor chains, lost',checks.filter(r=>!r.reached).length,'lost previous draft',checks.filter(r=>!r.preserved).length,'ledger mismatch',checks.filter(r=>!r.rightLedger).length,'undos',checks.reduce((n,c)=>n+c.undos,0),
 'failed',failures.length,failures.slice(0,3));
 assert.equal(failures.length,0);
}).catch(err);
