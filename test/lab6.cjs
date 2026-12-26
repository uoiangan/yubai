const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const output='build/check07';
fs.mkdirSync(output,{recursive:true});
const launch=()=>chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--disable-gpu']});
async function page(browser,w=412,h=915,{top=39,bot=24,dpr=1,reduce=false,keyboard=0,html='build/v03assets/index.html'}={}){
 const p=await browser.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:dpr,reducedMotion:reduce?'reduce':'no-preference'});
 p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.addInitScript(x=>window.Yubai={insets:()=>JSON.stringify(x),tap(){},dark(){},motionEnabled:()=>!matchMedia('(prefers-reduced-motion: reduce)').matches},[0,top*dpr,0,bot*dpr,keyboard*dpr]);
 await p.addInitScript(()=>{
   window.done=()=>{for(const a of document.getAnimations())if(a.effect.getTiming().iterations===1&&a.playState!=='finished')a.finish()};
   window.box=q=>{let b=(typeof q==='string'?document.querySelector(q):q)?.getBoundingClientRect();return b&&[b.x,b.y,b.width,b.height].map(t=>Math.round(t*100)/100)};
   window.holdWallet=async()=>{
     go('wallet');done();
     const h=document.querySelector('.wallet h1');
     const fire=type=>h.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:12,pointerType:'touch',isPrimary:true,button:0,clientX:45,clientY:67}));
     fire('pointerdown');
     await new Promise(resolve=>setTimeout(resolve,660));
     fire('pointerup');done();
     if(!document.querySelector('#layer [data-step=gate]'))throw Error('Wallet hold did not open the protected view');
   };
   window.use=(...aa)=>{for(const x of aa)act(x)};
 });
 await p.goto(pathToFileURL(path.resolve(html)).href);
 return p;
}
async function run(work){
 const browser=await launch();
 try{await work(browser)}finally{await browser.close()}
}
const snap=(p,name)=>p.screenshot({path:path.join(output,name+'.png'),animations:'allow'});
const err=e=>{console.error(e);process.exitCode=1};
const save=(name,data)=>fs.writeFileSync(path.join(output,name+'.json'),JSON.stringify(data,null,2));
module.exports={launch,page,assert,run,snap,err,save,output};
