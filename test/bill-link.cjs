const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const checks=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const results=await p.evaluate(theme=>{
   act('guideDone');done();today='2027-01-01';month='2027-01';
   const action=a=>{act(a);done()};
   const initial=(auto,start)=>({...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:10000}],
    bills:[{id:'svc',name:'视频',icon:'wyy',start,period:1,currency:'CNY',amount:2000,from:'wx',auto,...(auto?{autoFrom:today}:{})}],
    rows:[{id:'r',type:'out',cat:'订阅',note:'视频',from:'wx',date:today,time:'09:00',amount:2000}]});
   const output=[];
   for(const kind of ['manual','early','matched','posted']){
    const due=kind==='early'?'2027-01-15':today;
    let base=initial(kind!=='manual',due);
    if(kind==='posted')base.rows=[];
    if(kind==='matched'||kind==='posted')base=F.postDue(base,today).book;
    if(!saveBook(base,true))throw Error('Could not save isolated fixture');
    render(false);done();
    if(kind==='early'||kind==='manual'){
     action('bill:svc:'+due);action('payBill');
     if(sheet!=='billMatch')throw Error('Expected matching sheet, got '+sheet);
     action('linkBillRow');
    }
    const r=db.rows[0];
    if(!r.bill||r.due!==due||F.balances(db).wx!==8000)throw Error('Failed to link');
    action('requestDelete:'+r.id);
    const prompt=$('#layer .verifyDelete p').textContent;
    action('deleteRow');
    const balance=F.balances(db).wx;
    const future=F.postDue(db,due),pending=F.upcoming(db,today,1)[0];
    action('undo');const restored=F.balances(db).wx;
    output.push({theme,kind,prompt,balance,added:future.added,pending:pending?.date,restored,rows:db.rows.length,afterUndo:F.postDue(db,due).added});
    dismiss();done();
   }
   return output;
  },theme);
  assert.deepEqual(p.errors,[]);await p.close();checks.push(...results);
 }
 save('bill-link-'+(process.argv[2]||'current'),checks);
 for(const r of checks){
  assert.equal(r.balance,10000);assert.equal(r.restored,8000);assert.equal(r.rows,1);assert.equal(r.afterUndo,0);
  assert.equal(r.added,r.kind==='early'?1:0);
  if(r.kind==='manual'){
   assert.equal(r.pending,'2027-01-01');assert.doesNotMatch(r.prompt,/不会补回/);assert.match(r.prompt,/待扣|待记/);
  }else if(r.kind==='early'){
   assert.equal(r.pending,'2027-01-15');assert.doesNotMatch(r.prompt,/不会补回/);assert.match(r.prompt,/到期.*自动记账/);
  }else{
   assert.equal(r.pending,'2027-02-01');assert.match(r.prompt,/不会补回/);
  }
 }
 console.log('PASS two themes, four kinds of linked row, deletion, pending schedule and undo.');
}).catch(err);
