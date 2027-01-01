// A rejected keystroke followed by another digit or the submit key
// must never append a digit to the wrong term or save a truncated amount.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const cases=[];
 for(const [w,h] of [[320,570],[412,915]]){
  const p=await page(browser,w,h,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.route('https://**/*',route=>route.abort());
  await p.waitForSelector('.guide');await p.evaluate(()=>{act('guideDone');done()});
  for(const mode of ['light','dark']){
   const result=await p.evaluate(mode=>{
    const results=[];
    const type=s=>{for(const k of s)act('num:'+k);done();clearTimeout(inlineTimer)};
    for(const [name,amount,extra,action] of [
     ['operator','88888888.88-11111111.1','+2','num:完成'],
     ['decimal','88888888.8-11111111-10','.2','num:再记'],
     ['precision','10.09','9','num:完成'],
     ['integer','98765432','1','num:再记'],
     ['double decimal','2.1','.3','num:完成'],
     ['template','10.09','3','num:完成'],
     ['fx','10.09','3','fxPair'],
     ['background','12345678','9','num:完成'],
     ['swap','2.12','8','num:完成']
    ]){
     dismiss();done();
     if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:90000,fx:{USD:10000}}]},true))throw Error('fixture');
     render(false);done();act('mode:'+mode);done();
     startEntry({from:'a',...(name==='fx'?{currency:'USD'}:{})},name==='template'?0:-1);done();
     type(amount);type(extra);
     if(name==='background'){act('assistant');done();back();done()}
     if(name==='swap'){act('type:in');done()}
     hideToast();done();
     act(action);done();clearTimeout(inlineTimer);
     const disk=JSON.parse(localStorage.getItem(key)),toast=$('#toast'),keep=toast.querySelector('button');
     results.push({name,amount,sheet,mode:displayMode,expr,rows:db.rows.length,quick:db.quick.length,
       saved:disk.rows.length+disk.quick.length,visible:toast.classList.contains('up')&&!toast.inert,
       label:keep?.textContent,overflow:toast.scrollWidth-toast.clientWidth});
    }
    return results;
   },mode);
   cases.push(...result.map(r=>({w,...r})));
   if(process.env.DRAWER_PROOF&&w===320)await p.screenshot({path:process.env.DRAWER_PROOF+'-warning-'+mode+'.png'});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('entry-overflow-'+(process.argv[2]||'current'),cases);
 const failed=cases.filter(x=>x.sheet!=='entry'||x.rows||x.quick||x.saved||x.expr!==x.amount||!x.visible||x.label!=='保留当前值'||x.overflow>1);
 console.log('Rejected key followed by input',cases.length,'failures',failed.length,'saved',cases.filter(x=>x.saved).length);
 assert.deepEqual(failed.slice(0,1),[]);
}).catch(err);
