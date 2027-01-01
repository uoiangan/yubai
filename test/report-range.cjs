const {run,page,assert,err,save}=require('./lab6.cjs');
run(async browser=>{
 const data=[];
 for(const theme of ['dark','light']){
  const p=await page(browser,393,851,{html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  const cases=await p.evaluate(theme=>{
   act('guideDone');done();today='2026-01-10';month='2026-01';
   const results=[];
   for(const m of ['2024-02','2025-02','2025-04','2025-03','2025-01',month])for(const type of ['out','in']){
    const last=F.month(m,-1),N=F.span(m),priorDays=F.span(last),visible=Math.min(N,priorDays);
    const cat=type==='out'?'餐饮':'工资',id=type==='out'?'out':'inc';
    const row=(date,amount)=>({id:'r'+date,from:'wx',type,amount,cat,date,note:'测试'});
    const rows=[row(m+'-02',2000),row(last+'-01',1000),row(last+'-'+F.pad(visible),3000)];
    if(priorDays>N)rows.push(row(last+'-'+F.pad(priorDays),9000000));
    if(m===month)rows.push(row(m+'-25',126000)); // e.g. a clock change after recording
    const book={...F.emptyBook(),theme,accounts:[{id:'wx',name:'微信',balance:20000000}],rows};
    if(!saveBook(book,true))throw Error('Fixture rejected');
    tab='report';repType=type;repMonth=m;render(false);done();
    const path=cl=>$('.'+cl).getAttribute('d');
    const y=cl=>Number(path(cl).split(' ').at(-1));
    const end={y:y('curLine'),prior:y('oldLine'),value:$('#prevValue').textContent,n:path('oldLine').split('L').length,
     current:$('#currValue').textContent,anchor:parseFloat($('#anchor').style.top).toFixed(2)};
    const plot=$('.trendPlot');
    plot.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
    const first=[$('#currValue').textContent,$('#prevValue').textContent,plot.getAttribute('aria-valuenow')];
    act('reportMask:'+id);done();
    const masked=[$('#currValue').textContent,$('#prevValue').textContent,y('oldLine'),y('curLine'),plot.getAttribute('aria-valuetext')];
    act('reportMask:'+id);done();
    const reshow=[y('curLine'),y('oldLine'),$('#prevValue').textContent,plot.getAttribute('aria-valuenow')];
    plot.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
    const final=[plot.getAttribute('aria-valuenow'),$('#prevValue').textContent];
    results.push({theme,m,type,end,first,masked,reshow,final,visible,days:m===month?10:N,ledger:db.rows.length,original:rows.length});
   }
   return results;
  },theme);
  data.push(...cases);assert.deepEqual(p.errors,[]);await p.close();
 }
 save('report-range-'+(process.argv[2]||'current'),data);
 for(const r of data){
  const last=r.days===10?'¥10.00':'¥40.00';
  assert.deepEqual(r.end,{y:74,prior:14,value:last,n:r.visible,current:'¥20.00',anchor:'51.03'},r.m+' '+r.type+' '+r.theme);
  assert.deepEqual(r.first,['¥0.00','¥10.00','1']);
  assert.deepEqual(r.masked.slice(0,4),['••••','••••',134,134]);
  assert.doesNotMatch(r.masked[4],/¥/);
  assert.deepEqual(r.reshow,[74,14,'¥10.00','1']);
  assert.deepEqual(r.final,[String(r.days),last]);assert.equal(r.ledger,r.original);
 }
 console.log('PASS 24 charts in both appearances, leap year and normal year, shorter and longer months, year boundary, current month, conceal/reveal, keyboard endpoints.');
}).catch(err);
