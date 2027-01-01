// Look at the resting layout after each physical key. Press feedback
// may move the ink momentarily, but an equation must not recenter the row.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 for(const [w,h] of [[320,570],[345,704],[360,640],[375,707],[393,851],[412,915],[430,915]]){
  const p=await page(browser,w,h,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.route('https://**/*',route=>route.abort());
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   const accounts=[{id:'wx',name:'测试账户',balance:60000,fx:{USD:10000,MYR:4900}},{id:'ali',name:'测试',balance:10000}];
   if(!saveBook({...F.emptyBook(),accounts},true))throw Error('fixture');
   render(false);done();
  });
  for(const mode of ['dark','light'])for(const kind of ['CNY','move','USD','MYR']){
   const result=await p.evaluate(({mode,kind})=>{
    dismiss();done();act('mode:'+mode);done();
    startEntry({from:'wx',...(kind==='move'?{type:'move',cat:'转账',to:'ali'}:kind==='CNY'?{}:{currency:kind,type:'in',cat:'生活费'})});done();
    const samples=[];
    function take(phase){
     clearTimeout(inlineTimer);
     const head=$('#layer .entryHead'),box=$('#amount'),ink=box.firstElementChild,info=box.children[1];
     const range=document.createRange();
     range.selectNodeContents(ink);
     const glyph=range.getBoundingClientRect(),b=box.getBoundingClientRect(),top=head.querySelector('.entryTop').getBoundingClientRect();
     const r=ink.getBoundingClientRect(),kindBox=head.querySelector('.entryKind');
     const edit=head.getBoundingClientRect(),keyboard=$('#layer .keypad').getBoundingClientRect();
     const lastLabel=kindBox.lastElementChild.getBoundingClientRect();
     // The currency hit target extends beyond the chip. Check the visible
     // chip edge and the visible labels, not the transparent hit padding.
     if(info)range.selectNodeContents(info);
     const infoText=info?range.getBoundingClientRect():null;
     samples.push({phase,expr,kind,mode:displayMode,rows:Math.round(r.height/parseFloat(getComputedStyle(ink).lineHeight)),size:parseFloat(getComputedStyle(ink).fontSize),
      cy:(r.bottom+r.top)/2,y:keyboard.top,button:info?.textContent||'',gap:infoText?infoText.top-glyph.bottom:null,
      upper:glyph.top-top.bottom,lower:edit.bottom-(infoText?.bottom||glyph.bottom),
      guard:Math.min(glyph.top-top.bottom,edit.bottom-(infoText?.bottom||glyph.bottom)),
      spill:Math.max(b.left-glyph.left,glyph.right-b.right,head.scrollWidth-head.clientWidth,
        lastLabel.right-kindBox.getBoundingClientRect().right,lastLabel.right-glyph.left)});
    }
    for(const k of ['2','+','erase','-','2','erase','erase','+','3','-','4','erase','erase']){
     act('num:'+k);done();take('key');
    }
    for(const v of ['88888888.88-11111111.11','8+8+8+8+8+8+8+8+8+8+8+8','98765432.09','88888888.88+','88888888.88-12.']){
     act('num:清空');for(const k of v)act('num:'+k);done();take('long');
     if(isFx(draft)&&F.calc(expr)){
      draft.foreign=F.calc(expr);draft.amount=9754321099;
      syncEntry();done();take('pair');
      delete draft.foreign;delete draft.amount;
     }
    }
    return samples;
   },{mode,kind});
   let prev;
   for(const item of result){
    const drift=prev&&(prev.phase==='key'&&item.phase==='key'&&prev.rows===1&&item.rows===1||item.phase==='pair')?Math.abs(item.cy-prev.cy):0;
    const move=Math.abs(item.y-result[0].y);
    records.push({w,h,...item,drift,move});prev=item;
   }
   if(process.env.DRAWER_PROOF&&w===320)await p.locator('#layer .entryHead').screenshot({path:process.env.DRAWER_PROOF+'-move-'+mode+'-'+kind+'.png'});
   if(process.env.DRAWER_PROOF&&w===393&&['CNY','MYR'].includes(kind)){
    await p.evaluate(()=>{use('num:清空','num:2','num:+');clearTimeout(inlineTimer);done()});
    await p.locator('#layer .entryHead').screenshot({path:process.env.DRAWER_PROOF+'-plus-'+mode+'-'+kind+'.png'});
   }
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('expression-motion-'+(process.argv[2]||'current'),records);
 const counts={drift:r=>r.drift>1,keyboard:r=>r.move>1,overlap:r=>r.guard<0||r.gap!==null&&r.gap< -2,spill:r=>r.spill>2};
 const broken=records.filter(r=>Object.values(counts).some(test=>test(r)));
 console.log('Samples',records.length,'failures',broken.length,...Object.keys(counts).map(k=>k+'='+records.filter(counts[k]).length),
  'max movement',Math.max(...records.map(r=>r.drift)),'least guard',Math.min(...records.map(r=>r.guard)),'worst spill',Math.max(...records.map(r=>r.spill)));
 assert.deepEqual(broken.slice(0,1),[]);
}).catch(err);
