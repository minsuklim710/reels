// node h4.js <html> <seed> <outdir> preview|render [frames]   (env CTA=0 for the no-CTA cut)
let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/npm-tools/node_modules/playwright')}const {chromium}=PW;const fs0=require('fs');const LOPT=fs0.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{args:['--no-sandbox']};
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const [,,html,seed,out,mode,frames]=process.argv;
(async()=>{
 const b=await chromium.launch(LOPT);
 const p=await b.newPage({viewport:{width:540,height:960}});
 p.on('pageerror',e=>{console.error('PAGEERR',e.message);process.exit(1);});
 await p.addInitScript((cta)=>{window.__CTA=cta;window.requestAnimationFrame=()=>0;window.__soundLog=[];
   let a=4242;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};},process.env.CTA!=='0');
 await p.goto('file://'+path.resolve(html)+'?seed='+seed+(process.env.EP?'&ep='+process.env.EP:'')+(process.env.CLEAN?'&clean='+process.env.CLEAN:'')+(process.env.EMPTY?'&empty=1':'')+(process.env.HOOK1?'&hook1='+encodeURIComponent(process.env.HOOK1):'')+(process.env.TITLE?'&title='+encodeURIComponent(process.env.TITLE):'')+(process.env.HOOK2?'&hook2='+encodeURIComponent(process.env.HOOK2):''));await p.waitForTimeout(400);
 const info=await p.evaluate(()=>{start();return {ok:plan.ok,winner:plan.winner,winT:plan.winT,elimT:plan.elimT};});
 console.log('plan',JSON.stringify(info));
 const grab=()=>p.evaluate(()=>document.getElementById('c').toDataURL('image/jpeg',0.92).split(',')[1]);
 const want=new Set((frames||'').split(',').filter(x=>x).map(Number));
 let ff=null;const tmp=path.join(out,'v_tmp.mp4');
 if(mode==='render') ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-',
   '-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-r','30',tmp],{stdio:['pipe','inherit','inherit']});
 let total=0;               // variable length: render until the playback reports 'done'
 for(let f=0;f<1500;f++){
   const st=await p.evaluate((f)=>{if(f>0)advance(1/30);render();return state;},f);total=f+1;
   if(st==='done'){if(ff){const buf=Buffer.from(await grab(),'base64');ff.stdin.write(buf);}break;}
   if(ff){const buf=Buffer.from(await grab(),'base64');if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
   else if(want.has(f)) fs.writeFileSync(path.join(out,`f${f}.jpg`),Buffer.from(await grab(),'base64'));
 }
 const log=await p.evaluate(()=>window.__soundLog);const fin=await p.evaluate(()=>({result,winT:sim.winT,end:END_T}));
 fs.writeFileSync(path.join(out,'sound.json'),JSON.stringify({frames:total,fps:30,log}));
 if(ff){ff.stdin.end();const code=await new Promise(r=>ff.on('close',r));if(code===0)fs.renameSync(tmp,path.join(out,'video.mp4'));console.log('ffmpeg',code);}
 const notes=log.filter(x=>x.name==='kalimba'||x.name==='marimba'),gaps=notes.slice(1).map((x,i)=>x.t-notes[i].t);
 console.log('sounds',log.length,'min note gap ms',(1000*Math.min(...gaps)).toFixed(1),'freq range',Math.min(...notes.map(x=>x.f)),Math.max(...notes.map(x=>x.f)),
   'special',log.filter(x=>['elim','win'].includes(x.name)).map(x=>x.name+'@'+x.t.toFixed(2)).join(' '),'final',JSON.stringify(fin));
 await b.close();
})();
