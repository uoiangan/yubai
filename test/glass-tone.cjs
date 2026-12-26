// Compare the composited color over the same neutral substrate in each
// build. Keep glyphs out of the samples so a text recolor cannot satisfy it.
const {run,page,assert,save,err}=require('./lab6.cjs');
run(async browser=>{
 // Mean blue minus red on the same neutral canvas in the 1.0.2 reference,
 // Chrome, DPR 2. Keep the comparison reproducible without shipping an older APK.
 const reference={
  light:{lens:23.63,core:46.83,rail:1.95,tool:16.99,bar:4.57,segment:10.14,filter:0,ask:39.16,seal:16.74},
  dark:{lens:41.04,core:85.59,rail:11.43,tool:23.99,bar:6.24,segment:18.93,filter:0,ask:29.73,seal:25.59}
 };
 const rows=[];
 for(const theme of ['light','dark']){
  for(const [version,html] of [['before',process.env.BASE],['after',process.env.ENTRY||'build/v03assets/index.html']]){
   if(version==='before'&&!html){rows.push({theme,version,...reference[theme]});continue;}
   const p=await page(browser,393,851,{dpr:2,html});
   await p.evaluate(async theme=>{
    if(leapSession)endLeap(true);
    await new Promise(requestAnimationFrame);
    if(sheet==='guide')act('guideDone');
    db.theme=theme;render(false);done();
    const panel=document.createElement('div');
    panel.style.cssText='position:absolute;inset:0;display:flex;align-items:center;flex-direction:column;gap:22px;padding:140px 25px;background:'+(theme==='dark'?'#242424':'#f4f4f4');
    panel.innerHTML=segment('mode',[['light','浅色'],['dark','深色'],['auto','系统']],'dark')+
     '<div class="filterRail"><button class="chosen">常用</button><button>其他</button></div>'+
     '<button class="askSearch">找账</button><div class="safeSeal">'+fish(52)+'</div>';
    panel.firstChild.style.width='270px';
    $('#main').replaceChildren(panel);
    $('#actionBar button').dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true,isPrimary:true,pointerId:51,pointerType:'touch'}));
    done();
   },theme);
   await p.waitForTimeout(300);
   assert.ok(await p.evaluate(()=>!sheet&&!$('#navigation').inert&&!!$('.toolLens')),'unobstructed optical surfaces');
   const name='build/check07/tone-'+theme+'-'+version;
   await p.screenshot({path:name+'.png',scale:'css'});
   await p.addStyleTag({content:'nav button,#actionBar button,.safeSeal svg{visibility:hidden} #main button{color:transparent!important;transition:none!important}'});
   const shot=(await p.screenshot()).toString('base64');
   const levels=await p.evaluate(async shot=>{
    const im=new Image();im.src='data:image/png;base64,'+shot;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
    const ctx=c.getContext('2d');ctx.drawImage(im,0,0);
    const img=ctx.getImageData(0,0,c.width,c.height),s=im.width/innerWidth;
    const blue=selector=>{
     const [x,y,w,h]=box(selector),r=Math.min(w,h)/2;
     let sum=0,n=0;
     for(let i=Math.floor(x*s);i<(x+w)*s;i++)for(let j=Math.floor(y*s);j<(y+h)*s;j++){
      const a=(i+.5)/s-x,b=(j+.5)/s-y;
      if(Math.hypot(Math.max(r-a,0,a-w+r),b-h/2)>r-3)continue;
      const k=(j*im.width+i)*4;
      sum+=img.data[k+2]-img.data[k];n++;
     }
     return Math.round(100*sum/n)/100;
    };
    return {lens:blue('.navLens'),core:blue('.navCore'),rail:blue('nav button:last-of-type'),tool:blue('.toolLens'),bar:blue('#actionBar button:last-of-type'),segment:blue('.segment i'),filter:blue('.filterRail .chosen'),ask:blue('.askSearch'),seal:blue('.safeSeal')};
   },shot);
   rows.push({theme,version,...levels});
   assert.deepEqual(p.errors,[]);await p.close();
  }
 }
 console.table(rows);save('glass-tone',rows);
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1];
  assert.ok(b.filter<=a.filter+1,'a previously neutral selected filter must not gain a new tint');
  for(const k of ['lens','core','rail','tool','bar','segment','ask','seal']){
   assert.ok(b[k]>=a[k]*.54&&b[k]<a[k]*.94,a.theme+' '+k+' should be a lighter tint without losing its color ('+a[k]+' → '+b[k]+')');
  }
 }
}).catch(err);
