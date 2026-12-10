// Usage: node render.mjs scene.html movie.mp4 [stills-directory]
// Start a headless Chrome with --remote-debugging-port=9493 before running.
import fs from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [html,movie,stills]=process.argv.slice(2);
const shots=JSON.parse(fs.readFileSync(new URL('timeline.json',import.meta.url)));
const lengths=shots.map(s=>s[2]-s[1]),total=lengths.reduce((a,b)=>a+b,0),fps=24000/1001;
const tab=(await fetch('http://127.0.0.1:9493/json/list').then(r=>r.json())).find(x=>x.type==='page');
const ws=new WebSocket(tab.webSocketDebuggerUrl);await once(ws,'open');
let id=0,waiters=new Map(),errors=[];
ws.onmessage=({data})=>{const r=JSON.parse(data);if(r.id){waiters.get(r.id)?.(r);waiters.delete(r.id);}if(r.method==='Runtime.exceptionThrown'||r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')errors.push(r.params);};
function call(method,params={}){return new Promise((yes,no)=>{waiters.set(++id,r=>r.error?no(Error(r.error.message)):yes(r.result));ws.send(JSON.stringify({id,method,params}));});}
await call('Runtime.enable');await call('Page.enable');
await call('Emulation.setDeviceMetricsOverride',{width:stills?960:1920,height:stills?540:1080,deviceScaleFactor:1,mobile:false});
errors=[];await call('Runtime.discardConsoleEntries');await call('Page.navigate',{url:pathToFileURL(resolve(html)).href+'?capture&v='+Date.now()});
for(let i=0;i<80;i++){
 await new Promise(r=>setTimeout(r,150));
 if((await call('Runtime.evaluate',{expression:"typeof filmFrame==='function' && location.search.includes('capture')"})).result?.value)break;
 if(i===79)throw Error('Scene failed to start: '+JSON.stringify(errors).slice(-2000));
}
async function frame(i){
 const r=await call('Runtime.evaluate',{expression:`filmFrame(${i/fps});document.querySelector('canvas').toDataURL('image/jpeg',.96).split(',')[1]`,returnByValue:true});
 if(r.exceptionDetails||errors.length)throw Error(JSON.stringify([r.exceptionDetails,errors]).slice(-3500));
 return Buffer.from(r.result.value,'base64');
}
if(stills){let start=0;fs.mkdirSync(stills,{recursive:true});for(const [i,n] of lengths.entries()){fs.writeFileSync(stills+'/'+String(i).padStart(2,'0')+'.jpg',await frame(start+Math.floor(n/2)));start+=n;}}
else{
 const ff=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate','24000/1001','-i','pipe:0','-map','0:v','-an','-vf','scale=out_color_matrix=bt709','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']});
 const done=once(ff,'close');
 for(let i=0;i<total;i++){if(!ff.stdin.write(await frame(i)))await once(ff.stdin,'drain');if(i%240===0)console.log(i+'/'+total);}
 ff.stdin.end();if((await done)[0])throw Error('Encoder failed');
}
ws.close();
