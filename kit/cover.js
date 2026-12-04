// node cover.js html seed ep t out.png  -> 1080x1920 cover: live arena at time t + big series title
let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/npm-tools/node_modules/playwright')}const {chromium}=PW;const fs0=require('fs');const LOPT=fs0.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{args:['--no-sandbox']};const fs=require('fs'),path=require('path');
const [,,html,seed,ep,t,out,label]=process.argv;
(async()=>{const br=await chromium.launch(LOPT);
 const p=await br.newPage({viewport:{width:540,height:960}});
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let a=7;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};});
 await p.goto('file://'+path.resolve(html)+'?seed='+seed+'&ep='+ep+(process.env.EMPTY?'&empty=1':''));await p.waitForTimeout(400);
 const data=await p.evaluate(({t,ep,label})=>{
   start();while(realT<t) advance(1/30);
   ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#050508';ctx.fillRect(0,0,W,H);
   const bg=ctx.createRadialGradient(HCX,HCY,60,HCX,HCY,460);bg.addColorStop(0,'rgba(60,20,90,0.25)');bg.addColorStop(1,'rgba(5,5,8,0)');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
   drawArena();for(const b of sim.balls) drawTrail(trails[b.id],COL[b.c],b.r,0.09);for(const b of sim.balls) drawBall(b);
   // dim the arena so the title pops
   const g=ctx.createLinearGradient(0,300,0,760);g.addColorStop(0,'rgba(5,5,8,0.35)');g.addColorStop(0.5,'rgba(5,5,8,0.72)');g.addColorStop(1,'rgba(5,5,8,0.35)');
   ctx.fillStyle=g;ctx.fillRect(0,240,W,560);
   // everything important stays inside the 3:4 profile-grid crop (y 120-840)
   neon('🔴 SPEED  vs  🔵 HUNTER  vs  🟡 FREEZE',W/2,182,fitSize('🔴 SPEED  vs  🔵 HUNTER  vs  🟡 FREEZE',22,W-40,900),'#ffffff','center',900,12);
   neon('SEASON 2',W/2,350,fitSize('SEASON 2',40,W-60,900),'#7FF6FF','center',900,22);neon('⚔️ BATTLE',W/2,415,fitSize('⚔️ BATTLE',64,W-60,900),'#ffffff','center',900,26);
   if(label){const [l1,...rest]=label.split(' '),l2=rest.join(' ');      // two-line title, e.g. THE / BEGINNING
     neon(l1,W/2,492,fitSize(l1,44,W-60,900),'#FFD166','center',900,18);
     neon(l2,W/2,572,fitSize(l2,96,W-50,900),'#FFD166','center',900,36);}
   else neon('#'+ep,W/2,540,170,'#FFD166','center',900,40);
   neon('WHO TAKES 100%?',W/2,690,fitSize('WHO TAKES 100%?',40,W-60,900),'#ffffff','center',900,20);
   return document.getElementById('c').toDataURL('image/png').split(',')[1];},{t:+t,ep:+ep,label:label||''});
 fs.writeFileSync(out,Buffer.from(data,'base64'));await br.close();})();
