// node s3render.js "<query string>" <outdir> render|frames [t1,t2,...]
// render: out/video.mp4 + out/sound.json ; frames: out/f_<t>.png at the given video times
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const [,,qs,out,mode,times]=process.argv;fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({args:['--no-sandbox']});const p=await b.newPage({viewport:{width:540,height:960}});
 p.on('pageerror',e=>{console.error('PAGEERR',e.message);process.exit(1);});
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let a=4242;Math.random=function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};});
 await p.goto('file://'+path.resolve(__dirname,'s3.html')+'?'+qs);await p.waitForTimeout(300);
 await p.evaluate(()=>start());
 const grab=(fmt)=>p.evaluate((fmt)=>document.getElementById('c').toDataURL(fmt,0.92).split(',')[1],fmt);
 const want=(times||'').split(',').filter(x=>x).map(Number).map(t=>Math.round(t*30));
 let ff=null;const tmp=path.join(out,'v_tmp.mp4');
 if(mode==='render')ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-r','30',tmp],{stdio:['pipe','inherit','inherit']});
 let total=0;
 for(let f=0;f<2400;f++){
  const st=await p.evaluate((f)=>{if(f>0)advance(1/30);render();return state;},f);total=f+1;
  if(ff){const buf=Buffer.from(await grab('image/jpeg'),'base64');if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
  else if(want.includes(f))fs.writeFileSync(path.join(out,`f_${(f/30).toFixed(1)}.png`),Buffer.from(await grab('image/png'),'base64'));
  if(st==='done')break;
  if(!ff&&want.length&&f>Math.max(...want))break;
 }
 const info=await p.evaluate(()=>({seed:SEED,N:sim.N,winner:sim.winner,winT:sim.winT,count:sim.count,leadLog:sim.leadLog,endAt}));
 fs.writeFileSync(path.join(out,'sound.json'),JSON.stringify({frames:total,fps:30,log:await p.evaluate(()=>window.__soundLog)}));
 fs.writeFileSync(path.join(out,'run.json'),JSON.stringify(Object.assign(info,{frames:total,duration:total/30}),null,1));
 if(ff){ff.stdin.end();const code=await new Promise(r=>ff.on('close',r));if(code===0)fs.renameSync(tmp,path.join(out,'video.mp4'));console.log('ffmpeg',code);}
 console.log(JSON.stringify(Object.assign(info,{frames:total}))); await b.close();
})();
