// node timeline.js <seed>  -> JSON {winner,winT,events:[[t,type,c,pR,pB,pY],...]}
let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/npm-tools/node_modules/playwright')}const {chromium}=PW;const fs0=require('fs');const LOPT=fs0.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{args:['--no-sandbox']};
const path=require('path');
(async()=>{const br=await chromium.launch(LOPT);const p=await br.newPage();
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
await p.goto('file://'+path.resolve(__dirname,'game.html')+'?seed=1'+(process.env.EMPTY?'&empty=1':''));await p.waitForTimeout(300);
const r=await p.evaluate((sd)=>{const s=createSim(sd);const ev=[];
 while(s.t<T_MAX&&s.winT===null){stepSim(s);for(const e of s.events){if(['ult','freeze','elim'].includes(e.type))ev.push([+s.t.toFixed(2),e.type,e.c===undefined?-1:e.c,+pct(s,0).toFixed(1),+pct(s,1).toFixed(1),+pct(s,2).toFixed(1)]);}s.events.length=0;}
 return {winner:s.winner,winT:s.winT,elimT:s.elimT,events:ev};},+process.argv[2]);
console.log(JSON.stringify(r));await br.close();})();
