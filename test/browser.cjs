const {spawnSync}=require('node:child_process');
const checks=['release','glass-startup','glass-follow','glass-tone','dock-symbols','dock-crossing','wallet-ink','wallet-content','wallet-return','wallet-fold','wallet-edges','wallet-reopen','wallet-reversal','wallet-clearance','wallet-viewport','row-edge','calendar-push'];
for(const name of checks){
  console.log('Checking',name);
  const run=spawnSync(process.execPath,['test/'+name+'.cjs'],{stdio:'inherit',timeout:150000});
  if(run.error)throw run.error;
  if(run.status!==0)throw Error(name+' failed with exit code '+run.status);
}
console.log('PASS',checks.length,'browser suites');
