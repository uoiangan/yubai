// A correction prompt should not absorb presses on the top controls of
// a short editor or obscure the amount being checked.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const [w,h,top,bot] of [[320,570,39,24],[320,544,21,20],[360,640,35,21],[393,851,42,23],[430,915,20,39]]){
  const p=await page(browser,w,h,{top,bot,reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:60000}]},true))throw Error('fixture');
   render(false);done();
  });
  for(const mode of ['light','dark']){
   records.push(...await p.evaluate(({w,h,mode})=>{
    dismiss();done();act('mode:'+mode);done();startEntry({from:'a'});done();
    const out=[];
    const center=b=>{
     const r=b.getBoundingClientRect();
     return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===b;
    };
    for(const s of ['1.234','123456789','2.1.','3.-','88888888.88-11111111.1+']){
     act('num:清空');for(const d of s)act('num:'+d);done();
     const t=$('#toast.up'),b=t?.querySelector('button'),rect=t.getBoundingClientRect();
     const blocked=$$('#layer .entryTop button,#layer .keypad button').filter(b=>!center(b)).map(b=>b.dataset.a);
     out.push({w,h,s,mode:displayMode,blocked,keep:b&&center(b),top:rect.top,lines:t.firstElementChild.getBoundingClientRect().height,
       gap:$('#amount').getBoundingClientRect().top-rect.bottom,spill:t.scrollWidth-t.clientWidth});
    }
    return out;
   },{w,h,mode}));
   if(process.env.DRAWER_PROOF&&w===320)await p.screenshot({path:process.env.DRAWER_PROOF+'-warning-'+h+'-'+mode+'.png'});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('key-warning-layout-'+(process.argv[2]||'current'),records);
 const failed=records.filter(r=>r.blocked.length||!r.keep||r.spill>1||r.gap<0||r.lines>26);
 console.log('Prompt locations',records.length,'failed',failed.length,'blocked',records.filter(r=>r.blocked.length).length,'max text height',Math.max(...records.map(r=>r.lines)));
 assert.deepEqual(failed.slice(0,1),[]);
}).catch(err);
