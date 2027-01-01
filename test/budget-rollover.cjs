// The entry field must survive a resume even when a bill changes all totals.
const {run,page,err,assert}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,360,502,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const cases=await p.evaluate(()=>{
  const action=(...names)=>{for(const name of names){act(name);done()}};
  action('guideDone');
  const cases=[],original=now;
  for(const theme of ['dark','light']){
   for(const [before,after,days,auto] of [
    ['2027-12-31','2028-01-01',31,true],['2028-01-31','2028-02-01',29,true],
    ['2028-02-28','2028-02-29',1,false],['2028-02-29','2028-03-01',31,false],
    ['2028-04-09','2028-04-09',22,true],['2028-04-09','2028-04-09',22,false]
   ])for(const draft of ['1234.56','800+20','32.333','hidden']){
    dismiss();done();go('home');done();today=before;month=before.slice(0,7);
    const plan={id:'ticket',name:'月卡',icon:'generic',start:after,period:1,currency:'CNY',amount:2200,from:'a',auto,...(auto?{autoFrom:after}:{})};
    const extra={...plan,id:'extra',name:'月租',start:after,auto:false,amount:1300};delete extra.autoFrom;
    const hidden=draft==='hidden';
    if(!saveBook({...F.emptyBook(),theme,hidden,accounts:[{id:'a',name:'测试账户',balance:300000}],budget:50000,bills:[plan,extra]}))throw Error('setup');
    render(false);done();action('settings','budget');
    const input=$('#limit'),panel=$('#layer .sheet'),container=panelScroll(panel);
    const read=()=>Array.from(panel.querySelectorAll('.pair b'),x=>x.textContent);
    input.focus();input.value=hidden?'1234.56':draft;input.dispatchEvent(new Event('input',{bubbles:true}));
    input.setSelectionRange(1,3);container.scrollTop=30;
    const scroll=container.scrollTop,was=read(),value=input.value;
    now=()=>after;window.yubaiResume();done();
    const actual=read(),budget=draft==='800+20'?82000:draft==='32.333'?null:123456;
    const expected=[money(auto?2200:0),money(auto?1300:3500),days+' 天',budget?money(Math.floor((budget-3500)/days)):'—'];
    window.yubaiResume();done();
    const stable=sheet==='budget'&&$('#layer .sheet')===panel&&$('#limit')===input&&value===input.value
     &&document.activeElement===input&&input.selectionStart===1&&input.selectionEnd===3&&container.scrollTop===scroll;
    const ok=stable&&today===after&&db.rows.length===Number(auto)&&db.budget===50000
     &&JSON.stringify(expected)===JSON.stringify(actual)&&JSON.stringify(expected)===JSON.stringify(read());
    cases.push({theme,before,after,draft,auto,expected,actual,was,stable,rows:db.rows.length,ok});
   }
  }
  now=original;
  return cases;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 const bad=cases.filter(x=>!x.ok);
 console.log(cases.length,'budget resumes,',bad.length,'failures',bad.slice(0,2));
 assert.equal(bad.length,0,'keep edited budget field while updating the current month and debits');
}).catch(err);
