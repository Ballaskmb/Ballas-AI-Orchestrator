import http from 'node:http';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { providers, run, validateRun } from './core.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const dir=join(root,'data'), stateFile=join(dir,'state.json');
const port=Number(process.env.PORT||8787);
if(!Number.isInteger(port)||port<1024||port>65535) throw Error('Invalid PORT');
const origin='http://127.0.0.1:'+port;
const scheduler=process.env.ENABLE_SCHEDULER==='true';
await mkdir(dir,{recursive:true,mode:0o700});
let state={runs:[],jobs:[]};
try{state=JSON.parse(await readFile(stateFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
let pending=Promise.resolve();
function save(){
  const snapshot=JSON.stringify(state);
  pending=pending.catch(()=>{}).then(async()=>{await writeFile(stateFile+'.tmp',snapshot,{mode:0o600});await rename(stateFile+'.tmp',stateFile);});
  return pending;
}
function json(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));
}
async function body(req){
  const chunks=[];let n=0;
  for await(const chunk of req){n+=chunk.length;if(n>4_500_000) throw Error('Request too large');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
let busy=false;
async function execute(input,jobId=null){
  if(busy)throw Error('Another run is active');
  const r=validateRun(input);
  busy=true;
  try{
    const out=await run(r);
    const entry={id:randomUUID(),at:new Date().toISOString(),prompt:r.prompt,jobId,...out};
    state.runs.unshift(entry);state.runs=state.runs.slice(0,100);
    await save();return entry;
  }finally{busy=false;}
}
const assets={'/':['index.html','text/html'], '/app.js':['app.js','text/javascript'], '/style.css':['style.css','text/css']};
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  // Loopback only; prevent DNS rebinding and cross-origin requests.
  if(req.headers.host!=='127.0.0.1:'+port && req.headers.host!=='localhost:'+port)return json(res,403,{error:'Invalid host'});
  if(req.headers.origin && ![origin,'http://localhost:'+port].includes(req.headers.origin))return json(res,403,{error:'Invalid origin'});
  if(req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Cross-site request denied'});
  const path=new URL(req.url,origin).pathname;
  try{
    if(req.method==='GET'&&assets[path]){
      const [file,mime]=assets[path];const data=await readFile(join(root,'public',file));res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store'});return res.end(data);
    }
    if(req.method==='GET'&&path==='/api/config')return json(res,200,{scheduler,busy,providers:Object.entries(providers).map(([id,p])=>({id,label:p.label,ready:!p.key||Boolean(process.env[p.key])}))});
    if(req.method==='GET'&&path==='/api/state')return json(res,200,state);
    if(req.method==='POST'&&!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'JSON required'});
    if(req.method==='POST'&&path==='/api/run')return json(res,200,await execute(await body(req)));
    if(req.method==='POST'&&path==='/api/clear'){
      if(busy)throw Error('Wait until the current run finishes');
      state.runs=[];await save();return json(res,200,{ok:true});
    }
    if(req.method==='POST'&&path==='/api/jobs'){
      if(!scheduler)throw Error('Scheduler disabled; set ENABLE_SCHEDULER=true and restart');
      const b=await body(req),input=validateRun(b.input),minutes=Number(b.minutes);
      if(!Number.isInteger(minutes)||minutes<60||minutes>10080||state.jobs.length>=10)throw Error('Interval 60–10080 minutes; max 10 jobs');
      if(input.attachment||input.history.length)throw Error('Jobs cannot include attachments or conversation history');
      if(input.targets.some(t=>t.provider!=='demo')&&b.allowPaid!==true)throw Error('Explicit paid-job consent is required');
      const job={id:randomUUID(),input,minutes,next:Date.now()+minutes*60000};
      state.jobs.push(job);await save();return json(res,200,job);
    }
    if(req.method==='DELETE'&&path.startsWith('/api/jobs/')){
      state.jobs=state.jobs.filter(j=>j.id!==path.split('/').pop());await save();return json(res,200,{ok:true});
    }
    return json(res,404,{error:'Not found'});
  }catch(e){return json(res,400,{error:String(e.message||'Request failed').slice(0,300)});}
});
if(scheduler)setInterval(async()=>{
  if(busy)return;
  const job=state.jobs.find(j=>j.next<=Date.now());
  if(!job)return;
  job.next=Date.now()+job.minutes*60000;
  try{await save();if(state.jobs.some(j=>j.id===job.id))await execute(job.input,job.id);}catch(e){console.error('Scheduled run failed:',String(e.message).slice(0,200));}
},30000).unref();
server.listen(port,'127.0.0.1',()=>console.log('Ballas AI Orchestrator: '+origin));
