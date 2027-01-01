// Reach the real keypad limit with valid amounts. Check ink bounds as
// well as element width, since a right-aligned grid can overflow to the left.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 const records=[];
 const expressions=['12345678.99','123456+789012','88888888.88-11111111.11','8+8+8+8+8+8+8+8+8+8+8+8'];
 for(const [w,h] of [[320,570],[345,704],[360,640],[393,851],[430,915]]){
  const p=await page(browser,w,h,{reduce:true,html:process.env.ENTRY||'build/v03assets/index.html'});
  await p.route('https://**/*',route=>route.abort());
  await p.waitForSelector('.guide');
  await p.evaluate(()=>{
   act('guideDone');done();
   const accounts=[{id:'wx',name:'离线主账户',balance:60000,fx:{USD:10000}},{id:'ali',name:'测试',balance:10000}];
   if(!saveBook({...F.emptyBook(),accounts},true))throw Error('fixture');
   render(false);done();
  });
  for(const mode of ['dark','light'])for(const kind of ['CNY','USD','move']){
   const result=await p.evaluate(({mode,kind,expressions})=>{
    dismiss();done();act('mode:'+mode);done();
    startEntry({from:'wx',...(kind==='move'?{type:'move',cat:'转账',to:'ali'}:kind==='USD'?{currency:'USD'}:{})});done();
    const out=[];
    for(const value of expressions){
     act('num:清空');for(const digit of value)act('num:'+digit);done();
     clearTimeout(inlineTimer);
     const head=$('#layer .entryHead'),box=$('#amount'),ink=box.firstElementChild;
     const range=document.createRange();range.selectNodeContents(ink);
     const r=range.getBoundingClientRect(),b=box.getBoundingClientRect(),container=head.getBoundingClientRect();
     const helper=box.children[1]?.getBoundingClientRect();
     // A line may start at an operator, never halfway through a number.
     const nodes=document.createTreeWalker(ink,NodeFilter.SHOW_TEXT),lines=[];
     let first,skip=ink.textContent.length-value.length;
     for(let node=nodes.nextNode();node;node=nodes.nextNode())for(let j=0;j<node.length;j++){
      if(skip-->0)continue;
      range.setStart(node,j);range.setEnd(node,j+1);
      const glyph=range.getBoundingClientRect();
      // Decimal digits use smaller type on the same baseline. Compare
      // the centre of each glyph with the first glyph's row, not the cap tops.
      const y=(glyph.top+glyph.bottom)/2;
      if(!first||y>=first.bottom||y<=first.top){lines.push('');first=glyph}
      lines[lines.length-1]+=node.data[j];
     }
     out.push({value,expression:expr,raw:ink.textContent,mode:displayMode,kind,
      lines,lower:helper?Math.round(helper.bottom-container.bottom):0,
      size:parseFloat(getComputedStyle(ink).fontSize),width:Math.round(b.width),ink:Math.round(r.width),
      spill:Math.ceil(Math.max(0,b.left-r.left,r.right-b.right,r.bottom-container.bottom,head.scrollWidth-head.clientWidth)),
      helperGap:helper?Math.round(helper.top-r.bottom):null,guard:F.calc(expr)});
    }
    return out;
   },{mode,kind,expressions});
   records.push(...result.map(r=>({w,h,...r})));
   if(process.env.DRAWER_PROOF&&w===320)await p.locator('#layer .entryHead').screenshot({path:process.env.DRAWER_PROOF+'-expr-'+mode+'-'+kind+'.png'});
  }
  assert.deepEqual(p.errors,[]);await p.close();
 }
 save('expression-fit-'+(process.argv[2]||'current'),records);
 const broken=records.filter(r=>!r.raw.includes(r.value)||r.value!==r.expression||r.spill>2||!r.guard||r.size<14||
  r.lines.length>2||r.lines.slice(1).some(line=>!/^[-+]\d/.test(line))||r.lower>1);
 console.log('Amount display',records.length,'failed',broken.length,'worst spill',Math.max(...records.map(r=>r.spill)));
 assert.deepEqual(broken.slice(0,1),[]);
}).catch(err);
