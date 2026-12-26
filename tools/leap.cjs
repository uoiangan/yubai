// Read the approved originals at build time. Keep the user's originals untouched.
const fs=require('node:fs'),path=require('node:path');
// Recolor only the derived launch assets. Preserve the original geometry and timing.
const input=file=>fs.readFileSync(path.resolve(__dirname,'../03 跃白定稿 (yuebai)',file),'utf8').replace(/\r\n/g,'\n')
  .replace(/#0e624f/ig,'#285D9C').replace(/#0c5146/ig,'#244A79');
const svg=input('鱼白_跃白.svg'),vector=input('yuebai_foreground.xml'),intro=input('yuebai_intro.js');
const layers=Array.from(svg.matchAll(/<path fill="(#[a-fA-F0-9]{6})" d="([^"]+)"\/>/g));
const mark={name:'跃白',caption:'给生活留点余',box:svg.match(/viewBox="([^"]+)"/)[1],paths:layers.map(l=>l[2]),colors:layers.map(l=>l[1])};
if(layers.length!==3||layers.some(([,color,p])=>!vector.includes('android:fillColor="'+color+'" android:pathData="'+p+'"'))||!intro.includes('duration:1500'))throw new Error('请核对跃白定稿的 SVG、Android 矢量图和开屏脚本是否匹配。');
const webIntro=intro.replace('{alpha:false}','{alpha:!!screen.clearPaper}')
  .replace('c.fillStyle=paper;c.fillRect(0,0,1080,2400);','if(screen.clearPaper)c.clearRect(0,0,1080,2400);else{c.fillStyle=paper;c.fillRect(0,0,1080,2400)}');
if(!webIntro.includes('c.clearRect(')||!webIntro.includes('alpha:!!screen.clearPaper'))throw Error('开屏透明画布适配失败');
module.exports={mark,vector,intro,webIntro};
