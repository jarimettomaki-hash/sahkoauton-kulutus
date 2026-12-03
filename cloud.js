'use strict';
// Ainoastaan julkinen projektin avain ja käyttäjän oma Supabase Auth -istunto.
window.EVCloud=(()=>{
 const cfg=window.EV_CLOUD_CONFIG||{};
 const url=String(cfg.url||'').replace(/\/$/,'');
 const apiKey=String(cfg.publishableKey||'');
 const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(apiKey);
 const storageKey='ev-cloud-session:'+url;
 let session=null,rev=null,busy=false;
 function remember(s){
  session=s?{access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600),user:s.user}:null;
  try{if(session)sessionStorage.setItem(storageKey,JSON.stringify(session));else sessionStorage.removeItem(storageKey);}catch{}
 }
 if(configured){try{session=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}}
 function clear(){remember(null);rev=null;}
 async function request(path,{method='GET',body,token,prefer}={}){
  if(!configured)throw Error('Pilvitietokantaa ei ole määritetty.');
  const headers={apikey:apiKey,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(prefer)headers.Prefer=prefer;
  let res;
  try{res=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});}
  catch{throw Error('Pilvitietokantaan ei saatu yhteyttä. Tarkista verkkoyhteys.');}
  const data=await res.json().catch(()=>null);
  if(!res.ok){const err=Error(res.status===401?'Kirjautuminen on vanhentunut tai tunnus on virheellinen.':(data?.msg||data?.message||data?.error_description||('Pilvipalvelun virhe '+res.status)));err.status=res.status;throw err;}
  return data;
 }
 let refreshing=null;
 async function token(){
  if(!session?.refresh_token)throw Error('Kirjaudu ensin.');
  if(session.access_token&&session.expires_at>Date.now()/1000+60)return session.access_token;
  if(!refreshing)refreshing=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}}).then(s=>{remember(s);return s.access_token;}).catch(e=>{if(e.status===400||e.status===401)clear();throw e;}).finally(()=>{refreshing=null;});
  return refreshing;
 }
 async function signIn(email,password){const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});remember(s);rev=null;return s.user;}
 async function signUp(email,password){return request('/auth/v1/signup',{method:'POST',body:{email,password}});}
 async function signOut(){try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST',token:await token()});}finally{clear();}}
 async function read(){const t=await token();const rows=await request('/rest/v1/ev_accounts?select=revision,records,vehicles&limit=1',{token:t});const row=rows?.[0];rev=row?.revision??null;return {records:row?.records??[],vehicles:row?.vehicles??[]};}
 async function write(records,vehicles){
  if(busy)throw Error('Tallennus on jo käynnissä.');
  busy=true;
  const expected=rev;
  try{const t=await token();const payload={records,vehicles,revision:expected===null?1:expected+1,updated_at:new Date().toISOString()};
   let rows;
   try{rows=await request('/rest/v1/ev_accounts'+(expected===null?'':'?revision=eq.'+encodeURIComponent(expected)),{method:expected===null?'POST':'PATCH',token:t,body:payload,prefer:'return=representation'});}
   catch(e){if(e.status===409)throw Error('Tietoja muutettiin toisella laitteella. Päivitä näkymä ja yritä uudelleen.');throw e;}
   if(!Array.isArray(rows)||rows.length!==1)throw Error('Tietoja muutettiin toisella laitteella. Päivitä näkymä ja yritä uudelleen.');
   rev=rows[0].revision;
  }finally{busy=false;}
 }
 return {configured,hasSession:()=>!!session?.refresh_token,email:()=>session?.user?.email||'',signIn,signUp,signOut,clear,read,write,isBusy:()=>busy};
})();
