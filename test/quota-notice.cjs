// Exercise the existing storage watermark without allocating a large
// fixture. Only toast timers advance here. No real browser quota is filled.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const p=await page(browser,393,851,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
 await p.waitForSelector('.guide');
 const result=await p.evaluate(()=>{
  act('guideDone');done();hideToast();
  const schedule=window.setTimeout,cancel=window.clearTimeout;
  const jobs=new Map();let clock=0,id=80000000;
  window.setTimeout=(fn,ms,...args)=>{
   if(![320,4800,5500,6000].includes(ms))return schedule(fn,ms,...args);
   jobs.set(++id,{at:clock+ms,fn:()=>fn(...args)});return id;
  };
  window.clearTimeout=token=>{if(!jobs.delete(token))cancel(token)};
  function advance(ms){
   const end=clock+ms;
   for(let i=0;i<30;i++){
    const pair=Array.from(jobs).sort((a,b)=>a[1].at-b[1].at)[0];
    if(!pair||pair[1].at>end){clock=end;return}
    const [key,job]=pair;jobs.delete(key);clock=job.at;job.fn();
   }
   throw Error('Timer loop');
  }
  const toast=$('#toast'),records=[];
  const read=()=>({text:toast.inert?'':toast.textContent,canUndo:!!undo,token:toast.dataset.undo||'',warned:quotaWarned});
  const large=()=>checkStorageQuota(3500001);
  const small=()=>checkStorageQuota(2999999);
  try{
   for(const reason of ['undo','dismissed','error','small','near','duplicate','replaced','hidden']){
    hideToast();small();advance(8000);
    if(reason==='undo'||reason==='dismissed'||reason==='replaced'){
     undo=()=>db;notify('刚保存','undo','撤销',4800);
    }
    if(reason==='error')notify('校验错误','','',6000);
    if(reason==='hidden'){
     Object.defineProperty(document,'hidden',{value:true,configurable:true});
     document.dispatchEvent(new Event('visibilitychange'));
    }
    large();large();
    if(reason==='small')small();
    if(reason==='near')checkStorageQuota(3400000);
    advance(350);const early=read();
    if(reason==='hidden'){
     advance(7000);
     delete document.hidden;
     document.dispatchEvent(new Event('visibilitychange'));
     advance(350);
    }
    if(reason==='dismissed')hideToast();
    if(reason==='replaced')notify('导出失败','','',6000);
    advance(reason==='dismissed'?400:reason==='error'||reason==='replaced'?6500:reason==='undo'?4950:100);
    const late=read();
    advance(6000);large();advance(500);
    const repeat=read();
    records.push({reason,early,late,repeat});
   }
  }finally{window.setTimeout=schedule;window.clearTimeout=cancel}
  return records;
 });
 assert.deepEqual(p.errors,[]);await p.close();
 save('quota-notice-'+(process.argv[2]||'current'),result);
 const warning=s=>s.text.includes('本机存储空间接近上限');
 const failures=[];
 for(const {reason,early,late,repeat} of result){
  if(['undo','dismissed','replaced'].includes(reason)&&(!early.canUndo||!early.token||early.text!=='刚保存撤销'))failures.push(reason+' undo lost');
  if(reason==='error'&&early.text!=='校验错误')failures.push('error overwritten');
  if(reason==='hidden'&&(early.text||early.warned))failures.push('background delivery');
  if(['small','near'].includes(reason)){
   if(early.text||late.text||!warning(repeat))failures.push(reason+' outdated');
  }else{
   if(!warning(late)||!late.warned||late.canUndo||late.token)failures.push(reason+' missing');
   if(warning(repeat))failures.push(reason+' repeated');
  }
 }
 console.log('Quota scenarios',result.length,'failed',failures);
 assert.deepEqual(failures,[]);
}).catch(err);
