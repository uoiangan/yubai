// Keep the beginning of a wrapped reply reachable and the amount/controls stable.
const {run,page,assert,err}=require('./lab6.cjs');
run(async b=>{
 const out=[];
 for(const [w,h] of [[320,646],[360,800],[412,915]]){
  const p=await page(b,w,h,{html:process.env.ENTRY||'build/v03assets/index.html',reduce:true});
  await p.waitForSelector('.guide');
  await p.route(/^https?:/,r=>r.abort());
  await p.evaluate(()=>{act('guideDone');done()});
  for(const theme of ['light','dark'])for(const path of ['assistant','entry']){
   const checks=await p.evaluate(({theme,path})=>{
    const actions=(...names)=>{for(const name of names){act(name);done()}};
    dismiss();done();clearSentence();
    if(!saveBook({...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:0},{id:'cash',name:'现金',balance:0}]}))throw Error('fixture');
    render(false);done();
    if(path==='entry')actions('add');
    actions('assistant');
    const el=$('#reply'),input=$('#sentence'),saved=localStorage.getItem(key);
    const rows=[];
    const coords=()=>[input,$('#layer .primary'),$('#layer .sheet')].flatMap(c=>box(c));
    const before=coords();
    function check(name){
     done();
     const initial=el.scrollTop;el.scrollTop=0;
     const b=el.getBoundingClientRect();
     const edge=(i)=>{const r=document.createRange();r.setStart(el.firstChild,i);r.setEnd(el.firstChild,i+1);return r.getBoundingClientRect()};
     const clippedStart=b.top-edge(0).top;
     el.scrollTop=el.scrollHeight;
     const clippedEnd=edge(el.textContent.length-1).bottom-b.bottom;
     const jump=Math.max(...coords().map((n,i)=>Math.abs(n-before[i])));
     const overflow=el.scrollWidth-el.clientWidth;
     rows.push({name,initial,clippedStart,clippedEnd,overflow,jump,
       ok:initial<1&&clippedStart<1&&clippedEnd<1&&overflow<2&&jump<1.2&&sheet==='assistant'&&saved===localStorage.getItem(key)});
    }
    input.value='这一笔呢';input.dispatchEvent(new Event('input',{bubbles:true}));
    actions('localParse');check('local');
    explain('已停止识别，请检查当前文字。'.repeat(9));check('long');
    explain('新的提示，先看开头。'.repeat(12));check('new');
    explain('查询失败，号码为 AB'+'123456789'.repeat(11)+'，请重试。');check('unbroken');
    actions('back');if(path==='entry')actions('back');
    return rows;
   },{theme,path});
   for(const c of checks)out.push({w,theme,path,...c});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 const errors=out.filter(r=>!r.ok);
 console.log('Paths',out.length,'failed',errors.length,'first clipped',out.filter(r=>r.clippedStart>=1).length,
 'last clipped',out.filter(r=>r.clippedEnd>=1).length,'stale scroll',out.filter(r=>r.initial>=1).length,
 'width failures',out.filter(r=>r.overflow>=2).length,'peak jump',Math.max(...out.map(r=>r.jump)));
 console.log(errors.slice(0,4));assert.equal(errors.length,0);
}).catch(err);
