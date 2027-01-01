// Exercise the actual keypad, hardware keyboard and the visible
// acknowledgement, including expired actions from an abandoned entry.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const mode of ['light','dark']){
  const p=await page(browser,320,570,{reduce:mode==='light',html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.route('https://**/*',route=>route.abort());
  await p.waitForSelector('.guide');
  await p.evaluate(mode=>{
   act('guideDone');done();
   if(!saveBook({...F.emptyBook(),accounts:[{id:'a',name:'测试',balance:90000,fx:{USD:10000}}]},true))throw Error('fixture');
   render(false);done();act('mode:'+mode);done();
   startEntry({from:'a'});done();
  },mode);
  const key=k=>p.locator('#layer .keypad [data-a="num:'+k+'"]').click();
  const typed=s=>p.keyboard.type(s);
  const snapshot=async stage=>{
   const s=await p.evaluate(()=>{done();
    const b=$('#toast.up button'),r=b?.getBoundingClientRect(),a=$('#amount')?.getBoundingClientRect();
    const t=$('#toast.up');
    return {mode:displayMode,expr,sheet,raw:$('#amount')?.firstElementChild?.textContent,warning:b?.dataset.a||'',
     hint:t?.textContent||'',canPress:!!b&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===b,
     topGap:t&&a?a.top-t.getBoundingClientRect().bottom:null,
     amount:db.rows.map(r=>r.amount),disk:JSON.parse(localStorage.getItem(key)).rows.map(r=>r.amount)};
   });
   records.push({stage,...s});assert.equal(s.mode,mode);assert.deepEqual(s.amount,s.disk);return s;
  };
  await typed('2.009');
  const first=await snapshot('precision');
  assert.deepEqual(first.amount,[]);assert.ok(first.canPress&&first.hint.includes('2')&&first.warning);
  await key('完成');
  assert.deepEqual((await snapshot('premature')).amount,[]);
  await key('erase');
  assert.equal((await snapshot('erased')).expr,'2.0');
  await key('3');await key('再记');
  const corrected=await snapshot('corrected');
  assert.deepEqual(corrected.amount,[203]);assert.equal(corrected.expr,'');
  await typed('88888888.88-11111111.1+9');
  const second=await snapshot('operator');
  assert.equal(second.expr,'88888888.88-11111111.1');
  assert.ok(second.canPress&&second.hint.includes('23')&&second.topGap>0);
  await p.evaluate(stale=>{act(stale);done()},first.warning);
  assert.equal((await snapshot('stale')).warning,second.warning);
  await p.evaluate(()=>{hideToast();done()});
  await p.evaluate(stale=>{act(stale);done()},second.warning);
  await key('完成');
  const expired=await snapshot('expired');
  assert.deepEqual(expired.amount,[203]);assert.ok(expired.canPress);
  if(process.env.DRAWER_PROOF)await p.screenshot({path:process.env.DRAWER_PROOF+'-key-'+mode+'.png'});
  await p.locator('#toast.up button').click();
  const accepted=await snapshot('accepted');
  assert.equal(accepted.warning,'');assert.equal(accepted.expr,second.expr);assert.deepEqual(accepted.amount,[203]);
  await key('完成');
  assert.deepEqual((await snapshot('final')).amount,[7777777778,203]);
  await p.evaluate(()=>{startEntry({from:'a'});done()});
  await typed('3.+5');await key('完成');
  const interrupted=await snapshot('unfinished decimal');
  assert.equal(interrupted.expr,'3.');assert.deepEqual(interrupted.amount,[7777777778,203]);
  await p.evaluate(()=>{act('back');done();startEntry({from:'a'});done()});
  await typed('6.72');await key('完成');
  assert.deepEqual((await snapshot('unrelated')).amount,[672,7777777778,203]);
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('entry-correct-'+(process.argv[2]||'current'),records);
 console.log('Correction and retention',records.length,'checks in both themes');
}).catch(err);
