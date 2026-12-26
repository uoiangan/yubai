// Build a small native display list from the user-supplied Canvas script.
// Coordinates are normalized to the supplied 1080 × 2400 canvas. No raster screenshots are embedded.
const {intro}=require('./leap.cjs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Outline {
 constructor(svg){
   this.commands=[];
   if(!svg)return;
   const tokens=svg.match(/[A-Za-z]|-?(?:\d+(?:\.\d+)?|\.\d+)/g);
   if(svg.replace(/[ ,]/g,'')!==tokens.join(''))throw Error('Unknown lettering syntax');
   let mode='',x=0,y=0,startX=0,startY=0,index=0;
   const number=()=>{const n=+tokens[index++];if(!Number.isFinite(n))throw Error('Malformed lettering');return n};
   while(index<tokens.length){
     if(/^[A-Za-z]$/.test(tokens[index]))mode=tokens[index++];
     switch(mode){
       case 'M':this.moveTo(x=number(),y=number());startX=x;startY=y;mode='L';break;
       case 'H':this.lineTo(x=number(),y);break;
       case 'V':this.lineTo(x,y=number());break;
       case 'L':this.lineTo(x=number(),y=number());break;
       case 'Q':this.commands.push([2,number(),number(),x=number(),y=number()]);break;
       case 'C':this.bezierCurveTo(number(),number(),number(),number(),x=number(),y=number());break;
       case 'Z':this.closePath();x=startX;y=startY;mode='';break;
       default:throw Error('Unsupported letter command '+mode);
     }
   }
 }
 moveTo(x,y){this.commands.push([0,x,y])}
 lineTo(x,y){this.commands.push([1,x,y])}
 bezierCurveTo(...points){assert.equal(points.length,6);this.commands.push([3,...points])}
 closePath(){this.commands.push([4])}
 arc(x,y,r,a,b){assert.equal(a,0);assert.equal(b,Math.PI*2);this.commands.push([5,x,y,r])}
}
function buildLeapFrames(){
 const scope={window:{},Path2D:Outline};
 vm.runInNewContext(intro,scope,{filename:'yuebai_intro.js',timeout:1500,contextCodeGeneration:{strings:false,wasm:false}});
 const net=scope.window.YubaiLeap,fps=120,count=net.duration*fps/1000+1;
 let state,frame;
 const stack=[],matrixPaths=[],lookup=new Map(),sequence=[];
 function id(path){
   const {sx,sy,x,y}=state;
   const coords=path.commands.map(([op,...points])=>[op,...points.map((n,i)=>{
     if(!Number.isFinite(n))throw Error('invalid coordinate');
     if(op===5&&i===2){assert.equal(Math.abs(sx),Math.abs(sy));return Math.fround(n*Math.abs(sx))}
     return Math.fround(i%2?n*sy+y:n*sx+x);
   })]);
   const key=JSON.stringify(coords);
   if(!lookup.has(key)){lookup.set(key,matrixPaths.length);matrixPaths.push(coords)}
   return lookup.get(key);
 }
 const c={
  setTransform(sx,b,d,sy,x,y){assert.equal(b,0);assert.equal(d,0);Object.assign(state,{sx,sy,x,y})},
  translate(x,y){state.x+=x*state.sx;state.y+=y*state.sy},
  scale(x,y){state.sx*=x;state.sy*=y},
  save(){stack.push({...state})},restore(){assert.ok(stack.length);state=stack.pop()},
  set globalAlpha(a){state.alpha=a},set fillStyle(color){assert.match(color,/^#[\da-f]{6}$/i);state.color=parseInt(color.slice(1),16)},
  clip(path){assert.equal(state.clip,65535);state.clip=id(path)},
  fillRect(x,y,w,h){assert.deepEqual([x,y,w,h,state.color],[0,0,1080,2400,0xfffbf5])},
  fill(path){frame.push([Math.round(state.alpha*255),state.color>>>16,(state.color>>>8)&255,state.color&255,id(path),state.clip])}
 };
 const canvas={width:1080,height:2400,getContext:()=>c};
 for(let i=0;i<count;i++){
   frame=[];state={alpha:1,clip:65535};net.render(canvas,i*1000/fps);
   assert.equal(stack.length,0);sequence.push(frame);
 }
 const parts=[Buffer.from('YBL1')],u16=n=>{const b=Buffer.alloc(2);b.writeUInt16BE(n);parts.push(b)};
 [fps,net.duration,count,matrixPaths.length].forEach(u16);
 for(const path of matrixPaths){
   u16(path.length);
   for(const [op,...points] of path){
     const b=Buffer.alloc(1+points.length*4);b[0]=op;
     points.forEach((n,k)=>b.writeFloatBE(n,1+4*k));parts.push(b);
   }
 }
 for(const draws of sequence){
   parts.push(Buffer.from([draws.length]));
   for(const [a,r,g,b,path,clip] of draws){
     parts.push(Buffer.from([a,r,g,b]));u16(path);u16(clip);
   }
 }
 return Buffer.concat(parts);
}
module.exports=buildLeapFrames;
