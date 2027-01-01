// Use real touchscreen taps instead of calling the drawer handlers directly.
const {run,page,assert,err,save}=require('./lab6.cjs');
run(async b=>{
 const p=await page(b,393,915,{html:process.env.ENTRY||'build/v03assets/index.html'});
 p.setDefaultTimeout(3200);
 await p.waitForSelector('.guide');
 await p.evaluate(()=>{
  act('guideDone');done();
  const accounts=[{id:'a',name:'测试',balance:30000}];
  if(!saveBook({...F.emptyBook(),accounts,theme:'light'},true))throw Error('setup');
  render(false);done();
  const red=el=>el?Math.round(+getComputedStyle(el).backgroundColor.match(/[\d.]+/)[0]):-1;
  const color=node=>red($(node+' .sheet'));
  window.record=()=>{
   window.framesSeen=[];
   const log=framesSeen,start=performance.now();
   const tick=()=>{
    if(window.framesSeen!==log)return;
    log.push({t:Math.round(performance.now()-start),mode:db.theme,sheet,active:color('#layer'),parent:color('#parents'),leaving:color('.leaving')});
    requestAnimationFrame(tick);
   };
   tick();
  };
 });
 const tap=async a=>{
  const pos=await p.evaluate(a=>{
    const scope=sheet?'#layer .sheet':'#actionBar';
    const btn=$(scope+' [data-a="'+a+'"]');
    if(!btn)throw Error('Missing '+scope+' '+a);
    const {left,top,width,height}=btn.getBoundingClientRect();
    const x=left+width/2,y=top+height/2;
    if(!btn.contains(document.elementFromPoint(x,y)))throw Error('Blocked '+a+' '+y);
    return {x,y};
  },a);
  await p.touchscreen.tap(pos.x,pos.y);
 };
 const results=[];
 for(const kind of ['fixed','switch','return'])for(const mode of ['dark','light']){
  const dest=kind==='return'?'backup':'budget';
  const start=kind==='fixed'?mode:mode==='dark'?'light':'dark';
  await p.evaluate(start=>{act('mode:'+start);done()},start);
  await tap('settings');
  await p.waitForFunction(()=>sheet==='settings');
  await p.waitForTimeout(620);
  await p.evaluate(()=>record());
  if(mode!==start)await tap('mode:'+mode);
  await tap(dest==='budget'?'budget':'open:backup');
  await p.waitForFunction(want=>sheet===want,dest);
  await p.waitForTimeout(kind==='return'?105:570);
  if(kind==='return')await p.evaluate(()=>yubaiBack());
  else await tap('back');
  await p.waitForTimeout(630);
  const data=await p.evaluate(()=>{
    const frames=framesSeen;window.framesSeen=null;
    return {frames,sheet,mode:db.theme,rows:db.rows.length,rest:document.querySelectorAll('.leaving,.palettePass,#parents .sheet').length};
  });
  const {frames}=data,dir=mode==='light'?1:-1;
  const valid=frames.filter(t=>t.active>0);
  const reversals=valid.slice(1).filter((v,i)=>(v.active-valid[i].active)*dir < -8);
  const spread=Math.max(...frames.map(v=>{
    const sample=[v.active,v.parent,v.leaving].filter(n=>n>0);
    return Math.max(...sample)-Math.min(...sample);
  }));
  const opposite=frames.filter(v=>[v.active,v.parent,v.leaving].some(r=>r>0&&(mode==='dark'?r>82:r<190)));
  const ready=data.mode===mode&&data.sheet==='settings'&&data.rows===0&&data.rest===0;
  const sampled=frames.some(t=>t.parent>0)&&frames.some(t=>t.leaving>0)&&valid.length===frames.length;
  const ok=ready&&sampled&&valid.length>=5&&!reversals.length&&spread<=9&&!opposite.includes(frames.at(-1))&&
    (kind!=='fixed'||!opposite.length)&&frames.some(t=>t.sheet===dest);
  results.push({kind,mode,ready,spread,reverse:reversals.length,otherSide:opposite.length,count:valid.length,ok,data});
  await tap('back');
  await p.waitForTimeout(540);
 }
 assert.deepEqual(p.errors,[]);await p.close();
 save('touch-appearance-'+(process.argv[2]||'local'),results);
 console.log(results.map(({data,...r})=>[r.kind,r.mode,r.count,r.spread,r.reverse,r.otherSide,r.ready,r.ok].join(' ')).join('\n'));
 assert.equal(results.filter(c=>!c.ok).length,0,'Unexpected color, jump or missed tap');
}).catch(err);
