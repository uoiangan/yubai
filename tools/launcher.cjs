const fs=require('node:fs'),path=require('node:path'),marks=require('../src/marks.js');
const resource=(dir,id,xml)=>{
 const dest=path.resolve(__dirname,'../android/res',dir);
 fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,id+'.xml'),xml+'\n');
};
const ns='xmlns:android="http://schemas.android.com/apk/res/android"';
resource('drawable','morning',`<shape ${ns} android:shape="rectangle"><solid android:color="#FFFBF5"/></shape>`);
resource('drawable','ocean',`<shape ${ns} android:shape="rectangle"><solid android:color="#285D9C"/></shape>`);
for(const [id,mark] of Object.entries(marks)){
 const key=id==='leap'?'':'_'+id;
 const paths=mark.paths.map(p=>`    <path android:fillColor="#FFFDF8" android:fillType="evenOdd" android:pathData="${p}"/>`).join('\n');
 if(id==='leap')resource('drawable','mark',require('./leap.cjs').vector.trim());
 else resource('drawable','mark'+key,`<vector ${ns} android:width="108dp" android:height="108dp" android:viewportWidth="72" android:viewportHeight="72">
  <group android:translateX="16" android:translateY="16">
${paths}
  </group>
</vector>`);
 const adaptive=`<adaptive-icon ${ns}><background android:drawable="@drawable/${id==='leap'?'morning':'ocean'}"/><foreground android:drawable="@drawable/mark${key}"/>`;
 resource('mipmap-anydpi-v26','launcher'+key,adaptive+'</adaptive-icon>');
 resource('mipmap-anydpi-v33','launcher'+key,adaptive+`<monochrome android:drawable="@drawable/mark${key}"/></adaptive-icon>`);
}
console.log(Object.keys(marks).length+' launcher vectors generated');
