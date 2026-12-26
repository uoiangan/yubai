// Sample the rendered grid edges. Independently eased / fading months can
// appear correct at rest and overlap for most of the intervening frames.
const {page,run,assert,err}=require('./lab6.cjs');

run(async browser=>{
 const p=await page(browser,393,851,{html:process.argv[2]||'build/v03assets/index.html'});
 await p.evaluate(()=>{
   if(leapSession)endLeap(true);
   if(sheet==='guide')act('guideDone');
   act('tab:calendar');done();
   window.calendarAt=date=>{selected=date;render(false);done()};
   window.readMonth=ms=>{
     const clip=$('.monthClip');
     if(ms!==undefined)for(const a of clip.getAnimations({subtree:true})){
       a.pause();a.currentTime=ms;
     }
     const rect=clip.getBoundingClientRect();
     const panel=el=>{
       const r=el.getBoundingClientRect();
       let opacity=1;
       for(let node=el;node!==clip;node=node.parentElement)opacity*=+getComputedStyle(node).opacity;
       return {x:r.left-rect.left,w:r.width,opacity};
     };
     const active=panel(clip.querySelector('[data-a^="day:"]').parentElement);
     const others=$$('.monthGhost').map(panel);
     return {active,others,w:rect.width,h:rect.height,selected};
   };
 });
 const frame=ms=>p.evaluate(ms=>readMonth(ms),ms);
 const at=date=>p.evaluate(d=>calendarAt(d),date);
 const next=step=>p.evaluate(s=>$('.calendarHead [data-a="calMonth:'+s+'"]').click(),step);
 const near=(a,b,what)=>assert.ok(Math.abs(a-b)<.1,what+' ('+a+' vs '+b+')');
 const joined=(r,direction)=>{
   assert.equal(r.others.length,1,'the adjacent panel must be present throughout the push');
   const old=r.others[0];
   near(r.active.x-old.x,direction*r.w,'separation must be one full grid width');
   near(r.active.w,r.w,'active width');near(old.w,r.w,'neighbor width');
   assert.equal(old.opacity,1);assert.equal(r.active.opacity,1);
   assert.ok(direction*r.active.x>=-.1&&direction*r.active.x<=r.w+.1,'the viewport must stay covered');
 };
 for(const direction of [1,-1]){
   await at(direction>0?'2026-03-01':'2026-04-01');
   const start=await frame();
   await next(direction);
   let last=start.w+1;
   for(const t of [0,50,120,180,300]){
     const r=await frame(t);joined(r,direction);
     assert.ok(direction*r.active.x<last,'both grids must travel in one direction');
     last=direction*r.active.x;
     if(!t)near(r.h,start.h,'the height must be continuous at start');
   }
 }
 console.log('PASS calendar month buttons, constant separation and opaque grids');
 const settle=async()=>{
   await p.evaluate(()=>done());
   await p.waitForFunction(()=>!$('.monthGhost'),null,{timeout:1800});
   const r=await frame();
   near(r.active.x,0,'the final grid must be centered');
   assert.ok(await p.evaluate(()=>$$('.days [aria-pressed=true]').length===1&&
     $('.days [aria-pressed=true]').dataset.a==='day:'+selected&&
     Math.abs($('.monthClip').getBoundingClientRect().height-$('.days').getBoundingClientRect().height)<.1));
   return r;
 };
 await at('2026-03-01');await next(1);
 const before=await frame(95);
 await next(-1);
 const after=await frame(0);joined(after,-1);
 near(before.active.x,after.others[0].x,'reversal must pick up the visible grid without a jump');
 near(before.h,after.h,'reversal must keep the visible height');
 assert.equal((await settle()).selected,'2026-03-01');
 await at('2000-01-02');
 const today=await p.evaluate(()=>{ $('.cal .pageAction button').click();return today });
 joined(await frame(110),1);
 assert.equal((await settle()).selected,today);
 console.log('PASS interruption, height continuity and a direct jump to today');
 const focus=await p.evaluate(()=>{
   calendarAt('2026-06-12');
   window.lastGrid=$('.monthGrid');
   const button=$('[data-a="calMonth:-1"]');
   button.focus({preventScroll:true});button.click();
   return button===document.activeElement&&selected==='2026-05-01';
 });
 assert.ok(focus,'month navigation must preserve keyboard focus on the arrow');
 await settle();
 await next(1);await settle();
 assert.ok(await p.evaluate(()=>lastGrid===$('.monthGrid')&&$('.days .picked').dataset.a==='day:2026-06-01'),
   'returning to the last month should reuse the grid but reset the chosen day');
 console.log('PASS retained arrow focus and one-month return with a fresh selection');
 const cdp=await p.context().newCDPSession(p);
 let finger;
 const touch=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,
   touchPoints:dx===undefined?[]:[{id:1,x:finger.x+dx,y:finger.y}]});
 const press=async(selector='.monthClip',offset=0)=>{
   finger=await p.evaluate(([q,offset])=>{
     const r=$(q).getBoundingClientRect();return {x:r.left+r.width/2+offset,y:r.top+32};
   },[selector,offset]);
   await touch('touchStart',0);
 };
 const drag=async dx=>{
   await touch('touchMove',dx);
   await p.evaluate(()=>new Promise(requestAnimationFrame));
   return frame();
 };
 await at('2026-03-01');await press();
 const held=await drag(-114);joined(held,-1);
 near(held.active.x,-114,'the grid must follow the finger');
 assert.equal(held.selected,'2026-03-01');
 assert.ok(await p.evaluate(()=>$('.monthGhost').inert&&!$('.monthGhost [data-a]')));
 await p.evaluate(()=>{window.preview=$('.monthGhost')});
 await touch('touchEnd');
 const released=await frame(0);joined(released,1);
 assert.ok(await p.evaluate(()=>preview===$('.days').firstElementChild&&!preview.inert&&
   !!preview.querySelector('[data-a="day:2026-04-30"]')),'release should activate the preview without rebuilding its cells');
 near(held.active.x,released.others[0].x,'the releasing grid must not jump');
 near(held.h,released.h,'height must be continuous on release');
 assert.equal((await settle()).selected,'2026-04-01');
 await press('.calendarHead');joined(await drag(-92),-1);
 const reversed=await drag(107);joined(reversed,1);
 await touch('touchCancel');
 const canceled=await frame(0);joined(canceled,1);
 near(canceled.active.x,reversed.active.x,'cancel must continue from the last preview');
 assert.equal((await settle()).selected,'2026-04-01');
 await press();joined(await drag(21),1);await touch('touchEnd');
 assert.equal((await settle()).selected,'2026-04-01','a short drag must not change months');
 await next(-1);
 const interrupted=await frame(55);
 await press('.monthClip',95);
 const caught=await drag(-37);joined(caught,-1);
 near(caught.active.x,interrupted.active.x-37,'the outgoing area must accept a reverse drag');
 await touch('touchEnd');
 assert.equal((await settle()).selected,'2026-04-01');
 console.log('PASS live touch preview, release, cancel, short drag and reverse pickup');
 for(const [date,direction] of [['1900-01-15',-1],['2100-12-15',1]]){
   await at(date);await next(direction);
   assert.equal((await settle()).selected,date);
   await press();
   const boundary=await drag(-direction*135);
   near(boundary.active.x,0,'an unavailable month must not reveal an empty viewport');
   assert.equal(boundary.others.length,0);
   await touch('touchEnd');
   assert.equal((await settle()).selected,date);
 }
 await at('2021-01-01');
 const jan=await frame();await next(1);
 const between=await frame(126);
 const feb=await settle();
 assert.ok(jan.h>between.h&&between.h>feb.h,'a six-week month must shrink smoothly to four weeks');
 await next(1);await frame(48);await next(1);
 for(const ms of [0,40,100,160,250,350]){
   const r=await frame(ms),visible=[r.active,...r.others].filter(g=>Math.abs(g.x)<r.w).sort((a,b)=>a.x-b.x);
   assert.ok(visible.length>=1&&visible.length<=2);
   assert.ok(visible[0].x<=.1&&visible.at(-1).x+r.w>=r.w-.1,'consecutive taps cannot expose empty space');
   if(visible.length===2)near(visible[1].x-visible[0].x,r.w,'consecutive tap separation');
 }
 assert.equal((await settle()).selected,'2021-04-01');
 await at('2021-01-01');await next(1);await frame(20);await next(1);
 const midway=await frame(110);
 await press();
 const taken=await drag(18);
 assert.ok(Math.abs(midway.h-taken.h)<8,'a small catch during 6 → 4 → 5 weeks changed height by '+(taken.h-midway.h));
 await touch('touchCancel');
 assert.equal((await settle()).selected,'2021-03-01');
 console.log('PASS year bounds, six to four weeks and consecutive month taps');
 await at('2000-01-15');
 const changed=await p.evaluate(()=>{
   const fixed=$('[data-cal-fixed]'),top=fixed.getBoundingClientRect().top;
   const prev=$('.days .picked'),cell=$('.days [data-a="day:2000-01-18"]');
   const fill=node=>getComputedStyle(node).backgroundColor,plain=fill(cell),picked=fill(prev);
   cell.click();
   return {dates:$$('.cal [data-a^="add:"]').map(b=>b.dataset.a),
     fixedDelta:fixed.getBoundingClientRect().top-top,fixedOpacity:+getComputedStyle(fixed).opacity,
     picked:fill(cell)===picked&&fill(prev)===plain,ghost:!!$('.monthGhost')};
 });
 assert.deepEqual(changed.dates,['add:2000-01-18']);
 assert.equal(changed.ghost,false);
 near(changed.fixedDelta,0,'unrelated bills must stay stationary');
 assert.equal(changed.fixedOpacity,1);
 assert.ok(changed.picked,'only the new day may remain highlighted');
 const detail=ms=>p.evaluate(ms=>{
   for(const a of $('.cal').getAnimations({subtree:true})){
     if(a.effect.target.closest('.days'))continue;
     a.pause();a.currentTime=ms;
   }
   const fixed=$('[data-cal-fixed]'),ref=$('.dayClip').getBoundingClientRect();
   const pages=$$('.cal .heading:not([data-cal-fixed])').map(el=>{
     let opacity=1;
     for(let node=el;node!==$('.cal');node=node.parentElement)opacity*=+getComputedStyle(node).opacity;
     const r=el.parentElement.getBoundingClientRect(),title=el.getBoundingClientRect();
     return {x:r.left-ref.left,w:r.width,opacity,text:el.querySelector('h3').textContent,
       titleLeft:title.left,titleRight:title.right,
       active:!!el.querySelector('[data-a]'),inert:!!el.closest('[inert][aria-hidden=true]')};
   });
   return {active:pages.find(p=>p.active),others:pages.filter(p=>!p.active),w:ref.width,
     fixedX:fixed.getBoundingClientRect().left-$('.legend').getBoundingClientRect().left,fixedOpacity:+getComputedStyle(fixed).opacity};
 },ms);
 const day=date=>p.evaluate(d=>$('.days [data-a="day:'+d+'"]').click(),date);
 const finishDay=async()=>{
   await p.evaluate(()=>done());
   await p.waitForFunction(()=>$$('.cal .heading:not([data-cal-fixed])').length===1,null,{timeout:1800});
 };
 let lastX=Infinity;
 for(const t of [0,35,72,126]){
   const r=await detail(t);joined(r,1);
   assert.ok(r.active.x<lastX&&r.others[0].inert);
   assert.match(r.active.text,/1月18日/);assert.match(r.others[0].text,/1月15日/);
   near(r.fixedX,0,'fixed billing section must stay outside the moving track');
   assert.equal(r.fixedOpacity,1);lastX=r.active.x;
 }
 await day('2000-01-15');
 const back=await detail(0);joined(back,-1);
 near(lastX,back.others[0].x,'a reversed detail push must preserve both positions');
 await finishDay();
 await day('2000-01-14');joined(await detail(80),-1);
 await day('2000-01-13');
 const chain=await detail(40);
 const visible=[chain.active,...chain.others].filter(g=>Math.abs(g.x)<chain.w-.01);
 assert.ok(visible.length===2&&chain.others.length<=2);
 near(Math.abs(visible[0].x-visible[1].x),chain.w,'rapid day taps cannot overlap');
 await finishDay();
 assert.deepEqual(await p.evaluate(()=>$$('.cal [data-a^="add:"]').map(b=>b.dataset.a)),['add:2000-01-13']);
 console.log('PASS adjacent day panels, reversal, rapid taps and stationary recurring bills');
 const changeHeight=await p.evaluate(()=>{
   db={...F.emptyBook(),accounts:[{id:'cash',name:'现金',balance:50000}],
     rows:[{id:'i1',type:'out',amount:1245,from:'cash',date:'2000-02-08',time:'12:03',cat:'餐饮',note:'午饭'}]};
   calendarAt('2000-02-07');
   const top=()=>$('[data-cal-fixed] h3').getBoundingClientRect().top;
   const before=top();act('day:2000-02-08');return top()-before;
 });
 near(changeHeight,0,'moving between empty and busy days must not jump the fixed heading');
 const spacing=await detail(62);joined(spacing,1);
 assert.ok(spacing.active.titleLeft-spacing.others[0].titleRight>=4,'the outgoing action must not touch the next date');
 await finishDay();
 console.log('PASS stable header height and readable spacing between day panels');
 const busy=await p.evaluate(()=>{
   db={...F.emptyBook(),hidden:true,theme:'dark',accounts:[{id:'cash',name:'现金',balance:50000}],
     rows:Array.from({length:241},(_,i)=>({id:'d'+i,type:'out',amount:1245,from:'cash',
       date:i===240?'2000-02-09':'2000-02-08',time:'12:03',cat:'餐饮',note:'午饭'+i}))};
   calendarAt('2000-02-08');
   for(let i=0;i<5;i++)act('dayMore');
   const shown=$$('.cal .ticketrow').length;
   act('day:2000-02-09');
   const preview=$('.dayGhost');
   return {shown,rows:preview.querySelectorAll('.ticketrow').length,actions:$$('.cal .ticketrow[data-a]').map(b=>b.dataset.a),
     huge:$('.dayClip').getBoundingClientRect().height>$('#main').clientHeight+1,
     invalid:!preview.inert||!!preview.querySelector('[data-a],.dayMore')||$('.cal').textContent.includes('12.45')};
 });
 assert.ok(busy.shown>=120&&busy.rows>0&&busy.rows<=24,'a long day must only animate the visible rows: '+JSON.stringify(busy));
 assert.deepEqual(busy.actions,['row:d240']);assert.equal(busy.huge,false);assert.equal(busy.invalid,false);
 await finishDay();
 await day('2000-02-08');await finishDay();
 assert.equal(await p.evaluate(()=>$$('.cal .ticketrow').length),24);
 await p.evaluate(()=>{$('#main').scrollTop=$('#main').scrollHeight});
 await p.waitForFunction(()=>$$('.cal .ticketrow').length>24,null,{timeout:1800});
 assert.equal(await p.evaluate(()=>!!$('.cal [data-a="row:d240"]')),false);
 console.log('PASS bounded daily preview, amount privacy and lazy append on the outer scroller');
 await p.evaluate(()=>{
   db={...F.emptyBook(),hidden:true,theme:'dark',accounts:[{id:'cash',name:'现金',balance:50000}],
     rows:[{id:'meal',type:'out',amount:1245,from:'cash',date:'2000-02-08',time:'12:03',cat:'餐饮',note:'午饭'}],
     bills:[{id:'fee',period:1,start:'2099-02-08',amount:400,name:'订阅',icon:'music',currency:'CNY',from:'cash'}]};
   calendarAt('2000-01-01');
 });
 await press();await drag(-130);
 assert.equal(await p.evaluate(()=>$('.monthGhost [aria-label="2月8日"] small').textContent),'••');
 assert.equal(await p.evaluate(()=>!!$('.monthGhost [class*="level"]')),false,'a masked preview leaked the amount scale');
 await touch('touchEnd');await settle();
 await p.evaluate(()=>{db.hidden=false;calendarAt('2000-02-01');act('day:2000-02-08')});
 assert.ok(await p.evaluate(()=>$('.days .picked small').textContent==='12.45'&&!!$('.cal [data-a="row:meal"]')));
 await next(-1);await settle();
 await p.evaluate(()=>{act('hide');done()});
 await next(1);await settle();
 assert.ok(await p.evaluate(()=>db.hidden&&$('.days [aria-label="2月8日"] small').textContent==='••'&&
   !$('.cal').textContent.includes('12.45')),'changing privacy must invalidate the previous month');
 await p.evaluate(()=>{act('hide');done()});
 assert.ok(await p.evaluate(()=>$('.calendarHead>div:last-child').textContent.includes('12.45')));
 await at('2099-01-01');await press();await drag(-130);
 assert.ok(await p.evaluate(()=>!!$('.monthGhost [aria-label="2月8日"] .dayBrands')));
 await touch('touchEnd');await settle();
 assert.ok(await p.evaluate(()=>{act('day:2099-02-08');return !!$('.cal [data-a="newBill:2099-02-08"]')&&!!$('.cal [data-a="bill:fee:2099-02-08"]')}));
 await next(-1);await settle();
 assert.ok(await p.evaluate(()=>!$('.cal [data-a^="bill:fee:"]')),'the prior month cannot keep the following subscription');
 await next(1);await settle();
 assert.ok(await p.evaluate(()=>!!$('[data-cal-fixed]+.compact [data-a="bill:fee:2099-02-08"]')));
 console.log('PASS masked preview, daily ledger details and subscription markers');
 await at('2026-03-01');await press();joined(await drag(-120),-1);
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>reduce());
 const snapped=await frame();near(snapped.active.x,0,'turning off motion must reset an in-progress drag');
 assert.equal(snapped.others.length,0);
 await touch('touchEnd');
 assert.equal((await frame()).selected,'2026-04-01');
 await next(-1);
 assert.equal((await frame()).selected,'2026-03-01');
 assert.ok(await p.evaluate(()=>!$('.monthGhost')&&!$('.monthClip').getAnimations({subtree:true}).length));
 await day('2026-03-15');
 assert.ok(await p.evaluate(()=>selected==='2026-03-15'&&!$('.dayGhost')&&!$('.dayClip').getAnimations({subtree:true}).length));
 console.log('PASS disabled motion, including a change during a touch');
 assert.deepEqual(p.errors,[]);
}).catch(err);
