// node search.js <from> <to>  -> appends usable seeds (JSON lines) to stdout; same filter as the original pool
let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/npm-tools/node_modules/playwright')}const {chromium}=PW;const fs0=require('fs');const LOPT=fs0.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{args:['--no-sandbox']};
const path=require('path');
(async()=>{const br=await chromium.launch(LOPT);const p=await br.newPage();
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
await p.goto('file://'+path.resolve(__dirname,'game.html')+'?seed=1'+(process.env.EMPTY?'&empty=1':''));await p.waitForTimeout(300);
const r=await p.evaluate(([a,b])=>{const out=[];
 for(let sd=a;sd<=b;sd++){const s=createSim(sd);let lead=null,ch=0,hist=[],fz=0,ul=[0,0,0],firstUlt=[null,null,null];
  while(s.t<T_MAX&&s.winT===null){stepSim(s);for(const e of s.events){if(e.type==='freeze')fz++;if(e.type==='ult'){ul[e.c]++;if(firstUlt[e.c]===null)firstUlt[e.c]=s.t;}}s.events.length=0;const L=leader(s);if(lead!==null&&L!==lead)ch++;lead=L;hist.push([s.t,pct(s,0),pct(s,1),pct(s,2)]);}
  if(s.winner===null)continue;const el=s.elimT,e=el.filter(x=>x!==null).sort((a,b)=>a-b);if(e[0]<9.5||e[1]-e[0]<2.5)continue;
  if(!(ul[0]&&ul[1]&&ul[2]&&fz))continue;if(s.winT<15||s.winT>24)continue;
  const w=s.winner,loser=[0,1,2].find(c=>c!==w&&el[c]===e[1]),h=hist.filter(q=>q[0]<=s.winT-3).pop();
  out.push({sd,w,T:+s.winT.toFixed(1),el:el.map(x=>x&&+x.toFixed(1)),ch,m3:+(h[1+w]-h[1+loser]).toFixed(0),fz,ul,firstUlt:firstUlt.map(x=>x&&+x.toFixed(1))});}
 return out;},[+process.argv[2],+process.argv[3]]);for(const x of r)console.log(JSON.stringify(x));await br.close();})();
