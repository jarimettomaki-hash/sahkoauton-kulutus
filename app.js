'use strict';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('fi-FI',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const key=s=>s.trim().normalize('NFC').toLocaleLowerCase('fi-FI');
const fields=['car','date','odometer','net','gross','kwh','percent','duration','price_kwh','price_min','note'];
let db,records=[],editing=null;
function localDate(d=new Date()){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function number(v,label,min=0,max=Infinity){if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n<min||n>max)throw Error('Tarkista '+label+'.');return n;}
function validate(raw){
 const car=String(raw.car??'').trim().normalize('NFC');if(!car||car.length>100)throw Error('Anna auton tunniste.');
 const date=String(raw.date??'');if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||localDate(new Date(date))!==date)throw Error('Tarkista latauksen päättymisaika.');
 const odometer=number(raw.odometer,'mittarilukema');if(odometer===null)throw Error('Anna mittarilukema.');
 const net=number(raw.net,'nettokapasiteetti',0.01),gross=number(raw.gross,'bruttokapasiteetti',0.01);
 if(net===null&&gross===null)throw Error('Anna akun netto- tai bruttokapasiteetti.');if(net!==null&&gross!==null&&net>gross)throw Error('Nettokapasiteetti ei voi ylittää bruttokapasiteettia.');
 const kwh=number(raw.kwh,'ladattu energia'),percent=number(raw.percent,'latausprosentti',0,100);
 if(kwh===null&&percent===null)throw Error('Anna ladattu energia tai latausprosentin muutos.');
 const duration=String(raw.duration??'').trim();let minutes=null;
 if(duration){if(!/^\d{1,3}:[0-5]\d:[0-5]\d$/.test(duration))throw Error('Anna kesto muodossa tt:mm:ss.');const [h,m,s]=duration.split(':').map(Number);minutes=h*60+m+s/60;}
 const price_kwh=number(raw.price_kwh,'energiahinta'),price_min=number(raw.price_min,'minuuttihinta');
 if(price_kwh===null&&price_min===null)throw Error('Anna vähintään yksi hintaperuste.');if(price_min!==null&&minutes===null)throw Error('Minuuttihinta vaatii latauksen keston.');
 const energy=kwh??((net??gross)*percent/100),cost=energy*(price_kwh??0)+(minutes??0)*(price_min??0);
 if(!Number.isFinite(energy)||!Number.isFinite(cost))throw Error('Arvot ovat liian suuria.');
 const note=String(raw.note??'').slice(0,500);
 return {car,date,odometer,net,gross,kwh,percent,duration,price_kwh,price_min,note,energy,cost,estimated:kwh===null,grossEstimate:kwh===null&&net===null};
}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('sahkoauton-kulutus',1);req.onupgradeneeded=()=>req.result.createObjectStore('charges',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function tx(mode,fn){return new Promise((resolve,reject)=>{const t=db.transaction('charges',mode);let r;try{r=fn(t.objectStore('charges'));}catch(e){t.abort();reject(e);return;}t.oncomplete=()=>resolve(r?.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Tallennus keskeytyi'));});}
const order=(a,b)=>a.date.localeCompare(b.date)||a.odometer-b.odometer||a.id.localeCompare(b.id);
function checkSequence(list){const last=new Map();for(const r of [...list].sort(order)){const k=key(r.car),p=last.get(k);if(p&&r.odometer<p.odometer)throw Error('Mittarilukema pienenee autolla '+r.car+'. Tarkista päivämäärä ja mittarilukema.');last.set(k,r);}}
async function reload(){records=(await tx('readonly',s=>s.getAll())).sort(order);refresh();}
function cars(){return [...new Map(records.map(r=>[key(r.car),r.car])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'fi'));}
function refresh(){const c=cars();for(const id of ['carFilter','historyCar']){const el=$(id),old=el.value;el.replaceChildren();if(id==='historyCar')el.add(new Option('Kaikki autot','all'));if(id==='carFilter'&&!c.length)el.add(new Option('Ei ajoneuvoja',''));for(const [k,n] of c)el.add(new Option(n,k));if([...el.options].some(o=>o.value===old))el.value=old;}
 $('cars').replaceChildren(...c.map(([k,n])=>new Option(n)));renderReport();renderHistory();}
function show(tab){for(const id of ['overview','entry','history'])$(id).hidden=id!==tab;for(const b of document.querySelectorAll('.tab')){b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false');}}
function readForm(){return Object.fromEntries(fields.map(k=>[k,$(k).value]));}
function preview(){try{const r=validate(readForm());$('estimate').textContent=(r.estimated?'Arvioitu':'Mitattu')+' energia: '+fmt(r.energy)+' kWh · Hinta: '+fmt(r.cost)+' €'+(r.grossEstimate?' · arvio bruttokapasiteetista':'');}catch(e){$('estimate').textContent='Täydennä tiedot, niin energia ja hinta lasketaan automaattisesti.';}}
function resetForm(){editing=null;HTMLFormElement.prototype.reset.call($('form'));$('date').value=localDate();$('formTitle').textContent='Lisää lataus';$('save').textContent='Tallenna lataus';$('formError').textContent='';preview();}
function fillCar(){const r=records.filter(r=>key(r.car)===key($('car').value)).at(-1);if(r){$('car').value=r.car;if($('net').value===''&&r.net!==null)$('net').value=r.net;if($('gross').value===''&&r.gross!==null)$('gross').value=r.gross;}preview();}
function edit(id){const r=records.find(x=>x.id===id);if(!r)return;editing=id;for(const k of fields)$(k).value=r[k]??'';$('formTitle').textContent='Muokkaa latausta';$('save').textContent='Tallenna muutokset';$('formError').textContent='';preview();show('entry');window.scrollTo(0,0);}
async function remove(id){if(!confirm('Poistetaanko tämä lataus pysyvästi?'))return;try{await tx('readwrite',s=>s.delete(id));await reload();}catch(e){alert('Poisto epäonnistui: '+e.message);}}
function intervals(){const selected=$('carFilter').value;const all=records.filter(r=>key(r.car)===selected).sort(order);let prev=null;return all.map(r=>{const km=prev===null?null:r.odometer-prev.odometer;prev=r;return {...r,km};});}
function range(){const p=$('period').value;const now=new Date(),end=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);if(p==='all')return [null,null];if(p==='custom')return [$('from').value||null,$('to').value||null];const start=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(p==='365')start.setFullYear(start.getFullYear()-1);else start.setDate(start.getDate()-Number(p)+1);return [localDate(start).slice(0,10),localDate(end).slice(0,10)];}
function aggregate(rows){const r=rows.reduce((a,x)=>{a.energy+=x.energy;a.cost+=x.cost;a.estimated+=Number(x.estimated);if(x.km!==null){a.km+=x.km;a.intervalEnergy+=x.energy;a.intervalCost+=x.cost;a.intervals++;}return a;},{energy:0,cost:0,km:0,intervalEnergy:0,intervalCost:0,estimated:0,intervals:0});return r;}
function values(a,u){return u==='total'?[a.energy,a.cost]:a.km>0?[a.intervalEnergy/a.km*Number(u),a.intervalCost/a.km*Number(u)]:[NaN,NaN];}
function renderReport(){const [start,end]=range(),custom=$('period').value==='custom';$('custom').hidden=!custom;const rows=intervals().filter(r=>{const d=r.date.slice(0,10);return (!start||d>=start)&&(!end||(custom?d<=end:d<end));});const a=aggregate(rows),u=$('unit').value,[e,c]=values(a,u),unit=u==='total'?'':u==='1'?'/km':'/100 km';
 const metric=(label,v,unit,d)=>'<div class="metric"><small>'+label+'</small><strong>'+fmt(v,d)+'</strong><span class="unit">'+unit+'</span></div>';
 $('metrics').innerHTML=metric('Ajettu matka',a.intervals?a.km:NaN,'km',1)+metric('Ladattu energia',a.energy,'kWh',1)+metric(u==='total'?'Energia yhteensä':'Keskikulutus',e,'kWh'+unit,u==='1'?3:2)+metric('Kustannus',c,'€'+unit,u==='1'?4:2);
 const details=[['Latauskertoja',String(rows.length)],['Arvioituja latauksia',String(a.estimated)],['Kaikki latauskustannukset',fmt(a.cost)+' €'],['Keskihinta (kaikki maksut)',a.energy?fmt(a.cost/a.energy,3)+' €/kWh':'–'],['Mittarilukema alussa',rows.length?fmt(rows[0].odometer-(rows[0].km??0),1)+' km':'–'],['Mittarilukema lopussa',rows.length?fmt(rows.at(-1).odometer,1)+' km':'–']];
 $('details').innerHTML=details.map(([k,v])=>'<div class="detail"><span>'+k+'</span><b>'+v+'</b></div>').join('');
 $('chartTitle').textContent=u==='total'?'Latausenergia ja kustannukset':'Kulutus ja kustannukset aikajanalla';
 $('chartDesc').textContent='Energia kWh'+unit+' ja hinta €'+unit+' omilla asteikoillaan. Arvot näkyvät pylväiden alla.';
 if(!rows.length){$('chart').innerHTML='<div class="empty">Ei latauksia valitulla aikavälillä. Lisää ensimmäinen lataus.</div>';return;}
 const days=(Date.parse(rows.at(-1).date)-Date.parse(rows[0].date))/86400000,group=days>65?'month':days>15?'week':'day';
 const buckets=new Map();for(const r of rows){let label=r.date.slice(0,10);if(group==='month')label=label.slice(0,7);else if(group==='week'){const d=new Date(r.date);d.setDate(d.getDate()-(d.getDay()+6)%7);label=localDate(d).slice(0,10);}if(!buckets.has(label))buckets.set(label,[]);buckets.get(label).push(r);}
 const data=[...buckets].map(([label,list])=>({label,v:values(aggregate(list),u)}));const maxE=Math.max(0.001,...data.map(x=>Number.isFinite(x.v[0])?x.v[0]:0)),maxC=Math.max(0.001,...data.map(x=>Number.isFinite(x.v[1])?x.v[1]:0));
 $('chart').innerHTML=data.map(({label,v:[ev,cv]})=>'<div class="bucket"><div class="bars"><div class="bar energy" style="height:'+(Number.isFinite(ev)?100*ev/maxE:0)+'%" title="'+fmt(ev)+' kWh'+unit+'"></div><div class="bar cost" style="height:'+(Number.isFinite(cv)?100*cv/maxC:0)+'%" title="'+fmt(cv)+' €'+unit+'"></div></div><div class="vals">'+fmt(ev,u==='1'?3:1)+' / '+fmt(cv,u==='1'?4:2)+'</div><small>'+esc(label)+'</small></div>').join('');
}
function renderHistory(){const filter=$('historyCar').value,q=$('search').value.toLocaleLowerCase('fi-FI');const list=records.filter(r=>(filter==='all'||filter===key(r.car))&&(!q||(r.car+' '+r.note).toLocaleLowerCase('fi-FI').includes(q))).reverse();
 $('rows').innerHTML=list.map(r=>'<tr><td>'+esc(r.date.replace('T',' '))+'<br><b>'+esc(r.car)+'</b><br><span class="muted">'+esc(r.note)+'</span></td><td>'+fmt(r.odometer,1)+' km</td><td>'+fmt(r.energy)+' kWh'+(r.estimated?' *':'')+'</td><td>'+fmt(r.cost)+' €</td><td><button class="secondary" data-edit="'+esc(r.id)+'">Muokkaa</button><button class="danger" data-delete="'+esc(r.id)+'">Poista</button></td></tr>').join('')||'<tr><td colspan="5">Ei kirjauksia.</td></tr>';$('historyCount').textContent=list.length+' kirjausta. * Prosentista arvioitu energia.';}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function csv(v){let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function exportCsv(){const keys=[...fields,'energy','cost','estimated'];const list=[keys.join(';'),...records.map(r=>keys.map(k=>csv(typeof r[k]==='number'?String(r[k]).replace('.',','):r[k])).join(';'))];download('sahkoauto-'+localDate().slice(0,10)+'.csv','\uFEFF'+list.join('\r\n'),'text/csv;charset=utf-8');}
async function importFile(file){try{if(file.size>15*1024*1024)throw Error('Varmuuskopio on liian suuri.');const obj=JSON.parse(await file.text());if(obj.version!==1||!Array.isArray(obj.records))throw Error('Virheellinen varmuuskopio.');const existing=new Map(records.map(r=>[r.id,r]));let added=0,conflicts=0;for(const raw of obj.records){const clean=validate(raw);if(typeof raw.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(raw.id))throw Error('Virheellinen kirjaustunniste.');const r={...clean,id:raw.id};if(existing.has(r.id)){const old=existing.get(r.id);if(fields.some(k=>old[k]!==r[k]))conflicts++;continue;}existing.set(r.id,r);added++;}
 const merged=[...existing.values()];checkSequence(merged);if(!confirm('Lisätään '+added+' uutta kirjausta. '+conflicts+' ristiriitaista kirjausta ohitetaan. Nykyisiä ei korvata. Jatketaanko?'))return;await tx('readwrite',s=>{for(const r of merged)s.put(r);});await reload();alert('Tuotu '+added+' kirjausta.');}catch(e){alert('Tuonti epäonnistui: '+e.message);}finally{$('importFile').value='';}}
async function init(){try{db=await openDB();records=(await tx('readonly',s=>s.getAll())).sort(order);}catch(e){$('status').textContent='Tallennusvirhe';$('save').disabled=true;alert('Tietokantaa ei voitu avata: '+e.message);return;}try{refresh();resetForm();$('status').textContent='Tietokanta valmis';}catch(e){$('status').textContent='Käyttöliittymävirhe';$('save').disabled=true;alert('Käyttöliittymää ei voitu alustaa: '+e.message);return;}
 for(const b of document.querySelectorAll('.tab'))b.addEventListener('click',()=>show(b.dataset.tab));
 $('form').addEventListener('input',preview);$('car').addEventListener('change',fillCar);$('reset').addEventListener('click',resetForm);
 $('form').addEventListener('submit',async e=>{e.preventDefault();$('formError').textContent='';$('save').disabled=true;try{const r=validate(readForm()),canonical=records.find(x=>key(x.car)===key(r.car));if(canonical)r.car=canonical.car;r.id=editing??crypto.randomUUID();checkSequence([...records.filter(x=>x.id!==r.id),r]);await tx('readwrite',s=>s.put(r));await reload();$('carFilter').value=key(r.car);renderReport();resetForm();show('overview');window.scrollTo(0,0);}catch(err){$('formError').textContent=err.message;}finally{$('save').disabled=false;}});
 for(const id of ['carFilter','period','unit','from','to'])$(id).addEventListener('change',renderReport);$('refresh').addEventListener('click',reload);
 $('historyCar').addEventListener('change',renderHistory);$('search').addEventListener('input',renderHistory);
 $('rows').addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.edit)edit(b.dataset.edit);if(b?.dataset.delete)remove(b.dataset.delete);});
 $('exportJson').addEventListener('click',()=>download('sahkoauto-varmuuskopio-'+localDate().slice(0,10)+'.json',JSON.stringify({version:1,records},null,2),'application/json'));
 $('exportCsv').addEventListener('click',exportCsv);$('importFile').addEventListener('change',()=>{if($('importFile').files[0])importFile($('importFile').files[0]);});
 if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
 if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{$('status').textContent='Tietokanta valmis · Offline ei käytössä';});
}
document.addEventListener('DOMContentLoaded',init);
