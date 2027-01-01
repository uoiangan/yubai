const {PNG}=require(require('node:path').join(require('node:path').dirname(require.resolve('playwright-core')),'lib/utilsBundle.js'));
const fs=require('node:fs');
function delta(a,b){
 const values=[];
 for(let i=0;i<a.length;i+=4)values.push(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c]))));
 values.sort((x,y)=>x-y);
 return {p95:values[Math.floor(values.length*.95)],peak:values.at(-1),area:+(values.filter(x=>x>12).length/values.length).toFixed(3)};
}
async function captureStrip(p,clip,name){
 const raw=await p.screenshot({animations:'allow',clip});
 if(process.env.DRAWER_PROOF)fs.writeFileSync(process.env.DRAWER_PROOF+'-'+name+'.png',raw);
 return PNG.sync.read(raw).data;
}
module.exports={delta,captureStrip};
