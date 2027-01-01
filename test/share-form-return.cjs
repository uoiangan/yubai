// A share is an interruption. It may open an assistant, never discard another amount.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const out=[];
 for(const [w,theme] of [[320,'light'],[320,'dark'],[412,'light'],[412,'dark']]){
  const p=await page(b,w,w>400?915:646,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  await p.waitForSelector('.guide');
  await p.route(/^https?:/,r=>r.abort());
  await p.evaluate(()=>{act('guideDone');done()});
  for(const name of ['entry','budget'])for(const via of ['back','confirm','twice','edit','manual','clipped']){
   const record=await p.evaluate(({theme,name,via})=>{
    const actNow=(...names)=>{for(const v of names){act(v);done()}};
    const fill=(q,text)=>{const f=$(q);f.focus();f.value=text;f.dispatchEvent(new Event('input',{bubbles:true}))};
    dismiss();done();clearSentence();
    const accounts=['微信','现金'].map((name,i)=>({name,id:i?'cash':'wx',balance:12500}));
    if(!saveBook({...F.emptyBook(),accounts,theme,budget:10000}))throw Error('fixture');
    render(false);done();
    const raw=localStorage.getItem(key);
    if(name==='entry'){actNow('add','num:7','num:+','num:5');fill('#note','原本的午餐')}
    else {actNow('settings','budget');fill('#limit','1234.56')}
    const original=sheet==='entry'?expr==='7+5'&&draft.note==='原本的午餐':$('#limit').value==='1234.56';
    if(!original)throw Error('unfinished editor was not set up');
    const sentence='现金地铁4元';
    yubaiShare(via==='clipped'?sentence.padEnd(360,' ')+'已撤销':sentence);done();
    const loaded=sheet==='assistant'&&$('#sentence').value.startsWith(sentence)&&localStorage.getItem(key)===raw;
    if(via==='twice'){yubaiShare('现金地铁6元');done();if($('#sentence').value!=='现金地铁6元')throw Error('second share missing')}
    if(via==='clipped'&&!$('#sentence').readOnly)throw Error('active overlong share');
    let submitted=false,manual=true;
    if(via==='confirm'||via==='edit'){
     actNow('localParse');
     if(sheet!=='draft'||current.amount!==400||current.from!=='cash')throw Error('wrong shared draft');
     if(via==='confirm'){actNow('confirmDraft');submitted=true}
     else{actNow('editDraft');manual=sheet==='entry'&&expr==='4';actNow('back','back','back')}
    }else if(via==='manual'){
     actNow('manualHere');manual=sheet==='entry'&&expr==='4'&&draft.from==='cash';
     if(manual)actNow('back','back');
    }else{if(!window.yubaiBack())throw Error('system back');done()}
    const restored=sheet===name&&(name==='entry'?expr==='7+5'&&draft.note==='原本的午餐'&&$('#note')?.value===draft.note:
       $('#limit')?.value==='1234.56'&&historyStack.at(-1)?.name==='settings');
    const unchanged=submitted?db.rows.length===1&&db.rows[0].amount===400&&db.rows[0].from==='cash':
      localStorage.getItem(key)===raw&&db.rows.length===0;
    return {loaded,restored,manual,unchanged,sheet,depth:historyStack.length,ok:loaded&&restored&&manual&&unchanged&&db.budget===10000};
   },{theme,name,via});
   out.push({w,theme,name,via,...record});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const bad=out.filter(r=>!r.ok);
 console.log(out.length,'interrupted forms, lost',out.filter(r=>!r.restored).length,'wrong shared amount',out.filter(r=>!r.manual).length,'failed',bad.length,bad.slice(0,3));
 assert.equal(bad.length,0);
}).catch(err);
