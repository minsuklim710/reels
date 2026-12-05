// node s3cover.js "<query>" <t> <out.png>  -> cover: arena at time t (mid-match, no result) + title
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const [,,qs,t,out]=process.argv;
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const p=await b.newPage({viewport:{width:540,height:960}});
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let a=7;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};});
 await p.goto('file://'+path.resolve(__dirname,'s3.html')+'?'+qs);await p.waitForTimeout(300);
 const d=await p.evaluate((t)=>{start();while(realT<t)advance(1/30);
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#050508';ctx.fillRect(0,0,W,H);drawArena();drawBalls();
  const g=ctx.createLinearGradient(0,280,0,820);g.addColorStop(0,'rgba(5,5,8,0.3)');g.addColorStop(0.5,'rgba(5,5,8,0.7)');g.addColorStop(1,'rgba(5,5,8,0.3)');ctx.fillStyle=g;ctx.fillRect(0,280,W,540);
  neon('🔴 vs 🔵 vs 🟡',W/2,200,34,'#fff','center',900,10);
  neon('SEASON 3',W/2,380,44,'#7FF6FF','center',900,22);
  neon('BATTLE #'+EP,W/2,470,fitSize('BATTLE #'+EP,92,W-50,900),'#FFD166','center',900,36);
  neon('WHO FILLS THE MOST?',W/2,600,fitSize('WHO FILLS THE MOST?',40,W-50,900),'#fff','center',900,20);
  return document.getElementById('c').toDataURL('image/png').split(',')[1];},+t);
 fs.writeFileSync(out,Buffer.from(d,'base64'));await b.close();})();
