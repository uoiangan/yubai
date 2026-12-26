// A swiped row, its leading icon and all three tools share a single journey.
// Check the rendered margins too. DOM rectangles alone cannot see ancestor clipping.
const {run,page,assert,err,save,output}=require('./lab6.cjs');
const {PNG}=require('playwright-core/lib/utilsBundle');
const path=require('node:path');
run(async browser=>{
 const report=[],tag=process.argv[2]||'current';
 for(const [w,h,dpr,dark,reduce] of [[393,851,2,false,false],[320,646,2,true,false],[412,915,2.625,true,true],[1366,768,1,false,false]]){
  const p=await page(browser,w,h,{dpr,reduce,html:w>690?'yubai.html':process.env.ENTRY||'build/v03assets/index.html'});
  await p.waitForSelector('.guide');
  await p.evaluate(dark=>{
   act('guideDone');done();
   db={...F.emptyBook(),theme:dark?'dark':'light',accounts:[{id:'a',name:'校园卡',balance:100000}],
    rows:['食堂午餐','便利店和文具用品','早餐','地铁','水果','咖啡'].map((note,i)=>({id:'r'+i,from:'a',amount:1580+i,
     date:today,time:'12:05',note,type:'out',cat:'餐饮'}))};
   render(false);done();
   if(displayMode!==db.theme)throw Error('wrong appearance');
   const el=$('.swipeLine'),main=$('#main');
   main.scrollTop=(el.getBoundingClientRect().top-innerHeight*.27)/screenScale();
   window.readSwipe=(index=0)=>{
    const line=$$('.swipeLine')[index],face=line.querySelector('.ticketrow'),tools=line.querySelector('.rowTools');
    const rect=x=>x.getBoundingClientRect(),b=rect(line),v=rect(face.querySelector('.value')),s=rect(main);
    const buttons=Array.from(tools.children,button=>{
     const r=rect(button);return {left:r.left,right:r.right,center:(r.left+r.right)/2,id:button.dataset.a};
    });
    return {start:s.left,end:s.right,left:b.left,right:b.right,price:v.right,category:rect(face.firstElementChild).left,
     y:(b.top+b.bottom)/2,scale:screenScale(),range:tools.offsetWidth+8,buttons,locked:tools.inert,screen:sheet,n:db.rows.length,
     hidden:db.rows.some(r=>r.homeHidden),id:line.dataset.recent,
     names:line.querySelectorAll('strong').length,amounts:line.querySelectorAll('.value').length,scrollWidth:main.scrollWidth,width:main.clientWidth};
   };
  },dark);
  await p.waitForTimeout(95);await p.evaluate(()=>done());
  const client=await p.context().newCDPSession(p);
  const touch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:['touchEnd','touchCancel'].includes(type)?[]:[{x,y}]});
  const wait=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const read=(i=0)=>p.evaluate(i=>readSwipe(i),i);
  const start=await read(),x=start.right-12*start.scale,y=start.y;
  const capture=async label=>PNG.sync.read(await p.screenshot({path:path.join(output,'row-edge-'+tag+'-'+w+'-'+label+'.png')}));
  const initial=await capture('closed'),frames=[];
  await touch('touchStart',x,y);
  let partial;
  for(const dx of [12,28,45,70,100,125,start.range,start.range+55]){
   await touch('touchMove',x-dx*start.scale,y);await wait();
   frames.push(await read());
   if(dx===28)partial=await capture('first');
   if(dx===100)await capture('middle');
  }
  await touch('touchEnd');await p.waitForTimeout(410);
  const opened=await read();await capture('open');
  const ink=(a,b)=>{
   let pixels=0;
   for(let yi=Math.ceil((y-15*start.scale)*dpr);yi<(y+15*start.scale)*dpr;yi++){
    for(let xi=Math.ceil(a*dpr);xi<Math.floor(b*dpr);xi++){
     const k=(yi*initial.width+xi)*4;
     if([0,1,2].some(i=>Math.abs(initial.data[k+i]-partial.data[k+i])>6))pixels++;
    }
   }
   return pixels;
  };
  const leftInk=ink(start.start+3*start.scale,start.left-1),rightInk=ink(start.right+1,start.end-3*start.scale);
  const info={w,h,dpr,dark,reduce,start,frames,opened,leftInk,rightInk};
  report.push(info);save('row-edge-'+tag,report);
  assert.ok(leftInk>18&&rightInk>18,'actual pixels must pass through both former gutters '+JSON.stringify({w,leftInk,rightInk}));
  assert.ok(start.buttons[0].left>=start.end-.5,'edit starts beyond the right edge');
  for(const t of [...frames,opened]){
   const dx=start.price-t.price;
   assert.ok(Math.abs(start.category-t.category-dx)<.5&&t.buttons.every((b,i)=>Math.abs(start.buttons[i].left-b.left-dx)<.5),'icon, value and all three actions move as one');
   assert.ok(t.buttons[0].left>=t.price+3&&t.scrollWidth===t.width&&t.names===1&&t.amounts===1&&t.n===6&&!t.screen);
   if(t!==opened)assert.ok(t.locked,'a moving finger cannot operate the rail');
  }
  assert.ok(!opened.locked&&opened.buttons.at(-1).right<=opened.end-6*start.scale);
  assert.ok(frames.at(-1).price<opened.price-1,'overpull must spring back on release');
  const hits=async t=>p.evaluate(t=>t.buttons.map(b=>document.elementFromPoint(b.center,t.y)?.closest('button')?.dataset.a),t);
  assert.deepEqual(await hits(opened),opened.buttons.map(b=>b.id));
  // Begin on Edit, pull the strip back and cancel. A drag must not become a tap.
  const edit=opened.buttons[0].center;
  await touch('touchStart',edit,y);
  for(const f of [.11,.23,.41,.64])await touch('touchMove',edit+start.scale*start.range*f,y);
  await touch('touchCancel');await p.waitForTimeout(390);
  const cancelled=await read();
  assert.ok(cancelled.locked&&!cancelled.screen&&Math.abs(cancelled.price-start.price)<.5);
  const flick=async row=>{
   await touch('touchStart',x,row.y);
   for(const f of [.18,.43,.72])await touch('touchMove',x-f*row.range*row.scale,row.y);
   await touch('touchEnd');
  };
  if(!reduce){
   // The actions are moving. Do not dispatch Edit or Hide when the same
   // screen coordinate belongs to different buttons on down and up.
   await flick(start);
   await p.evaluate(()=>{
    for(const a of $('.swipeLine').getAnimations({subtree:true})){a.pause();a.currentTime=0}
   });
   const partial=await read(),point=partial.buttons[0].center;
   assert.equal((await hits(partial))[0],partial.buttons[0].id);
   await touch('touchStart',point,y);await p.evaluate(()=>done());await wait();
   assert.equal((await hits(partial))[0],partial.buttons[1].id);
   await touch('touchEnd');await wait();
   const after=await read();
   assert.ok(!after.hidden&&!after.screen&&after.n===6&&!after.locked);
   await p.evaluate(()=>{closeRecent();done()});
  }
  // Catch the first row while it is still settling and expose just the next row.
  const next=await read(1);
  await flick(start);await flick(next);await p.waitForTimeout(400);
  const a=await read(),b=await read(1);
  assert.ok(a.locked&&!b.locked&&Math.abs(a.price-start.price)<.5&&b.price<next.price-99);
  assert.ok(!b.screen&&!b.hidden&&b.n===6);
  assert.deepEqual(await hits(b),b.buttons.map(t=>t.id));
  const del=b.buttons.at(-1);
  await touch('touchStart',del.center,b.y);await touch('touchEnd');await wait();
  assert.deepEqual(await p.evaluate(()=>[sheet,current?.id,db.rows.length]),['confirmDelete',b.id,6]);
  Object.assign(info,{cancelled,first:a,second:b});save('row-edge-'+tag,report);
  assert.deepEqual(p.errors,[]);await p.close();
 }
 console.log('PASS row edges',report.map(({w,leftInk,rightInk})=>[w,leftInk,rightInk]));
}).catch(err);
