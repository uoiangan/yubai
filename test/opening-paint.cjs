// Feed the generated document in chunks. Pause the parser in the large
// stylesheet and again immediately before the application script.
const {run,assert,save,err}=require('./lab6.cjs');
const fs=require('node:fs'),{PNG}=require('playwright-core/lib/utilsBundle');
const F=require('../src/core.js');
const options=process.env.ENTRY?[process.env.ENTRY]:['build/v03assets/index.html',fs.existsSync('yubai.html')?'yubai.html':'鱼白.html'];
const sample=async p=>{
 const raw=await p.screenshot({animations:'allow',clip:{x:50,y:100,width:200,height:365}});
 const pixels=PNG.sync.read(raw);let sum=0;
 for(let i=1;i<pixels.data.length;i+=4)sum+=pixels.data[i];
 return Math.round(sum/(pixels.width*pixels.height));
};
run(async browser=>{
 const records=[];
 for(const path of options){
  const native=path.endsWith('index.html'),html=fs.readFileSync(path,'utf8');
  const css=html.lastIndexOf('<style>')+7,app=html.lastIndexOf('<script>');
  assert.ok(css>7&&app>css);
  const scenarios=[['dark',false,false],['light',true,false],['auto',true,false],['auto',false,false],['dark',false,true]];
  if(!native)scenarios.push(['dark',false,false,true]);
  for(const [mode,dark,swap,intro=false] of scenarios){
   const p=await browser.newPage({viewport:{width:393,height:851},reducedMotion:native||intro?'no-preference':'reduce',colorScheme:((native&&mode==='auto')?!dark:dark)?'dark':'light'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><body></body>'}));
   await p.goto('https://yubai.invalid/');
   const initial=JSON.stringify({...F.emptyBook(),theme:mode,accounts:[{id:'wx',name:'离线样本',balance:38000}]});
   await p.evaluate(({prefix,initial,dark,native})=>{
    localStorage.setItem('yubai-ledger-v1',initial);
    if(native)window.Yubai={systemDark:()=>dark,rememberAppearance(){},dark(){},tap(){},motionEnabled:()=>true,insets:()=>'[0,39,0,24,0]'};
    document.open();
    window.prohibited=[];
    document.addEventListener('securitypolicyviolation',e=>prohibited.push(e.violatedDirective));
    document.write(prefix);
   },{prefix:html.slice(0,css),initial,dark,native});
   const head=await sample(p);
   await p.evaluate(body=>document.write(body),html.slice(css,app));
   await p.waitForSelector('#app',{state:'attached',timeout:3000});
   assert.equal(await p.evaluate(()=>document.readyState),'loading');
   const body=await sample(p);
   const held=[];
   if(process.env.PAINT_HOLD&&mode==='dark'&&!swap&&!intro){
    for(let n=0;n<4;n++){
     await p.waitForTimeout(500);
     held.push(await sample(p));
    }
   }
   if(swap)await p.evaluate(()=>{
    const next=JSON.parse(localStorage.getItem('yubai-ledger-v1'));
    next.theme='light';next.accounts[0].balance=57000;
    localStorage.setItem('yubai-ledger-v1',JSON.stringify(next));
   });
   await p.evaluate(end=>{document.write(end);document.close()},html.slice(app));
   await p.waitForSelector('#main .hero',{state:'attached',timeout:4200});
   const after=await p.evaluate(()=>({
    theme:document.documentElement.dataset.theme,balance:db.accounts[0].balance,
    ready:!document.documentElement.classList.contains('paletteReady'),
    keys:Object.keys(localStorage).filter(k=>k.includes('ledger')),
    errors:window.prohibited,loadError,intro:!!document.getElementById('leapSplash'),
    stale:document.documentElement.hasAttribute('data-opening')
   }));
   const expected=mode==='auto'?(dark?'dark':'light'):mode;
   assert.deepEqual(errors,[]);assert.deepEqual(after.errors,[]);
   assert.equal(after.loadError,'');assert.equal(after.balance,swap?57000:38000);
   assert.equal(after.theme,swap?'light':expected);assert.equal(after.ready,true);
   assert.equal(after.intro,intro);assert.equal(after.stale,false);
   assert.deepEqual(after.keys,['yubai-ledger-v1']);
   records.push({native,mode,dark,swap,expected:intro?'paper':expected,head,body,held,after:after.theme});
   await p.close();
  }
 }
 console.table(records);
 save('opening-paint-'+(process.argv[2]||'current'),records);
 const bad=records.filter(r=>[r.head,r.body,...r.held].some(v=>r.expected==='dark'?v>64:r.expected==='paper'?Math.abs(v-251)>3:v<215));
 assert.deepEqual(bad,[],'Wrong background while parsing the page');
}).catch(err);
