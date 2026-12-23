// Count the canvas calls issued in 120 representative frames. This is not a GPU or FPS test.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let commands=0,operations=0;
const context=new Proxy({},{get(_,k){
  if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});
  return ()=>{commands++; if(['fill','fillRect','stroke','drawImage','fillText'].includes(k))operations++};
}});
const cv={getContext:()=>context};
let env=vm.createContext({innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{querySelector:()=>cv,createElement:()=>({getContext:()=>context})},addEventListener(){},console});
const run=s=>vm.runInContext(s,env);
for(const file of ['engine','vehicles','scenery','renderer','view']){
  const f=path.join(__dirname,'../public',file+'.js');if(fs.existsSync(f))run(fs.readFileSync(f,'utf8'));
}
run('let r=new GP.Race({opponents:10});r.count=0;function render(){View.draw(r);View.map(r.track,r)};render()');
commands=operations=0;
run('for(let i=0;i<120;i++){r.player.s=i*3;r.player.v=65;r.bots.forEach((b,j)=>b.s=r.player.s+8*(j+1));render()}');
console.log({commandsPerFrame:Math.round(commands/120),drawsPerFrame:Math.round(operations/120)});
