const $=id=>document.getElementById(id);
let config={providers:[],scheduler:false}, state={runs:[],jobs:[]}, active=null, busy=false;
let targets=[{provider:'demo',model:'demo'}], rates={};
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;}
function notice(text){$('notice').textContent=text;}
async function api(path,method='GET',data){
  const r=await fetch(path,{method,...(data!==undefined?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const j=await r.json();if(!r.ok)throw Error(j.error||'Hálózati hiba');return j;
}
function renderTargets(){
  $('targets').replaceChildren();$('rates').replaceChildren();
  targets.forEach((t,i)=>{
    const box=el('div',undefined,'target'),head=el('div',undefined,'targethead');
    head.append(el('strong','Modell '+(i+1)));
    const rm=el('button','Eltávolítás','secondary');rm.disabled=targets.length===1;rm.onclick=()=>{targets.splice(i,1);renderTargets();};head.append(rm);box.append(head);
    const select=el('select');select.setAttribute('aria-label','Szolgáltató '+(i+1));
    for(const p of config.providers){const o=el('option',p.label+(p.ready?'':' (nincs kulcs)'));o.value=p.id;select.append(o);}
    select.value=t.provider;select.onchange=()=>{t.provider=select.value;t.model=t.provider==='demo'?'demo':'';renderTargets();};
    const model=el('input');model.value=t.model;model.placeholder='Pontos API modellazonosító';model.disabled=t.provider==='demo';model.setAttribute('aria-label','Modellazonosító '+(i+1));
    model.onchange=()=>{t.model=model.value.trim();renderRates();};
    box.append(select,model);$('targets').append(box);
  });$('add').disabled=targets.length>=4;renderRates();
}
function renderRates(){
  $('rates').replaceChildren();
  for(const t of targets.filter((v,i,a)=>a.findIndex(x=>x.provider===v.provider&&x.model===v.model)===i)){
    if(t.provider==='demo')continue;
    const k=t.provider+':'+t.model;const grid=el('div',undefined,'rategrid');
    $('rates').append(el('p',k));
    for(const dir of ['input','output']){
      const l=el('label',dir==='input'?'Bemenet':'Kimenet'),n=el('input');n.type='number';n.min='0';n.step='any';n.value=rates[k]?.[dir]??'';
      n.oninput=()=>{rates[k]??={};if(n.value==='')delete rates[k][dir];else rates[k][dir]=Number(n.value);};l.append(n);grid.append(l);
    }$('rates').append(grid);
  }
}
function renderRun(entry){
  active=entry;const box=$('results');box.replaceChildren();
  if(!entry){box.append(el('p','Még nincs eredmény.','muted'));return;}
  box.append(el('p',entry.prompt,'muted'));
  function card(row,final=false){
    const c=el('article',undefined,'result'+(final?' final':''));
    c.append(el('h3',(final?'Végleges válasz · ':'')+row.role+' · '+row.provider+' / '+row.model));
    if(row.error)c.append(el('p',row.error,'bad'));
    else{
      c.append(el('pre',row.text));
      const m=row.usage||{};c.append(el('p','Idő: '+(row.ms??'—')+' ms · Token: '+(m.input??'—')+' / '+(m.output??'—')+' · Becsült USD: '+(row.cost===null?'—':row.cost.toFixed(6)),'muted'));
      const copy=el('button','Másolás','secondary');copy.onclick=async()=>{try{await navigator.clipboard.writeText(row.text);notice('Válasz másolva.');}catch{notice('A böngésző nem engedi a másolást.');}};c.append(copy);
    }return c;
  }
  if(entry.final)box.append(card(entry.final,true));
  for(const r of entry.results)if(!entry.final||r.role!==entry.final.role)box.append(card(r));
}
function renderState(){
  $('runsCount').textContent=state.runs.length;
  const rows=state.runs.flatMap(r=>r.results),known=rows.filter(r=>r.usage?.input!=null&&r.usage?.output!=null),priced=rows.filter(r=>r.cost!=null);
  $('tokens').textContent=known.length?known.reduce((s,r)=>s+r.usage.input+r.usage.output,0).toLocaleString('hu-HU'):'—';
  $('cost').textContent=priced.length?'$'+priced.reduce((s,r)=>s+r.cost,0).toFixed(4):'—';
  $('history').replaceChildren();
  for(const r of state.runs){const item=el('div',undefined,'historyitem');item.append(el('span',new Date(r.at).toLocaleString('hu-HU')+' · '+r.mode+' · '+r.prompt.slice(0,100)));const open=el('button','Megnyitás','secondary');open.onclick=()=>renderRun(r);item.append(open);$('history').append(item);}
  if(!state.runs.length)$('history').append(el('p','Nincs mentett futás.','muted'));
  $('jobs').replaceChildren();
  for(const j of state.jobs){const c=el('div',undefined,'result');c.append(el('p',j.input.prompt.slice(0,100)),el('p','Következő: '+new Date(j.next).toLocaleString('hu-HU'),'muted'));const b=el('button','Leállítás','secondary');b.onclick=async()=>{try{await api('/api/jobs/'+j.id,'DELETE');await refresh();}catch(e){notice(e.message);}};c.append(b);$('jobs').append(c);}
}
async function refresh(){state=await api('/api/state');renderState();}
async function attachment(){
  const f=$('attachment').files[0];if(!f)return null;if(f.size>3_000_000)throw Error('Maximum 3 MB');
  const ext=f.name.split('.').pop().toLowerCase(),mime=f.type||({md:'text/markdown',txt:'text/plain',csv:'text/csv',json:'application/json',pdf:'application/pdf'}[ext]);
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(f);});
  return {name:f.name,mime,data};
}
function input(){
  const history=$('memory').checked?state.runs.filter(r=>r.mode==='chat'&&r.final&&!r.jobId).slice(0,3).reverse().flatMap(r=>[{role:'user',text:r.prompt},{role:'assistant',text:r.final.text}]):[];
  return {prompt:$('prompt').value,mode:$('mode').value,targets:targets.map(t=>({...t})),rates,history};
}
$('add').onclick=()=>{if(targets.length<4){targets.push({provider:'demo',model:'demo'});renderTargets();}};
$('submit').onclick=async()=>{
  if(busy)return;busy=true;$('submit').disabled=true;notice('Futtatás folyamatban…');
  try{const entry=await api('/api/run','POST',{...input(),attachment:await attachment()});renderRun(entry);await refresh();notice('A futás befejeződött. Ellenőrizd az eredményeket és esetleges hibákat.');}
  catch(e){notice(e.message);}finally{busy=false;$('submit').disabled=false;}
};
$('schedule').onclick=async()=>{
  try{const i=input();i.history=[];if($('attachment').files.length)throw Error('Ütemezéshez távolítsd el a fájlt.');await api('/api/jobs','POST',{input:i,minutes:Number($('minutes').value),allowPaid:$('paid').checked});await refresh();notice('Ütemezés mentve. Csak futó szerver mellett működik.');}catch(e){notice(e.message);}
};
$('clear').onclick=async()=>{if(!confirm('Törlöd az összes helyi futási előzményt?'))return;try{await api('/api/clear','POST',{});renderRun(null);await refresh();}catch(e){notice(e.message);}};
$('export').onclick=()=>{if(!active){notice('Nincs exportálható eredmény.');return;}const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(active,null,2)],{type:'application/json'}));a.download='ballas-'+active.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('voice').onclick=()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){notice('Ez a böngésző nem támogatja a diktálást.');return;}try{const s=new Speech();s.lang='hu-HU';s.onresult=e=>{$('prompt').value+=e.results[0][0].transcript;};s.onerror=()=>notice('Diktálási hiba vagy nincs mikrofonengedély.');s.start();notice('Beszélj magyarul. A böngésző külső beszédfelismerő szolgáltatást használhat.');}catch(e){notice(e.message);}};
try{config=await api('/api/config');$('status').textContent='Helyi kapcsolat';$('providerStatus').replaceChildren(...config.providers.map(p=>el('p',p.label+' · '+(p.ready?'elérhető beállítás':'kulcs hiányzik'),p.ready?'good':'muted')));$('schedulerStatus').textContent=config.scheduler?'Aktív, csak a szerver futása közben.':'Kikapcsolva (ENABLE_SCHEDULER=false).';$('schedule').disabled=!config.scheduler;renderTargets();await refresh();if(state.runs.length)renderRun(state.runs[0]);setInterval(()=>{if(!busy)refresh().catch(()=>{});},30000);}catch(e){$('status').textContent='Kapcsolati hiba';notice(e.message);}
