/* Wegwijs in Limburg: hoe de app werkt (schermen en knoppen).
   Teksten en gegevens aanpassen? Kijk eerst in js/teksten.js. */

/* ---------- versleuteling (alleen op deze telefoon) ----------
   Alle gegevens zitten in één versleuteld blok (AES-GCM, 256 bit) met een willekeurige datasleutel.
   Die datasleutel is twee keer ingepakt: met de pincode en met de reservecode (PBKDF2-SHA-256, 600.000 rondes).
   Zonder code staat er niets leesbaars op de telefoon. */
const VAULT_KEY="wws__vault", BLOB_KEY="wws__data", HINT_KEY="wws__hint", ITER=600000;
const VC={dk:null,raw:null,mem:null,chain:Promise.resolve()};
const TE=new TextEncoder(), TD=new TextDecoder();
const b64=u=>{let s="";const a=new Uint8Array(u);for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const hasVault=()=>{try{return !!localStorage.getItem(VAULT_KEY)}catch(e){return false}};
const canCrypt=()=>!!(window.crypto&&crypto.subtle);
async function kekFrom(secret,salt,iter){const base=await crypto.subtle.importKey("raw",TE.encode(secret),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function aes(key,data,iv){return new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,data))}
async function unaes(key,data,iv){return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,data))}
async function wrapKey(raw,secret){const salt=rnd(16),iv=rnd(12);const k=await kekFrom(secret,salt,ITER);return {s:b64(salt),i:b64(iv),w:b64(await aes(k,raw,iv)),n:ITER}}
async function unwrapKey(o,secret){const k=await kekFrom(secret,unb64(o.s),o.n);return unaes(k,unb64(o.w),unb64(o.i))}
const importDK=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
function persist(){if(!VC.mem||!VC.dk)return VC.chain;const snap=JSON.stringify(VC.mem),dk=VC.dk;
  VC.chain=VC.chain.then(async()=>{const iv=rnd(12);const c=await aes(dk,TE.encode(snap),iv);localStorage.setItem(BLOB_KEY,JSON.stringify({i:b64(iv),c:b64(c)}))}).catch(e=>console.warn("opslaan mislukt",e));return VC.chain}
async function openData(raw){const dk=await importDK(raw);const b=localStorage.getItem(BLOB_KEY);let mem={};
  if(b){const o=JSON.parse(b);mem=JSON.parse(TD.decode(await unaes(dk,unb64(o.c),unb64(o.i))))}
  VC.raw=raw;VC.dk=dk;VC.mem=mem}
async function tryUnlock(secret,which){try{const v=JSON.parse(localStorage.getItem(VAULT_KEY));await openData(await unwrapKey(v[which],secret));reinitData();return true}catch(e){return false}}
async function enableVault(pin){
  const raw=rnd(32), rc=makeReserve();
  const v={v:1,p:await wrapKey(raw,pin),r:await wrapKey(raw,rc)};
  const mem={};Object.keys(localStorage).filter(k=>k.startsWith("wws_")&&!k.startsWith("wws__")).forEach(k=>{if(!["wws_pin","wws_pinres","wws_pinhint"].includes(k))mem[k]=localStorage.getItem(k)});
  VC.raw=raw;VC.dk=await importDK(raw);VC.mem=mem;await persist();
  localStorage.setItem(VAULT_KEY,JSON.stringify(v));
  Object.keys(localStorage).filter(k=>k.startsWith("wws_")&&!k.startsWith("wws__")).forEach(k=>localStorage.removeItem(k));
  await encryptMediaAll();
  return rc}
async function rekeyVault(pin){const rc=makeReserve();const v={v:1,p:await wrapKey(VC.raw,pin),r:await wrapKey(VC.raw,rc)};localStorage.setItem(VAULT_KEY,JSON.stringify(v));return rc}
async function disableVault(){await VC.chain;await decryptMediaAll();
  Object.entries(VC.mem||{}).forEach(([k,v])=>localStorage.setItem(k,v));
  [BLOB_KEY,VAULT_KEY,HINT_KEY].forEach(k=>localStorage.removeItem(k));
  VC.mem=null;VC.dk=null;VC.raw=null}
async function lockNow(){await VC.chain;VC.mem=null;VC.dk=null;VC.raw=null;MURLS.forEach(u=>URL.revokeObjectURL(u));MURLS=[];reinitData()}
const store = {
  get(k,d){const key="wws_"+kk(k);try{const v=VC.mem?VC.mem[key]:(hasVault()?null:localStorage.getItem(key));return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){const key="wws_"+kk(k);if(VC.mem){VC.mem[key]=JSON.stringify(v);persist();return}if(hasVault())return;try{localStorage.setItem(key,JSON.stringify(v))}catch(e){}},
  del(key){if(VC.mem){delete VC.mem[key];persist();return}try{localStorage.removeItem(key)}catch(e){}},
  clear(){VC.mem=null;VC.dk=null;VC.raw=null;try{Object.keys(localStorage).filter(k=>k.startsWith("wws_")).forEach(k=>localStorage.removeItem(k))}catch(e){}}
};
try{["wws_pin","wws_pinres","wws_pinhint"].forEach(k=>localStorage.removeItem(k))}catch(e){}

/* ---------- inhoud ---------- */


const PERKID=["answers","dos","tries","nick","age","bday","school","heard","days","strong","hw"];
let CUR=1;
function kk(k){return PERKID.includes(k)&&CUR!==1?"k"+CUR+"_"+k:k}
CUR=store.get("cur",1);
let KIDS=store.get("kids",null)||[{id:1,name:store.get("nick","")}];
if(!KIDS.some(k=>k.id===CUR))CUR=KIDS[0].id;
function loadKid(){const first=CUR===1;
  S.a=store.get("answers",{asked:[]});S.dos=store.get("dos",[]);S.tries=store.get("tries",[]);
  S.nick=store.get("nick","");S.age=store.get("age","");S.bday=store.get("bday","");S.school=store.get("school",null);S.heard=store.get("heard",{});
  S.days=store.get("days",{});S.media=null;S.mview=null;S.strong=store.get("strong",{sterk:[],stappen:[]});S.hw=Object.assign({w:{},done:{},prijs:"",dl:[],steps:[],notes:{}},store.get("hw",{}));S.hwoff=0;S.hwkid=false;S.skipSchool=false;S.adding=false;S.addingTry=false;S.step=1}
function reinitData(){CUR=store.get("cur",1);KIDS=store.get("kids",null)||[{id:1,name:store.get("nick","")}];if(!KIDS.some(k=>k.id===CUR))CUR=KIDS[0].id;loadKid();S.rem=store.get("rem",{on:false,time:"20:00"});S.media=null;S.mview=null}
function kidName(k){return k.name||("Kind "+(KIDS.indexOf(k)+1))}
function kidBar(){
  if(S.renamingKid){const me=KIDS.find(k=>k.id===CUR);return `<div class="kidbar card"><label for="renkid"><b>Hoe wil je dit kind noemen?</b></label><div class="hint">Een bijnaam is genoeg.</div><input class="input" id="renkid" enterkeyhint="done" autocomplete="off" style="margin-top:6px" placeholder="Bijvoorbeeld: Noor" value="${esc(me&&me.name||"")}"><div style="display:flex;gap:8px;margin-top:8px"><button class="primary" style="width:auto;flex:1" data-saveren>Bewaar naam</button><button class="chip" data-cancelren>Annuleer</button></div></div>`}
  if(S.addingKid) return `<div class="kidbar card"><label for="newkid"><b>Hoe noem je dit kind?</b></label><div class="hint">Een bijnaam is genoeg.</div><input class="input" id="newkid" enterkeyhint="done" autocomplete="off" style="margin-top:6px" placeholder="Bijvoorbeeld: Noor"><div style="display:flex;gap:8px;margin-top:8px"><button class="primary" style="width:auto;flex:1" data-savekid>Voeg toe</button><button class="chip" data-cancelkid>Annuleer</button></div></div>`;
  const PEN=`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`,PLUS=`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
  return `<div class="kidbar kb2" role="group" aria-label="Over welk kind gaat het?"><div class="kbpill">${KIDS.map(k=>{const on=k.id===CUR,n=kidName(k);return `<span class="kbk${on?" on":""}"><button class="kbname" data-kid="${k.id}" aria-pressed="${on}"><span class="kbini" aria-hidden="true">${esc((n.trim()[0]||"K").toUpperCase())}</span>${esc(n)}</button>${on?`<button class="kbed" data-renkid aria-label="Naam van ${esc(n)} aanpassen" title="Naam aanpassen">${PEN}</button>`:""}</span>`}).join("")}</div><button class="kbadd" data-addkid aria-label="Kind toevoegen" title="Kind toevoegen">${PLUS}</button></div>`;
}
const S = {
  view:"start", hist:[], step:1,
  a: store.get("answers",{asked:[]}),
  dos: store.get("dos",[]), tries: store.get("tries",[]),
  nick: store.get("nick",""), age: store.get("age",""), bday: store.get("bday",""), school: store.get("school",null), heard: store.get("heard",{}),
  days: store.get("days",{}), strong: store.get("strong",{sterk:[],stappen:[]}), hw: Object.assign({w:{},done:{},prijs:"",dl:[],steps:[],notes:{}},store.get("hw",{})), hwtab:"tips", hwoff:0, hwkid:false, hwf:{k:"leren",days:[],wat:"",min:10,when:"Na school",tijd:""}, locked: hasVault(), pad: hasVault()?{mode:"unlock",val:""}:null, busy:false, forgot:false, reqFor:null, media:null, mediaAdd:false, mview:null, mdel:null, rem: store.get("rem",{on:false,time:"20:00"}),
  topic:null, dtab:"tijd", q:"", who:"leerkracht", checks:{}, theme:"alle", adding:false, newType:"thuis", addingTry:false, to:"school", confirmWipe:false
};
const saveA = ()=>store.set("answers",S.a);

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = d => {try{return new Date(d+"T12:00").toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"})}catch(e){return d}};
const today = ()=>new Date().toISOString().slice(0,10);
const catName = k => (CATS.find(c=>c[0]===k)||[,""])[1];
const kid = ()=>S.nick||"je kind";
const ICON = {
  start:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M5 6h11l3 2.5-3 2.5H5z"/><path d="M19 13H8l-3 2.5L8 18h11z"/></svg>',
  route:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.5"/></svg>',
  dossier:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  huiswerk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/></svg>',
  geld:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5a4 4 0 1 0 0 7"/><path d="M7 11h6M7 13.5h6"/></svg>'
};
const TAB_OF = {afdruk:"dossier",huiswerk:"huiswerk",notes:"dossier",media:"dossier",sterk:"dossier",dag:"dossier",schoolhulp:"route",jb:"route",scheid:"route",geld:"start",aanmelden:"start",start:"start",flow:"start",route:"route",regio:"route",train:"route",zorg:"route",hb:"route",topics:"route",rechten:"route",school:"route",gezond:"route",vrij:"route",testen:"route",dossier:"dossier",gesprek:"dossier",brief:"dossier",privacy:"dossier",samen:"samen",deel:"samen"};
const ROOT = ["start","route","dossier","huiswerk"];
function title(){
  if(S.view==="flow") return ["","Vertel het","Even op een rij","Jouw mogelijke route","Wat wil je nu doen?"][S.step];
  return {afdruk:"Delen of afdrukken",start:"Wegwijs in Limburg",route:"Mijn route",regio:"Hulp in mijn regio",rechten:"Mijn rechten",school:"Hoe werkt school?",gezond:"Gezondheid en school",vrij:"Vrije tijd en plezier",testen:"Onderzoeken uitgelegd",train:"Trainingen",zorg:"Hulp dichtbij",hb:"Hoogbegaafdheid",topics:"Onderwerpen",geld:"Wie betaalt wat?",jb:"Jeugdbescherming",scheid:"Als ouders uit elkaar gaan",schoolhulp:"Samen met school",dag:"Dagcheck",sterk:"Sterke kanten",media:"Foto's en filmpjes",notes:"Mijn aantekeningen",aanmelden:"Aanmelden op school",huiswerk:"Leren thuis",dossier:"Mijn dossier",gesprek:"Gesprek voorbereiden",brief:"Brief opstellen",privacy:"Jouw gegevens",samen:"Ervaringen",deel:"Deel je ervaring"}[S.view];
}

function goAlias(v){if(v==="dag"||v==="sterk"){S.dt2=v;return "dossier"}if(v==="media"){S.dt2="notes";return "dossier"}return v}
function go(v){
  v=goAlias(v); stopSpeak();
  if(ROOT.includes(v)) S.hist=[]; else if(v!==S.view) S.hist.push([S.view,S.step]);
  S.view=v; render(); const b=$(".body"); if(b) b.scrollTop=0;
}
function back(){
  stopSpeak();
  if(S.view==="flow"&&S.step>1){S.step--;render();return}
  const h=S.hist.pop(); if(h){S.view=h[0];S.step=h[1]} else S.view=TAB_OF[S.view]; render();
}
function exDays(){const o={},pat=[["goed","lastig","gaat","Wilde niet naar school, buikpijn."],["goed","gaat","goed",""],["gaat","lastig","lastig","Boos na school. Moe."],["goed","goed","goed","Fijne dag, met vriendje gespeeld."],["gaat","lastig","gaat","Juf zei dat ze stil was in de kring."],["goed","gaat","goed",""]];
  pat.forEach((v,i)=>{const d=new Date();d.setDate(d.getDate()-(i+1));o[d.toISOString().slice(0,10)]={o:v[0],s:v[1],a:v[2],t:v[3],ex:true}});return o}
function dayKey(off){const d=new Date();d.setDate(d.getDate()-off);return d.toISOString().slice(0,10)}
function dot(v){return `<span class="dd dd-${v||"leeg"}" title="${v?MOODS.find(m=>m[0]===v)[1]:"Niet ingevuld"}"></span>`}
function dayPattern(){const c={o:0,s:0,a:0};let n=0;for(let i=0;i<7;i++){const x=S.days[dayKey(i)];if(!x)continue;n++;DPARTS.forEach(([k])=>{if(x[k]==="lastig")c[k]++})}
  const hi=DPARTS.filter(([k])=>c[k]>=3);
  if(!n)return "";
  return hi.length?`<div class="note">Afgelopen 7 dagen: ${hi.map(([k,t])=>`<b>${t.toLowerCase()}</b> was ${c[k]} keer moeilijk`).join(" en ")}. Misschien iets om te bespreken, bijvoorbeeld met de leerkracht of de intern begeleider. Neem dit overzicht mee.</div>`:`<div class="note">Afgelopen 7 dagen: ${n} ${n===1?"dag":"dagen"} ingevuld. Geen deel van de dag springt eruit.</div>`}
/* ---------- Loopt je kind vast? Even iets anders doen ---------- */
const RUST_IDEE=[["Tekenen of kleuren","Teken hoe vandaag was, of wat je voelt."],["Puzzelen","Een puzzel geeft rust in het hoofd."],["Kleien of knutselen","Iets met je handen maken."],["Bouwen","Met blokken of bouwsteentjes."],["Muziek","Samen luisteren, zingen of trommelen."],["Even naar buiten","Een rondje lopen, fietsen of springen."],["Iets opschrijven","Voor oudere kinderen: een paar woorden in een schriftje."]];
function tekenBlok(){
  return `<details class="ex teken"${S.tekenOpen?" open":""}><summary>Loopt je kind vast? Even iets anders doen</summary><div class="in">
    <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
    <p>Soms loopt je kind vast. Het is boos, verdrietig of moe, en praten lukt niet. Dan helpt het vaak om even iets anders te doen. Je kind hoeft niets uit te leggen.</p>
    <h4>Wat kan je kind doen?</h4>
    <ul class="hwl">${RUST_IDEE.map(([b,x])=>`<li><b>${b}.</b> ${x}</li>`).join("")}</ul>
    <p>Kies wat je kind fijn vindt. Bij elk kind werkt iets anders. Probeer het een paar keer.</p>
    <h4>Zo kun je het doen</h4>
    <ul class="hwl">
      <li><b>Bied het rustig aan.</b> Zeg bijvoorbeeld: “Zullen we even puzzelen?” of “Wil je tekenen hoe vandaag was?”</li>
      <li><b>Doe zelf mee.</b> Dan voelt het niet als een opdracht.</li>
      <li><b>Het hoeft niet goed of mooi.</b> Het gaat om de rust, niet om het resultaat.</li>
      <li><b>Praten mag, maar hoeft niet.</b> Vaak komt het verhaal vanzelf, tijdens het doen.</li>
      <li><b>Heeft je kind iets getekend?</b> Vraag: “Wil je iets vertellen over je tekening?” Raad niet wat het betekent. Laat je kind het zelf vertellen.</li>
    </ul>
    <h4>Bewaar wat je kind maakte</h4>
    <p>Maak een foto van de tekening of het knutselwerk. Schrijf erbij wat je kind vertelde. Dan zie je later hoe het ging. Vraag je kind eerst of het goed is.</p>
    <button class="ghost" data-tekenfoto>Bewaar een foto</button>
    <p class="sheet-note">ⓘ Dit is geen test. Uit een tekening kun je niet aflezen wat er met je kind is. Maak je je zorgen? Praat erover met de leerkracht.</p>
  </div></details>`;
}
function tekenKaart(){
  return `<div class="card" style="background:var(--c3)"><h3>Loopt je kind vast?</h3><p>Lukt praten niet meer? Stop met het huiswerk. Doe even iets anders: tekenen, puzzelen, kleien of even naar buiten. Dat geeft vaak rust.</p>
    <button class="chip" style="margin-top:10px" data-tekenuitleg>Meer ideeën</button></div>`;
}

function vDag(){
  const k=dayKey(0), d=S.days[k]||{};
  const rows=[...Array(14)].map((_,i)=>dayKey(i)).filter(x=>S.days[x]);
  return `<div class="hello"><h2>Hoe was vandaag?</h2><p>Tik bij elk deel van de dag hoe het ging. Het kost een halve minuut. Zo zie je na een paar weken wat er steeds terugkomt.</p></div>
  ${DPARTS.map(([p,t,sub],i)=>`<div class="card" style="background:var(--c${[1,4,6][i]})"><h3>${t}</h3><p class="muted" style="margin-top:2px">${sub}</p><div class="chips" style="margin-top:10px">${MOODS.map(([m,mt])=>`<button class="chip mood mood-${m}${d[p]===m?" on":""}" data-mood="${p}:${m}">${mt}</button>`).join("")}</div></div>`).join("")}
  <div class="card qa"><label for="dagtxt">Wil je iets opschrijven?</label><div class="hint">Eén zin is genoeg. Wat viel je op?</div><input class="input" id="dagtxt" value="${esc(d.t||"")}" placeholder="Bijvoorbeeld: Moe na school, wilde niet praten."></div>
  <button class="primary" data-savedag>Bewaar vandaag</button>
  ${tekenBlok()}
  <h3>De afgelopen twee weken</h3>
  ${Object.values(S.days).some(x=>x.ex)?`<div class="sheet-note"><span class="badge b-ex">Voorbeeld</span> Dit zijn voorbeelden. <button class="chip" data-clearexdag>Haal weg</button></div>`:""}
  ${dayPattern()}
  ${rows.length?`<div class="card dagtab"><div class="dr dh"><span></span><span>Ochtend</span><span>School</span><span>Avond</span></div>${rows.map(x=>{const v=S.days[x];return `<div class="dr"><span>${new Date(x+"T12:00").toLocaleDateString("nl-NL",{weekday:"short",day:"numeric",month:"short"})}</span>${dot(v.o)}${dot(v.s)}${dot(v.a)}${v.t?`<small>${esc(v.t)}</small>`:""}</div>`}).join("")}
    <div class="legend" style="margin-top:10px">${MOODS.map(([m,t])=>`<span class="muted">${dot(m)} ${t}</span>`).join(" ")}</div></div>
    <button class="ghost" data-dagtodos>Zet dit overzicht in mijn dossier</button>${""}`:`<p class="muted">Nog niets ingevuld.</p>`}
  <details class="card"><summary><b>Herinnering instellen</b> <span class="muted">(staat ${S.rem.on?"aan":"uit"})</span></summary><p style="margin-top:8px">Wil je elke dag een seintje om dit in te vullen? Jij kiest of en hoe laat. Standaard staat dit uit.</p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><button class="chip${S.rem.on?" on":""}" data-remtoggle aria-pressed="${S.rem.on}">${S.rem.on?"Aan":"Uit"}</button>
    <label class="muted" for="remtime">Om</label><input type="time" class="input" id="remtime" value="${S.rem.time}" style="width:auto" ${S.rem.on?"":"disabled"}></div>
    <p class="sheet-note" style="margin-top:10px">ⓘ De herinnering komt van je eigen telefoon. Er gaat niets naar ons of naar school. Dit voorbeeld stuurt nog geen echte melding.</p></details>
  <p class="sheet-note">ⓘ Dit is geen test en geen diagnose. Het helpt je om te onthouden hoe het ging.</p>`;
}
function tipToday(){const d=new Date();const n=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);return TIPS[n%TIPS.length]}
function vSterk(){
  const st=S.strong;
  return `<div class="hello"><h2>Je kind is meer dan zijn zorgen</h2><p>Schrijf op waar ${esc(kid())} goed in is, en welke kleine stapjes vooruit je ziet. Fijn om terug te lezen, en goed om mee te nemen naar een gesprek.</p></div>
  <div class="card" style="background:var(--c6)"><h3>Waar is je kind goed in?</h3><p class="muted">Tik aan wat past, of schrijf het zelf.</p>
    <div class="chips" style="margin-top:10px">${[...new Set([...STRONG_SUG,...st.sterk])].map(t=>`<button class="chip${st.sterk.includes(t)?" on":""}" data-sterk="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    <div style="display:flex;gap:8px;margin-top:10px"><input class="input" id="sterknew" placeholder="Zelf iets toevoegen"><button class="ghost" data-addsterk>Voeg toe</button></div></div>
  <div class="card" style="background:var(--c4)"><h3>Kleine stapjes vooruit</h3><p class="muted">Ook een klein stapje telt. Bijvoorbeeld: zei vandaag hallo tegen de juf.</p>
    <div style="display:flex;gap:8px;margin-top:10px"><input class="input" id="stapnew" placeholder="Wat ging er beter?"><button class="ghost" data-addstap>Bewaar</button></div>
    ${st.stappen.length?`<div class="list" style="margin-top:12px">${[...st.stappen].reverse().map(x=>`<div class="row"><span><small>${fmt(x.date)}</small><b>${esc(x.text)}</b></span></div>`).join("")}</div>`:`<p class="muted" style="margin-top:10px">Nog niets opgeschreven. Begin gerust klein.</p>`}</div>
  ${leukCard()}
  <p class="sheet-note">ⓘ Dit komt ook in Mijn verhaal. Zo begint elk gesprek met wat goed gaat.</p>`;
}
const pinHash=v=>{let h=5381;for(const c of "wws:"+v)h=((h<<5)+h+c.charCodeAt(0))>>>0;return h.toString(36)};
function pinPad(title,sub){
  const n=S.pad.val.length;
  return `<div class="pinpad"><h2>${title}</h2><p class="muted">${sub}</p>
  <div class="pindots" aria-label="${n} van 4 cijfers">${[0,1,2,3].map(i=>`<span class="${i<n?"on":""}"></span>`).join("")}</div>
  ${S.pad.err&&S.pad.mode!=="unlock"?`<p class="pinerr">${S.pad.err}</p>`:""}${S.busy?`<p class="muted" role="status">Even geduld, je gegevens worden ${S.pad.mode==="unlock"?"geopend":"beveiligd"}…</p>`:""}
  <div class="keys">${[1,2,3,4,5,6,7,8,9].map(d=>`<button data-pin="${d}" aria-label="${d}">${d}</button>`).join("")}<span></span><button data-pin="0" aria-label="0">0</button><button data-pindel aria-label="Wis laatste cijfer">⌫</button></div></div>`;
}
function owl(){const P=S.pad||{val:""};const cover=P.val.length>0,err=!!P.err;
  return `<svg class="owl${err?" shake":""}${!cover&&!err?" bob":""}" viewBox="0 0 120 120" role="img" aria-label="${cover?"Uil houdt zijn ogen dicht: hij kijkt niet mee":"Vrolijke uil"}">
  <ellipse cx="60" cy="112" rx="30" ry="5" style="fill:var(--line)"/>
  <path d="M28 52 Q60 10 92 52 L92 92 Q60 116 28 92Z" style="fill:var(--i1)"/>
  <path d="M30 34 L38 50 L46 40Z M90 34 L82 50 L74 40Z" style="fill:var(--i1)"/>
  <ellipse cx="60" cy="86" rx="20" ry="18" style="fill:var(--c1)"/>
  <circle cx="46" cy="58" r="13" style="fill:var(--paper)"/><circle cx="74" cy="58" r="13" style="fill:var(--paper)"/>
  ${cover?"":`<circle cx="${err?44:47}" cy="59" r="6" style="fill:var(--ink)"/><circle cx="${err?72:75}" cy="59" r="6" style="fill:var(--ink)"/><circle cx="${err?46:49}" cy="57" r="2" style="fill:var(--paper)"/><circle cx="${err?74:77}" cy="57" r="2" style="fill:var(--paper)"/>`}
  <path d="M55 70 L60 78 L65 70Z" style="fill:var(--i6)"/>
  ${cover?`<path d="M24 76 Q30 46 58 56 Q50 70 30 80Z" style="fill:var(--i5)"/><path d="M96 76 Q90 46 62 56 Q70 70 90 80Z" style="fill:var(--i5)"/>`:`<path d="M28 70 Q18 84 30 94Z M92 70 Q102 84 90 94Z" style="fill:var(--i5)"/>`}
  <path d="M50 106 v6 M56 106 v6 M64 106 v6 M70 106 v6" style="stroke:var(--i6)" stroke-width="3" stroke-linecap="round"/>
</svg>
  <p class="owlsay">${err?((P.tries||0)>=3?"Geen zorgen, ik help je.":"Oeps, die klopt niet. Nog een keer?"):cover?"Ik kijk niet mee, beloofd!":"Hoi! Ik pas op je gegevens."}</p>`}
function vLock(){
  if(S.forgot==="wipe") return `<div class="pinpad"><h2>Echt alles wissen?</h2>
    <p>Dit is de laatste stap. Je dossier, je route, de dagcheck, de sterke kanten en de code worden gewist van deze telefoon. Dat kun je niet terugdraaien.</p>
    <p class="muted" style="margin-top:8px">Een afdruk of PDF die je eerder hebt gemaakt, blijft gewoon bestaan.</p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:16px;width:100%;max-width:300px"><button class="primary" data-forgotback>Nee, ik probeer het nog</button><button class="ghost wipebtn" data-forgotwipe>Ja, wis alles en begin opnieuw</button></div></div>`;
  if(S.forgot) { let hint="";try{hint=localStorage.getItem(HINT_KEY)||""}catch(e){} const hasRes=hasVault();
    return `<div class="pinpad"><h2>Geen zorgen</h2><p>Dit overkomt iedereen wel eens. We zoeken het samen uit.</p></div>
    ${hint?`<div class="card" style="background:var(--c1)"><h3>1. Je geheugensteuntje</h3><p class="rescode" style="font-size:20px">${esc(hint)}</p><button class="ghost" style="margin-top:8px" data-forgotback>Probeer de code nog een keer</button></div>`:""}
    ${hasRes?`<div class="card" style="background:var(--c6)"><h3>${hint?"2":"1"}. Je reservecode</h3><p>Die kreeg je toen je de code instelde. Misschien heb je hem opgeschreven of afgedrukt.</p>
      <input class="input" id="resin" style="margin-top:8px;text-transform:uppercase;letter-spacing:.08em" placeholder="Bijvoorbeeld: KLMP-4829" autocomplete="off">
      ${S.resErr?`<p class="pinerr" style="margin-top:6px">${S.resErr}</p>`:""}
      <button class="primary" style="margin-top:8px" data-resuse ${S.busy?"disabled":""}>${S.busy?"Even geduld…":"Open met reservecode"}</button>
      <p class="sheet-note">Daarna kies je een nieuwe code.</p></div>`:""}
    <div class="card"><h3>Lukt het niet?</h3><p>Wij kunnen je code niet terugzetten. De app heeft geen account en niemand anders kan bij je gegevens, ook wij niet. Als het echt niet lukt, kun je alles wissen en opnieuw beginnen.</p>
      <button class="chip" style="margin-top:10px" data-forgotwipeask>Alles wissen…</button></div>
    <button class="linkbtn" data-forgotback>Terug naar de code</button>`; }
  return owl()+pinPad("Welkom terug","Vul je code in.")+((S.pad&&S.pad.tries>=3)?`<div class="card" style="margin-top:12px;text-align:center"><p>Lukt het niet? Neem rustig de tijd. Er is geen limiet.</p><button class="primary" style="margin-top:8px" data-forgot>Help mij verder</button></div>`:`<button class="linkbtn" data-forgot>Code vergeten?</button>`);
}
function makeReserve(){const A="ABCDEFGHJKLMNPRSTUVWXYZ",N="23456789";let r="";const rnd=n=>{try{return crypto.getRandomValues(new Uint32Array(1))[0]%n}catch(e){return Math.floor(Math.random()*n)}};for(let i=0;i<4;i++)r+=A[rnd(A.length)];r+="-";for(let i=0;i<4;i++)r+=N[rnd(N.length)];return r}
function reserveCard(){return `<div class="card" style="background:var(--c6)"><h3>Je reservecode</h3><p>Ben je je code ooit vergeten? Dan kom je met deze reservecode toch in de app.</p>
  <p class="rescode">${S.reserve}</p>
  <p><b>Schrijf hem op of druk hem af.</b> Bewaar hem op een veilige plek, bijvoorbeeld bij je papieren. Niet in je telefoon.</p>
  <label class="muted" for="pinhint" style="display:block;margin-top:10px">Geheugensteuntje (mag leeg blijven)</label>
  <input class="input" id="pinhint" style="margin-top:4px" placeholder="Bijvoorbeeld: huisnummer oma" value="${esc((()=>{try{return localStorage.getItem(HINT_KEY)||""}catch(e){return ""}})())}">
  <p class="sheet-note">ⓘ Schrijf hier niet de code zelf. Alleen iets wat jou helpt herinneren.</p>
  <div class="chips" style="margin-top:10px"><button class="primary" style="width:auto" data-resdone>Ik heb hem opgeschreven</button><button class="chip" data-resprint>Afdrukken</button></div></div>`}
function pinCard(){
  if(S.reserve) return reserveCard();
  const has=hasVault();
  if(S.pad&&S.pad.mode!=="unlock") return `<div class="card">${S.pad.mode==="set1"?pinPad("Kies een code","4 cijfers. Kies iets wat je goed onthoudt, maar niet je geboortedatum."):pinPad("Nog een keer","Vul dezelfde code nog een keer in.")}<button class="chip" style="margin-top:10px" data-pincancel>Annuleer</button></div>`;
  return `<div class="card" style="background:var(--c1)"><h3>Code bij openen</h3><p>${has?"Aan. De app vraagt je code als je hem opent. Alles wat je invult, ook foto's en filmpjes, is versleuteld. Zonder je code is het onleesbaar.":"Uit. Zet een code aan. Dan kan niemand anders de app openen, en wordt alles wat je invult versleuteld op je telefoon."}</p>
  ${S.pinOffAsk?`<div class="note" style="margin-top:10px">Weet je het zeker? Zonder code is je dossier niet meer versleuteld.<div class="chips" style="margin-top:8px"><button class="chip wipebtn" data-pinoffyes>Ja, zet uit</button><button class="chip" data-pinoffno>Nee</button></div></div>`:""}
  <div class="chips" style="margin-top:10px">${has?`<button class="chip" data-lock>Vergrendel nu</button><button class="chip" data-pinset>Wijzig code</button><button class="chip" data-pinoff>Zet uit</button>`:`<button class="primary" style="width:auto" data-pinset>Stel een code in</button>`}</div>
  <p class="sheet-note" style="margin-top:8px">ⓘ Bij het instellen krijg je een reservecode om op te schrijven. Daarmee kom je er altijd weer in als je de code vergeet.</p></div>`;
}
async function pinKey(digit){
  const P=S.pad; if(S.busy||P.val.length>=4) return; P.val+=digit; P.err="";
  if(P.val.length<4){render();return}
  if(P.mode==="unlock"){ S.busy=true;render(); const ok=await tryUnlock(P.val,"p"); S.busy=false; if(ok){S.locked=false;S.pad=null;render();} else {P.tries=(P.tries||0)+1;P.val="";P.err="Deze code klopt niet. Probeer het nog een keer.";render()} return}
  if(P.mode==="set1"){S.pad={mode:"set2",val:"",first:P.val};render();return}
  if(P.mode==="set2"){ if(P.val===P.first){ if(!canCrypt()){S.pad=null;render();toast("Beveiligen lukt niet in deze browser");return} S.busy=true;render(); try{const was=hasVault(); const rc=was?await rekeyVault(P.val):await enableVault(P.val); S.reserve=rc;S.pad=null;S.busy=false;render();toast(was?"Nieuwe code ingesteld":"Code ingesteld. Je gegevens zijn nu versleuteld.")}catch(e){S.busy=false;S.pad=null;render();toast("Er ging iets mis. Probeer het nog een keer.")} } else {S.pad={mode:"set1",val:"",err:"De codes waren niet hetzelfde. Begin opnieuw."};render()} }
}
function ansBox(t){return S.tryAns===t.id?`<div class="ansbox"><label class="muted" for="ans_txt">Wat was het antwoord?</label><textarea class="input" id="ans_txt" placeholder="Bijvoorbeeld: er komt een gesprek op 12 januari">${esc(t.reactie||"")}</textarea><div class="chips"><button class="primary" style="width:auto" data-saveans="${t.id}">Bewaar</button><button class="ghost" data-cancelans>Annuleer</button></div></div>`:""}
function ansLine(t){return t.reactie?`<p class="ans"><b>Antwoord:</b> ${esc(t.reactie)}</p>${S.tryAns===t.id?"":`<button class="chip" data-tryans="${t.id}">Pas het antwoord aan</button>`}`:`<p class="muted ans">Wacht op antwoord</p>${S.tryAns===t.id?"":`<button class="chip" data-tryans="${t.id}">Antwoord gekregen</button>`}`}
function reqForm(k){return `<div class="card reqf" style="margin-top:10px;display:flex;flex-direction:column;gap:8px"><b>Wat heb je aangevraagd?</b>
  <input class="input" id="rq_wat" placeholder="Bijvoorbeeld: onderzoek door de logopedist">
  <label class="muted" for="rq_date">Aangevraagd op</label><input class="input" type="date" id="rq_date" value="${today()}">
  <label class="muted" for="rq_exp">Wanneer verwacht je een reactie?</label><input class="input" type="date" id="rq_exp">
  <div class="chips"><button class="primary" style="width:auto" data-savereq="${k}">Bewaar</button><button class="chip" data-cancelreq>Annuleer</button></div></div>`}
function reqList(k){
  const L=S.tries.filter(t=>t.org===k); if(!L.length) return "";
  return L.map(t=>{const late=t.exp&&!t.reactie&&t.exp<today();return `<div class="req${late?" late":""}"><b>${esc(t.wat)}</b><small>Aangevraagd op ${fmt(t.date)}${t.exp&&!t.reactie?` · antwoord verwacht vóór ${fmt(t.exp)}`:""}</small>${late?`<small>Nog niets gehoord? Je mag bellen of mailen om te vragen hoe het staat.</small>`:""}${ansLine(t)}${!t.reactie&&t.exp&&S.tryAns!==t.id?` <button class="chip" data-agenda="${t.exp}|Antwoord verwacht: ${esc(t.wat)}">Zet in je agenda</button>`:""}${ansBox(t)}</div>`}).join("");
}
const MDB={db:null,
  open(){return new Promise((res,rej)=>{if(this.db)return res(this.db);try{const r=indexedDB.open("wws_media",1);r.onupgradeneeded=()=>{r.result.createObjectStore("m",{keyPath:"id"})};r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>rej(r.error)}catch(e){rej(e)}})},
  async tx(mode,fn){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction("m",mode);const st=t.objectStore("m");const out=fn(st);t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);t.onerror=()=>rej(t.error)})},
  all(){return this.tx("readonly",st=>st.getAll())},
  put(o){return this.tx("readwrite",st=>st.put(o))},
  del(id){return this.tx("readwrite",st=>st.delete(id))},
  wipe(){try{this.db&&this.db.close();this.db=null;indexedDB.deleteDatabase("wws_media")}catch(e){}}
};
let MURLS=[];
async function encRec(o){const mi=rnd(12),bi=rnd(12);const meta={kid:o.kid,date:o.date,text:o.text,type:o.type,mime:o.blob.type||""};
  return {id:o.id,e:1,mi,m:await aes(VC.dk,TE.encode(JSON.stringify(meta)),mi),bi,b:await aes(VC.dk,new Uint8Array(await o.blob.arrayBuffer()),bi)}}
async function mediaMeta(r){if(!r.e)return r;if(!VC.dk)return null;try{return JSON.parse(TD.decode(await unaes(VC.dk,r.m,r.mi)))}catch(e){return null}}
async function decRec(r){if(!r.e)return r;const meta=await mediaMeta(r);const data=await unaes(VC.dk,r.b,r.bi);return {id:r.id,kid:meta.kid,date:meta.date,text:meta.text,type:meta.type,blob:new Blob([data],{type:meta.mime})}}
async function encryptMediaAll(){try{for(const r of await MDB.all()){if(!r.e)await MDB.put(await encRec(r))}}catch(e){console.warn(e)}}
async function decryptMediaAll(){try{for(const r of await MDB.all()){if(r.e)await MDB.put(await decRec(r))}}catch(e){console.warn(e)}}
async function loadMedia(){try{const all=await MDB.all();MURLS.forEach(u=>URL.revokeObjectURL(u));MURLS=[];const out=[];
  for(const r of all){const m=await mediaMeta(r);if(!m||m.kid!==CUR)continue;const full=r.e?await decRec(r):r;const u=URL.createObjectURL(full.blob);MURLS.push(u);out.push({...full,url:u})}
  S.media=out.sort((a,b)=>b.date.localeCompare(a.date));S.mediaErr=""}catch(e){S.media=[];S.mediaErr="Foto's bewaren lukt niet in deze browser. Probeer een andere browser, of zet de app op je beginscherm."}if(S.view==="media"||(S.view==="dossier"&&(S.dt2==="media"||S.dt2==="notes")))keepScroll()}
function vMedia(){
  if(S.media===null){loadMedia();return `<p class="muted">Even laden…</p>`}
  const M=S.media;
  return `<div class="hello"><h2>Foto's en filmpjes</h2><p>Laat op school zien wat je thuis ziet. De beelden blijven op deze telefoon, achter je code.</p></div>
  <details class="card" style="background:var(--c2)"><summary><b>Goed om te weten bij foto's en filmpjes</b></summary>
    <p>• Denk aan je kind. Film of fotografeer alleen wat nodig is, en niet op een moment waarop je kind zich schaamt.</p>
    <p>• Vraag je kind, als het kan, of het goed is.</p>
    <p>• Film of fotografeer geen andere kinderen of ouders.</p>
    <p>• Laat de beelden op school zien, maar geef ze niet zomaar weg en stuur ze niet door.</p></details>
  ${S.mediaErr?`<div class="note">${S.mediaErr}</div>`:""}
  ${S.mediaAdd?`<div class="card" style="display:flex;flex-direction:column;gap:8px"><h3>Nieuwe foto of filmpje</h3>
     <input class="input" type="file" id="m_file" accept="image/*,video/*">
     <label class="muted" for="m_date">Datum</label><input class="input" type="date" id="m_date" value="${today()}">
     ${S.mediaTek?`<p class="muted" style="margin:0">Maak een foto van wat je kind maakte, of kies er een uit je foto's.</p>`:""}
     <input class="input" id="m_text" value="${S.mediaTek?"Gemaakt toen het lastig was: ":""}" placeholder="Wat zie je hier? Bijvoorbeeld: zo gaat het bij het aankleden">
     <div class="chips"><button class="primary" style="width:auto" data-msave>Bewaar</button><button class="chip" data-mcancel>Annuleer</button></div></div>`
   :`<button class="primary" data-madd>+ Foto of filmpje toevoegen</button>`}
  ${M.length?`<div class="mgrid">${M.map(m=>`<button class="mitem" data-mview="${m.id}" aria-label="Bekijk ${m.type==="video"?"filmpje":"foto"} van ${fmt(m.date)}">${m.type==="video"?`<video src="${m.url}" muted preload="metadata"></video><span class="mplay">▶</span>`:`<img src="${m.url}" alt="">`}<small>${fmt(m.date)}</small></button>`).join("")}</div>`:`<p class="muted">Nog geen foto's of filmpjes.</p>`}
  ${S.mview?mViewer():""}
  <p class="sheet-note">ⓘ Niemand anders kan deze beelden zien. Ze gaan niet naar ons en niet naar school. Wis je alles bij Jouw gegevens? Dan zijn ze ook weg.</p>`;
}
function mViewer(){const m=S.media.find(x=>x.id===S.mview);if(!m)return "";
  return `<div class="mview" role="dialog" aria-label="Bekijken"><div class="mbox">${m.type==="video"?`<video src="${m.url}" controls playsinline></video>`:`<img src="${m.url}" alt="${esc(m.text||"Foto")}">`}
  <p><b>${fmt(m.date)}</b>${m.text?" · "+esc(m.text):""}</p>
  <div class="chips"><button class="primary" style="width:auto" data-mclose>Sluit</button>${S.mdel===m.id?`<button class="chip wipebtn" data-mdelyes="${m.id}">Ja, wis</button>`:`<button class="chip" data-mdel="${m.id}">Wis</button>`}</div></div></div>`}
function printOut(title,inner){
  let el=document.getElementById("printarea");
  if(!el){el=document.createElement("div");el.id="printarea";document.body.appendChild(el)}
  const today=new Date().toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"});
  const isPl=inner.startsWith('<div class="pl">');let ps=document.getElementById("pagesize");if(!ps){ps=document.createElement("style");ps.id="pagesize";document.head.appendChild(ps)}ps.textContent=isPl?"@page{size:A4 landscape;margin:12mm}":"";
  el.innerHTML=isPl?inner:`<div class="pa-head"><div class="pa-brand">Wegwijs in Limburg</div><h1>${title}</h1><p>${S.nick?"Over: "+esc(S.nick)+" · ":""}Afgedrukt op ${today}</p></div>${inner}<p class="pa-foot">Dit overzicht komt van je eigen telefoon. Jij bepaalt aan wie je het geeft.</p>`;
  try{window.print()}catch(e){toast("Afdrukken lukt hier niet. In de app wel.")}
}
const pTxt=t=>esc(t||"").replace(/\n/g,"<br>");
function printWhat(k){
  if(k==="tijd"){const l=[...S.dos].sort((a,b)=>a.date.localeCompare(b.date));
    return printOut("Mijn dossier: tijdlijn",l.length?`<table><thead><tr><th>Datum</th><th>Soort</th><th>Wat er gebeurde</th></tr></thead><tbody>${l.map(i=>`<tr><td>${fmt(i.date)}</td><td>${TYPES[i.type]||""}</td><td>${pTxt(i.text)}</td></tr>`).join("")}</tbody></table>`:"<p>Nog niets opgeschreven. Begin gerust klein.</p>")}
  if(k==="geprobeerd")return printOut("Wat is al geprobeerd?",S.tries.length?`<table><thead><tr><th>Datum</th><th>Aan wie</th><th>Wat gevraagd</th><th>Antwoord</th></tr></thead><tbody>${S.tries.map(t=>`<tr><td>${fmt(t.date)}</td><td>${esc(t.wie)}</td><td>${esc(t.wat)}</td><td>${esc(t.reactie||"wacht op antwoord")}</td></tr>`).join("")}</tbody></table>`:"<p>Nog niets ingevuld.</p>");
  if(k==="sterk")return printOut("Sterke kanten",`<h2>Waar is mijn kind goed in?</h2><p>${S.strong.sterk.map(esc).join(", ")||"Nog niets ingevuld."}</p>${(S.strong.leuk||[]).length?`<h2>Wat vindt mijn kind leuk?</h2><p>${S.strong.leuk.map(esc).join(", ")}</p>`:""}<h2>Kleine stapjes vooruit</h2>${S.strong.stappen.length?`<ul>${S.strong.stappen.map(x=>`<li>${fmt(x.date)}: ${esc(x.text)}</li>`).join("")}</ul>`:"<p>Nog niets opgeschreven. Begin gerust klein.</p>"}`);
  if(k==="dag"){const L=Object.keys(S.days).sort();const nm=v=>v?MOODS.find(m=>m[0]===v)[1]:"";return printOut("Dagcheck",`<table><thead><tr><th>Datum</th><th>Ochtend</th><th>School</th><th>Avond</th><th>Opgeschreven</th></tr></thead><tbody>${L.map(x=>{const v=S.days[x];return `<tr><td>${fmt(x)}</td><td>${nm(v.o)}</td><td>${nm(v.s)}</td><td>${nm(v.a)}</td><td>${esc(v.t||"")}</td></tr>`}).join("")}</tbody></table>`)}
  if(k==="hw"){const wk=hwWeek(S.hwoff||0);return printOut("Planning van "+(S.nick||"mijn kind")+", "+hwWkLabel(wk),hwPrintHtml(wk))}
  if(k==="verhaal"){const t=document.getElementById("verhaaltxt");return printOut("Mijn verhaal",`<div class="pa-text">${pTxt(t?t.value:makeStory())}</div>`)}
  if(k==="brief"){const t=document.getElementById("brieftxt");return printOut("Brief",`<div class="pa-text">${pTxt(t?t.value:makeLetter())}</div>`)}
  if(k==="gesprek"){let qs=GQ[S.who].filter((q,i)=>S.checks[S.who+i]);if(!qs.length)qs=GQ[S.who];const pts=[S.a.thuis&&"Thuis: "+S.a.thuis,S.a.school&&"School: "+S.a.school,S.a.since&&"Sinds: "+S.a.since.toLowerCase(),S.a.gebeurd&&"Afgesproken: "+S.a.gebeurd].filter(Boolean);const af=document.getElementById("gafspr");
    return printOut("Gesprek met "+WHO[S.who].toLowerCase(),`${pts.length?`<h2>Mijn punten</h2><ul>${pts.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:""}<h2>Mijn vragen</h2>${qs.length?`<ul>${qs.map(q=>`<li>${q}</li>`).join("")}</ul>`:"<p>Nog geen vragen aangevinkt.</p>"}<h2>Na het gesprek: wie doet wat, en wanneer?</h2><div class="pa-lines">${af&&af.value?pTxt(af.value):""}</div>`)}
}
function printBtn(k){return `<button class="ghost" data-printsel="${k}">Delen of afdrukken</button>`}
const PARTS=[["verhaal","Mijn verhaal","Alles op één bladzijde"],["dag","Dagcheck","Hoe de dagen gingen"],["sterk","Sterke kanten","Waar je kind goed in is"],["tijd","Notities","Gesprekken, afspraken, wat je zag"],["geprobeerd","Wat is al gevraagd","Aanvragen en reacties"],["hw","Planning leren thuis","Deze week"],["gesprek","Gesprek voorbereiden","Je punten en vragen"],["brief","Brief","Je verzoek om ondersteuning"]];
function partHtml(k){let r=["",""];const o=printOut;printOut=(t,i)=>{r=[t,i]};try{printWhat(k)}finally{printOut=o}return k==="hw"?r[1]:`<h2 class="pa-part">${r[0]}</h2>${r[1]}`}
/* ---------- PDF maken op je eigen telefoon (zonder internet, zonder server) ---------- */
const HW_W=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const PDF_MAP={"€":128,"…":133,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151};
function pdfCh(c){const k=c.charCodeAt(0);if(PDF_MAP[c])return PDF_MAP[c];if(k>=32&&k<127||k>=160&&k<256)return k;return 63}
function pdfBase(c){return c.normalize("NFD").replace(/[̀-ͯ]/g,"")[0]||c}
function pdfWidth(t,size,bold){let w=0;for(const c of t){const b=pdfBase(c).charCodeAt(0);w+=(b>=32&&b<127?HW_W[b-32]:556)}return w*size/1000*(bold?1.07:1)}
function pdfEsc(t){let o="";for(const c of t){const k=pdfCh(c);const ch=String.fromCharCode(k);o+=(ch==="("||ch===")"||ch==="\\")?"\\"+ch:ch}return o}
function pdfWrap(t,size,bold,maxw){const out=[];for(const para of String(t).split("\n")){let line="";for(const w of para.split(/\s+/).filter(Boolean)){const tryl=line?line+" "+w:w;if(pdfWidth(tryl,size,bold)<=maxw||!line)line=tryl;else{out.push(line);line=w}}out.push(line)}return out}
function paperBlocks(el){
  const B=[];const txt=n=>n.innerText.replace(/ /g," ").trim();
  for(const n of el.children){
    if(n.matches("h2.pa-part"))B.push({t:"part",x:txt(n)});
    else if(/^H[1-4]$/.test(n.tagName))B.push({t:"h",x:txt(n)});
    else if(n.tagName==="UL"||n.tagName==="OL")for(const li of n.children)B.push({t:"li",x:txt(li)});
    else if(n.tagName==="TABLE"){const hs=[...n.querySelectorAll("thead th")].map(txt);
      for(const tr of n.querySelectorAll("tbody tr")){const cs=[...tr.children].map(txt);const lines=cs.map((c,i)=>c?(hs[i]?hs[i]+": ":"")+c:"").filter(Boolean);if(lines.length)B.push({t:"row",x:lines})}}
    else{const x=txt(n);if(x)B.push({t:"p",x})}}
  return B}
function makePdf(title,blocks){
  const W=595,H=842,M=56,MW=W-2*M;const pages=[];let ops=[],y=H-M;
  const newPage=()=>{if(ops.length)pages.push(ops);ops=[];y=H-M};
  const need=h=>{if(y-h<M+30)newPage()};
  const text=(s,x,size,bold,col)=>{ops.push(`${col||"0.11 0.15 0.22"} rg BT /${bold?"F2":"F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfEsc(s)}) Tj ET`)};
  const para=(s,size,bold,indent,col,gap)=>{for(const l of pdfWrap(s,size,bold,MW-(indent||0))){need(size*1.45);y-=size*1.45;text(l,M+(indent||0),size,bold,col)}y-=gap||0};
  const today=new Date().toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"});
  para("Wegwijs in Limburg",9,true,0,"0.36 0.27 0.69");para(title,20,true,0,"",2);
  para((S.nick?"Over: "+S.nick+"   ·   ":"")+"Gemaakt op "+today,10,false,0,"0.35 0.38 0.44",6);
  ops.push(`0.36 0.27 0.69 RG 1.5 w ${M} ${y} m ${W-M} ${y} l S`);y-=10;
  for(const b of blocks){
    if(b.t==="part"){need(60);y-=14;para(b.x,15,true,0,"0.36 0.27 0.69");y-=4;ops.push(`0.36 0.27 0.69 RG 0.8 w ${M} ${y} m ${W-M} ${y} l S`);y-=6}
    else if(b.t==="h"){need(40);y-=6;para(b.x,12,true,0,"",2)}
    else if(b.t==="li"){const ls=pdfWrap(b.x,11,false,MW-14);ls.forEach((l,i)=>{need(16);y-=16;if(!i)text("•",M+2,11,false);text(l,M+14,11,false)});y-=2}
    else if(b.t==="row"){need(16*b.x.length+8);b.x.forEach((l,i)=>para(l,11,i===0,0,"",0));y-=8}
    else para(b.x,11,false,0,"",6)}
  y-=10;para("Dit overzicht komt van je eigen telefoon. Jij bepaalt aan wie je het geeft.",9,false,0,"0.35 0.38 0.44");
  pages.push(ops);
  const N=pages.length;const objs=[];const add=s=>{objs.push(s);return objs.length};
  const cat=add(""),pgs=add(""),f1=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),f2=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids=[];pages.forEach((p,i)=>{const c=p.join("\n")+`\n0.35 0.38 0.44 rg BT /F1 8 Tf ${W-M-60} 30 Td (${pdfEsc("Blz. "+(i+1)+" van "+N)}) Tj ET`;
    const cs=add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);kids.push(add(`<< /Type /Page /Parent ${pgs} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cs} 0 R >>`))});
  objs[cat-1]=`<< /Type /Catalog /Pages ${pgs} 0 R >>`;objs[pgs-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${N} >>`;
  let out="%PDF-1.4\n%âãÏÓ\n";const offs=[];
  objs.forEach((o,i)=>{offs.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const xr=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info << /Title (${pdfEsc(title)}) /Producer (Wegwijs in Limburg) >> >>\nstartxref\n${xr}\n%%EOF`;
  const bytes=new Uint8Array(out.length);for(let i=0;i<out.length;i++)bytes[i]=out.charCodeAt(i)&255;
  return new Blob([bytes],{type:"application/pdf"})}
function pdfAssemble(pages,W,H,title){
  const N=pages.length;const objs=[];const add=s=>{objs.push(s);return objs.length};
  const cat=add(""),pgs=add(""),f1=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),f2=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids=[];pages.forEach(c=>{const cs=add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);kids.push(add(`<< /Type /Page /Parent ${pgs} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cs} 0 R >>`))});
  objs[cat-1]=`<< /Type /Catalog /Pages ${pgs} 0 R >>`;objs[pgs-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${N} >>`;
  let out="%PDF-1.4\n%âãÏÓ\n";const offs=[];
  objs.forEach((o,i)=>{offs.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const xr=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info << /Title (${pdfEsc(title)}) /Producer (Wegwijs in Limburg) >> >>\nstartxref\n${xr}\n%%EOF`;
  const bytes=new Uint8Array(out.length);for(let i=0;i<out.length;i++)bytes[i]=out.charCodeAt(i)&255;
  return new Blob([bytes],{type:"application/pdf"})}
function makePlanPdf(wk){
  const hw=S.hw,B=hwBlocks(wk),nm=S.nick||"";const W=842,H=595,M=34;const o=[];
  const C={ink:"0.141 0.188 0.290",soft:"0.357 0.380 0.439",pur:"0.357 0.267 0.690",line:"0.925 0.875 0.792",day:"1 0.992 0.976",leeg:"0.992 0.965 0.925",lb:"0.902 0.937 0.984",lbar:"0.173 0.361 0.612",sb:"0.890 0.953 0.902",sbar:"0.184 0.420 0.247",geel:"1 0.953 0.812",gink:"0.541 0.416 0.071",grey:"0.604 0.561 0.486"};
  const T=(s,x,y,size,bold,col)=>o.push(`${col||C.ink} rg BT /${bold?"F2":"F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfEsc(s)}) Tj ET`);
  const rr=(x,y,w,h,r)=>{const k=r*0.45;return `${x+r} ${y} m ${x+w-r} ${y} l ${x+w-k} ${y} ${x+w} ${y+k} ${x+w} ${y+r} c ${x+w} ${y+h-r} l ${x+w} ${y+h-k} ${x+w-k} ${y+h} ${x+w-r} ${y+h} c ${x+r} ${y+h} l ${x+k} ${y+h} ${x} ${y+h-k} ${x} ${y+h-r} c ${x} ${y+r} l ${x} ${y+k} ${x+k} ${y} ${x+r} ${y} c h`};
  const box=(x,y,w,h,r,fill,stroke,lw)=>o.push(`${fill?fill+" rg ":""}${stroke?stroke+" RG "+(lw||1)+" w ":""}${rr(x,y,w,h,r)} ${fill&&stroke?"B":fill?"f":"S"}`);
  const ld=x=>x.toLocaleDateString("nl-NL",{day:"numeric",month:"long"});
  let y=H-M-9;T("Wegwijs in Limburg · Leren thuis",M,y,9,true,C.pur);
  y-=26;T(nm?"De week van "+nm:"Onze week",M,y,22,true);
  y-=16;T(ld(hwDate(wk,0))+" tot en met "+ld(hwDate(wk,6)),M,y,10,false,C.soft);
  o.push(`${C.lbar} rg ${W-M-150} ${y} 9 9 re f`);T("Leren",W-M-137,y+1,9,false,C.soft);
  o.push(`${C.sbar} rg ${W-M-90} ${y} 9 9 re f`);T("Samen tijd",W-M-77,y+1,9,false,C.soft);
  y-=10;o.push(`${C.pur} RG 2.5 w ${M} ${y} m ${W-M} ${y} l S`);
  const top=y-10,bot=M+58,gap=6,cw=(W-2*M-gap*6)/7;
  HW_DAYS.forEach((d,i)=>{const x=M+i*(cw+gap);const l=B.filter(b=>b.d===i).sort(hwSort);
    box(x,bot,cw,top-bot,9,l.length?C.day:C.leeg,C.line,1);
    let yy=top-18;T(d,x+8,yy,12,true,C.pur);yy-=12;T(String(hwDate(wk,i).getDate()),x+8,yy,9,false,C.grey);yy-=8;
    if(!l.length){T("Vrij",x+8,yy-12,10,false,C.grey);return}
    l.forEach(b=>{const tl=pdfWrap(b.wat,10.5,true,cw-22),sl=pdfWrap([hwWhenTxt(b),b.min===60?"1 uur":b.min+" minuten"].filter(Boolean).join(" · "),8.5,false,cw-22);
      const h=8+15+tl.length*12.5+sl.length*10.5+4;if(yy-h<bot+6)return;
      const sam=b.k==="samen";box(x+5,yy-h,cw-10,h,6,sam?C.sb:C.lb);o.push(`${sam?C.sbar:C.lbar} rg ${x+5} ${yy-h+2} 3 ${h-4} re f`);
      let ty=yy-8-12;box(x+13,ty,12,12,2,"1 1 1",C.ink,1.3);ty-=4;
      tl.forEach(t=>{ty-=12.5;T(t,x+13,ty,10.5,true)});sl.forEach(t=>{ty-=10.5;T(t,x+13,ty,8.5,false,C.soft)});
      yy-=h+6})});
  box(M,M+22,W-2*M,28,8,C.geel,"0.945 0.863 0.604",1);
  T("Als het klaar is",M+12,M+32,11,true,C.gink);T(hw.prijs||"Iets fijns samen",M+120,M+32,12,false);
  const tip="Zet een kruisje in het vakje als het gedaan is.";T(tip,W-M-12-pdfWidth(tip,8.5),M+33,8.5,false,C.soft);
  const ft="Kort en vaak is genoeg. Lukt het een dag niet? Dan morgen weer.";T(ft,(W-pdfWidth(ft,9))/2,M+6,9,false,C.soft);
  return pdfAssemble([o.join("\n")],W,H,nm?"De week van "+nm:"Onze week")}
function pdfFromPaper(){const el=$(".paper");const sel=PARTS.filter(p=>S.psel[p[0]]);const title=sel.length===1?sel[0][1]:"Mijn dossier";
  const name=(title+(S.nick?" "+S.nick:"")).replace(/[^\p{L}\p{N} -]/gu,"").trim().replace(/\s+/g,"-")+".pdf";
  if(sel.length===1&&sel[0][0]==="hw")return {blob:makePlanPdf(hwWeek(S.hwoff||0)),name,title};
  return {blob:makePdf(title,paperBlocks(el)),name,title}}
function savePdf(p){const a=document.createElement("a");a.href=URL.createObjectURL(p.blob);a.download=p.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast("PDF bewaard bij je downloads")}
function sharePdf(){const p=pdfFromPaper();let f=null;try{f=new File([p.blob],p.name,{type:"application/pdf"})}catch(e){}
  if(f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:p.title}).catch(e=>{if(e&&e.name!=="AbortError")savePdf(p)})}
  else{savePdf(p);toast("Delen lukt hier niet. De PDF staat bij je downloads.")}}
function vAfdruk(){
  if(!S.psel) S.psel={verhaal:1};
  const sel=PARTS.filter(p=>S.psel[p[0]]);
  return `<div class="hello"><h2>Delen of afdrukken</h2><p>Vink aan wat je wilt meenemen. Je ziet hieronder hoe het eruitziet.</p></div>
  <div class="card"><div class="list">${PARTS.map(([k,t,sub])=>`<label class="row" style="cursor:pointer"><span><b>${t}</b><small>${sub}</small></span><input type="checkbox" data-psel="${k}" ${S.psel[k]?"checked":""} style="width:26px;height:26px"></label>`).join("")}</div></div>
  <div class="sharebox">
    <button class="primary" data-sharepdf ${sel.length?"":"disabled"}>Deel als PDF<small>Via mail, WhatsApp of een andere app</small></button>
    <div class="twobtn"><button class="ghost" data-savepdf ${sel.length?"":"disabled"}>Bewaar als PDF</button><button class="ghost" data-printnow ${sel.length?"":"disabled"}>Afdrukken</button></div>
  </div>
  <p class="sheet-note" style="margin:0">ⓘ Delen gebeurt alleen als jij op de knop drukt. Jij kiest de app en de persoon. Wat je deelt, staat daarna ook bij die persoon.</p>
  <h3>Zo ziet het eruit</h3>
  <div class="paper">${sel.length?sel.map(p=>partHtml(p[0])).join(""):'<p class="muted">Vink hierboven iets aan.</p>'}</div>
  <p class="sheet-note">ⓘ Het blijft op je eigen telefoon. Jij bepaalt aan wie je het geeft.</p>`}
function toast(t){const el=document.createElement("div");el.className="toast";el.textContent=t;$("#screen").appendChild(el);setTimeout(()=>el.remove(),2200)}

/* ---------- voorlezen ---------- */
let speaking=false;
function stopSpeak(){try{speechSynthesis.cancel()}catch(e){} speaking=false}
function speak(){
  const btn=$(".speak");
  if(speaking){stopSpeak();btn.setAttribute("aria-pressed","false");btn.lastChild.textContent=" Lees voor";return}
  try{
    const txt=$(".appbar .ttl").textContent+". "+$(".body").innerText.replace(/\n+/g,". ");
    const u=new SpeechSynthesisUtterance(txt);u.lang="nl-NL";u.rate=.92;
    const v=speechSynthesis.getVoices().find(x=>x.lang&&x.lang.startsWith("nl"));if(v)u.voice=v;
    u.onend=()=>{speaking=false;const b=$(".speak");if(b){b.setAttribute("aria-pressed","false");b.lastChild.textContent=" Lees voor"}};
    speechSynthesis.speak(u);speaking=true;btn.setAttribute("aria-pressed","true");btn.lastChild.textContent=" Stop";
  }catch(e){toast("Voorlezen werkt niet in deze browser")}
}

/* ---------- schermen ---------- */
function greet(){const h=new Date().getHours();return h<6?"Goedenacht":h<12?"Goedemorgen":h<18?"Goedemiddag":"Goedenavond"}
const WELKOM_IMG="img/welkom.jpg";
function vStart(){
  if(!S.school&&!S.skipSchool) return `<div class="welkom"><picture><source srcset="img/welkom-avond.jpg" media="(prefers-color-scheme: dark)"><img src="${WELKOM_IMG}" alt="Tekening: een ouder en een kind lopen hand in hand over een pad door de heuvels, naar een wegwijzer. In de verte staat een huisje." width="1200" height="675"></picture><div class="welkom-tekst"><h2>Hoi, fijn dat je er bent!</h2><p class="welkom-zin">Een steun en een weg, voor jou en je kind.</p></div></div>
  <div class="card qa"><label>Op welke school zit je kind?</label><div class="hint">Typ een paar letters van de naam of de plaats.</div>${schoolPicker()}</div>
  <p class="muted" style="margin:0">Basisschool, speciaal basisonderwijs en speciaal onderwijs in heel Limburg.</p>
  <div class="card qa"><label>Hoe oud is je kind?</label><div class="chips">${AGES.map(([k,t])=>`<button class="chip${S.age===k?" on":""}" data-age="${k}">${t}</button>`).join("")}</div></div>
  ${S.age==="0-4"?`<button class="big" style="background:var(--c6)" data-go="aanmelden"><span class="ic">✎</span><span>Zit je kind nog niet op school?<small>Lees wanneer je het aanmeldt bij een basisschool</small></span></button>`:""}
  <button class="ghost" data-skipschool>Liever niet zeggen, ga verder</button>
  <p class="sheet-note">ⓘ De school blijft alleen op je telefoon.</p>
  <p class="muted" style="text-align:center;font-size:13px;margin:18px 0 6px">© 2026 T B. Alle rechten voorbehouden.</p>`;
  return `<div class="startfoto"><picture><source srcset="img/welkom-avond.jpg" media="(prefers-color-scheme: dark)"><img src="${WELKOM_IMG}" alt="Tekening: een ouder en een kind lopen hand in hand over een pad naar een wegwijzer." width="1200" height="675"></picture><div class="startfoto-in">${kidBar()}${S.school?`<div class="row"><span><small>School van je kind</small><b>${esc(S.school.n)}</b></span><button class="chip" data-reschool>Wijzig</button></div>`:""}</div></div>${S.age==="0-4"?`<button class="row" data-go="aanmelden"><span><b>Je kind aanmelden bij een basisschool</b><small>Wanneer en hoe</small></span><span>›</span></button>`:""}<div class="sunhello"><div class="hello"><p class="greet">${greet()}!</p><h2>Waar kunnen we je mee helpen?</h2><p>Tik wat het beste past. Samen vinden we de weg. Stap voor stap.</p></div></div>
  <div class="tiles">${CATS.map(([k,t,s,c,ic])=>`<button class="tile${S.a.cat===k?" sel":""}" style="background:var(--c${c})" data-cat="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="var(--i${c})" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg><b>${t}</b><small>${s}</small></button>`).join("")}</div>
  ${S.a.cat&&S.a.cat!=="geld"?`<button class="row" data-jump="flow:3"><span><b>Verder met je route</b><small>${esc(catName(S.a.cat))}</small></span><span>›</span></button>`:""}
  <div class="card tip"><span class="tiplbl">Tip voor vandaag</span><p>${tipToday()}</p></div>
  <div class="card"><h3>Liever eerst met iemand praten?</h3><p>Het ouder- en jeugdsteunpunt in jouw regio luistert gratis. Het hoort niet bij de school.</p><button class="ghost" style="margin-top:10px" data-go="regio">Vind jouw steunpunt</button></div>
  <button class="row" data-go="zorg"><span><b>Waar vind je hulp?</b><small>Ook buiten de huisarts: GGD, wijkteam, logopedist, kindercoach</small></span><span>›</span></button>
  <button class="row" data-go="vrij"><span><b>Vrije tijd en plezier</b><small>Sport, muziek, scouting: iets wat je kind zelf leuk vindt</small></span><span>›</span></button>
  <button class="row" data-go="scheid"><span><b>Als ouders uit elkaar gaan</b><small>Wat je aan school vertelt, en hulp voor je kind</small></span><span>›</span></button>
  <p class="sheet-note">ⓘ Wegwijs in Limburg stelt geen diagnose en geeft geen medisch advies. We helpen je de weg te vinden.</p>
  <p class="muted" style="text-align:center;font-size:13px;margin:18px 0 6px">© 2026 T B. Alle rechten voorbehouden.</p>`;
}
function stepsBar(){return `<div class="steps">${[1,2,3,4].map(i=>`<i class="${i<=S.step?"on":""}"></i>`).join("")}</div>`}
function vFlow(){
  const a=S.a;
  if(S.step===1) return `${stepsBar()}
    <div class="note">Je koos: <b>${esc(catName(a.cat))}</b></div>
    <h2 class="q">Vertel in je eigen woorden wat er speelt</h2>
    <textarea class="input" id="f_verhaal" data-f="verhaal" style="min-height:140px" placeholder="Bijvoorbeeld: Mijn kind praat nauwelijks. We hebben al gesprekken gehad, maar er gebeurt niets.">${esc(a.verhaal)}</textarea>
    <p class="sheet-note">ⓘ Je mag dit overslaan. Gebruik geen namen van anderen.</p>`;
  if(S.step===2) return `${stepsBar()}
    <p style="margin:0">Zes korte vragen. Alles mag je overslaan. Je antwoorden komen later in je brief en in Mijn verhaal.</p>
    <div class="card qa"><label for="f_thuis">Wat merk je thuis?</label><textarea class="input" id="f_thuis" data-f="thuis">${esc(a.thuis)}</textarea></div>
    <div class="card qa"><label for="f_school">Wat merkt school?</label><textarea class="input" id="f_school" data-f="school" placeholder="Wat zegt de leerkracht?">${esc(a.school)}</textarea></div>
    <div class="card qa"><label>Sinds wanneer speelt dit?</label><div class="chips">${SINCE.map(s=>`<button class="chip${a.since===s?" on":""}" data-since="${s}">${s}</button>`).join("")}</div></div>
    <div class="card qa"><label>Zijn er onderzoeken of medische gebeurtenissen geweest?</label><div class="hint">Bijvoorbeeld een test, een operatie, een ziekte of een verhuizing.</div>
      <div class="chips"><button class="chip${a.event==="ja"?" on":""}" data-event="ja">Ja</button><button class="chip${a.event==="nee"?" on":""}" data-event="nee">Nee</button><button class="chip${a.event==="weet"?" on":""}" data-event="weet">Weet ik niet</button></div>
      ${a.event==="ja"?`<textarea class="input" id="f_ev" data-f="eventText" style="margin-top:8px" placeholder="Wat was het, en wanneer?">${esc(a.eventText)}</textarea><div class="note" style="margin-top:8px">Schrijf op wat je zag en wanneer. De app zoekt geen oorzaak. Bespreek het met de huisarts of jeugdarts.</div>`:""}</div>
    <div class="card qa"><label>Welke hulp is al gevraagd?</label><div class="chips">${ASKED.map(([k,t])=>`<button class="chip${(a.asked||[]).includes(k)?" on":""}" data-asked="${k}">${t}</button>`).join("")}</div></div>
    <div class="card qa"><label for="f_geb">Wat is er afgesproken, en wat is er echt gebeurd?</label><textarea class="input" id="f_geb" data-f="gebeurd">${esc(a.gebeurd)}</textarea></div>`;
  if(S.step===3) return `${stepsBar()}${routeList(true)}`;
  return `${stepsBar()}
    <p style="margin:0">Kies wat je nu wilt doen. Je kunt later altijd terugkomen.</p>
    <button class="big" data-go="gesprek"><span class="ic">✎</span><span>Gesprek voorbereiden<small>Welke vragen wil je stellen? Wat neem je mee?</small></span></button>
    <button class="big" data-go="brief"><span class="ic">✉</span><span>Schrijf een brief<small>Vraag om hulp. De brief is al voor je ingevuld.</small></span></button>
    <button class="big" data-jump="dossier:verhaal"><span class="ic">≡</span><span>Zet je verhaal op papier<small>Alles op één bladzijde, handig voor een hulpverlener</small></span></button>
    ${["onderzoek","leren","gedrag","praten"].includes(a.cat)?`<button class="big" data-go="topics"><span class="ic">i</span><span>Lees over ADHD, autisme, dyslexie en meer<small>En wat je de leerkracht kunt vragen</small></span></button>`:""}
    ${["leren","gedrag"].includes(a.cat)?`<button class="big" data-go="hb"><span class="ic">✦</span><span>Is je kind juist heel slim?<small>Over hoogbegaafdheid en ontwikkelingsvoorsprong</small></span></button>`:""}
    ${["gedrag","praten","leren"].includes(a.cat)?`<button class="big" data-go="train"><span class="ic">↑</span><span>Bekijk trainingen voor je kind<small>Weerbaar worden, sociale vaardigheden, faalangst</small></span></button>`:""}
    <button class="big" data-jump="dossier:geprobeerd"><span class="ic">↺</span><span>Schrijf op wat je al geprobeerd hebt<small>Houd bij wie wat heeft gedaan</small></span></button>`;
}
function routeList(inFlow){
  const a=S.a; const r=ROUTES[a.cat];
  if(!r) return `<div class="card"><h3>Nog geen route</h3><p>Kies eerst waar je tegenaan loopt.</p><button class="ghost" style="margin-top:10px" data-go="start">Naar start</button></div>`;
  const asked=a.asked||[]; const here=r.findIndex(k=>!asked.includes(k));
  const allBefore=i=>r.slice(0,i).every(x=>asked.includes(x));
  const nd=r.filter(x=>asked.includes(x)).length;
  return `<div class="voortgang"><div><b>${nd?"Goed bezig! ":""}Je bent op weg</b><small>${nd?nd+" van de "+r.length+" stappen gedaan":"Je eerste stap staat hieronder klaar"}</small></div><div class="vbar"><i style="width:${Math.max(6,Math.round(nd/r.length*100))}%"></i></div></div><div class="note">Route bij <b>${esc(catName(a.cat))}</b>. Dit is een leerweg: je gaat stap voor stap. Begin bij de eerste stap. Schrijf na elke stap op wat er is gezegd en afgesproken.</div>
  <div class="list">${r.map((k,i)=>{const [t,d,w]=ORG[k];const done=asked.includes(k);const later=here>=0&&i>here;return `<div class="rc${done?" done":""}${i===here?" here":""}${later?" later":""}"><div class="n">${done?"✓":i+1}</div><div>${i===here?'<div class="tag">Begin hier</div>':done?'<div class="tag" style="color:var(--check)">Gedaan</div>':later?'<div class="tag" style="color:var(--soft)">Komt later</div>':""}<h4>${t}</h4>${(later||done)?`<details><summary class="muted">Lees wat dit is</summary><p>${d}</p><p class="when">Wanneer: ${w}</p></details>`:`<p>${d}</p><p class="when">Wanneer: ${w}</p>`}${reqList(k)}${!later?(S.reqFor===k?reqForm(k):`<button class="chip" style="margin-top:10px" data-reqfor="${k}">+ Ik heb iets aangevraagd</button>`):""}${i===here?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="ghost" data-stepdone="${k}">Deze stap heb ik gedaan</button>${i>0&&asked.includes(r[i-1])?`<button class="chip" data-stepundo="${r[i-1]}">↩ Stap terug</button>`:""}</div>`:""}${done?`<button class="chip" style="margin-top:8px" data-stepundo="${k}">↩ Toch nog niet gedaan</button>`:""}${k==="consulent"?(allBefore(i)?`<div class="say" style="margin-top:10px;font-style:normal"><b>Goed om te weten</b>School legt alles vast: gesprekken, afspraken en het plan voor je kind (groeidocument of ontwikkelingsperspectief). Vraag die stukken op en neem je eigen dossier mee.</div>${cBlock("oc")}`:`<div class="say" style="margin-top:10px;font-style:normal"><b>Bel niet meteen</b>Zet eerst de stappen hierboven. School legt alles vast: gesprekken, afspraken en het plan voor je kind (groeidocument of ontwikkelingsperspectief). Houd zelf ook alles bij in Mijn dossier. Dat heb je bij deze stap nodig.</div><details style="margin-top:8px"><summary class="muted">Toch het nummer bekijken</summary>${cBlock("oc")}</details>`):""}${["poh","psy","jgz","wijk","logo","ergo","huisarts"].includes(k)?`<p><a href="#" data-go="zorg">Waar vind je hulp?</a></p>`:""}${k==="ojs"?(S.school?`<p><a href="#" data-go="regio">Jouw steunpunt${S.school.s?": "+esc(SWV[S.school.s]?.name||""):""}</a></p>`:`<p><a href="#" data-go="regio">Zoek jouw steunpunt</a></p>`):""}</div></div>`}).join("")}</div>`;
}
function vRoute(){
  return `
  ${routeList(false)}
  ${S.a.cat&&ROUTES[S.a.cat]?`<button class="primary" data-jump="flow:4">Wat wil je nu doen?</button>`:""}
  <h3>Meer weten</h3>
  <div class="card"><h3>Hulp en rechten</h3><div class="list" style="margin-top:8px">
    <button class="row" data-go="regio"><span><b>Hulp in mijn regio</b><small>School, stichting en steunpunt</small></span><span>›</span></button>
    <button class="row" data-go="zorg"><span><b>Waar vind je hulp?</b><small>GGD, wijkteam, huisarts, logopedist</small></span><span>›</span></button>
    <button class="row" data-go="rechten"><span><b>Mijn rechten</b><small>Wat de school moet doen, en wat jij mag</small></span><span>›</span></button>
    <button class="row" data-go="school"><span><b>Hoe werkt school?</b><small>Schoolgids, wat je kind leert, het dossier en privacy</small></span><span>›</span></button>
    <button class="row" data-go="gezond"><span><b>Gezondheid en school</b><small>Allergie, astma, suikerziekte, eten, en als jij zelf ziek bent</small></span><span>›</span></button>
    <button class="row" data-go="schoolhulp"><span><b>Samen met school</b><small>Ouder, school en kind samen</small></span><span>›</span></button>
    <button class="row" data-go="jb"><span><b>Als jeugdbescherming meekijkt</b><small>Veilig Thuis, Raad, toezicht</small></span><span>›</span></button>
    <button class="row" data-go="scheid"><span><b>Als ouders uit elkaar gaan</b><small>School, het ouderschapsplan en hulp voor je kind</small></span><span>›</span></button></div></div>
  <div class="card"><h3>Over je kind</h3><div class="list" style="margin-top:8px">
    <button class="row" data-go="topics"><span><b>ADHD, autisme, dyslexie en meer</b><small>Wat het is, en wat je de leerkracht kunt vragen</small></span><span>›</span></button>
    <button class="row" data-go="hb"><span><b>Hoogbegaafdheid</b><small>Uitleg en hulp in Limburg</small></span><span>›</span></button>
    <button class="row" data-go="testen"><span><b>Onderzoeken uitgelegd</b><small>Wat een uitslag wel en niet zegt</small></span><span>›</span></button>
    <button class="row" data-go="train"><span><b>Trainingen voor je kind</b><small>Weerbaar worden, faalangst</small></span><span>›</span></button>
    <button class="row" data-go="vrij"><span><b>Vrije tijd en plezier</b><small>Sport, muziek, scouting, en hulp als het te duur is</small></span><span>›</span></button></div></div>`;
}
function contactBlock(code){
  const x=SWV[code]; if(!x) return "";
  return `<div class="card"><span class="badge b-check">✓ Nagekeken informatie</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Ouder- en jeugdsteunpunt ${esc(x.name)}</h3>
  <div class="contact" style="margin-top:6px">${x.tel?`<span class="num">${esc(x.tel)}</span>`:""}${x.hours?`<span class="muted">${esc(x.hours)}</span>`:""}${x.mail?`<span style="user-select:all">${esc(x.mail)}</span>`:""}${x.form?`<a href="${esc(x.form)}" target="_blank" rel="noopener">Contactformulier openen</a>`:""}<a href="${esc(x.url)}" target="_blank" rel="noopener">Website van het steunpunt</a></div>
  <p class="muted">Voor ${esc(x.area)}.</p></div>`;
}
function regionBlocks(r){
  const codes=Object.keys(SWV).filter(c=>SWV[c].r===r);
  return `<div class="note">Bij deze school staat in de officiële lijst geen samenwerkingsverband. Daarom laten we geen steunpunt raden. Het steunpunt van de gemeente waar je woont, kan je verder helpen. Dit zijn de steunpunten in jouw regio:</div>`+codes.map(contactBlock).join("");
}
function steunpunt(){return S.school?(S.school.s?contactBlock(S.school.s):regionBlocks(S.school.r)):""}
function schoolPicker(){
  if(S.school&&!S.changing) return `<div class="row"><span><b>${esc(S.school.n)}</b><small>${esc(S.school.k||"Basisschool")} · ${esc(S.school.p)}</small></span><button class="chip" data-change>Wijzig</button></div>`;
  return `<input class="input" id="schoolq" placeholder="Typ een paar letters van de school" value="${esc(S.q)}" autocomplete="off"><div class="list" id="schoolres">${schoolRes()}</div>`;
}
function schoolRes(){
  const q=S.q.trim().toLowerCase();
  const res=q.length<2?[]:SCHOOLS.filter(s=>(s.n+" "+s.p+" "+s.g).toLowerCase().includes(q)).slice(0,25);
  return res.map(s=>`<button class="row" data-pick="${SCHOOLS.indexOf(s)}"><span><b>${esc(s.n)}</b><small>${esc(s.p)}</small>${s.k&&s.k!=="Basisschool"?`<span class="kind">${esc(s.k)}</span>`:""}</span></button>`).join("")+(q.length>=2&&!res.length?'<p class="muted">Geen school gevonden. Probeer een andere naam.</p>':"");
}
function vRegio(){
  return `<div class="card qa"><label>Op welke school zit je kind?</label><div class="hint">Je kiest dit één keer. De app zoekt de rest voor je uit.</div>${schoolPicker()}</div>
  ${S.school?`<p class="muted" style="margin:0">Hoort bij: ${esc(BOARDS[S.school.b]?.n||"onbekende stichting")} · ${REG[S.school.r]}</p>${steunpunt()}
  <div class="card"><span class="badge b-warn">Komt in de volgende versie</span><h3 style="margin-top:8px">Hulp in ${esc(S.school.g||S.school.p)}</h3><p>Logopedisten, jeugdgezondheidszorg en het wijkteam van jouw gemeente.</p></div>`:`<div class="card"><h3>Liever niet zeggen?</h3><p>Dat mag. Kies dan je regio.</p><div class="chips" style="margin-top:8px">${Object.entries(REG).map(([k,t])=>`<button class="chip${S.regio===k?" on":""}" data-regio="${k}">${t}</button>`).join("")}</div></div>${S.regio?regionBlocks(S.regio).replace(/<div class="note">.*?<\/div>/,""):""}`}
  <p class="sheet-note">ⓘ De school wordt alleen in deze browser onthouden.</p>`;
}
function vRechten(){
  const R=[
    ["De school heeft een zorgplicht","Heeft je kind extra ondersteuning nodig? Dan moet de school zorgen voor passende ondersteuning of een passende plek. Kan de school het zelf niet? Dan zoekt school samen met jou een school die het wel kan."],
    ["Je hoeft het niet alleen uit te zoeken","Zegt de school dat er geen mogelijkheden zijn? Dan moet de school samen met het samenwerkingsverband verder zoeken. Vraag om de uitleg op papier."],
    ["Je mag meepraten","Krijgt je kind veel extra hulp, dan maakt school een plan. School bespreekt dat plan met jou. Ook je kind mag zeggen wat het ervan vindt."],
    ["Je mag het dossier inzien","Je mag vragen wat school over je kind heeft opgeschreven. Klopt er iets niet? Dan mag je vragen om het te verbeteren."],
    ["In de schoolgids staat wat de school kan","Elke school schrijft op welke extra hulp ze kan geven."],
    ["Speciaal basisonderwijs of speciaal onderwijs","Heeft je kind meer nodig dan een gewone basisschool kan geven? Dan kan een school voor speciaal basisonderwijs of speciaal onderwijs passen. Daarvoor is een toelaatbaarheidsverklaring nodig. De school vraagt die samen met jou aan bij het samenwerkingsverband."],
    ["Kom je er samen niet uit?","Stap voor stap: eerst opnieuw met de leerkracht en de intern begeleider, dan het ouder- en jeugdsteunpunt. Pas daarna een onderwijsconsulent (gratis). Als laatste de landelijke geschillencommissie. Houd bij elke stap bij wat er is gezegd en afgesproken."]
  ];
  return `<span class="badge b-check">✓ Nagekeken informatie · bron: Rijksoverheid en steunpunten</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span>
  <div class="list">${R.map(([t,d])=>`<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join("")}</div>
  <p class="sheet-note">ⓘ Dit is uitleg in gewone taal, geen juridisch advies. Twijfel je? Bel je steunpunt.</p>`;
}
const VR_GEZOND={
  "Afspraken maken met school":[["de leerkracht","Wat moet ik u vertellen over mijn kind?","Wat staat er in het protocol over medicijnen?","Wie belt mij als er iets is?"]],
  "Allergie":[["de leerkracht","Waar ligt het noodmedicijn, en wie mag het gebruiken?","Hoe gaat het met traktaties en uitstapjes?"]],
  "Astma":[["de leerkracht","Mag mijn kind de puffer altijd bij zich hebben, ook bij gym?"]],
  "Moeite met eten":[["de huisarts","Waar kunnen we terecht, en wie betaalt dat?"]],
  "Als jij zelf ziek bent, of het zwaar hebt":[["het wijkteam","Welke steun is er voor ons gezin?","Is er hulp voor mijn kind, als het veel thuis helpt?"]]
};
function vGezond(){
  const D=[
    ["Afspraken maken met school",[
      "Heeft je kind een ziekte of aandoening waar school rekening mee moet houden? Vertel het de leerkracht. Je hoeft niet alles te vertellen, wel wat school moet weten.",
      "Maak samen afspraken en zet ze op papier. Wat moet school weten? Wat moet school doen? Wie bel je als er iets is?",
      "Elke school heeft regels over medicijnen en medische handelingen. Dat heet een protocol. Vraag ernaar. Meestal moet je schriftelijk toestemming geven.",
      "Een leerkracht mag een medische handeling doen, zoals een prik geven. Maar alleen als een arts of verpleegkundige het heeft uitgelegd. En als de leerkracht zich er zeker genoeg voor voelt. Een leerkracht mag ook nee zeggen. Zoek dan samen een andere oplossing.",
      "In een noodgeval helpt iedereen zo goed als hij kan, en belt 112.",
      "Denk ook aan schoolreisjes, kamp, gym en traktaties. Bespreek ze vooraf."]],
    ["Allergie",[
      "Vertel school waar je kind allergisch voor is, wat er kan gebeuren, en wat school dan moet doen.",
      "Heeft je kind een noodmedicijn, zoals een adrenalinepen? Spreek af waar die ligt, wie hem mag gebruiken, en dat hij mee gaat op uitstapjes.",
      "Spreek af hoe het gaat met traktaties en eten in de klas. Je kunt bijvoorbeeld een doos met eigen traktaties op school leggen."]],
    ["Astma",[
      "Vertel school dat je kind astma heeft, en welke medicijnen het gebruikt.",
      "Spreek af dat je kind zijn puffer altijd bij zich mag hebben, ook bij gym en buiten spelen.",
      "Vertel wat school moet doen als je kind benauwd wordt, en wanneer school jou moet bellen."]],
    ["Suikerziekte (diabetes)",[
      "Een kind met suikerziekte moet vaak ook op school de suiker meten, iets eten of insuline krijgen. Maak hier goede afspraken over met school.",
      "De diabetesverpleegkundige van het ziekenhuis kan school uitleg geven. Vraag daar gerust om.",
      "Spreek af wat school doet bij een te lage of te hoge suiker, en wanneer school jou belt.",
      "Leg extra eten of drinken op school, voor als je kind snel suiker nodig heeft."]],
    ["Moeite met eten",[
      "Sommige kinderen eten heel weinig, of maar een paar dingen. Soms is dat meer dan kieskeurig zijn. Een kind kan bijvoorbeeld bang zijn om te eten.",
      "Maak je je zorgen? Ga naar de huisarts of de jeugdarts. Die kijken wat er aan de hand is, en verwijzen als het nodig is.",
      "Vertel de leerkracht wat helpt bij het eten op school. Spreek bijvoorbeeld af dat je kind niet hoeft te eten als het niet wil. En dat school vertelt hoe het ging.",
      "Wie de behandeling betaalt, verschilt. Vraag het aan de huisarts."]],
    ["Als jij zelf ziek bent, of het zwaar hebt",[
      "Ben jij als ouder ziek, of gaat het niet goed met je? Dat heeft ook invloed op je kind. Je mag het met de leerkracht delen. Dan kan school rekening houden met je kind.",
      "Praat met je huisarts. Zoek ook steun bij het wijkteam van je gemeente. Die kan helpen met bijvoorbeeld huishoudelijke hulp of steun bij de opvoeding.",
      "Kun je door je ziekte niet goed voor je kind zorgen? Vraag het wijkteam welke hulp er is, bijvoorbeeld bij opvang van je kind.",
      "Helpt je kind veel thuis, bijvoorbeeld met zorgen voor jou of een broertje of zusje? Dan is je kind een jonge mantelzorger. Vertel dat aan school. Er is ook steun voor jonge mantelzorgers, vraag het wijkteam."]]
  ];
  return `<p style="margin:0">Heeft je kind een ziekte of aandoening? Of ben je zelf ziek? Hier lees je wat je met school kunt afspreken, en waar je terecht kunt.</p>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  ${D.map(([t,items],i)=>`<details class="ex"${i===0?" open":""}><summary>${t}</summary><div class="in">${items.map(x=>`<p style="margin:0">• ${x}</p>`).join("")}${vr2(VR_GEZOND[t]||[])}</div></details>`).join("")}
  <button class="ghost" data-go="gesprek">Gesprek met de leerkracht voorbereiden</button>
  <p class="sheet-note">ⓘ Wegwijs in Limburg geeft geen medisch advies. Volg altijd het advies van de arts of verpleegkundige van je kind. Bronnen: PO-Raad (medisch handelen op school), Nederlands Jeugdinstituut, Rijksoverheid (stand december 2026).</p>`;
}
const vr2=v=>v.map(([wie,...q])=>`<div class="say" style="margin-top:8px"><b>Vraag aan ${wie}</b>${q.map(x=>`<span style="display:block">${x}</span>`).join("")}</div>`).join(""); /* VRAAG_BOX2 */
const VR_SCHOOL={
  "Aanmelden en leerplicht":[["de school","Is er plek voor mijn kind?","Wanneer hoor ik of mijn kind is aangenomen?"]],
  "De schoolgids":[["de leerkracht","Waar vind ik de schoolgids?","Welke extra hulp kan deze school geven?"]],
  "Extra hulp op school":[["de leerkracht","Wat gaat goed, en waar heeft mijn kind moeite mee?","Welke extra hulp kan school geven?","Wanneer kijken we samen of het helpt?"]],
  "Rapport en oudergesprekken":[["de leerkracht","Hoe vaak is er een gesprek?","Mag ik ook tussendoor een gesprek vragen?"]],
  "Het leerlingdossier":[["de school","Mag ik zien wat er over mijn kind is opgeschreven?","Hoe lang bewaart u dit?"]],
  "Delen met hulpverleners":[["de school","Wat delen jullie over mijn kind, met wie, en waarom?","Kan ik mijn toestemming op papier krijgen?"]],
  "Voor- en vroegschoolse educatie (VVE)":[["het consultatiebureau","Past dit bij mijn kind?","Wat kost het, en wie betaalt?"]],
  "Maatwerk via het samenwerkingsverband":[["de intern begeleider","Wat kan er voor mijn kind, op school of samen met zorg?","Wie maakt het plan, en mag ik meepraten?"]],
  "Naar een andere school":[["de school","Mag ik het onderwijskundig rapport lezen voordat het weg gaat?","Kan mijn mening erbij?"]]
};
function vSchool(){
  const D=[
    ["Aanmelden en leerplicht",[
      "Je mag je kind aanmelden vanaf 3 jaar. Vanaf 4 jaar mag je kind naar school.",
      "Vanaf de eerste schooldag van de maand nadat je kind 5 jaar wordt, moet je kind naar school. Dat heet leerplicht.",
      "Zit je kind nog niet op school? Bij Aanmelden op school rekent de app de data voor je uit."],["aanmelden","Aanmelden op school"]],
    ["De schoolgids",[
      "Elke school heeft een schoolgids. Daarin staat hoe de school werkt. Bijvoorbeeld de regels, de vakanties, de toetsen en welke extra hulp de school kan geven.",
      "Je vindt de schoolgids meestal op de website van de school. Je kunt hem ook op school vragen.",
      "Elke school heeft ook een schoolondersteuningsprofiel. Daarin staat welke extra ondersteuning de school kan geven."]],
    ["Wat leert je kind op school?",[
      "<b>Groep 1 en 2 (kleuters):</b> leren door te spelen. Samen spelen en delen, bewegen, nieuwe woorden, klanken en tellen.",
      "<b>Groep 3:</b> leren lezen, schrijven en rekenen.",
      "<b>Groep 4 tot en met 8:</b> taal, lezen, spelling en rekenen worden steeds moeilijker. Daarnaast onder andere aardrijkskunde, geschiedenis, natuur, Engels, tekenen en muziek, en gym.",
      "De overheid bepaalt in <b>kerndoelen</b> wat elk kind op de basisschool in elk geval moet leren. Hoe de school dat doet, mag de school zelf kiezen.",
      "<b>Groep 8:</b> je kind krijgt een schooladvies voor de middelbare school en maakt de doorstroomtoets. Gaat de toets beter dan het advies? Dan kijkt school opnieuw naar het advies."]],
    ["Extra hulp op school",[
      "Heeft je kind moeite met leren, of juist meer uitdaging nodig? Dan moet school zorgen voor passende hulp. Dat heet passend onderwijs.",
      "Begin bij de leerkracht. Is er meer nodig, dan schakelt de leerkracht de intern begeleider in."],["rechten","Mijn rechten"]],
    ["Rapport en oudergesprekken",[
      "Hoe vaak er een rapport en een oudergesprek is, bepaalt de school zelf. Dat staat in de schoolgids. Vaak zijn er 2 of 3 rapporten per jaar, met een gesprek erbij.",
      "Wil je tussendoor praten? Dat mag altijd. Vraag de leerkracht om een afspraak.",
      "Ben je gescheiden en heb je geen gezag? Dan heb je toch recht op informatie over belangrijke dingen. Vraag dat aan de directeur."],["gesprek","Gesprek voorbereiden"]],
    ["Wat neem je mee naar het gesprek?",[
      "Bedenk vooraf: wat gaat goed, wat zie je thuis, en wat wil je weten? Schrijf het op, dan vergeet je niets.",
      "Vragen die je kunt stellen:",
      "Hoe gaat het met leren, en met vriendjes en vriendinnetjes?",
      "Hoe gaan de toetsen, en hoe was dat vorig jaar?",
      "Krijgt mijn kind extra hulp? Wat precies, en hoe vaak?",
      "Wat kan ik thuis doen?",
      "Wanneer praten we weer, en hoe houden we elkaar op de hoogte?",
      "Schrijf na het gesprek op wat jullie hebben afgesproken. Dat kan in Mijn dossier."],["gesprek","Gesprek voorbereiden"]],
    ["Wanneer laat school van zich horen?",[
      "School moet je op de hoogte houden van hoe je kind leert en zich ontwikkelt.",
      "Ziet de leerkracht dat je kind achterraakt, of niet lekker in zijn vel zit? Dan mag je verwachten dat school dat op tijd met je bespreekt. Dus niet pas bij het rapport.",
      "Heeft je kind veel extra hulp nodig? Dan maakt school een plan, en bespreekt dat met jou. Met het deel over de hulp moet jij het eens zijn.",
      "Heb je zelf zorgen, of hoor je weinig? Wacht niet af. Vraag de leerkracht om een gesprek. Leerkrachten hebben een volle klas en zien niet alles. Jij kent je kind thuis. Samen weet je meer.",
      "Kom je er samen niet uit? Praat dan met de intern begeleider, en daarna met de directeur."],["rechten","Mijn rechten"]],
    ["Het leerlingdossier",[
      "School houdt een dossier bij over je kind. Daarin staan bijvoorbeeld de inschrijving, afwezigheid, toetsuitslagen, verslagen van gesprekken en de extra hulp die je kind krijgt.",
      "<b>Inzien:</b> je mag vragen om een kopie van wat er over je kind is opgeschreven.",
      "<b>Verbeteren:</b> klopt er iets niet? Dan mag je vragen om het te verbeteren of te verwijderen.",
      "<b>Bewaren:</b> school bewaart gegevens niet voor altijd. Hoe lang, verschilt per soort gegeven. Vraag het aan school als je het wilt weten.",
      "Tip: vraag één keer per jaar wat er in het dossier staat. Dan weet je wat school ziet."],["gesprek","Gesprek voorbereiden"]],
    ["Delen met hulpverleners",[
      "School mag niet zomaar over je kind praten met hulpverleners, zoals een psycholoog of het wijkteam. Daar is jouw toestemming voor nodig. Vraag of school dat op papier vastlegt.",
      "Je mag altijd vragen: wat delen jullie, met wie, en waarom?",
      "Maakt school zich zorgen over de veiligheid van je kind? Alleen dan mag school zonder jouw toestemming advies vragen bij Veilig Thuis."]],
    ["Blijven zitten of een groep overslaan",[
      "Of je kind een jaar overdoet of een groep overslaat, beslist de school. Daar zijn geen wettelijke regels voor. Hoe de school dat doet, staat in de schoolgids.",
      "School moet dit wel met jou bespreken. Vraag: waarom denkt u dat dit goed is voor mijn kind? Wat gebeurt er anders in het nieuwe jaar? Een jaar overdoen helpt alleen als je kind dan ook andere hulp krijgt.",
      "Leert je kind veel sneller dan de klas? Een groep overslaan is één mogelijkheid. Extra uitdaging in de eigen klas is een andere.",
      "Ben je het niet eens met de beslissing? Praat eerst met de leerkracht en de directeur. Daarna kun je de klachtenregeling van de school gebruiken."],["hb","Hoogbegaafdheid"]],
    ["Voor- en vroegschoolse educatie (VVE)",[
      "Voorschoolse educatie is extra begeleiding voor peuters, op een peuterspeelzaal of kinderdagverblijf. Vroegschoolse educatie gaat daarna verder in groep 1 en 2 van de basisschool.",
      "Het is bedoeld voor kinderen die een steuntje in de rug kunnen gebruiken, bijvoorbeeld bij taal.",
      "Het consultatiebureau kan het je aanraden. Dat is een advies, geen verplichting. Je kunt er ook zelf naar vragen.",
      "Wat het kost, verschilt per gemeente. Vraag het aan het consultatiebureau of de peuterspeelzaal."]],
    ["Net in Nederland: de taalklas",[
      "Komt je kind uit een ander land en spreekt het nog weinig Nederlands? Dan gaat het vaak eerst naar een taalklas of taalschool. Daar leert het in ongeveer een jaar Nederlands.",
      "Daarna gaat je kind naar een gewone basisschool. Vraag de nieuwe school welke extra hulp met taal je kind nog krijgt. Taal leren gaat nog jaren door.",
      "Vraag ook of de taalschool informatie stuurt naar de nieuwe school. Dan weet de nieuwe leerkracht wat je kind al kan."]],
    ["Maatwerk via het samenwerkingsverband",[
      "Lukt het niet op de gewone manier op school? Dan kan school samen met het samenwerkingsverband een plan op maat maken.",
      "Bijvoorbeeld: een deel van de dag naar school, extra begeleiding in de klas, of een combinatie van school en zorg.",
      "Vraag de intern begeleider wat er kan. Jij mag meepraten over het plan."],["schoolhulp","Samen met school"]],
    ["Wie is wie?",[
      "<b>Leerplichtambtenaar:</b> werkt bij de gemeente. Helpt als je kind niet of weinig naar school gaat. Zoekt samen met jou en school naar een oplossing. Wil je extra vrij voor je kind, bijvoorbeeld bij een bijzondere gebeurtenis? Tot 10 dagen vraag je dat aan de directeur. Voor meer dagen beslist de leerplichtambtenaar.",
      "<b>Kindcoach:</b> iemand die je kind helpt met bijvoorbeeld zelfvertrouwen of piekeren. Kindcoach is geen beschermde naam: iedereen mag zich zo noemen. Vraag naar de opleiding en of de coach bij een beroepsvereniging is aangesloten. Meestal betaal je het zelf.",
      "<b>Bureau Jeugdzorg:</b> zo heetten vroeger de organisaties voor jeugdbescherming. Nu heten ze gecertificeerde instellingen. In Limburg heet één van die organisaties nog wel Bureau Jeugdzorg Limburg. Voor gewone hulp bij opvoeden ga je naar het wijkteam van je gemeente."],["jb","Als jeugdbescherming meekijkt"]],
    ["Naar een andere school",[
      "Gaat je kind naar een andere school, of naar de middelbare school? Dan stuurt school een <b>onderwijskundig rapport</b> naar de nieuwe school. Daarin staat hoe je kind leert en wat het nodig heeft.",
      "Je mag dit rapport inzien. Ben je het ergens niet mee eens? Zeg het tegen school. Vraag of jouw mening erbij komt."]]
  ];
  return `<p style="margin:0">Hier lees je hoe school werkt. Van aanmelden tot het dossier van je kind. Tik op een kopje.</p>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  ${D.map(([t,items,lnk])=>`<details class="ex"><summary>${t}</summary><div class="in">${items.map(x=>`<p style="margin:0">• ${x}</p>`).join("")}${vr2(VR_SCHOOL[t]||[])}${lnk?`<button class="chip" style="align-self:flex-start" data-go="${lnk[0]}">${lnk[1]}</button>`:""}</div></details>`).join("")}
  <div class="card"><h3>Vragen over school?</h3><p>Ouders &amp; Onderwijs helpt ouders gratis met vragen over school.</p>${cBlock("oo")}</div>
  <p class="sheet-note">Bronnen: Rijksoverheid, Inspectie van het Onderwijs, Nederlands Jeugdinstituut en Ouders &amp; Onderwijs (stand december 2026).</p>`;
}
function vTesten(){
  const T=[
    ["Toetsen van school","De toetsen die school een paar keer per jaar doet bij lezen, spelling en rekenen.","Hoe je kind het doet op dat moment, vergeleken met andere kinderen van die leeftijd.","Waaróm iets moeilijk gaat. Eén lage toets is nog geen probleem.","Hoe gaat het over een langere tijd? Wat doet de school nu extra?"],
    ["Horen en zien","Een test of je kind goed hoort en goed ziet. Slecht horen of zien kan lijken op niet opletten, of op moeite met leren.","Of je kind goed hoort en ziet, en of een hulpmiddel kan helpen.","Hoe je kind leert. Hoort en ziet je kind goed? Dan weet je dat dit niet de oorzaak is.","Merkt u dat mijn kind vaak vraagt of u iets wilt herhalen, of dicht bij het bord moet zitten? Kan mijn kind vooraan zitten?",
      {stap:"Vraag de jeugdarts of jeugdverpleegkundige van de GGD, of de huisarts. Die kunnen een eerste test doen.",wie:"Twijfelt de huisarts? Bij horen stuurt de huisarts je door naar een KNO-arts of een audiologisch centrum. Bij zien naar een oogarts of orthoptist.",kost:"Het onderzoek kost meestal niets. Een bril betaal je vaak zelf. Vraag het vooraf aan de huisarts of je verzekeraar."}],
    ["Onderzoek naar spraak en taal","Een logopedist of taalspecialist onderzoekt hoe je kind spreekt en taal begrijpt.","Waar je kind moeite mee heeft: klanken, woorden, zinnen of begrijpen.","Waarom je kind in een groep stil is. Daar kunnen veel redenen voor zijn.","Welke oefeningen helpen? Wat kan de leerkracht in de klas doen?",
      {stap:"Bespreek het met de leerkracht. Een logopedist kun je zelf bellen, zonder verwijzing.",kost:"Meestal betaalt de zorgverzekering. Vraag het vooraf aan de logopedist."}],
    ["Onderzoek naar een taalontwikkelingsstoornis","Praten of taal begrijpen is voor je kind veel moeilijker dan voor andere kinderen. Je kind hoort wel goed. Dan kan dit onderzoek helpen. Het gehoor wordt daarbij ook getest.","Of er een taalontwikkelingsstoornis is, en welke hulp en begeleiding passen.","Of je kind slim is. Een kind kan moeite hebben met taal en toch heel slim zijn.","Begrijpt mijn kind de uitleg in de klas? Kan school extra begeleiding aanvragen als het onderzoek dat laat zien?",
      {stap:"Bespreek het met de leerkracht. Praat ook met de logopedist, de jeugdarts of de huisarts.",wie:"Een audiologisch centrum. Daar werken onder andere logopedisten, audiologen en psychologen samen. Je hebt een verwijzing nodig van de huisarts, jeugdarts of KNO-arts.",kost:"Meestal betaalt de zorgverzekering het onderzoek. Extra begeleiding op school regelt school. Vraag de intern begeleider wat er kan."}],
    ["Onderzoek naar dyslexie","Onderzoek of lezen en spellen veel moeilijker zijn dan verwacht, ook na lange tijd extra hulp op school.","Of er ernstige dyslexie is, en welke behandeling en hulpmiddelen passen.","Of je kind slim is. Dyslexie zegt niets over hoe slim je kind is.","Komt mijn kind in aanmerking voor onderzoek dat de gemeente betaalt? Welke hulpmiddelen mag het gebruiken?",
      {stap:"Begin bij de leerkracht. Er zijn duidelijke voorwaarden voor onderzoek dat de gemeente betaalt. Die lees je bij het onderwerp Dyslexie.",wie:"Een aanbieder van dyslexiezorg die een contract heeft met jouw gemeente.",kost:"Bij ernstige dyslexie betaalt vaak de gemeente. School weet of je kind daarvoor in aanmerking komt. Vraag het de leerkracht of de intern begeleider.",topic:"Dyslexie"}],
    ["Onderzoek naar dyscalculie","Onderzoek of rekenen veel moeilijker is dan verwacht, ook na lange tijd extra rekenhulp op school.","Of er een ernstig rekenprobleem is, en welke hulp en hulpmiddelen passen.","Of je kind slim is. Ook slimme kinderen kunnen dyscalculie hebben.","Welke extra rekenhulp krijgt mijn kind, en hoe lang al? Is onderzoek zinvol, en wie betaalt het? Mag mijn kind hulpmiddelen gebruiken, zoals een rekenkaart?",
      {stap:"Vraag de leerkracht welke extra rekenhulp je kind krijgt en hoe het gaat. School schrijft dat op in het leerlingdossier.",wie:"Een orthopedagoog of psycholoog. Soms van school of het samenwerkingsverband, soms bij een particuliere praktijk.",kost:"Via school kost het je meestal niets. Bij een eigen praktijk betaal je het vaak zelf. Vraag altijd vooraf wat het kost."}],
    ["Onderzoek naar hoe je kind denkt en leert (intelligentieonderzoek)","Een orthopedagoog of psycholoog onderzoekt hoe je kind denkt en leert. Dat kan helpen als je kind veel sneller, of juist veel trager, leert dan andere kinderen.","Hoe je kind denkt en leert, waar het sterk in is en wat lastiger gaat.","Wat je kind later kan worden. Een uitslag is een momentopname, en maar één stukje van je kind.","Waarom is dit onderzoek nodig, en wat doet school met de uitkomst? Krijg ik een gesprek over de uitslag?",
      {stap:"Bespreek het met de leerkracht. Is meer nodig, dan kan school via de intern begeleider een onderzoek laten doen. School vraagt daarvoor eerst jouw toestemming.",wie:"Een orthopedagoog of psycholoog, van school, van het samenwerkingsverband of van een particuliere praktijk.",kost:"Via school kost het je meestal niets. Bij een eigen praktijk betaal je het vaak zelf. Vraag altijd vooraf wat het kost.",go:["hb","Hoogbegaafdheid"]}],
    ["Onderzoek naar DCD (moeite met bewegen)","DCD betekent: bewegen gaat voor je kind veel moeilijker dan voor andere kinderen van die leeftijd. Het lichaam doet niet goed wat je kind wil. Bijvoorbeeld bij schrijven, knippen, aankleden, fietsen of gym.","Waar je kind moeite mee heeft bij bewegen, en welke oefening of hulp helpt, thuis en op school.","Of je kind slim is, of zijn best doet. Kinderen met DCD doen vaak juist heel erg hun best.","Kan de leerkracht of gymleerkracht vertellen wat zij zien? Mag mijn kind hulpmiddelen gebruiken, zoals een laptop of meer tijd bij schrijven?",
      {stap:"Vraag de leerkracht en gymleerkracht wat zij zien. Een kinderfysiotherapeut of kinderergotherapeut kun je zelf bellen. Die doen vaak eerst een bewegingstest. Ook de jeugdarts kan meekijken.",wie:"Helpt de therapie na een paar maanden te weinig, of zijn er meer zorgen? Dan verwijst de huisarts of jeugdarts naar een revalidatiecentrum of ziekenhuis. Daar onderzoekt een team je kind, onder leiding van een kinderrevalidatiearts.",kost:"Meestal betaalt de zorgverzekering. Vraag het vooraf aan de therapeut of je verzekeraar."}],
    ["Schrijven en fijne motoriek","Onderzoek naar schrijven, knippen, tekenen en aankleden. Bijvoorbeeld als schrijven veel moeite kost, pijn doet of slecht te lezen is.","Wat lastig gaat bij kleine bewegingen met de handen, en welke oefeningen of hulpmiddelen helpen.","Of je kind slordig is of niet zijn best doet.","Hoe gaat schrijven in de klas? Mag mijn kind een hulpmiddel gebruiken, zoals een pengreep, een laptop of meer tijd?",
      {stap:"Vraag de leerkracht hoe schrijven in de klas gaat. Een kinderergotherapeut of kinderfysiotherapeut kun je zelf bellen, zonder verwijzing.",wie:"Een kinderergotherapeut of kinderfysiotherapeut. Zijn er meer zorgen over bewegen? Lees dan ook bij DCD.",kost:"Vaak betaalt de zorgverzekering, tot een maximum. Vraag het vooraf aan de therapeut of je verzekeraar."}],
    ["Prikkels (geluid, licht, drukte)","Sommige kinderen hebben veel last van geluid, licht, drukte of aanraking. Andere kinderen zoeken juist veel prikkels op. Prikkelverwerking is geen diagnose.","Welke prikkels lastig zijn, en wat je kind helpt om rustig te blijven.","Waar het door komt. Soms hoort het bij iets anders, zoals autisme of ADHD, en soms niet.","Merkt u dat mijn kind last heeft van drukte of geluid? Kan mijn kind een rustige plek of een koptelefoon gebruiken?",
      {stap:"Vertel de leerkracht wat je ziet, en vraag wat in de klas kan helpen. Een kinderergotherapeut kun je zelf bellen.",wie:"Een kinderergotherapeut kijkt hoe je kind prikkels verwerkt en wat helpt, thuis en op school.",kost:"Vaak betaalt de zorgverzekering, tot een maximum. Vraag het vooraf aan de therapeut of je verzekeraar."}],
    ["Slapen en moe zijn","Een kind dat slecht slaapt of vaak moe is, kan zich op school moeilijk concentreren.","Of er iets lichamelijks speelt, en wat kan helpen.","Hoe het op school gaat. Dat hoor je van de leerkracht.","Is mijn kind moe in de klas? Op welke momenten valt het op?",
      {stap:"Vraag de leerkracht of je kind moe is in de klas. Praat met de jeugdarts of jeugdverpleegkundige van de GGD. Die geven ook tips over slapen.",wie:"Blijft het moe zijn, of maak je je zorgen? Ga naar de huisarts. Die kijkt of er een lichamelijke oorzaak is, en verwijst zo nodig naar de kinderarts.",kost:"De jeugdarts en de huisarts kosten niets. Moet je kind verder? Vraag de huisarts wie dat betaalt."}],
    ["Bang, somber, of niet naar school willen","Sommige kinderen zijn vaak bang of verdrietig, of hebben buikpijn of hoofdpijn voor school. Dat kan veel oorzaken hebben.","Wat je kind bang of verdrietig maakt, en wat helpt.","Dat jij iets fout doet. Ook in fijne gezinnen kan een kind vastlopen.","Hoe is mijn kind in de klas en in de pauze? Is er iemand op school bij wie mijn kind terecht kan? Hoe houden we elkaar op de hoogte?",
      {stap:"Vertel het de leerkracht, en kijk samen wat er op school speelt. Praat ook met de jeugdarts of jeugdverpleegkundige van de GGD, of met de huisarts. Laat buikpijn of hoofdpijn eerst nakijken door de huisarts.",wie:"Zijn er meer zorgen? Dan verwijst de huisarts, de jeugdarts of het wijkteam naar een jeugdpsycholoog of andere jeugdhulp.",kost:"De huisarts en de jeugdarts kosten niets. Is meer hulp nodig? Vraag de huisarts of het wijkteam wie dat betaalt.",alarm:"Maak je je grote zorgen, of zegt je kind dat het niet meer wil leven? Bel meteen de huisarts, of 113 Zelfmoordpreventie: <b>0800 0113</b> (gratis, dag en nacht). Bij direct gevaar: <b>112</b>."}],
    ["Niet naar school (thuiszitten)","Elk kind van 5 jaar en ouder moet naar school. Gaat je kind niet of weinig naar school? Dan zoeken jij, school en de gemeente samen naar een oplossing.","—","Een melding bij de leerplichtambtenaar is geen straf. Het is bedoeld om samen een oplossing te vinden.","Wat kan school doen zodat mijn kind weer kan komen, eventueel eerst een deel van de dag? Wie houdt contact met ons? Kan de jeugdarts meedenken?",
      {stap:"Meld het altijd bij school als je kind niet komt. Vertel de leerkracht wat er speelt. Gebeurt het vaker? Vraag dan om een gesprek, ook met de intern begeleider.",wie:"Mist je kind in 4 weken meer dan 16 lesuren zonder geldige reden? Dan moet school dat melden bij de leerplichtambtenaar van de gemeente. Die zoekt samen met jou, je kind en school naar een oplossing. De jeugdarts denkt mee, ook als je kind ziek is.",kost:"Dit kost niets. Kom je er samen niet uit? Een onderwijsconsulent helpt ook gratis.",go:["rechten","Mijn rechten"]}],
    ["Onderzoek naar bijvoorbeeld ADHD of autisme","Een onderzoek naar hoe je kind leert, denkt en reageert.","Hoe je kind waarneemt, denkt en reageert, en wat het nodig heeft.","Wat er precies moet gebeuren op school. Een diagnose alleen regelt nog geen hulp.","Wat staat er in het advies voor school? Kan de onderzoeker met school meepraten?",
      {stap:"Denk je aan onderzoek? Bespreek het eerst met de leerkracht. Samen kijk je wat de volgende stap is.",kost:"Hoe onderzoek geregeld en betaald wordt, hoor je via school of de huisarts."}]
  ];
  return `<button class="row" data-go="topics"><span><b>ADHD, ADD, autisme, dyslexie, faalangst, DCD, TOS, trauma</b><small>Wat betekenen deze woorden?</small></span><span>›</span></button><p style="margin:0">Een uitslag is maar één stukje van je kind. Hier lees je wat een onderzoek wel en niet zegt.</p>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  ${T.map(([t,w,ja,nee,v,o={}])=>`<details class="ex"><summary>${t}</summary><div class="in"><div class="kv"><b>Wat is het?</b>${w}</div>${o.stap?`<div class="kv"><b>Eerste stap</b>${o.stap}</div>`:""}${o.wie?`<div class="kv"><b>Wie onderzoekt het?</b>${o.wie}</div>`:""}${o.kost?`<div class="kv"><b>Wie betaalt?</b>${o.kost}</div>`:""}${ja!=="—"?`<div class="kv"><b>Dit zegt het wél</b>${ja}</div>`:""}<div class="kv"><b>${ja==="—"?"Belangrijk":"Dit zegt het níet"}</b>${nee}</div>${o.alarm?`<div class="note" style="border-left:4px solid var(--warn)">${o.alarm}</div>`:""}<div class="say"><b>Dit kun je vragen</b>${v}</div>${o.topic?`<button class="chip" style="align-self:flex-start" data-topic="${TOPICS.findIndex(x=>x[0]===o.topic)}">Lees meer: ${o.topic}</button>`:""}${o.go?`<button class="chip" style="align-self:flex-start" data-go="${o.go[0]}">Lees meer: ${o.go[1]}</button>`:""}</div></details>`).join("")}
  <p class="sheet-note">ⓘ Wegwijs in Limburg stelt geen diagnose en geeft geen medisch advies. Bronnen: landelijke richtlijnen (Nederlands Kwaliteitsinstituut Dyslexie, richtlijn DCD, richtlijnen jeugdgezondheidszorg), Nederlands Jeugdinstituut en Rijksoverheid (stand december 2026).</p>`;
}
function ggd(){const r=S.school?S.school.r:S.regio; if(r==="zuid") return ["GGD Zuid Limburg","ggdzl.nl","ggdzl"]; if(r==="noord"||r==="midden") return ["GGD Limburg-Noord","ggdlimburgnoord.nl","ggdln"]; return null}
function jgzText(){
  const g=ggd(), who=g?g[0]:"de GGD in jouw regio";
  if(S.age==="0-4") return ["Consultatiebureau","Voor kinderen tot 4 jaar. Gratis. Je kunt er terecht met vragen over groei, praten, slapen, eten en gedrag."];
  return ["Jeugdarts of jeugdverpleegkundige van "+who,"Na het consultatiebureau, vanaf 4 jaar, kun je terecht bij de jeugdarts van de GGD. Dat kan tot je kind 18 is. Gratis. Ze komen ook op school. Je kunt zelf een afspraak maken over gedrag, praten, slapen of gevoelens."+(g?cBlock(g[2]):`<div class="contact" style="margin-top:8px"><span class="muted">Zuid-Limburg:</span>${cBlock("ggdzl")}<span class="muted" style="margin-top:6px">Noord- en Midden-Limburg:</span>${cBlock("ggdln")}</div>`)];
}
function vZorg(){
  const [jt,jd]=jgzText();
  const PLACES=[
    // naam, wat, hoe, kosten, leeftijden
    [jt,jd,"Zelf bellen of mailen","Gratis",null,"Jeugdgezondheidszorg"],
    ["Wijkteam of sociaal team van je gemeente","Hulp bij opvoeden en hulp thuis. Ze kunnen ook jeugdhulp regelen, zoals een training of een psycholoog. Elke gemeente geeft het een eigen naam.","Zelf bellen, zonder verwijzing","Gratis",null,"Gemeente"],
    ["Schoolmaatschappelijk werker","Praat met ouders en kinderen en kent de hulp in de buurt. Niet elke school heeft er een: vraag het de intern begeleider.","Via school","Gratis",["4-8","8-12","12+"],"School"],
    ["Ouder- en jeugdsteunpunt","Voor vragen over extra ondersteuning op school. Hoort niet bij de school.","Zelf bellen of mailen","Gratis",["4-8","8-12","12+"],"School"],
    ["Onafhankelijke cliëntondersteuner","Iemand die met je meegaat als je hulp vraagt bij de gemeente. Bijvoorbeeld bij een gesprek met het wijkteam. Elke gemeente moet dit regelen. In Zuid-Limburg doet MEE Zuid-Limburg dit onder andere."+((S.school?S.school.r:S.regio)!=="noord"&&(S.school?S.school.r:S.regio)!=="midden"?`<br><b>MEE Zuid-Limburg:</b>${cBlock("mee")}`:""),"Zelf bellen, of vraag het bij je gemeente","Gratis",null,"Gemeente"],
    ["Huisarts","Kijkt of er iets lichamelijks speelt en kan doorverwijzen naar een kinderarts, psycholoog of andere specialist.","Zelf een afspraak maken","Gratis voor kinderen",null,"Zorg"],
    ["Praktijkondersteuner bij de huisarts","Veel huisartsen hebben een praktijkondersteuner voor kinderen of voor psychische klachten. Een paar gesprekken, vaak zonder lange wachtlijst.","Via de huisarts","Gratis voor kinderen",null,"Zorg"],
    ["Logopedist","Helpt bij praten, taal, stem en slikken.","Zelf bellen, een verwijzing is niet nodig","Vaak vergoed, vraag het vooraf",null,"Zorg"],
    ["Ergotherapeut","Helpt je kind bij dagelijkse dingen die moeilijk gaan. Zoals schrijven, knippen, aankleden, veters strikken en eten. Of omgaan met geluid en drukte. Kijkt ook mee op school of thuis.","Vraag de huisarts of intern begeleider","Vaak vergoed, vraag het vooraf",null,"Zorg"],
    ["Kinderfysiotherapeut","Helpt bij bewegen, zoals rennen, fietsen, schrijven of evenwicht.","Zelf bellen, of via de huisarts","Vaak vergoed, vraag het vooraf",null,"Zorg"],
    ["Kinderarts","Een specialist in het ziekenhuis, bijvoorbeeld bij zorgen over ontwikkeling of gezondheid.","Verwijzing van huisarts of jeugdarts nodig","Vergoed, geen eigen risico tot 18 jaar",null,"Zorg"],
    ["Psycholoog of orthopedagoog","Voor angst, somberheid, gedrag, trauma of een onderzoek.","Verwijzing nodig, vraag de huisarts","Vaak betaalt de gemeente, vraag het vooraf",null,"Zorg"]
  ];
  const list=PLACES.filter(x=>!S.age||!x[4]||x[4].includes(S.age));
  return `<p style="margin:0">Hier zie je wie wat doet. Weet je niet waar je moet zijn? Vraag het de leerkracht, de intern begeleider of de huisarts. Zij kennen de hulp in de buurt.</p>
  <div class="say"><b>Vraag aan de huisarts of intern begeleider</b><span style="display:block">Wie kan mijn kind hierbij helpen?</span><span style="display:block">Heb ik een verwijzing nodig?</span><span style="display:block">Wordt het betaald, en door wie?</span></div>
  <div class="card qa"><label>Hoe oud is je kind?</label><div class="hint">Dan laten we zien wat bij die leeftijd past.</div><div class="chips">${AGES.map(([k,t])=>`<button class="chip${S.age===k?" on":""}" data-age="${k}">${t}</button>`).join("")}</div></div>
  <div class="chips"><span class="badge b-check">Zelf aankloppen</span><span class="badge b-story">Verwijzing nodig</span></div>
  <div class="list">${list.map(([t,d,h,k,_,g])=>`<div class="card"><span class="muted" style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${g}</span><h3 style="margin-top:4px">${t}</h3><p>${d}</p><p style="margin-top:8px"><span class="badge ${/[Vv]erwijzing nodig/.test(h)?"b-story":"b-check"}">${h}</span> <span class="badge b-ex">${k}</span></p></div>`).join("")}</div>
  <div class="card"><h3>Kindercoach</h3><p>Een kindercoach helpt je kind met bijvoorbeeld zelfvertrouwen, piekeren, faalangst of omgaan met gevoelens, in een paar gesprekken.</p>
    <p style="margin-top:8px"><b>Hoe kom je er?</b> Je zoekt en belt zelf. Vraag eerst je wijkteam of de jeugdverpleegkundige wie zij kennen.</p>
    <p style="margin-top:8px"><b>Wie betaalt?</b> Meestal betaal je zelf. Soms betaalt een aanvullende verzekering een deel, of de gemeente als het wijkteam het regelt. Vraag het vooraf.</p>
    <p style="margin-top:8px"><b>Let op:</b> kindercoach is geen beschermde titel. Vraag naar opleiding en of de coach is aangesloten bij een beroepsvereniging.</p></div>
    <div class="card"><h3>Een psycholoog kiezen</h3>
    <label class="check"><input type="checkbox" id="pk1"><span>Werkt met kinderen van de leeftijd van mijn kind</span></label>
    <label class="check"><input type="checkbox" id="pk2"><span>Is geregistreerd (vraag ernaar, of kijk in het openbare register)</span></label>
    <label class="check"><input type="checkbox" id="pk3"><span>Heeft een contract met mijn gemeente</span></label>
    <label class="check"><input type="checkbox" id="pk4"><span>Wil met school meedenken, als ik dat wil</span></label></div>
  <div class="card"><span class="badge b-check">✓ Nagekeken contactgegevens</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Belangrijke nummers</h3>
    <p style="margin-top:8px"><b>Ouders &amp; Onderwijs</b> · vragen over school en onderwijs</p>${cBlock("oo")}
    <p style="margin-top:12px"><b>Veilig Thuis</b> · zorgen over geweld of onveiligheid</p>${cBlock("vt")}
    <p style="margin-top:12px"><b>De Kindertelefoon</b></p>${cBlock("kt")}</div>
  <button class="row" data-go="schoolhulp"><span><b>Begeleiding op school of thuis</b><small>Hulp op school of thuis: hoe vraag je het aan, en wie betaalt?</small></span><span>›</span></button>
  <button class="row" data-go="jb"><span><b>Als jeugdbescherming meekijkt</b><small>Wat doen ze, en waar vind je steun?</small></span><span>›</span></button>
  <div class="note">Ook jij als ouder mag hulp vragen. Bij de huisarts, het wijkteam of het ouder- en jeugdsteunpunt.</div>
  <button class="row" data-go="geld"><span><b>Wie betaalt wat?</b><small>Verzekering, gemeente, school, vervoer</small></span><span>›</span></button>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>`;
}
function vHB(){
  const r=S.hbr||(S.school?S.school.r:S.regio)||"alle";
  const list=HB.filter(x=>r==="alle"||x[0]===r||(x[2].includes("Noord- en Midden")&&(r==="noord"||r==="midden"))||(x[2].includes("Midden- en Noord")&&r==="noord"));
  return `<p style="margin:0">Een slim kind kan ook vastlopen. Bijvoorbeeld door verveling, faalangst, of omdat het niet meer wil leren.</p>
  <details class="ex" open><summary>Wat betekent het?</summary><div class="in">
    <div class="kv"><b>Hoogbegaafd</b>Een kind dat veel sneller en anders denkt en leert dan andere kinderen van die leeftijd. Vaak ook heel nieuwsgierig en gevoelig.</div>
    <div class="kv"><b>Ontwikkelingsvoorsprong</b>Bij jonge kinderen (tot ongeveer 7 jaar) zeggen we liever "ontwikkelingsvoorsprong". Het kind is verder dan andere kinderen van die leeftijd. Maar het is nog te vroeg om te zeggen of het hoogbegaafd is.</div>
    <div class="kv"><b>Wat je kunt zien</b>Snel klaar zijn en zich vervelen. Veel vragen stellen. Geen zin in steeds hetzelfde. Boos of somber worden op school, of juist heel stil.</div></div></details>
  <details class="ex"><summary>Wat kun je op school vragen?</summary><div class="in">
    <div class="kv"><b>Minder herhaling</b>Je kind slaat oefenstof over die het al kan. Scholen noemen dit "compacten".</div>
    <div class="kv"><b>Verrijking</b>Moeilijkere of andere opdrachten in de klas.</div>
    <div class="kv"><b>Plusklas</b>Een groepje met andere slimme kinderen, een paar uur per week. Niet elke school heeft dit.</div>
    <div class="kv"><b>Een klas overslaan</b>Soms past een hogere groep beter. Dit bespreek je goed met school.</div>
    <div class="kv"><b>Onderzoek</b>School kan kijken of een onderzoek helpt om je kind beter te begrijpen.</div>
    <div class="say"><b>Dit kun je zeggen</b>Mijn kind verveelt zich en wordt steeds bozer of stiller. Kunnen we samen kijken of er meer uitdaging mogelijk is?</div></div></details>
  <div class="card"><span class="badge b-check">✓ Nagekeken informatie · bron: Rijksoverheid</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Ook hier geldt passend onderwijs</h3><p>Heeft een hoogbegaafd kind extra hulp nodig? Dan moet school ook voor dit kind een goede plek zoeken. Kom je er niet uit? Bel het ouder- en jeugdsteunpunt.</p></div>
  <h3>Hulp in Limburg</h3>
  <div class="chips">${[["alle","Heel Limburg"],["noord","Noord"],["midden","Midden"],["zuid","Zuid"]].map(([k,t])=>`<button class="chip${r===k?" on":""}" data-hbr="${k}">${t}</button>`).join("")}</div>
  <div class="note">Groen: we hebben op hun eigen website gezien dat ze dit aanbieden. Dat zegt nog niets over de kwaliteit. Oranje: een tip, nog niet nagekeken. Vraag altijd wat het kost. Onderzoek en coaching betaal je vaak zelf, tenzij het via de gemeente gaat.</div>
  <div class="list">${list.map(([_,n,pl,w,st])=>`<div class="card"><span class="badge ${st==="ok"?"b-check":"b-warn"}">${st==="ok"?"✓ Website gecontroleerd":"Nog niet nagekeken"}</span>${st==="ok"?`<span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span>`:""}<h3 style="margin-top:8px">${n.split("|")[0]}</h3><p class="muted">${pl}</p><p>${w}</p>${n.includes("|")?`<p style="margin-top:6px"><a href="${n.split("|")[1]}" target="_blank" rel="noopener">${n.split("|")[1].replace(/^https?:\/\/(www\.)?/,"")}</a></p>`:""}</div>`).join("")||'<p class="muted">Nog geen tips voor deze regio.</p>'}</div>
  <p class="sheet-note">ⓘ Weet jij een goede plek? In de app kun je die tippen. De redactie controleert hem eerst.</p>`;
}
/* ---------- Als ouders uit elkaar gaan (scheiding) ---------- */
function vScheid(){
  const D=[
    ["Vertel het aan school",[
      "Vertel de leerkracht dat jullie uit elkaar gaan. Dan begrijpt de leerkracht je kind beter.",
      "Je hoeft niet alles te vertellen. Vertel wat school moet weten: waar je kind woont, op welke dagen, en wie je kind ophaalt.",
      "Geef school de adressen en telefoonnummers van jullie allebei.",
      "Spreek af hoe je contact houdt. En hoe de leerkracht laat weten als er iets is."],
      "Wilt u mij laten weten als u iets merkt aan mijn kind? Hoe houdt u ons allebei op de hoogte?"],
    ["Wat school doet voor allebei de ouders",[
      "Hebben jullie allebei het gezag? Dan krijgen jullie allebei dezelfde informatie van school. Bijvoorbeeld over het rapport en de oudergesprekken.",
      "School kiest geen kant. School mag wel aparte gesprekken aanbieden, als dat beter gaat.",
      "Heb je geen gezag? Dan moet de ouder met gezag je vertellen over belangrijke dingen. Je mag school ook zelf om informatie vragen, zoals hoe het gaat en het rapport.",
      "School mag dat alleen weigeren met een goede reden. Bijvoorbeeld als de rechter dat heeft gezegd. School moet die reden noemen.",
      "Een nieuwe partner krijgt alleen informatie als beide ouders met gezag het goed vinden.",
      "Veel scholen hebben hierover vaste afspraken op papier. Vraag ernaar, of kijk in de schoolgids."]],
    ["Het ouderschapsplan",[
      "Waren jullie getrouwd of geregistreerd partner? Of hebben jullie samen het gezag? Dan maken jullie samen een ouderschapsplan.",
      "Daarin staat hoe jullie de zorg verdelen. Hoe jullie elkaar vertellen hoe het met je kind gaat. En hoe jullie samen beslissen over belangrijke dingen, zoals de school.",
      "Tip: schrijf er ook in hoe jullie het met school regelen. Wie gaat naar de oudergesprekken? Wie meldt je kind ziek? Wie betaalt het schoolreisje?",
      "Kiezen voor een andere school doen jullie samen, als jullie allebei het gezag hebben."]],
    ["Praten met je kind",[
      "Vertel het samen, als dat kan. Gebruik eenvoudige woorden.",
      "Zeg dat het niet de schuld van je kind is.",
      "Je kind mag van jullie allebei houden. Zeg dat ook.",
      "Laat je kind geen berichten doorgeven aan de andere ouder.",
      "Praat niet slecht over de andere ouder als je kind erbij is.",
      "Houd zoveel mogelijk hetzelfde: dezelfde school, vrienden en club."]],
    ["Twee huizen, één school",[
      "Maak samen met je kind een rooster. Wanneer slaap je waar? Hang het op een plek waar je kind het ziet.",
      "Spreek af wie de schoolspullen, gymspullen en het huiswerk meeneemt.",
      "Wisselt je kind van huis op een schooldag? Zeg het tegen de leerkracht. Dan weet de leerkracht waarom je kind misschien moe is of iets vergeten is.",
      "Schrijf afspraken met school op in Mijn dossier."]]
  ];
  return `<div class="hello"><h2>Een nieuwe situatie thuis</h2><p>Uit elkaar gaan verandert veel. Voor jou en voor je kind. Het is gewoon dat je kind dat merkt, ook op school. Hier lees je wat je kunt doen.</p></div>
  <div class="card" style="background:var(--c2)"><h3>Wat kan je kind merken?</h3>
    <p>• Je kind is misschien stiller, bozer of verdrietiger dan anders.</p>
    <p>• Je kind kan moe zijn, of minder goed opletten in de klas.</p>
    <p>• Vaak gaat het na een tijd weer beter. Rust en vaste afspraken helpen.</p>
    <p>• Duurt het lang, of maak je je zorgen? Praat erover met de leerkracht. Of met de huisarts of het wijkteam.</p></div>
  <h3>Stap voor stap</h3>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  ${D.map(([t,items,vraag],i)=>`<details class="ex"${i===0?" open":""}><summary>${t}</summary><div class="in">${items.map(x=>`<p style="margin:0">• ${x}</p>`).join("")}${vraag?`<div class="say"><b>Dit kun je de leerkracht vragen</b>${vraag}</div>`:""}</div></details>`).join("")}
  <h3>Hulp voor je kind</h3>
  <div class="card" style="background:var(--c4)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Villa Pinedo</h3>
    <p>Voor kinderen en jongeren met gescheiden ouders. Je kind kan online praten met een buddy. Dat is een jongere die zelf ook gescheiden ouders heeft. Er is ook een deel voor ouders.</p>${cBlock("vp")}</div>
  <div class="card" style="background:var(--c6)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Een groep met andere kinderen: KIES</h3>
    <p>KIES is een groep voor kinderen van 4 tot 18 jaar met gescheiden ouders. Ze praten, spelen en tekenen samen. Op de basisschool zijn het 8 keer van 1 uur. Soms is de groep op school, soms bij het wijkteam of de GGD.</p>
    <p class="muted">Vraag de intern begeleider of het wijkteam of er een groep is bij jou in de buurt. Of zoek zelf op de website.</p>${cBlock("kies")}</div>
  <div class="card"><h3>De Kindertelefoon</h3><p>Je kind kan hier gratis en anoniem over alles praten. Ook over de scheiding.</p>${cBlock("kt")}</div>
  <div class="card" style="background:var(--c3)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Blijven sporten of muziek maken: Jeugdfonds Sport &amp; Cultuur Limburg</h3>
    <p>Een vaste club of les geeft je kind houvast. Is er na de scheiding minder geld? Het Jeugdfonds betaalt de contributie of het lesgeld. Het geld gaat direct naar de club.</p>
    <p class="muted">Vraag de juf of meester, de intern begeleider of het wijkteam om je te helpen met aanvragen.</p>${cBlock("jfsc")}</div>
  <div class="card" style="background:var(--c6)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Schoolspullen, fiets of schoolreisje: Stichting Leergeld</h3>
    <p>Na een scheiding is er vaak minder geld. Leergeld helpt kinderen uit gezinnen met weinig geld. Bijvoorbeeld met schoolspullen, een fiets, een laptop, zwemles of een schoolreisje.</p>
    <p class="muted">In veel Limburgse gemeenten is er een Leergeld. Vul op de website de cijfers van je postcode in. Dan zie je welke Leergeld bij jou hoort.</p>${cBlock("lg")}</div>
  <h3>Hulp voor jou</h3>
  <div class="card">
    <p><b>Wijkteam of Centrum voor Jeugd en Gezin</b> · gratis. Voor vragen over jou of je kind. Soms is er een scheidingscafé, waar je andere ouders ontmoet.</p>
    <p style="margin-top:12px"><b>Juridisch Loket</b> · gratis advies over gezag, omgang, alimentatie en hulp bij afspraken maken (mediation).</p>${cBlock("jl")}
    <p style="margin-top:12px"><b>Ouders &amp; Onderwijs</b> · gratis. Voor vragen over school en gescheiden ouders.</p>${cBlock("oo")}
    <p style="margin-top:12px"><b>Rijksoverheid</b> · wat er in een ouderschapsplan moet staan.</p>${cBlock("ops")}</div>
  <h3>Veilig zijn, voor jou en je kind</h3>
  <div class="card" style="background:var(--c5)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span>
    <p style="margin-top:8px"><b>Veilig Thuis</b> · Is er veel ruzie of geweld, of voel je je niet veilig? Of maak je je zorgen over je kind? Bel voor advies. Dat kan ook anoniem.</p>${cBlock("vt")}
    <p style="margin-top:12px"><b>Centrum Seksueel Geweld</b> · Is jou of je kind iets naars op seksueel gebied overkomen? Bel zo snel mogelijk, het liefst binnen 7 dagen. Is het langer geleden? Dan kun je ook bellen. Ze helpen ook kinderen en ouders.</p>${cBlock("csg")}
    <p style="margin-top:12px"><b>Beweging Limburg tegen Kindermishandeling</b> · In Limburg werken gemeenten, scholen, zorg en politie samen, zodat ieder kind veilig kan opgroeien. Twijfel je? Vraag advies bij Veilig Thuis, ook als je het niet zeker weet.</p>${cBlock("blk")}
    <button class="row" data-go="jb" style="margin-top:10px"><span><b>Als jeugdbescherming meekijkt</b><small>Wie doet wat, en waar je steun vindt</small></span><span>›</span></button></div>
  <button class="ghost" style="margin-top:4px" data-jump="dossier:tijd">Schrijf afspraken op in Mijn dossier</button>
  <p class="sheet-note">ⓘ Wegwijs in Limburg stelt geen diagnose en geeft geen juridisch of medisch advies. Bronnen: Nederlands Jeugdinstituut, Ouders &amp; Onderwijs, Rijksoverheid, Villa Pinedo, Jeugdfonds Sport &amp; Cultuur, Leergeld Nederland, Centrum Seksueel Geweld, Provincie Limburg. Websites bekeken op 8 december 2026.</p>`;
}
/* ---------- Vrije tijd en plezier ---------- */
function leukCard(inVrij){
  const L=S.strong.leuk||[];
  return `<div class="card" style="background:var(--c3)"><h3>Wat vindt je kind leuk?</h3><p class="muted">Vraag het samen met je kind. Tik aan wat past, of schrijf het zelf.</p>
    <div class="chips" style="margin-top:10px">${[...new Set([...LEUK_SUG,...L])].map(t=>`<button class="chip${L.includes(t)?" on":""}" data-leuk="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    <div style="display:flex;gap:8px;margin-top:10px"><input class="input" id="leuknew" placeholder="Zelf iets toevoegen"><button class="ghost" data-addleuk>Voeg toe</button></div>
    ${inVrij?`<p class="sheet-note" style="margin-top:10px">ⓘ Dit komt ook bij Sterk in je dossier, en in Mijn verhaal.</p>`:`<button class="chip" style="margin-top:10px" data-go="vrij">Ideeën voor vrije tijd en plezier</button>`}</div>`;
}
function vVrij(){
  const D=[
    ["Samen kiezen",[
      "Vraag je kind: wat doe je het allerliefst? Waar word je blij van?",
      "Kijk ook naar de sterke kanten van je kind. Is je kind sportief, muzikaal of creatief? Daar past vaak iets bij.",
      "Wil je kind liever alleen of samen met anderen? Binnen of buiten? Druk of rustig?",
      "Het hoeft geen club te zijn. Samen fietsen, tekenen, koken of voetballen op het veldje is ook goed."]],
    ["Eerst proberen",[
      "Bij veel clubs mag je kind eerst een paar keer meedoen. Dat heet een proefles. Vraag ernaar.",
      "Kijk daarna samen terug. Wat vond je leuk? Wil je nog een keer?",
      "Vindt je kind het niet leuk? Dan mag het stoppen. Probeer gerust iets anders.",
      "Eén ding dat je kind echt leuk vindt, is beter dan veel dingen tegelijk. Ook rust is belangrijk."]],
    ["Spannend of druk?",[
      "Nieuwe kinderen, een drukke zaal of veel geluid kunnen veel zijn. Dat is niet erg. Vaak is er iets aan te doen.",
      "Ga eerst samen kijken, zonder mee te doen.",
      "Vraag naar een kleine groep of een rustig tijdstip.",
      "Vertel de trainer of de leiding wat je kind helpt. Je hoeft niet alles te vertellen.",
      "Neem een vriendje of vriendinnetje mee.",
      "Spreek af dat je kind even weg mag als het te veel wordt."],
      "Mag mijn kind eerst een keer komen kijken? Wat kan mijn kind doen als het even te veel wordt?"],
    ["Muziek maken in je eigen dorp",[
      "Veel dorpen en wijken in Limburg hebben een harmonie, fanfare of schutterij. Vaak is er een jeugdorkest of krijgen kinderen les.",
      "Er zijn ook muziekscholen en cultuurcentra. Daar kun je les nemen in muziek, dans, zang, toneel of tekenen.",
      "Vraag wat het kost, en of je kind een instrument kan lenen."]]
  ];
  return `<div class="hello"><h2>Tijd voor plezier</h2><p>Iets doen wat je kind zelf leuk vindt. Sport, muziek, scouting, tekenen, dansen of iets met dieren. Hier hoeft je kind niets te halen. Het mag gewoon genieten.</p></div>
  <div class="card" style="background:var(--c1)"><h3>Waarom is dit fijn?</h3>
    <p>• Je kind kiest zelf. Dat voelt anders dan school.</p>
    <p>• Je kind kan laten zien waar het goed in is.</p>
    <p>• Je kind leert andere kinderen kennen, buiten de klas.</p>
    <p>• Het hoeft niet groot of duur te zijn. Samen een uur naar buiten telt ook.</p></div>
  ${leukCard(true)}
  <h3>Stap voor stap</h3>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  ${D.map(([t,items,vraag],i)=>`<details class="ex"${i===0?" open":""}><summary>${t}</summary><div class="in">${items.map(x=>`<p style="margin:0">• ${x}</p>`).join("")}${vraag?`<div class="say"><b>Dit kun je de trainer vragen</b>${vraag}</div>`:""}</div></details>`).join("")}
  <h3>Hulp bij meedoen</h3>
  <div class="card" style="background:var(--c4)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Te duur? Jeugdfonds Sport &amp; Cultuur Limburg</h3>
    <p>Is er weinig geld? Het Jeugdfonds betaalt de contributie of het lesgeld. Voor sport, dans, muziek, zwemmen en meer. Soms ook spullen, zoals sportkleding. Het geld gaat direct naar de club.</p>
    <p><b>Hoe vraag je het aan?</b> Vraag de juf of meester, de intern begeleider of het wijkteam om je te helpen. Of vul zelf het formulier in op kieseenclub.nl.</p>
    <p class="muted">Er zijn regels, bijvoorbeeld over je inkomen. Op de website lees je wat in jouw gemeente geldt. In veel gemeenten helpt ook Stichting Leergeld.</p>
    ${cBlock("jfsc")}${cBlock("kec")}</div>
  <div class="card" style="background:var(--c2)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Sporten met een beperking: Uniek Sporten</h3>
    <p>Heeft je kind een beperking of een langdurige ziekte? Op Uniek Sporten zoek je een sport die past, dicht bij huis. Je kunt ook om advies vragen. Soms kun je een sporthulpmiddel lenen, om eerst uit te proberen.</p>${cBlock("us")}</div>
  <div class="card" style="background:var(--c6)"><span class="badge b-check">✓ Website gecontroleerd</span><span class="chkdate">Website bekeken: 8 december 2026</span><h3 style="margin-top:8px">Scouting</h3>
    <p>Bij scouting ben je veel buiten, in een vaste groep. Er zijn ook groepen voor kinderen met een beperking. Zoek een groep bij jou in de buurt.</p>${cBlock("scout")}</div>
  <div class="card"><span class="badge b-warn">Nog niet nagekeken</span><h3 style="margin-top:8px">Hulp bij kiezen: de buurtsportcoach</h3>
    <p>Veel gemeenten hebben een buurtsportcoach. Die helpt kinderen een sport of club te vinden die past. Vraag ernaar bij je gemeente, het wijkteam of de gymleraar op school.</p></div>
  <button class="row" data-go="geld"><span><b>Wie betaalt wat?</b><small>Ook andere hulp als er weinig geld is</small></span><span>›</span></button>
  <p class="sheet-note">ⓘ Wegwijs in Limburg stelt geen diagnose en geeft geen medisch advies. Bronnen: Jeugdfonds Sport &amp; Cultuur Limburg, Uniek Sporten (Fonds Gehandicaptensport), Scouting Nederland. Websites bekeken op 8 december 2026.</p>`;
}
/* ---------- Huiswerk en leren thuis ---------- */
const HW_DAYS=["Maandag","Dinsdag","Woensdag","Donderdag","Vrijdag","Zaterdag","Zondag"];
const HW_WAT=["Lezen","Voorlezen","Tafels","Rekenen","Spelling","Woordjes leren","Topografie","Werkblad van school"];
const HW_MIN=[5,10,15,20];
const HW_SAMEN=["Samen spelen","Buiten wandelen","Samen koken","Voorlezen","Knutselen","Samen sporten","Even kletsen","Een spelletje"];
const HW_SMIN=[10,15,30,60];
const HW_PRIJS=["Samen een spelletje","Buiten spelen","Samen voorlezen","Iets lekkers","Een sticker","Samen knuffelen op de bank"];
const HW_AGE=[["4-8","4 tot 8 jaar","5 tot 10 minuten",10],["8-12","8 tot 12 jaar","10 tot 15 minuten, hooguit 20",15],["12+","12 jaar of ouder","15 tot 20 minuten",20]];
const HW_SRC=`<p class="sheet-note">ⓘ Handvatten gebaseerd op onder meer het Nederlands Jeugdinstituut (<a href="https://www.nji.nl/kennis/ontwikkeling/kind-6-12-jaar-zelfsturing-steeds-zelfstandiger" target="_blank" rel="noopener">nji.nl: kind van 6 tot 12 jaar</a>). Dit is geen advies over een diagnose. De leerkracht weet wat school van je kind verwacht.</p>
  <span class="badge b-warn">Nog laten nakijken door een deskundige</span>`;
function hwWeek(off){const d=new Date();const wd=(d.getDay()+6)%7;d.setDate(d.getDate()-wd+7*(off||0));return d.toISOString().slice(0,10)}

/* ---------- agenda: een .ics-bestand op je eigen telefoon, geen server ---------- */
const HW_WHEN_TIME={"Na school":"15:30","Voor het eten":"17:00","Na het eten":"19:00","Voor het slapen":"19:30"};
function icsEsc(t){return String(t||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n")}
function icsFold(l){let o="";while(l.length>70){o+=l.slice(0,70)+"\r\n ";l=l.slice(70)}return o+l}
function makeIcs(evs){
  const p=n=>String(n).padStart(2,"0"),stamp=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Wegwijs in Limburg//NL","CALSCALE:GREGORIAN"];
  evs.forEach((e,i)=>{const d=e.date.replace(/-/g,"");L.push("BEGIN:VEVENT","UID:"+(e.uid||d+"-"+i+"-"+Math.random().toString(36).slice(2,8))+"@wegwijs","DTSTAMP:"+stamp);
    if(e.time){const [h,m]=e.time.split(":").map(Number);const st=new Date(e.date+"T"+p(h)+":"+p(m)+":00");const en=new Date(st.getTime()+(e.min||30)*60000);
      const f=x=>x.getFullYear()+p(x.getMonth()+1)+p(x.getDate())+"T"+p(x.getHours())+p(x.getMinutes())+"00";L.push("DTSTART:"+f(st),"DTEND:"+f(en))}
    else{const n=new Date(e.date+"T12:00");n.setDate(n.getDate()+1);L.push("DTSTART;VALUE=DATE:"+d,"DTEND;VALUE=DATE:"+n.getFullYear()+p(n.getMonth()+1)+p(n.getDate()))}
    if(e.rrule)L.push("RRULE:"+e.rrule);L.push(icsFold("SUMMARY:"+icsEsc(e.title)));if(e.desc)L.push(icsFold("DESCRIPTION:"+icsEsc(e.desc)));L.push("END:VEVENT")});
  L.push("END:VCALENDAR");return L.join("\r\n")}
function giveIcs(evs,name){if(!evs.length){toast("Kies eerst iets");return}
  const blob=new Blob([makeIcs(evs)],{type:"text/calendar"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name+".ics";document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast("Open het bestand. Dan zet je telefoon het in je agenda.")}
function hwSlot(b){return b.d+"|"+String(b.wat).trim().toLowerCase()}
function hwSig(b){return hwSlot(b)+"|"+b.k+"|"+(b.tijd||HW_WHEN_TIME[b.when]||"16:00")+"|"+b.min}
function hwCalState(b){const c=(S.hw.cal||{})[hwSlot(b)];return !c?"":c===hwSig(b)?"in":"anders"}
function hwCalGone(wk){const c=S.hw.cal||{},B=hwBlocks(wk);if(!B.length)return [];const have=new Set(B.map(hwSlot));return Object.keys(c).filter(k=>!have.has(k)).map(k=>{const [d,w]=k.split("|");return HW_DAYS[+d]+": "+w})}
function hwEvents(wk){const B=hwBlocks(wk),nm=S.nick||"";const out=[];
  B.slice().sort((a,b)=>a.d-b.d||hwSort(a,b)).forEach(b=>{const dt=hwDate(wk,b.d);const date=dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0");
    out.push({key:"b"+b.id,blk:b,st:hwCalState(b),rrule:"FREQ=WEEKLY",uid:"wws-"+CUR+"-"+b.d+"-"+String(b.wat).trim().toLowerCase().replace(/[^a-z0-9]+/g,"-"),date,time:b.tijd||HW_WHEN_TIME[b.when]||"16:00",min:b.min,title:(b.k==="samen"?"Samen tijd: ":"Leren: ")+b.wat+(nm?" ("+nm+")":""),desc:"Uit Wegwijs in Limburg, Leren thuis. "+(b.min===60?"1 uur":b.min+" minuten")+"."})});
  const end=hwDate(wk,6).toISOString().slice(0,10);
  (S.hw.dl||[]).filter(x=>x.date>=wk&&x.date<=end).forEach(x=>out.push({key:"d"+x.id,st:(S.hw.caldl||{})[x.id]?"in":"",date:x.date,title:"Af: "+x.wat+(nm?" ("+nm+")":""),desc:"Uit Wegwijs in Limburg, Leren thuis."}));
  return out}
function hwCalCard(wk){const E=hwEvents(wk);if(!S.hwcalsel)S.hwcalsel={};
  return `<div class="card hwcal"><h3>Zet in de agenda van je telefoon</h3><p class="muted">Je doet dit één keer. Vaste blokjes komen dan elke week terug in je agenda. Verandert er iets in de planning? Dan zie je dat hier, en zet je alleen dat opnieuw in je agenda.</p>
  <div class="list" style="margin-top:8px">${E.map(e=>`<label class="row" style="cursor:pointer"><span><b>${esc(e.title)}</b><small>${e.rrule?"Elke "+HW_DAYS[e.blk.d].toLowerCase()+" vanaf "+fmt(e.date):fmt(e.date)}${e.time?" · "+e.time+" uur":""}${e.st==="in"?" · staat al in je agenda":e.st==="anders"?" · gewijzigd":""}</small></span><input type="checkbox" data-hwcalk="${e.key}" ${(S.hwcalsel[e.key]??(e.st==="in"?0:1))?"checked":""} style="width:24px;height:24px"></label>`).join("")}</div>
  ${hwCalGone(wk).length?`<div class="note" style="background:var(--c3)"><b>Staat nog in je agenda, maar niet meer in de planning:</b> ${hwCalGone(wk).map(esc).join(", ")}. Haal dit zelf weg in je agenda. Daarna tik je hier: <button class="chip" data-hwcalforget>Weggehaald</button></div>`:""}<p class="sheet-note" style="margin:0">ⓘ Is iets gewijzigd? Haal de oude afspraak eerst weg in je agenda. Anders staat hij er twee keer in.</p><button class="primary" data-hwcalgo>Zet in mijn agenda</button><p class="sheet-note" style="margin:0">ⓘ Je telefoon maakt de afspraken. Er gaat niets naar ons of naar school.</p></div>`}
function hwPrintHtml(wk){
  const hw=S.hw,B=hwBlocks(wk),nm=S.nick||"";const ld=x=>x.toLocaleDateString("nl-NL",{day:"numeric",month:"long"});
  const end=hwDate(wk,6);const dls=(hw.dl||[]).filter(x=>x.date>=wk&&x.date<=end.toISOString().slice(0,10));
  return `<div class="pl"><div class="pl-head"><div><div class="pl-brand">Wegwijs in Limburg · Leren thuis</div><h1>${nm?"De week van "+esc(nm):"Onze week"}</h1><p>${ld(hwDate(wk,0))} tot en met ${ld(end)}</p></div>
  <div class="pl-legend"><span><i class="pl-key leren"></i>Leren</span><span><i class="pl-key samen"></i>Samen tijd</span></div></div>
  <div class="pl-grid">${HW_DAYS.map((d,i)=>{const l=B.filter(b=>b.d===i).sort(hwSort);return `<div class="pl-day${l.length?"":" leeg"}"><h2>${d}<small>${hwDate(wk,i).getDate()}</small></h2>${l.length?l.map(b=>`<div class="pl-b ${b.k==="samen"?"samen":"leren"}"><span class="pl-box"></span><span><b>${esc(b.wat)}</b><small>${[hwWhenTxt(b),b.min===60?"1 uur":b.min+" minuten"].filter(Boolean).map(esc).join(" · ")}</small></span></div>`).join(""):`<p class="pl-vrij">Vrij</p>`}</div>`}).join("")}
  <div class="pl-day pl-prijs"><h2>Als het klaar is</h2><p class="pl-prijstxt">${hw.prijs?esc(hw.prijs):"Iets fijns samen"}</p><p class="pl-tip">Zet een kruisje in het vakje als het gedaan is.</p></div></div>
  ${dls.length?`<div class="pl-dl"><b>Deze week af:</b> ${dls.map(x=>esc(x.wat)+" ("+ld(new Date(x.date+"T12:00"))+")").join(", ")}</div>`:""}
  <p class="pl-foot">Kort en vaak is genoeg. Lukt het een dag niet? Dan morgen weer.</p></div>`}
function hwWkLabel(wk){const a=new Date(wk+"T12:00"),e=new Date(wk+"T12:00");e.setDate(e.getDate()+6);const o={day:"numeric",month:"short"};return a.toLocaleDateString("nl-NL",o)+" tot "+e.toLocaleDateString("nl-NL",o)}
function hwDate(wk,i){const d=new Date(wk+"T12:00");d.setDate(d.getDate()+i);return d}
const HW_WHEN=["Na school","Voor het eten","Na het eten","Voor het slapen"];
const HW_WHEN_T={"Na school":"15:30","Voor het eten":"17:30","Na het eten":"19:00","Voor het slapen":"20:00"};
function hwSort(a,b){const r=x=>x.tijd||HW_WHEN_T[x.when]||"99";return r(a).localeCompare(r(b))}
function hwBlocks(wk){return S.hw.w[wk]||[]}
function hwWhenTxt(b){return b.tijd?b.tijd+" uur":(b.when||"")}
function hwAgeMin(){const a=HW_AGE.find(x=>x[0]===S.age);return a?a[3]:10}
function hwVragen(){return ["Welk huiswerk krijgt mijn kind, en wanneer moet het af?",...["Hoe lang mag het huiswerk ongeveer duren?","Wat moet echt, en wat mag blijven liggen als het niet lukt?","Mag mijn kind minder doen, of in kleinere stukjes?","Hoe kan ik thuis het beste helpen?","Wat doe ik als mijn kind vastloopt of niet wil?"]].map((q,i)=>`<label class="check"><input type="checkbox" id="hwq${i}"><span>${q}</span></label>`).join("")}
function hwList(t,arr){return `<ul class="hwl">${arr.map(([b,x])=>`<li><b>${b}</b>${x?` ${x}`:""}</li>`).join("")}</ul>`}
function vHuiswerk(){
  const t=S.hwtab||"tips";
  const seg=`<div class="seg">${[["tips","Handvatten"],["schema","Planning"],["lastig","Lastig?"]].map(([k,l])=>`<button class="${t===k?"on":""}" data-hwtab="${k}">${l}</button>`).join("")}</div>`;
  if(t==="schema") return seg+hwSchema();
  if(t==="lastig") return seg+hwLastig();
  return seg+hwRoute();
}
const HW_STEPS=[
 ["thuis","Eerst even kijken naar thuis","Leren gaat het best als er thuis een beetje rust is. Veel gezinnen hebben het druk: werk, boodschappen, sport, snel snel. Dat is heel normaal.","Altijd als eerste stap.",()=>`<div class="hwsub"><b>Vraag jezelf eens af</b>${hwList("",[
    ["Hoe vol is onze week?","Zijn er dagen waarop we alleen maar rennen?"],
    ["Is er elke dag een rustig moment?","Even samen aan tafel, of tien minuten zonder haast."],
    ["Krijgt mijn kind genoeg rust en spelen?","Na school is je kind vaak moe. Vrij spelen en buiten zijn helpen om op te laden."],
    ["Slaapt mijn kind genoeg?","Een moe kind leert moeilijk."],
    ["En hoe gaat het met mij?","Als jij moe of gestrest bent, voelt je kind dat. Dat mag gewoon gezegd worden."]])}</div>
  <div class="hwsub" style="background:var(--c4)"><b>Kleine ideeën om ruimte te maken</b>${hwList("",[
    ["Kies één rustige dag.","Een dag zonder clubjes of afspraken. Gewoon thuis zijn."],
    ["Laat iets weg.","Moet alles echt deze week? Eén ding minder geeft al lucht."],
    ["Eerst opladen, dan leren.","Na school eerst eten, drinken en spelen."],
    ["Telefoon en tv even uit.","Ook voor jezelf. Tien minuten echte aandacht is veel waard."]])}
    <p class="muted" style="margin-top:8px">Je hoeft niet alles te veranderen. Eén klein ding is al een goed begin.</p></div>`],
 ["juf","Bespreek het met de leerkracht","Deze app weet niet welk huiswerk je kind krijgt. Dat weet de leerkracht. Je kind staat voorop: kijk samen wat past, en hoeveel.","Als je weet hoe het thuis gaat. Vertel dat ook aan de leerkracht.",()=>`<div class="hwsub"><b>Dit kun je de leerkracht vragen</b>${hwVragen()}</div>
    <label for="hwafspr" style="display:block;font-weight:700;margin-top:12px">Wat hebben jullie afgesproken over het huiswerk?</label>
    <textarea class="input" id="hwafspr" style="min-height:70px;margin-top:6px" placeholder="Bijvoorbeeld: elke week 3 keer 10 minuten lezen. Rekenen alleen op school.">${esc(S.hw.afspraak||"")}</textarea>
    <p class="muted" style="margin-top:4px">Dit zie je terug bij Planning.</p>
    <button class="chip" style="margin-top:8px" data-go="gesprek">Gesprek voorbereiden</button>`],
 ["plan","Maak samen een planning","Korte blokjes leren, en ook tijd samen. Liever elke dag een kwartiertje dan één keer anderhalf uur.","Als je weet welk huiswerk er is.",()=>`<div class="hwsub" style="background:var(--c2)"><b>Hoe lang is één blokje?</b><p class="muted" style="margin:2px 0 0">Een vuistregel. Kijk vooral naar je eigen kind.</p>
    <div class="list" style="margin-top:8px">${HW_AGE.map(([k,a,m])=>`<div class="row${S.age===k?" hwon":""}"><span><small>${a}${S.age===k?" · leeftijd van "+esc(kid()):""}</small><b>${m}</b></span></div>`).join("")}</div>
    <p style="margin-top:8px">Daarna even pauze: drinken, bewegen of naar buiten. Daarna mag er nog één blokje bij. Meer is meestal niet nodig.</p></div>
    <button class="primary" style="margin-top:10px" data-hwtab="schema">Naar de planning van ${esc(kid())}</button>`],
 ["doen","Doe het samen, met liefde","Een vaste plek, een vaste tijd, kort en fijn. Je bent de ouder, niet de juf.","Elke keer als jullie gaan leren.",()=>`<div class="hwsub"><b>Zo maak je het makkelijker</b>${hwList("",[
    ["Een vaste plek.","Een rustige tafel, de tv uit en de telefoon weg."],
    ["Zeg het van tevoren.","Bijvoorbeeld: “Na dit spelletje gaan we tien minuten lezen.”"],
    ["Maak de taak klein.","Eén bladzijde, of vijf sommen. Eén opdracht tegelijk."],
    ["Zet een wekker of zandloper.","Gaat de wekker? Dan stop je echt."],
    ["Begin met iets wat lukt.","Een goed begin geeft zin om door te gaan."],
    ["Sluit samen af.","Vraag: “Wat ging goed?” Doe daarna iets leuks samen."]])}</div>
  <div class="hwsub" style="background:var(--c5)"><b>Met liefde</b>${hwList("",[
    ["Je kind staat op 1.","Is je kind moe, verdrietig of overprikkeld? Dan eerst rust. Leren komt daarna."],
    ["Geef een compliment voor de moeite.","Bijvoorbeeld: “Wat heb jij goed doorgezet.”"],
    ["Fouten maken mag.","Daar leer je van. Verbeter niet alles."],
    ["Lukt het vandaag niet? Stop op tijd.","Een fijne band met je kind is belangrijker dan een af werkblad."]])}</div>
  <button class="chip" style="margin-top:8px" data-hwtab="lastig">Wil je kind niet? Lees hoe je strijd voorkomt</button>`],
 ["terug","Kijk samen terug","Na twee of drie weken: hoe gaat het? Gaat het beter, of is het nog steeds zwaar?","Na twee of drie weken.",()=>`<div class="hwsub"><b>Vraag je af</b>${hwList("",[
    ["Wat gaat goed?","Vertel het ook aan je kind."],
    ["Is het te veel, of te moeilijk?","Pas de planning aan: kortere blokjes, of minder dagen."],
    ["Wat zegt de leerkracht?","Vertel hoe het thuis gaat. Vraag hoe het op school gaat."]])}</div>
    <button class="chip" style="margin-top:8px" data-go="dag">Schrijf op hoe het ging in de dagcheck</button>`],
 ["hulp","Kom je niet verder? Zoek hulp","Soms lukt het niet, ook al doe je je best. Dat zegt niets over jou als ouder. Hulp vragen is sterk.","Als het na een paar weken nog steeds niet gaat.",()=>{const g=ggd();return `<div class="hwsub" style="background:var(--c3)"><b>Wanneer is het tijd voor hulp?</b>${hwList("",[
    ["Bijna elke keer strijd of tranen,","ook met korte blokjes en een vaste planning."],
    ["Je kind is vaak moe, heeft buikpijn of wil niet naar school.",""],
    ["Het huiswerk duurt veel langer dan de leerkracht bedoelt.",""],
    ["Jij loopt zelf vast, of het is thuis te zwaar.",""]])}</div>
  <div class="hwsub"><b>Waar kun je terecht?</b>${hwList("",[
    ["De leerkracht.","Altijd de eerste stap op school. Als het echt nodig is, schakelt de leerkracht de intern begeleider in."],
    ["De jeugdarts of jeugdverpleegkundige.",`Van ${g?g[0]:"de GGD"}. Gratis. Kijkt naar de hele ontwikkeling, ook naar slapen en moe zijn.`],
    ["Het wijkteam van je gemeente.","Voor hulp thuis, bijvoorbeeld als het gezin het zwaar heeft. Gratis."],
    ["Het ouder- en jeugdsteunpunt.","Luistert en denkt mee. Hoort niet bij de school."]])}</div>
  <div class="chips" style="margin-top:8px"><button class="chip" data-go="zorg">Waar vind je hulp?</button><button class="chip" data-go="regio">Jouw steunpunt</button><button class="chip" data-cat="leren">Route bij Leren &amp; school</button></div>`}]
];
function hwRoute(){
  const st=S.hw.steps||[], here=HW_STEPS.findIndex(x=>!st.includes(x[0]));
  return `<div class="hello"><span class="tiplbl">Handvatten</span><h2>Leren thuis: kort en met plezier</h2><p>Huiswerk is nieuw voor veel kinderen en ouders. Hieronder staan handvatten: ideeën om uit te proberen. Het zijn geen regels. Kies wat bij jullie past.</p></div>
  <div class="note">Route bij <b>Leren thuis</b>. Dit is een leerweg: je gaat stap voor stap. Begin bij de eerste stap. Schrijf na elke stap op wat er is gezegd en afgesproken.</div>
  <div class="list">${HW_STEPS.map(([k,t,d,w,body],i)=>{const done=st.includes(k),later=here>=0&&i>here,open=i===here||S.hwopen===k;const nt=(S.hw.notes||{})[k]||"";
    return `<div class="rc${done?" done":""}${i===here?" here":""}${later?" later":""}"><div class="n">${done?"✓":i+1}</div><div>${i===here?'<div class="tag">Begin hier</div>':done?'<div class="tag" style="color:var(--check)">Gedaan</div>':later?'<div class="tag" style="color:var(--soft)">Komt later</div>':""}<h4>${t}</h4><p>${d}</p><p class="when">Wanneer: ${w}</p>
    ${open?`<div style="margin-top:10px">${body()}</div>
      <label for="hwn_${k}" style="display:block;font-weight:700;margin-top:12px">Wat is er gezegd en afgesproken?</label><textarea class="input" id="hwn_${k}" data-hwnote="${k}" style="min-height:60px;margin-top:6px" placeholder="Schrijf het kort op.">${esc(nt)}</textarea>
      ${i!==here&&!later?`<button class="chip" style="margin-top:8px" data-hwopen="">Klap dicht</button>`:""}`
     :`${nt?`<p class="hwnt">✎ ${esc(nt)}</p>`:""}<button class="chip" style="margin-top:8px" data-hwopen="${k}">Lees meer</button>`}
    ${i===here?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="ghost" data-hwstep="${k}">Deze stap heb ik gedaan</button>${i>0?`<button class="chip" data-hwunstep="${HW_STEPS[i-1][0]}">↩ Stap terug</button>`:""}</div>`:""}
    ${done?`<button class="chip" style="margin-top:8px" data-hwunstep="${k}">↩ Toch nog niet gedaan</button>`:""}</div></div>`}).join("")}</div>
  <div class="card" style="background:var(--c4)"><h3>Weinig tijd?</h3>${hwList("",[
    ["Tien minuten is genoeg.","Tien minuten met aandacht is meer waard dan een uur ernaast."],
    ["Doe het onderweg.","Tafels opzeggen in de auto, op de fiets of tijdens het afwassen."],
    ["Lezen voor het slapen telt ook.","Lees om de beurt een bladzijde."],
    ["Vraag hulp.","Misschien kan opa, oma, een oudere broer of zus een keer meehelpen."],
    ["Niet gelukt? Geen schuldgevoel.","Morgen weer."]])}</div>
  ${HW_SRC}`;
}
function hwSchema(){
  const hw=S.hw, off=S.hwoff||0, wk=hwWeek(off), done=hw.done[wk]||{}, f=S.hwf, B=hwBlocks(wk);
  const n=B.length, nd=B.filter(b=>done[b.id]).length, todayI=off===0?(new Date().getDay()+6)%7:-1;
  const leer=B.filter(b=>b.k!=="samen"), tot=leer.reduce((s,b)=>s+b.min,0), ns=n-leer.length;
  const busy=HW_DAYS.map((_,i)=>[i,leer.filter(b=>b.d===i)]).filter(([i,l])=>l.length>2||l.reduce((s,b)=>s+b.min,0)>Math.max(30,hwAgeMin()*2));
  const prev=hwBlocks(hwWeek(off-1));
  const nav=`<div class="hwnav"><button class="chip" data-hwoff="${off-1}" aria-label="Vorige week">‹</button><span><b>${off===0?"Deze week":off===1?"Volgende week":off===-1?"Vorige week":"Week"}</b><small>${hwWkLabel(wk)}</small></span><button class="chip" data-hwoff="${off+1}" aria-label="Volgende week">›</button></div>`;
  if(S.hwkid) return `${nav}<div class="hwkid"><h2>De week van ${esc(kid())}</h2>${HW_DAYS.map((d,i)=>{const l=B.filter(b=>b.d===i).sort(hwSort);return `<div class="hwkday${i===todayI?" today":""}"><h3>${d}${i===todayI?" · vandaag":""}</h3>${l.length?l.map(b=>`<div class="hwkb${b.k==="samen"?" samen":""}${done[b.id]?" done":""}"><span><b>${esc(b.wat)}</b><small>${esc(hwWhenTxt(b))}${hwWhenTxt(b)?" · ":""}${b.min===60?"1 uur":b.min+" minuten"}</small></span>${done[b.id]?"<span class=\"em\">✓</span>":""}</div>`).join(""):`<p class="muted">Vrij</p>`}</div>`}).join("")}${hw.prijs?`<p class="hwkprijs">Als het klaar is: <b>${esc(hw.prijs)}</b></p>`:""}</div>
    <button class="ghost" data-hwkid>‹ Terug naar de planning</button>${n?printBtn("hw"):""}`;
  return `${nav}
  <div class="hello"><h2>Planning van ${esc(kid())}</h2><p>Leren en fijne tijd samen. Elke week kan anders zijn. Kort en vast: een paar blokjes leren per week is genoeg.</p></div>
  ${hw.afspraak?`<div class="note" style="background:var(--c4)"><b>Afgesproken met de leerkracht:</b> ${esc(hw.afspraak)}</div>`:`<button class="row" data-hwtab="tips"><span><b>Weet je nog niet welk huiswerk er is?</b><small>Vraag het eerst aan de leerkracht. Vul het daarna hier zelf in.</small></span><span>›</span></button>`}
  ${n?`<div class="note"><b>${off===0?"Deze week":"Deze week in de planning"}: ${nd} van ${n} gedaan.</b> ${nd===n?"Goed gedaan, samen!":"Ook één blokje is al goed."} ${tot?`Leren: ${tot} minuten.`:""} ${ns?`Samen tijd: ${ns} keer.`:""}</div>`:""}
  ${busy.length?`<div class="note" style="background:var(--c3)">Op ${busy.map(([i])=>HW_DAYS[i].toLowerCase()).join(" en ")} staat veel leren. Liever niet meer dan twee korte blokjes op één dag, met een pauze ertussen.</div>`:""}
  
  <div class="card hwweek">${HW_DAYS.map((d,i)=>{const l=B.filter(b=>b.d===i).sort(hwSort);return `<div class="hwday${i===todayI?" today":""}"><b>${d} <small>${hwDate(wk,i).getDate()}</small></b>${l.length?l.map(b=>`<div class="hwb${done[b.id]?" done":""}${b.k==="samen"?" samen":""}"><button class="hwtick" data-hwdone="${b.id}" aria-pressed="${!!done[b.id]}" aria-label="${esc(b.wat)} ${done[b.id]?"gedaan":"nog niet gedaan"}">${done[b.id]?"✓":""}</button><span><b>${esc(b.wat)}</b><small>${b.k==="samen"?"Samen tijd · ":""}${esc(hwWhenTxt(b))}${hwWhenTxt(b)?" · ":""}${b.min===60?"1 uur":b.min+" min"}</small>${hwCalState(b)==="anders"?`<small class="hwchg">Gewijzigd. Zet opnieuw in je agenda.</small>`:""}</span><button class="hwdel" data-hwdel="${b.id}" aria-label="Haal ${esc(b.wat)} weg">×</button></div>`).join(""):`<span class="muted">Vrij</span>`}</div>`}).join("")}</div>
  ${!n&&prev.length?`<button class="ghost" data-hwcopy>Neem de planning van de week ervoor over</button>`:""}
  ${!n&&!prev.length?`<button class="ghost" data-hwex>Vul een voorbeeld in</button>`:""}
  ${n?`<div class="twobtn"><button class="ghost" data-hwnew aria-expanded="${!!S.hwnewo}">${S.hwnewo?"Sluit":"+ Iets toevoegen"}</button><button class="ghost" data-hwkid>Laat zien aan ${esc(kid())}</button></div><button class="ghost" data-hwcal aria-expanded="${!!S.hwcal}">${S.hwcal?"Sluit agenda":"Zet in je agenda"}</button>${S.hwcal?hwCalCard(wk):""}`:`<button class="primary" data-hwnew aria-expanded="${!!S.hwnewo}">${S.hwnewo?"Sluit":"+ Zet iets in de planning"}</button>`}
  ${S.hwnewo?`<div class="card hwform">
    <div class="seg" role="tablist"><button class="${f.k!=="samen"?"on":""}" data-hwk="leren">Leren</button><button class="${f.k==="samen"?"on":""}" data-hwk="samen">Samen tijd</button></div>
    <p class="hwk-uitleg">${f.k==="samen"?"Even rustig samen zijn. Het hoeft nergens over te gaan.":"Een kort blokje van school. Liever kort en vaak."}</p>
    <p class="hwq">1. Op welke dag?</p>
    <div class="chips">${HW_DAYS.map((d,i)=>`<button class="chip${f.days.includes(i)?" on":""}" data-hwday="${i}" aria-pressed="${f.days.includes(i)}">${d.slice(0,2)}</button>`).join("")}</div>
    <p class="hwq">2. ${f.k==="samen"?"Wat gaan jullie doen?":"Wat?"}</p>
    <div class="chips">${(f.k==="samen"?HW_SAMEN:HW_WAT).map(w=>`<button class="chip${f.wat===w?" on":""}" data-hwwat="${esc(w)}">${w}</button>`).join("")}</div>
    <input class="input" id="hwwat" value="${esc(f.wat)}" placeholder="Of schrijf het zelf">
    <p class="hwq">3. Hoe lang?</p>
    <div class="chips">${(f.k==="samen"?HW_SMIN:HW_MIN).map(m=>`<button class="chip${f.min===m?" on":""}" data-hwmin="${m}">${m===60?"1 uur":m+" min"}</button>`).join("")}</div>
    <details${f.when||f.tijd?" open":""}><summary class="muted">Wanneer op de dag? (mag je overslaan)</summary>
      <div class="chips" style="margin-top:8px">${HW_WHEN.map(w=>`<button class="chip${f.when===w&&!f.tijd?" on":""}" data-hwwhen="${w}">${w}</button>`).join("")}</div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px"><label class="muted" for="hwtijd">Of om</label><input type="time" class="input" id="hwtijd" value="${esc(f.tijd||"")}" style="width:auto"></div></details>
    <button class="primary" data-hwadd>Zet in de planning</button></div>`:""}
  <h3 style="margin-top:6px">Meer</h3>
  <details class="card hwmore"${hw.dl.length?" open":""}><summary><b>Moet iets af op een datum?</b><small>Een spreekbeurt, toets of boekverslag</small></summary>
    ${hw.dl.length?`<div class="list" style="margin-top:10px">${[...hw.dl].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>{const dd=Math.round((new Date(x.date+"T12:00")-new Date(today()+"T12:00"))/864e5);return `<div class="row"><span><small>${fmt(x.date)} · ${dd<0?"voorbij":dd===0?"vandaag":dd===1?"morgen":"nog "+dd+" dagen"}</small><b>${esc(x.wat)}</b></span><button class="chip" data-agenda="${x.date}|Af: ${esc(x.wat)}">Agenda</button><button class="hwdel" data-hwdldel="${x.id}" aria-label="Haal ${esc(x.wat)} weg">×</button></div>`}).join("")}</div>
    <p class="note" style="margin-top:10px">Tip: verdeel het over een paar dagen in kleine blokjes. Zet die blokjes hierboven in de planning.</p>`:""}
    <input class="input" id="hwdlwat" style="margin-top:10px" placeholder="Wat moet af?">
    <div style="display:flex;gap:8px;margin-top:8px"><input type="date" class="input" id="hwdldate" aria-label="Datum"><button class="ghost" data-hwdladd>Bewaar</button></div></details>
  <details class="card hwmore"${hw.prijs?" open":""}><summary><b>Iets fijns na het blokje</b><small>Waar kijken jullie naar uit?</small></summary>
    <div class="chips" style="margin-top:10px">${HW_PRIJS.map(p=>`<button class="chip${hw.prijs===p?" on":""}" data-hwprijs="${esc(p)}">${p}</button>`).join("")}</div>
    <input class="input" id="hwprijs" style="margin-top:8px" value="${esc(HW_PRIJS.includes(hw.prijs)?"":hw.prijs)}" placeholder="Of schrijf het zelf"></details>
  ${n?printBtn("hw"):""}
  <p class="sheet-note">ⓘ De planning blijft alleen op je telefoon. Is er een code ingesteld? Dan is hij ook beveiligd.</p>`;
}
function hwLastig(){
  return `<div class="hello"><span class="tiplbl">Handvatten</span><h2>Wil je kind niet?</h2><p>Dat komt veel voor. Met deze handvatten voorkom je strijd, of houd je het rustig.</p></div>
  <div class="card" style="background:var(--c4)"><h3>Strijd voorkomen</h3>${hwList("",[
    ["Geef een keuze.","“Wil je eerst lezen of eerst rekenen?” of “Aan tafel of op de bank?” Je kind beslist mee, het werk gebeurt toch."],
    ["Spreek het vooraf af.","Zet het in de planning en laat die aan je kind zien. Dan weet je kind wanneer het is, en hoef je niet elke dag te onderhandelen."],
    ["Houd het kort.","Zet de wekker. Als hij gaat, ben je klaar. Ook als het niet af is."],
    ["Begin samen.","Doe de eerste som samen. Daarna gaat je kind vaak zelf verder."],
    ["Iets leuks erna.","Spreek af wat jullie doen als het blokje klaar is."]])}</div>
  <div class="card" style="background:var(--c2)"><h3>Als het toch ruzie wordt</h3>${hwList("",[
    ["Blijf rustig.","Praat zacht en langzaam. Jouw rust helpt je kind."],
    ["Zeg wat je ziet.","“Ik zie dat je het moeilijk vindt.” Je kind voelt zich dan gehoord."],
    ["Neem even pauze.","Iets drinken, een rondje lopen. Daarna nog vijf minuten."],
    ["Dreig niet.","Gebruik huiswerk niet als straf. Dan wordt leren iets naars."],
    ["Huilen of schreeuwen? Stop.","Het is het niet waard. Probeer het morgen op een ander moment."]])}</div>
  ${tekenKaart()}
  <div class="card" style="background:var(--c5)"><h3>Na afloop</h3><p>Zeg iets liefs, ook na een lastig moment. Bijvoorbeeld: “Dat was moeilijk. Fijn dat je het probeerde.” Een knuffel helpt ook.</p></div>
  <div class="next"><div class="lbl">Gaat het vaak mis?</div><h3>Praat erover met de leerkracht</h3><p>Is er bijna elke keer strijd? Huilt je kind, of heeft het buikpijn? Of duurt het veel langer dan de bedoeling? Dat is belangrijk om te weten voor school. Misschien is het te veel of te moeilijk. Samen zoek je een oplossing.</p></div>
  <div class="card"><h3>Dit kun je de leerkracht vragen</h3>${hwVragen()}
    <button class="ghost" style="margin-top:8px" data-go="gesprek">Gesprek voorbereiden</button></div>
  <button class="row" data-go="dag"><span><b>Schrijf op hoe het ging</b><small>In de dagcheck zie je na een paar weken wat steeds terugkomt</small></span><span>›</span></button>
  ${HW_SRC}`;
}

function dysBlock(){
  const li=(arr)=>arr.map((x,i)=>`<div class="ti" style="border-left-color:var(--brand)"><div class="meta"><b>${i+1}</b></div><p>${x}</p></div>`).join("");
  return `<div class="card" id="dys-wanneer"><span class="badge b-warn">Nog niet nagekeken door een deskundige</span><h3 style="margin-top:8px">Wanneer kun je onderzoek aanvragen?</h3>
    <p>De gemeente betaalt onderzoek naar ernstige dyslexie als je kind aan deze voorwaarden voldoet. School kijkt dit samen met jou na.</p>
    <div class="tl" style="margin-top:10px">${li([
      "Je kind zit op de basisschool, en is nog geen 13 jaar als het wordt aangemeld.",
      "Bij <b>drie leestoetsen achter elkaar</b> hoort je kind bij de kinderen die het minst goed lezen: de laagste 10 procent. School toetst lezen meestal in het midden en aan het eind van het schooljaar. Daarom kan onderzoek vaak pas vanaf groep 4.",
      "Je kind kreeg op school al <b>extra hulp bij lezen</b>, en dat hielp te weinig. Die hulp duurt twee keer ongeveer 10 tot 12 weken. Je kind krijgt minstens 1 uur per week hulp, alleen of in een klein groepje.",
      "School schrijft dit allemaal op in het <b>leerlingdossier</b>. Daarin staan de toetsen en de extra hulp.",
      "School en jij denken allebei dat het om ernstige dyslexie kan gaan."])}</div>
    <div class="note" style="margin-top:10px">Twijfel je? Vraag het de leerkracht. Wacht niet te lang: op de middelbare school betaalt de gemeente geen onderzoek of behandeling meer.</div></div>
  <div class="card"><h3>Zo gaat de aanvraag</h3><div class="tl" style="margin-top:10px">${li([
      "<b>Praat met de leerkracht.</b> Vraag hoe het lezen gaat en welke extra hulp je kind krijgt.",
      "<b>De leerkracht schakelt de intern begeleider in.</b> Die kijkt of je kind aan de voorwaarden voldoet en maakt het leerlingdossier compleet.",
      "<b>Kies samen een aanbieder van dyslexiezorg.</b> In Limburg zijn er meerdere. De aanbieder moet een contract hebben met jouw gemeente. Vraag school of je gemeente welke dat zijn.",
      "<b>Meld je kind aan.</b> Soms doe jij dat, soms doet school het. Vraag ook of je een verwijzing nodig hebt, bijvoorbeeld van de huisarts of de gemeente. Elke gemeente regelt dit net iets anders.",
      "<b>De aanbieder bekijkt het dossier.</b> Klopt alles? Dan volgt het onderzoek. Dat kost jou niets."])}</div>
    <button class="ghost" style="margin-top:10px" data-go="gesprek">Gesprek met de leerkracht voorbereiden</button></div>
  <details class="ex"><summary>Wat als het onderzoek klaar is?</summary><div class="in">
    <p style="margin:0">• <b>Ernstige dyslexie:</b> je kind krijgt een dyslexieverklaring. De gemeente betaalt ook de behandeling. Die duurt meestal ongeveer een jaar, één keer per week. Jullie oefenen thuis mee.</p>
    <p style="margin:0">• <b>Dyslexie, maar niet ernstig:</b> je kind krijgt wel een dyslexieverklaring. De behandeling betaalt de gemeente dan niet.</p>
    <p style="margin:0">• <b>Geen dyslexie:</b> school blijft helpen met lezen. Vraag samen wat de volgende stap is.</p>
    <p style="margin:0">• Met een dyslexieverklaring krijgt je kind op school hulp. Bijvoorbeeld meer tijd bij toetsen, of een programma dat teksten voorleest. Bespreek met school wat past.</p></div></details>
  <details class="ex"><summary>Wat kost het?</summary><div class="in">
    <p style="margin:0">• Onderzoek en behandeling via de regeling van de gemeente kosten jou niets.</p>
    <p style="margin:0">• Kies je voor onderzoek bij een praktijk zonder contract met je gemeente, of voldoet je kind niet aan de voorwaarden? Dan betaal je het meestal zelf. Vraag altijd vooraf wat het kost.</p>
    <button class="chip" data-go="geld" style="align-self:flex-start">Wie betaalt wat?</button></div></details>
  <div class="card"><h3>Vragen over de aanvraag?</h3><p>Ouders &amp; Onderwijs helpt ouders gratis met vragen over school.</p>${cBlock("oo")}</div>
  <p class="sheet-note">Bronnen: landelijke richtlijn dyslexie van het Nederlands Kwaliteitsinstituut Dyslexie, informatie van gemeenten en van aanbieders van dyslexiezorg (stand december 2026).</p>`;
}
function vTopics(){
  const sel=S.topic;
  if(sel!=null){
    const [t,full,w,sig,qs,next,links,ex={}]=TOPICS[sel]; const tl=t===t.toUpperCase()?t:t.toLowerCase();
    return `<button class="ghost" data-topic="">‹ Alle onderwerpen</button>
    <div class="hello"><h2>${t}</h2><p>${full}</p></div>
    <div class="card"><h3>Wat is het?</h3><p>${w}</p></div>
    <div class="card"><h3>Wat kun je zien?</h3><p>${sig}</p>${ex.lijkt?`<p style="margin-top:8px"><b>Wat kan erop lijken?</b> ${ex.lijkt}</p>`:""}<div class="note" style="margin-top:10px">Herken je dit? Dat betekent nog niet dat je kind ${tl} heeft. Veel kinderen laten dit soms zien. Schrijf op wat je ziet, en bespreek het.</div></div>
    <div class="next"><div class="lbl">Stap 1</div><h3>${ex.step1||"Eerst naar de leerkracht"}</h3><p>${ex.step1t||"De leerkracht is je eerste aanspreekpunt. Vertel wat je ziet en kijk samen wat de leerkracht in de klas kan doen. Is er meer nodig? Dan schakelt de leerkracht de intern begeleider in."}</p></div>
    ${ex.urgent?`<div class="card" style="border-top:4px solid var(--warn)"><span class="badge b-check">✓ Nagekeken informatie</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Is je kind niet veilig?</h3><p><b>Direct gevaar:</b> bel <span class="num" style="user-select:all">112</span>.</p><p style="margin-top:8px"><b>Veilig Thuis</b> · zorgen over geweld of onveiligheid thuis</p>${cBlock("vt")}<p style="margin-top:8px"><b>De Kindertelefoon</b> · voor je kind zelf</p>${cBlock("kt")}</div>`:""}
    <div class="card"><h3>Dit kun je ${ex.step1?"school":"de leerkracht"} vragen</h3>${qs.map((q,i)=>`<label class="check"><input type="checkbox" id="tq${sel}_${i}"><span>${q}</span></label>`).join("")}<button class="ghost" style="margin-top:8px" data-go="gesprek">Gesprek voorbereiden</button></div>
    ${ex.thuis?`<div class="card"><span class="badge b-warn">Nog niet nagekeken door een deskundige</span><h3 style="margin-top:8px">Wat kun je thuis doen?</h3><p>Kleine dingen kunnen thuis al helpen. Kies er één of twee om mee te beginnen.</p><ul style="margin:6px 0 0;padding-left:20px">${ex.thuis.map(x=>`<li style="margin-bottom:4px">${x}</li>`).join("")}</ul></div>`:""}
    <div class="card"><span class="badge b-ex">Stap 2</span><h3 style="margin-top:8px">Als er meer nodig is</h3><p>${next}</p></div>
    ${ex.dys?dysBlock():""}
    <div class="chips">${links.includes("train")?`<button class="chip" data-go="train">Trainingen</button>`:""}${links.includes("zorg")?`<button class="chip" data-go="zorg">Hulp dichtbij</button>`:""}<button class="chip" data-go="testen">Onderzoeken uitgelegd</button></div>
    ${ex.lees?`<div class="card"><h3>Meer lezen</h3>${ex.lees.map(([t,u])=>`<p style="margin-top:6px"><a href="${u}" target="_blank" rel="noopener">${t}</a></p>`).join("")}</div>`:""}
    <p class="sheet-note">ⓘ Wegwijs in Limburg stelt geen diagnose en geeft geen medisch advies.${ex.bron?` Bron: ${ex.bron}. Bron gecontroleerd op 9 december 2026.`:""}</p>
    <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>`;
  }
  return `<p style="margin:0">Deze woorden hoor je vaak. Hier lees je wat ze betekenen en wat je kunt doen. Bij elk onderwerp is de intern begeleider van school de eerste stap.</p>
  <div class="list">${TOPICS.map(([t,full],i)=>`<button class="row" data-topic="${i}"><span><b>${t}</b><small>${full}</small></span><span>›</span></button>`).join("")}</div>
  <button class="row" data-go="hb"><span><b>Hoogbegaafdheid</b><small>Ook een slim kind kan vastlopen</small></span><span>›</span></button>`;
}
function vGeld(){
  /* VRAAG_BOX: per blok korte uitleg + vragen aan wie het precies weet */
  const G=[
    ["Zorgverzekering (basisverzekering)",[
      "Kinderen tot 18 jaar zijn gratis meeverzekerd. Voor kinderen is er <b>geen eigen risico</b>.",
      "De basisverzekering betaalt onder andere de huisarts, de kinderarts en het ziekenhuis. Ook logopedie, ergotherapie en fysiotherapie, maar daar zitten grenzen aan. Die grenzen veranderen soms per jaar."],
      [["de huisarts of therapeut","Betaalt de basisverzekering dit voor mijn kind?","Hoeveel behandelingen zijn er dit jaar?"],["je zorgverzekeraar","Wat vergoedt mijn polis, en heb ik een verwijzing nodig?"]]],
    ["Aanvullende verzekering",[
      "Niet verplicht. Elke polis is anders."],
      [["je zorgverzekeraar","Betaalt mijn aanvullende verzekering hier iets van?"]]],
    ["Gemeente (jeugdhulp)",[
      "De gemeente betaalt jeugdhulp. Bijvoorbeeld hulp bij opvoeden, of een psycholoog.",
      "Hoe je het aanvraagt, is per gemeente anders."],
      [["de huisarts, de intern begeleider of het wijkteam","Hoe vraag ik deze hulp aan in onze gemeente?","Heb ik een verwijzing nodig?"],["de hulpverlener","Heeft u een contract met mijn gemeente?"]]],
    ["School en samenwerkingsverband",[
      "Extra hulp op school kost jou niets. Dat betalen de school en het samenwerkingsverband."],
      [["de intern begeleider","Welke extra hulp kan school geven?","Wat is er nog meer mogelijk via het samenwerkingsverband?"]]],
    ["Vervoer naar school",[
      "Kan je kind niet zelf naar school? Soms kan de gemeente vervoer regelen. Je krijgt het niet vanzelf."],
      [["school of de gemeente","Kan mijn kind leerlingenvervoer krijgen? Wanneer moet ik het aanvragen?"]]],
    ["Langdurige zorg",[
      "Heeft je kind blijvend heel veel zorg nodig, dag en nacht? Dan zijn er soms extra regelingen."],
      [["de huisarts of het wijkteam","Welke regeling past bij de zorg die mijn kind nodig heeft?"]]],
    ["Weinig geld? Hier kun je terecht",[
      "De basisschool is gratis. De ouderbijdrage is vrijwillig. Betaal je die niet, dan mag je kind toch mee met activiteiten.",
      "<b>Stichting Leergeld</b> helpt met schoolspullen, een fiets of een schoolreisje. Op leergeld.nl vul je je postcode in.",
      "<b>Jeugdfonds Sport &amp; Cultuur Limburg</b> betaalt sport, muziek of dans.",
      "Geldzorgen? De gemeente heeft gratis hulp bij geldzaken. Je hoeft je niet te schamen."],
      [["de leerkracht of de intern begeleider","Kunt u mij helpen met een aanvraag bij Leergeld of het Jeugdfonds?"]]],
    ["Opvang voor en na school",[
      "Voorschoolse opvang is in de ochtend, voor school. Naschoolse opvang is na school en in de vakanties."],
      [["school","Welke opvang hoort bij deze school?"]]],
    ["Wat betaal je meestal zelf?",[
      "Een kindercoach, bijles, huiswerkbegeleiding, of een praktijk zonder contract met de gemeente."],
      [["de aanbieder","Wat kost het, en wordt het ergens vergoed?"]]]
  ];
  const vr=v=>v.map(([wie,...q])=>`<div class="say" style="margin-top:8px"><b>Vraag aan ${wie}</b>${q.map(x=>`<span style="display:block">${x}</span>`).join("")}</div>`).join("");
  return `<p style="margin:0">Wie betaalt wat? Dat is vaak de eerste vraag.</p>
  <div class="note">Regels en bedragen veranderen vaak. Daarom staan hier vooral de vragen die je kunt stellen. Het precieze antwoord krijg je van de huisarts, de school of je verzekeraar.</div>
  <div class="say"><b>Vraag dit altijd vóór je begint</b>Wat kost het? Wie betaalt het? Heb ik een verwijzing nodig? Heeft u een contract met mijn gemeente?</div>
  ${G.map(([t,items,v])=>`<details class="ex"${t.startsWith("Zorgverzekering")?" open":""}><summary>${t}</summary><div class="in">${items.map(x=>`<p style="margin:0">${x}</p>`).join("")}${vr(v)}</div></details>`).join("")}
  <div class="card"><h3>Officiële websites</h3>
    <p><a href="https://www.rijksoverheid.nl/onderwerpen/zorgverzekering" target="_blank" rel="noopener">Rijksoverheid: zorgverzekering</a></p>
    <p><a href="https://www.rijksoverheid.nl/onderwerpen/jeugdhulp" target="_blank" rel="noopener">Rijksoverheid: jeugdhulp</a></p>
    <p><a href="https://www.rijksoverheid.nl/onderwerpen/persoonsgebonden-budget-pgb" target="_blank" rel="noopener">Rijksoverheid: persoonsgebonden budget</a></p>
    <p><a href="https://www.rijksoverheid.nl/onderwerpen/passend-onderwijs" target="_blank" rel="noopener">Rijksoverheid: passend onderwijs</a></p>
    <p class="muted" style="margin-top:6px">Voor wat jouw verzekering vergoedt: de website of polis van je zorgverzekeraar. Voor leerlingenvervoer en jeugdhulp: de website van je gemeente.</p></div>
  <div class="card"><h3>Zegt de gemeente nee?</h3><p>Je krijgt dan een brief met een besluit. Ben je het niet eens, dan kun je <b>binnen 6 weken bezwaar maken</b>. Een onafhankelijke cliëntondersteuner helpt je gratis.</p><button class="ghost" style="margin-top:10px" data-go="zorg">Waar vind ik hulp?</button></div>
  <div class="card"><h3>Houd het bij</h3><p>Zet aanvragen, besluiten en reacties bij "Wat is al geprobeerd?" in je dossier. Dan weet je altijd waar je staat.</p><button class="ghost" style="margin-top:10px" data-jump="dossier:geprobeerd">Naar mijn dossier</button></div>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>`;
}
function cBlock(k){const c=CONTACT[k];if(!c)return "";const host=c.web?c.web.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,""):"";
  return `<div class="contact" style="margin-top:8px">${c.tel?`<span class="num">${c.tel}</span>${c.telNote?`<span class="muted">${c.telNote}</span>`:""}`:""}${c.hours?`<span class="muted">${c.hours}</span>`:""}${c.mail?`<span style="user-select:all">${c.mail}</span>`:""}${c.web?`<a href="${c.web}" target="_blank" rel="noopener">${host}</a>`:""}</div>`}
function vSchoolhulp(){
  return `<div class="hello"><h2>Samen om je kind heen</h2><p>Jij, de school en je kind kijken samen wat helpt. Soms komt er een begeleider bij.</p></div>
  <div class="card" style="background:var(--c1)"><span class="badge b-check">✓ Nagekeken uitleg</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Ouder, school en kind samen</h3>
    <p>Jij kent je kind thuis. De school kent je kind in de klas. En je kind weet zelf het best wat het moeilijk vindt. Daarom praat je het liefst met z'n drieën. Scholen noemen dit soms een driehoeksgesprek.</p>
    <p>• Neem je kind mee naar het gesprek als het kan. Laat het zelf vertellen wat het merkt.</p>
    <p>• Hoe ouder je kind, hoe meer het zelf mag meedenken.</p>
    <p>• Begin bij de leerkracht. Is er meer nodig? Dan komt de intern begeleider erbij.</p>
    <button class="ghost" style="margin-top:10px" data-go="gesprek">Gesprek voorbereiden</button></div>
  <div class="card" style="background:var(--c4)"><span class="badge b-check">✓ Nagekeken uitleg</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Ambulante begeleiding</h3>
    <p>Ambulant betekent: de begeleider komt naar jullie toe. Je kind hoeft dan niet ergens anders heen. De begeleider helpt in de klas, of bij jullie thuis.</p></div>
  <div class="rc"><div class="n">1</div><div><h4>Begeleiding op school</h4><p>Eerst helpt de school zelf. Is meer nodig? Dan vraagt de school advies aan het samenwerkingsverband (het steunpunt passend onderwijs). Er kan dan een begeleider in de klas komen. De school maakt soms een plan voor je kind. Dat heet een ontwikkelingsperspectief.</p><p><b>Wie betaalt?</b> De school en het samenwerkingsverband. Jij betaalt niets.</p><p><b>Hoe kom je eraan?</b> Bespreek het eerst met de leerkracht. Is er meer nodig? Dan schakelt de leerkracht de intern begeleider in.</p>${vr2([["de leerkracht","Welke hulp kan school mijn kind geven?","Is er hulp van buiten school nodig, en wie vraagt die aan?","Wanneer kijken we samen of het helpt?"]])}</div></div>
  <div class="rc"><div class="n">2</div><div><h4>Begeleiding thuis of in het gezin</h4><p>Dit is jeugdhulp van de gemeente. Het wijkteam kijkt samen met jou wat nodig is. Ook de huisarts, de jeugdarts of een medisch specialist kan je doorverwijzen. Je krijgt het besluit op papier. Dat heet een beschikking.</p><p><b>Wie betaalt?</b> De gemeente waar je kind woont.</p><p><b>Niet eens met het besluit?</b> Je mag bezwaar maken.</p>${vr2([["het wijkteam","Wat is er nodig, en wie regelt het?","Krijg ik het besluit op papier?","Kan een cliëntondersteuner met mij meegaan?"]])}</div></div>
  <div class="note">Een gratis cliëntondersteuner kan met je meegaan naar gesprekken met de gemeente. Vraag ernaar bij je gemeente.</div>
  <button class="row" data-go="regio"><span><b>Jouw samenwerkingsverband en steunpunt</b><small>Bij de school van je kind</small></span><span>›</span></button>
  <button class="row" data-go="geld"><span><b>Wie betaalt wat?</b><small>Verzekering, gemeente, school, vervoer</small></span><span>›</span></button>
  <p class="sheet-note">ⓘ Bron: Nederlands Jeugdinstituut. <a href="https://www.nji.nl/kennis/verbinding-onderwijs-en-jeugdhulp/mijn-kind-heeft-hulp-nodig-op-school-hoe-gaat-dat" target="_blank" rel="noopener">Lees meer</a></p>`;
}
function vJb(){
  const S2=[
    ["Wijkteam of Centrum voor Jeugd en Gezin","Het team van je gemeente voor hulp bij opgroeien en opvoeden. In sommige gemeenten heet het Centrum voor Jeugd en Gezin. Zij helpen als er zorgen zijn, samen met jou.",""],
    ["Veilig Thuis","Voor advies en hulp bij zorgen over geweld of onveiligheid in een gezin. Iedereen kan er bellen, ook jij. Veilig Thuis kan ook onderzoek doen.","vt"],
    ["Raad voor de Kinderbescherming","Komt alleen in actie als de gemeente, Veilig Thuis of een jeugdbeschermer daarom vraagt. De Raad onderzoekt de situatie thuis, praat met jou en je kind, en schrijft een rapport. Soms vraagt de Raad de kinderrechter om een maatregel.","rvdk"],
    ["Kinderrechter","Beslist of er een maatregel komt, bijvoorbeeld een ondertoezichtstelling. Dat gebeurt op een zitting. Jij mag daar je verhaal vertellen, en je mag een advocaat nemen. Die moet je zelf regelen.",""],
    ["Ondertoezichtstelling","Er komt een jeugdbeschermer (gezinsvoogd) die samen met jou een plan maakt en jullie begeleidt. Hij of zij kan ook hulp voor je kind regelen.",""],
    ["Jeugdbescherming in Limburg","Vroeger heette dit vaak Bureau Jeugdzorg. Nu heten deze organisaties gecertificeerde instellingen. In Limburg zijn dat onder andere Bureau Jeugdzorg Limburg, de William Schrikker Stichting en het Leger des Heils.",""]
  ];
  return `<div class="note" style="background:var(--c2)">Dit scherm is voor als er instanties meekijken bij jullie gezin. Dat kan spannend en verdrietig voelen. Je bent niet de enige, en je mag altijd vragen stellen. Iedereen wil hetzelfde: dat je kind veilig kan opgroeien.</div>
  <div class="list">${S2.map(([t,d,c],i)=>`<div class="rc"><div class="n">${i+1}</div><div><h4>${t}</h4><p>${d}</p>${c?cBlock(c):""}</div></div>`).join("")}</div>
  <div class="card"><span class="badge b-check">✓ Nagekeken contactgegevens</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span><h3 style="margin-top:8px">Hier kun je terecht voor steun</h3>
    <p style="margin-top:8px"><b>Jeugdstem, vertrouwenspersonen</b> · gratis. Ze leggen uit hoe het werkt, wat je rechten zijn, en helpen als je een klacht hebt.</p>${cBlock("js")}
    <p style="margin-top:12px"><b>Onafhankelijke cliëntondersteuner</b> · gratis via je gemeente. Gaat met je mee naar gesprekken.</p>
    <p style="margin-top:12px"><b>Juridisch Loket</b> · gratis juridisch advies, ook over een advocaat.</p>${cBlock("jl")}
    <p style="margin-top:12px"><b>Centrum Seksueel Geweld</b> · gratis en anoniem, dag en nacht. Voor jou en je kind, ook als het langer geleden is.</p>${cBlock("csg")}</div>
  <div class="card"><h3>Wat je zelf kunt doen</h3>
    <p>• Vraag altijd: wat is de reden, wat gebeurt er nu, en wat kan ik doen?</p>
    <p>• Vraag om verslagen en lees ze. Klopt iets niet? Zeg het, en vraag of je reactie erbij komt.</p>
    <p>• Schrijf gesprekken en afspraken op in je dossier.</p>
    <p>• Je mag iemand meenemen naar een gesprek.</p>
    <button class="ghost" style="margin-top:10px" data-jump="dossier:tijd">Naar mijn dossier</button></div>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>`;
}
function addM(d,m){const x=new Date(d);x.setMonth(x.getMonth()+m);return x}
function fmtD(d){return d.toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"})}
function vAanmelden(){
  let tl="";
  if(S.bday){
    const g=new Date(S.bday+"T12:00"); const y3=addM(g,36), y4=addM(g,48), w=addM(g,46), dl=new Date(y4.getTime()-70*864e5);
    const y5=addM(g,60); const lp=new Date(y5.getFullYear(),y5.getMonth()+1,1);
    const rows=[[y3,"Je mag je kind aanmelden","Vanaf 3 jaar. Eerder mag niet. Let op: een school kan vol zijn of een wachtlijst hebben."],[dl,"Aanmelden vóór","Minimaal 10 weken voordat je kind 4 wordt."],[w,"Wennen","Vanaf 3 jaar en 10 maanden mag je kind op de meeste scholen wennen, maximaal 5 dagen. Vraag het de school."],[y4,"Eerste schooldag","Vanaf 4 jaar mag je kind naar school."],[lp,"Leerplicht","Vanaf deze dag moet je kind naar school."]];
    tl=`<div class="list">${rows.map(([d,t,x])=>`<div class="rc"><div class="n" style="font-size:12px">${d.getMonth()+1}/${String(d.getFullYear()).slice(2)}</div><div><h4>${t}: ${fmtD(d)}</h4><p>${x}</p></div></div>`).join("")}</div>`;
  }
  return `<p style="margin:0">Zit je kind nog niet op school? Hier zie je wanneer je het aanmeldt, en waar je op let.</p>
  <div class="card qa"><label for="bday">Wanneer is je kind geboren?</label><div class="hint">Dan rekent de app de data voor je uit. Dit blijft op je telefoon.</div><input class="input" type="date" id="bday" value="${esc(S.bday||"")}"></div>
  ${tl||`<div class="list">${[["3 jaar","Je mag je kind aanmelden. Eerder mag niet."],["10 weken voor de 4e verjaardag","Uiterlijk dan aangemeld zijn (minimaal 10 weken van tevoren)."],["3 jaar en 10 maanden","Wennen, maximaal 5 dagen."],["4 jaar","Je kind mag naar school."],["Na de 5e verjaardag","Leerplicht: vanaf de eerste dag van de maand daarna."]].map(([a,t],i)=>`<div class="rc"><div class="n">${i+1}</div><div><h4>${a}</h4><p>${t}</p></div></div>`).join("")}</div>`}
  <div class="card" style="border-top:4px solid var(--accent)"><h3>Let op</h3><p>Houd er rekening mee dat een basisschool geen plaats kan hebben of een wachtlijst heeft. Je mag je kind bij meerdere scholen aanmelden.</p></div>
  <span class="badge b-check">✓ Nagekeken informatie · bron: Rijksoverheid</span><span class="chkdate">Laatst nagekeken: ${CHECKED_ON}</span>
  <div class="card"><h3>Heeft je kind extra ondersteuning nodig?</h3><p>Vertel dit bij het aanmelden, bijvoorbeeld als je kind al logopedie, fysiotherapie of hulp via het consultatiebureau krijgt. De school moet dan uitzoeken of ze je kind kan helpen. Kan dat niet, dan moet de school samen met jou een andere passende school zoeken.</p><p style="margin-top:8px">Meld schriftelijk aan, dan heb je het op papier. De school beslist binnen 6 weken. Die termijn mag de school één keer met maximaal 4 weken verlengen.</p></div>
  <div class="card"><h3>Een school kiezen</h3><p>Ga kijken op een open dag, of maak een afspraak. Vraag welke extra hulp de school kan geven. Dat staat ook in de schoolgids.</p><p class="muted" style="margin-top:6px">Mag je bij meer scholen aanmelden? Ja. Let op regels van je gemeente, bijvoorbeeld voor broertjes en zusjes of je wijk.</p></div>
  <div class="card qa"><label>Welke school wil je?</label><div class="hint">Dan zie je ook de stichting en het steunpunt.</div>${schoolPicker()}</div>
  <div class="card"><h3>Neem mee bij inschrijving</h3><p>Het burgerservicenummer van je kind, en het geboortebewijs of een identiteitsbewijs.</p></div>`;
}
function vTrain(){
  const f=S.tfilter||"alle";
  const list=TRAIN.filter(t=>f==="alle"||t[1]===f);
  return `<p style="margin:0">Trainingen kunnen je kind helpen sterker te worden. Een training is geen oplossing voor alles, maar wel vaak een goede stap.</p>
  <div class="chips">${[["alle","Alles"],["weerbaarheid","Weerbaar worden"],["samen","Samen met anderen"],["gevoel","Gevoelens"]].map(([k,t])=>`<button class="chip${f===k?" on":""}" data-tf="${k}">${t}</button>`).join("")}</div>
  ${list.map(([t,_,c,w,v,l])=>`<details class="ex"><summary>${t}</summary><div class="in"><div class="kv"><b>Wat is het?</b>${w}</div><div class="kv"><b>Voor wie?</b>${v}</div><div class="kv"><b>Wat leert je kind?</b>${l}</div></div></details>`).join("")}
  <div class="card"><h3>Waar vraag je een training aan?</h3>
    <p><b>Op school:</b> vraag de intern begeleider. Sommige scholen geven trainingen zelf, in de klas of in een groepje.</p>
    <p><b>Bij het wijkteam of de gemeente:</b> veel trainingen zijn gratis via de gemeente.</p>
    <p><b>Via de huisarts of jeugdgezondheidszorg:</b> zij kunnen je doorverwijzen.</p></div>
  <div class="say"><b>Dit kun je vragen</b>Welke training past bij mijn kind? Is er een groep in de buurt? Kost het iets, of betaalt de gemeente? Krijg ik als ouder ook tips?</div>
  <span class="badge b-warn">Nog niet nagekeken door een deskundige</span>
  <p class="sheet-note">ⓘ Welke aanbieders er in jouw gemeente zijn, komt in de volgende versie. We zetten alleen aanbieders in de app die we hebben nagekeken.</p>`;
}
function vNotes(){
  const seg=`<div class="seg">${[["tijd","Tijdlijn"],["geprobeerd","Geprobeerd"],["verhaal","Mijn verhaal"]].map(([k,t])=>`<button class="${S.dtab===k?"on":""}" data-dtab="${k}">${t}</button>`).join("")}</div>`;
  let body="";
  if(S.dtab==="tijd"){
    const list=[...S.dos].sort((a,b)=>b.date.localeCompare(a.date));
    body=`${S.adding?addForm():`<button class="primary" data-add>+ Iets opschrijven</button>`}
    ${S.dos.some(i=>i.ex)?`<div class="sheet-note"><span class="badge b-ex">Voorbeeld</span> Dit zijn voorbeelden. <button class="chip" data-clearex>Haal weg</button></div>`:""}
    ${S.dos.length?"":""}<div class="tl">${list.map(i=>`<div class="ti t-${TCLS[i.type]}"><div class="meta"><b>${TYPES[i.type]}</b><span>${fmt(i.date)}</span></div><p>${esc(i.text)}</p>${i.type==="afspraak"?`<button class="chip" style="margin-top:8px" data-agenda="${i.date}|${esc(i.text.slice(0,90))}">Zet in je agenda</button>`:""}</div>`).join("")||'<p class="muted">Nog niets opgeschreven. Begin gerust klein.</p>'}</div>`;
  } else if(S.dtab==="geprobeerd"){
    body=`<p style="margin:0">Houd bij wat je al gevraagd hebt, en wat er mee gebeurd is. Zo zie je wie de volgende stap moet zetten.</p>
    ${S.addingTry?tryForm():`<button class="primary" data-addtry>+ Schrijf op wat je hebt gevraagd</button>`}
    ${S.tries.some(i=>i.ex)?`<div class="sheet-note"><span class="badge b-ex">Voorbeeld</span> Dit zijn voorbeelden.</div>`:""}
    ${S.tries.length?"":""}<div class="list">${S.tries.map(t=>`<div class="card"><div class="meta" style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="muted">${fmt(t.date)} · ${esc(t.wie)}</span></div><h3 style="margin-top:6px">${esc(t.wat)}</h3>${ansLine(t)}${!t.reactie&&t.exp?`<p class="muted">Antwoord verwacht vóór ${fmt(t.exp)}</p>`:""}${ansBox(t)}</div>`).join("")}</div>`;
  } else {
    body=`<p style="margin:0">De app zet alles op één bladzijde. Handig voor een gesprek, de huisarts of een nieuwe hulpverlener.</p>
    <textarea class="input letter" id="verhaaltxt">${esc(makeStory())}</textarea>
    <button class="primary" data-copyid="verhaaltxt">Kopieer mijn verhaal</button>
    ${printBtn("verhaal")}
    <p class="sheet-note">ⓘ Je kunt de tekst hierboven zelf aanpassen voordat je hem kopieert.</p>`;
  }
  return `${seg}${body}`;
}
function tryTab(){const o=S.dtab;S.dtab="geprobeerd";const h=vNotes().replace(/^<div class="seg">[\s\S]*?<\/div>/,"");S.dtab=o;
  return `<div class="hello"><h2>Wat heb je al gevraagd?</h2></div>`+h}
function notesTab(){const o=S.dtab;S.dtab="tijd";const h=vNotes().replace(/^<div class="seg">[\s\S]*?<\/div>/,"");S.dtab=o;const m=vMedia().replace(/^<div class="hello">[\s\S]*?<\/div>/,"");
  return `<div class="hello"><h2>Notities</h2><p>Gesprekken, afspraken, wat je thuis ziet, en foto's of filmpjes. Schrijf het meteen op.</p></div>`+h+`<h3 style="margin-top:6px">Foto's en filmpjes</h3>`+m}
function vDossier(){
  const t=S.dt2||"dag";
  const tabs=[["dag","✓","Vandaag","4"],["sterk","★","Sterk","6"],["notes","✎","Notities","2"],["try","↺","Gevraagd","3"]];
  const inner=t==="sterk"?vSterk():(t==="notes"||t==="media")?notesTab():t==="try"?tryTab():vDag();
  return `<div class="seg3" role="tablist">${tabs.map(([k,ic,l,c])=>`<button role="tab" aria-selected="${t===k}" class="${t===k?"on":""}" style="--tc:var(--c${c});--ti:var(--i${c})" data-dt2="${k}"><b>${ic}</b>${l}</button>`).join("")}</div>
  ${inner}
  <button class="ghost" style="margin-top:6px" data-go="afdruk">Delen of afdrukken</button>
  <p class="muted" style="text-align:center;margin:0">Kies zelf wat je meeneemt naar een gesprek.</p>
  <div class="morebox"><button class="row" data-go="privacy"><span><b>Jouw gegevens</b><small>Code, wissen, bijnaam</small></span><span>›</span></button></div>`;
}

function addForm(){
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><h3>Wat wil je opschrijven?</h3>
  <div class="chips">${Object.entries(TYPES).map(([k,t])=>`<button class="chip${S.newType===k?" on":""}" data-ntype="${k}">${t}</button>`).join("")}</div>
  <input class="input" type="date" id="ndate" value="${today()}">
  <textarea class="input" id="ntext" placeholder="${S.newType==="thuis"?"Wat zag je? Wanneer gebeurde het? Schrijf op wat je zag, niet waarom.":"Schrijf het kort op"}"></textarea>
  ${S.newType==="afspraak"?`<p class="sheet-note">ⓘ Na het bewaren kun je de afspraak in de agenda van je telefoon zetten. De app stuurt hier zelf geen melding over.</p>`:""}
  ${S.newType==="document"?`<p class="sheet-note">ⓘ In de app kun je hier een foto of PDF toevoegen. Die blijft op je telefoon.</p>`:""}
  <div class="chips"><button class="primary" style="width:auto" data-savenew>Bewaar</button><button class="ghost" data-cancel>Annuleer</button></div></div>`;
}
function tryForm(){
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><h3>Wat heb je gevraagd?</h3>
  <input class="input" id="t_wat" placeholder="Bijvoorbeeld: Vragen om onderzoek door de logopedist">
  <input class="input" id="t_wie" placeholder="Aan wie? Bijvoorbeeld: intern begeleider">
  <input class="input" type="date" id="t_date" value="${today()}">
  <input class="input" id="t_reactie" placeholder="Al antwoord gekregen? Schrijf het hier. Mag leeg blijven.">
  <div class="chips"><button class="primary" style="width:auto" data-savetry>Bewaar</button><button class="ghost" data-canceltry>Annuleer</button></div></div>`;
}
function makeStory(){
  const a=S.a, L=[];
  L.push(`Mijn verhaal over ${S.nick||"mijn kind"}`);
  L.push(`Gemaakt op ${fmt(today())}${S.school?` · school: ${S.school.n}, ${S.school.p}`:""}`);
  L.push("");
  if(S.strong&&S.strong.sterk.length) L.push(`Waar ${S.nick||"mijn kind"} goed in is: ${S.strong.sterk.join(", ").toLowerCase()}`);
  if(S.strong&&(S.strong.leuk||[]).length) L.push(`Wat ${S.nick||"mijn kind"} leuk vindt: ${S.strong.leuk.join(", ").toLowerCase()}`);
  if(a.cat) L.push(`Waar het over gaat: ${catName(a.cat)}`);
  if(a.since) L.push(`Sinds wanneer: ${a.since.toLowerCase()}`);
  if(a.verhaal) L.push("", "In mijn eigen woorden:", a.verhaal);
  if(a.thuis) L.push("", "Wat ik thuis zie:", a.thuis);
  if(a.school) L.push("", "Wat school ziet:", a.school);
  if(a.event==="ja"&&a.eventText) L.push("", "Onderzoeken of gebeurtenissen (wat ik zag, geen verklaring):", a.eventText);
  const asked=(a.asked||[]).filter(k=>k!=="niemand").map(k=>(ASKED.find(x=>x[0]===k)||[,k])[1].toLowerCase());
  if(asked.length) L.push("", "Al gevraagd aan: "+asked.join(", "));
  if(a.gebeurd) L.push("", "Afgesproken en echt gebeurd:", a.gebeurd);
  if(S.tries.length){L.push("","Wat is al geprobeerd:");S.tries.forEach(t=>L.push(`- ${fmt(t.date)}: ${t.wat} (${t.wie}).${t.reactie?" Antwoord: "+t.reactie:" Wacht op antwoord."}`))}
  const obs=S.dos.filter(d=>d.type==="thuis").slice(-3);
  if(obs.length){L.push("","Wat ik heb opgeschreven:");obs.forEach(d=>L.push(`- ${fmt(d.date)}: ${d.text}`))}
  if(S.strong&&S.strong.stappen.length){L.push("","Kleine stapjes vooruit:");S.strong.stappen.slice(-3).forEach(x=>L.push(`- ${fmt(x.date)}: ${x.text}`))}
  if(S.media&&S.media.length) L.push("",`Ik heb ${S.media.length} foto's of filmpjes op mijn telefoon die ik kan laten zien.`);
  L.push("","Mijn vraag: wat kunnen we samen doen, en wie zet de volgende stap?");
  return L.join("\n");
}
function vGesprek(){
  const qs=GQ[S.who];
  return `<h2 class="q">Met wie heb je een gesprek?</h2>
  <div class="chips">${Object.keys(GQ).map(k=>`<button class="chip${S.who===k?" on":""}" data-who="${k}">${WHO[k]}</button>`).join("")}</div>
  ${S.a.thuis||S.a.verhaal?`<div class="card"><h3>Jouw punten</h3><p class="muted">Uit wat je eerder invulde.</p>${[S.a.thuis&&"Thuis: "+S.a.thuis,S.a.school&&"School: "+S.a.school,S.a.since&&"Sinds: "+S.a.since.toLowerCase(),S.a.gebeurd&&"Afgesproken: "+S.a.gebeurd].filter(Boolean).map(t=>`<p>• ${esc(t)}</p>`).join("")}</div>`:""}
  <div class="card"><h3>Vragen die je kunt stellen</h3><p class="muted">Vink aan wat je wilt vragen.</p>
    ${qs.map((q,i)=>`<label class="check"><input type="checkbox" id="gq${S.who}${i}" ${S.checks[S.who+i]?"checked":""} data-chk="${S.who+i}"><span>${q}</span></label>`).join("")}</div>
  <div class="card"><h3>Neem mee</h3>
    ${["Mijn verhaal uit je dossier","Uitslagen of verslagen","Iemand die je vertrouwt"].map((t,i)=>`<label class="check"><input type="checkbox" id="gm${i}"><span>${t}</span></label>`).join("")}</div>
  <div class="card"><h3>Na het gesprek</h3><p class="muted">Schrijf het meteen op. Wie doet wat, en wanneer?</p>
    <textarea class="input" id="gafspr" style="margin-top:8px" placeholder="Bijvoorbeeld: Intern begeleider vraagt de logopedist van school. Over drie weken bellen we."></textarea></div>
  <button class="primary" data-savegesprek>Bewaar in mijn dossier</button>
  <button class="ghost" data-copygesprek>Kopieer mijn vragen</button>
  ${printBtn("gesprek")}`;
}
function makeLetter(){
  const a=S.a; const [_,aanhef]=TO[S.to];
  const p=[aanhef,""];
  p.push(`Ik schrijf u over ${S.nick||"mijn kind"}${S.school?`, leerling van ${S.school.n}`:""}. Ik maak me zorgen over ${a.cat?catName(a.cat).toLowerCase():"de ontwikkeling van mijn kind"}${a.since&&a.since!=="Weet ik niet"?`. Dit speelt nu ${a.since.toLowerCase()}`:""}.`);
  if(a.thuis) p.push("", "Wat ik thuis zie: "+a.thuis);
  if(a.school) p.push("", "Wat ik van school hoor: "+a.school);
  if(a.gebeurd) p.push("", "Eerder hebben we afgesproken: "+a.gebeurd);
  p.push("", "Ik wil graag samen met u kijken wat mijn kind nodig heeft. Daarom vraag ik u:");
  p.push("- om een gesprek binnen twee weken;");
  p.push("- om op papier te zetten welke ondersteuning de school kan bieden, en wie wat doet;");
  if(S.to==="swv") p.push("- om mee te denken over passende ondersteuning, samen met de school;");
  else p.push("- of het samenwerkingsverband passend onderwijs kan meedenken als dat nodig is;");
  p.push("", "Ik hoor graag van u. Alvast bedankt voor uw tijd.", "", "Met vriendelijke groet,", "[jouw naam]", "[telefoonnummer]");
  return p.join("\n");
}
function vBrief(){
  return `<p style="margin:0">Een brief maakt je vraag duidelijk, en je hebt hem zwart op wit. De brief is vriendelijk en gericht op samenwerken.</p>
  <div class="card qa"><label>Aan wie?</label><div class="chips">${Object.entries(TO).map(([k,[t]])=>`<button class="chip${S.to===k?" on":""}" data-to="${k}">${t}</button>`).join("")}</div></div>
  <textarea class="input letter" id="brieftxt">${esc(makeLetter())}</textarea>
  <button class="primary" data-copyid="brieftxt">Kopieer de brief</button>
  ${printBtn("brief")}
  <button class="ghost" data-tried>Schrijf op wat je al geprobeerd hebt</button>
  <p class="sheet-note">ⓘ Lees de brief rustig na en pas hem aan. Twijfel je? Het ouder- en jeugdsteunpunt kijkt gratis mee.</p>`;
}
function vPrivacy(){
  return `<div class="list">
  ${pinCard()}
  ${[["Geen account","Je hoeft geen naam, e-mail of telefoonnummer te geven."],["Alleen op jouw telefoon","Je dossier gaat niet naar ons of naar school. Er is geen server en geen account. Jij bepaalt wat je deelt."],["Versleuteld met je code","Zet je een code aan? Dan wordt alles versleuteld: je dossier, de dagcheck, sterke kanten, foto's en filmpjes. Zonder je code of reservecode kan niemand het lezen."],["Niemand kijkt mee","Ook de school en de intern begeleider kunnen niet in je dossier kijken. Jij bepaalt wat je deelt, bijvoorbeeld door Mijn verhaal te kopiëren."],["Alleen een herinnering als jij dat wilt","De app stuurt uit zichzelf niets. Wil je een dagelijkse herinnering voor de dagcheck? Die zet je zelf aan, met je eigen tijd. Afspraken zet je in de agenda van je telefoon."],["Een bijnaam is genoeg","Je hoeft de echte naam van je kind niet te gebruiken."]].map(([t,d])=>`<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join("")}
  ${KIDS.length>1?`<div class="card"><h3>Je kinderen in de app</h3><p class="muted">Elk kind heeft een eigen school, route, dossier en dagcheck.</p>${KIDS.map(k=>`<div class="row" style="margin-top:8px"><span><b>${esc(kidName(k))}</b>${k.id===CUR?"<small>Nu gekozen</small>":""}</span><button class="chip" data-delkid="${k.id}">Wis</button></div>`).join("")}</div>`:""}
  <div class="card"><h3>Bijnaam van ${KIDS.length>1?esc(kidName(KIDS.find(k=>k.id===CUR))):"je kind"}</h3><input class="input" id="nick" style="margin-top:8px" placeholder="Bijvoorbeeld: onze meid" value="${esc(S.nick)}"><button class="ghost" style="margin-top:8px" data-savenick>Bewaar bijnaam</button></div>
  <button class="ghost" data-wipe style="color:var(--warn)">Wis alles op deze telefoon</button>
  ${S.confirmWipe?`<div class="card"><h3>Weet je het zeker?</h3><p>Je hele dossier wordt gewist. Dit kun je niet terugdraaien.</p><div class="chips" style="margin-top:10px"><button class="chip on" data-wipeyes>Ja, wis alles</button><button class="chip" data-wipeno>Nee</button></div></div>`:""}
  </div>
  <p class="muted" style="text-align:center;font-size:13px;margin:18px 0 6px">© 2026 T B. Alle rechten voorbehouden.</p>`;
}
const VIEWS={afdruk:vAfdruk,huiswerk:vHuiswerk,notes:vNotes,media:vMedia,sterk:vSterk,dag:vDag,schoolhulp:vSchoolhulp,jb:vJb,scheid:vScheid,aanmelden:vAanmelden,geld:vGeld,topics:vTopics,hb:vHB,zorg:vZorg,train:vTrain,start:vStart,flow:vFlow,route:vRoute,regio:vRegio,rechten:vRechten,school:vSchool,gezond:vGezond,vrij:vVrij,testen:vTesten,dossier:vDossier,gesprek:vGesprek,brief:vBrief,privacy:vPrivacy};

function render(){
  if(S.locked){$("#screen").innerHTML=`<div class="appbar"><div class="ttl merk">Wegwijs in Limburg</div></div><div class="body">${vLock()}</div>`;return}
  const v=S.view, tab=TAB_OF[v];
  const showBack=!ROOT.includes(v);
  const foot = v==="flow"&&S.step<4 ? `<div style="padding:10px 16px;background:var(--bg)"><button class="primary" data-next>${S.step===1?(S.a.verhaal?"Volgende":"Overslaan"):S.step===2?"Laat mijn route zien":"Wat kan ik nu doen?"}</button></div>`:"";
  $("#screen").innerHTML=`
    <div class="appbar">${showBack?`<button class="back" data-back aria-label="Terug">‹</button>`:""}<div class="ttl${title()==="Wegwijs in Limburg"?" merk":""}">${title()}</div>${v==="dossier"?`<button class="appicon" data-go="afdruk" aria-label="Delen of afdrukken" title="Delen of afdrukken"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></button>`:""}<button class="aa" data-lees aria-label="Makkelijk lezen: letters groter" title="Makkelijk lezen">Aa</button><button class="speak" aria-pressed="false" aria-label="Lees dit scherm voor"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg> Lees voor</button></div>
    <div class="body">${KIDS.length>1&&["route","dossier","dag","huiswerk"].includes(v)?kidBar():""}${VIEWS[v]()}</div>${foot}
    <nav class="nav">${[["start","Start"],["route","Mijn route"],["huiswerk","Leren thuis"],["dossier","Mijn dossier"]].map(([k,t])=>`<button class="${tab===k?"on":""}" data-go="${k}">${ICON[k]}${t}</button>`).join("")}</nav>`;
  naRender();
}
/* ---------- makkelijk lezen ---------- */
const WOORDEN={
 "onderwijskundig rapport":"Een verslag over je kind. School stuurt het naar de nieuwe school.",
 "intern begeleider":"De juf of meester op school die helpt als een kind extra hulp nodig heeft.",
 "samenwerkingsverband":"Scholen in jouw regio die samen zorgen voor extra hulp aan kinderen.",
 "ontwikkelingsperspectief":"Een plan van school. Daarin staat wat je kind kan leren en welke hulp het krijgt.",
 "groeidocument":"Een plan van school over je kind: hoe het gaat, wat het nodig heeft en wat de afspraken zijn.",
 "leerplichtambtenaar":"Iemand van de gemeente. Die let erop dat elk kind naar school gaat.",
 "kerndoelen":"Wat elk kind op de basisschool moet leren. De overheid bepaalt dat.",
 "schoolgids":"Een boekje of website van school. Daarin staan de regels en afspraken van school.",
 "dyslexie":"Lezen en spellen gaan heel moeilijk, ook na veel oefenen. Het zegt niets over hoe slim je kind is.",
 "audiologisch centrum":"Een plek waar ze onderzoeken hoe goed je kind hoort en praat."
};
const LEES=(()=>{try{return JSON.parse(localStorage.getItem("wws_lees")||"{}")}catch(e){return {}}})();
function leesToepassen(){const h=document.documentElement;h.classList.toggle("lees-groot",LEES.g===1);h.classList.toggle("lees-xgroot",LEES.g===2);h.classList.toggle("lees-ruim",!!LEES.r);h.classList.toggle("lees-woord",LEES.w!==false)}
function leesPaneel(){return `<div class="leesp" role="dialog" aria-label="Makkelijk lezen"><b>Makkelijk lezen</b>
 <div class="muted">Letters</div><div class="seg">${[["Gewoon",0],["Groot",1],["Extra groot",2]].map(([t,k])=>`<button class="${(LEES.g||0)===k?"on":""}" data-leesg="${k}" style="font-size:${15+k*2}px">${t}</button>`).join("")}</div>
 <label class="leesr"><input type="checkbox" data-leesr ${LEES.r?"checked":""}> Meer ruimte tussen de regels</label>
 <label class="leesr"><input type="checkbox" data-leesw ${LEES.w!==false?"checked":""}> Moeilijke woorden uitleggen</label>
 <button class="primary" data-leesdicht>Klaar</button></div>`}
function naRender(){
  const body=$(".body"); if(!body) return;
  if(S.leesOpen) body.insertAdjacentHTML("afterbegin",leesPaneel());
  // voorleesknop in elk uitklapblok
  body.querySelectorAll("details > .in").forEach(d=>{if(!d.querySelector(".leesblok"))d.insertAdjacentHTML("afterbegin",`<button class="leesblok" data-leesblok aria-label="Lees dit stuk voor"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg> Lees dit voor</button>`)});
  // moeilijke woorden: eerste keer per scherm een uitleg-knopje
  if(LEES.w===false) return;
  const gehad=new Set();
  const w=document.createTreeWalker(body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest("button,input,textarea,select,summary,.woord,.leesp,script")?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
  nodes.forEach(n=>{for(const k of Object.keys(WOORDEN)){if(gehad.has(k))continue;const i=n.data.toLowerCase().indexOf(k);if(i<0)continue;gehad.add(k);
    const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+k.length);const b=document.createElement("button");b.className="woord";b.dataset.woord=k;b.setAttribute("aria-label",k+": tik voor uitleg");r.surroundContents(b);break}});
}
function zegHardop(t){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="nl-NL";u.rate=.92;const v=speechSynthesis.getVoices().find(x=>x.lang&&x.lang.startsWith("nl"));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){toast("Voorlezen werkt niet in deze browser")}}
leesToepassen();
document.addEventListener("change",e=>{const d=e.target.dataset||{};if("leesr" in d){LEES.r=e.target.checked}else if("leesw" in d){LEES.w=e.target.checked}else return;localStorage.setItem("wws_lees",JSON.stringify(LEES));leesToepassen();keepScroll()});
function jump(spec){
  const [v,x]=spec.split(":");
  if(v==="flow"){ if(!S.a.cat){go("start");return} S.step=+x; S.hist=[["start",1]]; S.view="flow"; render(); $(".body").scrollTop=0; return}
  if(v==="dossier"){if(x==="tijd"){S.dt2="notes";go("dossier");return}S.dtab=x; go("notes"); return}
}

/* ---------- interactie ---------- */
document.addEventListener("click",e=>{
  const t=e.target.closest("button,a[data-go]"); if(!t) return;
  const d=t.dataset;
  if(d.jump){e.preventDefault();jump(d.jump);return}
  if(d.go){e.preventDefault();go(d.go);return}
  if(t.classList.contains("speak")) return speak();
  if("lees" in d){S.leesOpen=!S.leesOpen;keepScroll();if(S.leesOpen)$(".body").scrollTop=0;return}
  if("leesdicht" in d){S.leesOpen=false;keepScroll();return}
  if(d.leesg!==undefined){LEES.g=+d.leesg;localStorage.setItem("wws_lees",JSON.stringify(LEES));leesToepassen();keepScroll();return}
  if("leesblok" in d){const box=t.parentElement;zegHardop(box.parentElement.querySelector("summary").innerText+". "+box.innerText.replace("Lees dit voor","").replace(/\n+/g,". "));return}
  if(d.woord){const blok=t.closest("p,li,h3,h4,.in,.card")||t;const open=blok.nextElementSibling&&blok.nextElementSibling.classList.contains("uitleg")&&blok.nextElementSibling.dataset.w===d.woord;document.querySelectorAll(".uitleg").forEach(x=>x.remove());if(!open){(t.closest("p,li,h3,h4,.in,.card")||t).insertAdjacentHTML("afterend",`<span class="uitleg" role="note" data-w="${d.woord}"><b>${d.woord[0].toUpperCase()+d.woord.slice(1)}:</b> ${WOORDEN[d.woord]} <button class="leesblok" data-zeg="${d.woord}">Lees voor</button></span>`)}return}
  if(d.zeg){zegHardop(d.zeg+". "+WOORDEN[d.zeg]);return}
  if("back" in d) return back();
  if(d.cat){ if(d.cat==="geld"){go("geld");return} if(S.a.cat!==d.cat){S.a={cat:d.cat,asked:[]};} saveA(); S.hist=[["start",1]]; S.view="flow"; S.step=1; render(); return}
  if("next" in d){S.step++;render();$(".body").scrollTop=0;return}
  if(d.since){S.a.since=d.since;saveA();keepScroll();return}
  if(d.event){S.a.event=d.event;saveA();keepScroll();return}
  if("madd" in d){S.mediaAdd=true;S.mediaTek=false;keepScroll();return}
  if("mcancel" in d){S.mediaAdd=false;S.mediaTek=false;keepScroll();return}
  if("tekenfoto" in d){S.mediaAdd=true;S.mediaTek=true;go("media");return}
  if("tekenuitleg" in d){S.tekenOpen=true;go("dag");setTimeout(()=>{const x=$(".teken");if(x)x.scrollIntoView({block:"start"})},50);return}
  if("msave" in d){const f=$("#m_file").files[0];if(!f){toast("Kies eerst een foto of filmpje");return}if(f.size>200*1024*1024){toast("Dit bestand is te groot");return}
    const o={id:Date.now()+"",kid:CUR,date:$("#m_date").value||today(),text:$("#m_text").value.trim(),type:f.type.startsWith("video")?"video":"foto",blob:f};
    (VC.dk?encRec(o):Promise.resolve(o)).then(r=>MDB.put(r)).then(()=>{S.mediaAdd=false;S.media=null;toast("Bewaard op je telefoon");loadMedia()}).catch(()=>toast("Bewaren lukt niet in deze browser"));return}
  if(d.mview){S.mview=d.mview;S.mdel=null;keepScroll();return}
  if("mclose" in d){S.mview=null;S.mdel=null;keepScroll();return}
  if(d.mdel){S.mdel=d.mdel;keepScroll();return}
  if(d.mdelyes){MDB.del(d.mdelyes).then(()=>{S.mview=null;S.mdel=null;S.media=null;loadMedia();toast("Gewist")});return}
  if(d.pin!==undefined&&S.pad){pinKey(d.pin);return}
  if("pindel" in d&&S.pad){S.pad.val=S.pad.val.slice(0,-1);render();return}
  if("forgot" in d){S.forgot=true;S.resErr="";render();return}
  if("forgotwipeask" in d){S.forgot="wipe";render();return}
  if("resuse" in d){const v=($("#resin").value||"").trim().toUpperCase().replace(/\s/g,"");const v2=v.includes("-")?v:v.slice(0,4)+"-"+v.slice(4);S.busy=true;S.resErr="";render();tryUnlock(v2,"r").then(ok=>{S.busy=false;if(ok){S.locked=false;S.forgot=false;S.view="privacy";S.hist=[["start",1]];S.pad={mode:"set1",val:""};render();toast("Gelukt! Kies nu een nieuwe code.")}else{S.resErr="Deze reservecode klopt niet. Kijk nog eens goed, let op letters en cijfers.";render()}});return}
  if("resdone" in d){const h=$("#pinhint");try{const v=h?h.value.trim():"";if(v)localStorage.setItem(HINT_KEY,v);else localStorage.removeItem(HINT_KEY)}catch(e){}S.reserve=null;keepScroll();toast("Fijn. Bewaar de reservecode goed.");return}
  if("resprint" in d){printOut("Reservecode Wegwijs in Limburg",`<p>Ben je je code vergeten? Open de app, tik op <b>Code vergeten?</b> en vul deze reservecode in:</p><p style="font-size:26pt;font-weight:700;letter-spacing:.1em;margin:16px 0">${S.reserve}</p><p>Bewaar dit papier op een veilige plek.</p>`);return}
  if("forgotback" in d){S.forgot=false;S.pad={mode:"unlock",val:""};render();return}
  if("forgotwipe" in d){store.clear();MDB.wipe();location.reload();return}
  if("pinset" in d){S.pad={mode:"set1",val:""};keepScroll();return}
  if("pincancel" in d){S.pad=null;keepScroll();return}
  if("pinoff" in d){S.pinOffAsk=true;keepScroll();return}
  if("pinoffno" in d){S.pinOffAsk=false;keepScroll();return}
  if("pinoffyes" in d){S.pinOffAsk=false;S.busy=true;keepScroll();disableVault().then(()=>{S.busy=false;S.pad=null;reinitData();keepScroll();toast("Code staat uit. Je gegevens zijn niet meer versleuteld.")});return}
  if("lock" in d){lockNow().then(()=>{S.locked=true;S.forgot=false;S.pad={mode:"unlock",val:""};S.view="start";S.hist=[];render()});return}
  if(d.sterk){const a=S.strong.sterk;S.strong.sterk=a.includes(d.sterk)?a.filter(x=>x!==d.sterk):[...a,d.sterk];store.set("strong",S.strong);keepScroll();return}
  if("addsterk" in d){const v=$("#sterknew").value.trim();if(!v)return;if(!S.strong.sterk.includes(v))S.strong.sterk.push(v);store.set("strong",S.strong);keepScroll();return}
  if(d.leuk){const a=S.strong.leuk||[];S.strong.leuk=a.includes(d.leuk)?a.filter(x=>x!==d.leuk):[...a,d.leuk];store.set("strong",S.strong);keepScroll();return}
  if("addleuk" in d){const v=$("#leuknew").value.trim();if(!v)return;S.strong.leuk=S.strong.leuk||[];if(!S.strong.leuk.includes(v))S.strong.leuk.push(v);store.set("strong",S.strong);keepScroll();return}
  if("addstap" in d){const v=$("#stapnew").value.trim();if(!v){toast("Schrijf eerst wat er beter ging");return}S.strong.stappen.push({date:today(),text:v});store.set("strong",S.strong);keepScroll();toast("Mooi! Bewaard.");return}
  if(d.reqfor){S.reqFor=d.reqfor;keepScroll();return}
  if("cancelreq" in d){S.reqFor=null;keepScroll();return}
  if(d.savereq){const k=d.savereq,w=$("#rq_wat").value.trim();if(!w){toast("Schrijf eerst op wat je hebt aangevraagd");return}S.tries.unshift({id:Date.now(),org:k,wat:w,wie:ORG[k][0],date:$("#rq_date").value||today(),exp:$("#rq_exp").value||"",reactie:"",st:"wacht"});store.set("tries",S.tries);S.reqFor=null;keepScroll();toast("Bewaard. Je ziet het ook bij Wat is al geprobeerd.");return}
  if(d.tryans){S.tryAns=+d.tryans;keepScroll();setTimeout(()=>{const a=$("#ans_txt");if(a)a.focus({preventScroll:true})},30);return}
  if("cancelans" in d){S.tryAns=null;keepScroll();return}
  if(d.saveans){const t=S.tries.find(x=>String(x.id)===d.saveans);if(t){t.reactie=$("#ans_txt").value.trim();t.st=t.reactie?"klaar":"wacht";store.set("tries",S.tries)}S.tryAns=null;keepScroll();toast("Bewaard");return}
  if(d.reqst){const [id,st]=d.reqst.split(":");const t=S.tries.find(x=>String(x.id)===id);if(t){t.st=st;store.set("tries",S.tries)}keepScroll();return}
  if(d.kid&&+d.kid===CUR){S.renamingKid=true;S.addingKid=false;render();const i=$("#renkid");if(i)i.focus();return}
  if("renkid" in d){S.renamingKid=true;S.addingKid=false;render();const i=$("#renkid");if(i)i.focus();return}
  if("cancelren" in d){S.renamingKid=false;render();return}
  if("saveren" in d){const n=($("#renkid").value||"").trim();const me=KIDS.find(k=>k.id===CUR);if(me){me.name=n;store.set("kids",KIDS)}S.nick=n;store.set("nick",n);S.renamingKid=false;render();toast(n?"Naam bewaard":"Naam gewist");return}
  if(d.kid){S.renamingKid=false;CUR=+d.kid;store.set("cur",CUR);loadKid();S.addingKid=false;render();$(".body").scrollTop=0;toast("Nu over "+kidName(KIDS.find(k=>k.id===CUR)));return}
  if("addkid" in d){S.renamingKid=false;S.addingKid=true;keepScroll();setTimeout(()=>{const i=$("#newkid");if(i)i.focus()},50);return}
  if("cancelkid" in d){S.addingKid=false;keepScroll();return}
  if("savekid" in d){const n=($("#newkid").value||"").trim();const id=Math.max(...KIDS.map(k=>k.id))+1;KIDS.push({id,name:n});store.set("kids",KIDS);CUR=id;store.set("cur",CUR);loadKid();S.nick=n;store.set("nick",n);S.addingKid=false;S.view="start";S.hist=[];render();toast((n||"Nieuw kind")+" is toegevoegd. Kies de school en de leeftijd.");return}
  if(d.delkid){const id=+d.delkid;if(KIDS.length<2)return;PERKID.forEach(k=>store.del("wws_"+(id===1?k:"k"+id+"_"+k)));MDB.all().then(async a=>{for(const r of a){const m=await mediaMeta(r);if(m&&m.kid===id)await MDB.del(r.id)}}).catch(()=>{});KIDS=KIDS.filter(k=>k.id!==id);store.set("kids",KIDS);if(CUR===id){CUR=KIDS[0].id;store.set("cur",CUR);loadKid()}render();toast("Gewist van deze telefoon");return}
  if(d.mood){const [p,m]=d.mood.split(":");const k=dayKey(0);const x=S.days[k]||{};x[p]=x[p]===m?undefined:m;delete x.ex;S.days[k]=x;store.set("days",S.days);keepScroll();return}
  if("savedag" in d){const k=dayKey(0);const x=S.days[k]||{};x.t=($("#dagtxt")||{}).value||"";delete x.ex;S.days[k]=x;store.set("days",S.days);keepScroll();toast("Bewaard. Fijn dat je het bijhoudt.");return}
  if("clearexdag" in d){Object.keys(S.days).forEach(k=>{if(S.days[k].ex)delete S.days[k]});store.set("days",S.days);render();return}
  if("dagtodos" in d){const nm=v=>v?MOODS.find(m=>m[0]===v)[1].toLowerCase():"-";const L=[...Array(14)].map((_,i)=>dayKey(i)).filter(x=>S.days[x]).reverse();addDos("thuis","Dagcheck "+L.length+" dagen. "+L.map(x=>{const v=S.days[x];return fmt(x)+": ochtend "+nm(v.o)+", school "+nm(v.s)+", avond "+nm(v.a)+(v.t?" ("+v.t+")":"")}).join("; ")+".");toast("Gezet in je dossier.");return}
  if("remtoggle" in d){S.rem.on=!S.rem.on;store.set("rem",S.rem);keepScroll();toast(S.rem.on?"Herinnering aan, om "+S.rem.time+" uur.":"Herinnering uit.");return}
  if(d.stepundo){S.a.asked=(S.a.asked||[]).filter(x=>x!==d.stepundo);saveA();keepScroll();toast("Stap teruggezet.");return}
  if(d.print){printWhat(d.print);return}
  if(d.printsel){S.psel={[d.printsel]:1};go("afdruk");return}
  if("sharepdf" in d){sharePdf();return}
  if("savepdf" in d){savePdf(pdfFromPaper());return}
  if("printnow" in d){const sel=PARTS.filter(p=>S.psel[p[0]]);printOut(sel.length===1?sel[0][1]:"Mijn dossier",sel.map(p=>partHtml(p[0])).join(""));return}
  if(d.stepdone){const a=S.a.asked||[];if(!a.includes(d.stepdone))S.a.asked=[...a.filter(x=>x!=="niemand"),d.stepdone];saveA();keepScroll();toast("Goed gedaan! Schrijf op wat er is afgesproken.");return}
  if(d.asked){let a=S.a.asked||[];if(d.asked==="niemand")a=a.includes("niemand")?[]:["niemand"];else{a=a.filter(x=>x!=="niemand");a=a.includes(d.asked)?a.filter(x=>x!==d.asked):[...a,d.asked]}S.a.asked=a;saveA();keepScroll();return}
  if(d.pick!==undefined){S.school=SCHOOLS[+d.pick];store.set("school",S.school);S.q="";S.changing=false;if(S.view==="start"){render();$(".body").scrollTop=0}else keepScroll();toast("School onthouden");return}
  if("skipschool" in d){S.skipSchool=true;render();return}
  if("reschool" in d){S.school=null;store.set("school",null);S.skipSchool=false;S.changing=false;render();return}
  if("change" in d){S.changing=true;keepScroll();const i=$("#schoolq");if(i)i.focus();return}
  if(d.age){S.age=d.age;store.set("age",S.age);keepScroll();return}
  if(d.topic!==undefined){S.topic=d.topic===""?null:+d.topic;if(S.view!=="topics")go("topics");else{render();$(".body").scrollTop=0}return}
  if(d.hbr){S.hbr=d.hbr;keepScroll();return}
  if("agenda" in d){const v=d.agenda||"";const k=v.indexOf("|");if(k<8){toast("Geen datum gevonden");return}giveIcs([{date:v.slice(0,k),title:v.slice(k+1),desc:"Uit Wegwijs in Limburg."}],"afspraak");return}
  if("hwcal" in d){S.hwcal=!S.hwcal;keepScroll();return}
  if("hwcalforget" in d){const wk=hwWeek(S.hwoff||0),have=new Set(hwBlocks(wk).map(hwSlot));S.hw.cal=Object.fromEntries(Object.entries(S.hw.cal||{}).filter(([k])=>have.has(k)));store.set("hw",S.hw);keepScroll();return}
  if("hwcalgo" in d){const E=hwEvents(hwWeek(S.hwoff||0)).filter(e=>S.hwcalsel[e.key]??(e.st==="in"?0:1));S.hw.cal=S.hw.cal||{};S.hw.caldl=S.hw.caldl||{};E.forEach(e=>{if(e.blk)S.hw.cal[hwSlot(e.blk)]=hwSig(e.blk);else S.hw.caldl[e.key.slice(1)]=1});store.set("hw",S.hw);S.hwcalsel={};setTimeout(keepScroll,300);giveIcs(E,"planning-"+(S.nick||"week").replace(/[^\p{L}\p{N}]/gu,""));return}
  if(d.tf){S.tfilter=d.tf;render();return}
  if(d.regio){S.regio=d.regio;render();return}
  if(d.dtab){S.dtab=d.dtab;render();return}
  if(d.hwstep){const a=S.hw.steps||[];if(!a.includes(d.hwstep))S.hw.steps=[...a,d.hwstep];S.hwopen=null;store.set("hw",S.hw);keepScroll();toast("Goed gedaan! Schrijf op wat er is afgesproken.");return}
  if(d.hwunstep){const i=HW_STEPS.findIndex(x=>x[0]===d.hwunstep);S.hw.steps=(S.hw.steps||[]).filter(x=>HW_STEPS.findIndex(y=>y[0]===x)<i);store.set("hw",S.hw);keepScroll();return}
  if(d.hwopen!==undefined){S.hwopen=d.hwopen||null;keepScroll();return}
  if(d.hwtab){S.hwtab=d.hwtab;S.hwkid=false;render();$(".body").scrollTop=0;return}
  if(d.hwoff!==undefined){S.hwoff=+d.hwoff;keepScroll();return}
  if("hwkid" in d){S.hwkid=!S.hwkid;render();$(".body").scrollTop=0;return}
  if("hwnew" in d){S.hwnewo=!S.hwnewo;keepScroll();return}
  if(d.hwk){S.hwf.k=d.hwk;S.hwf.wat="";S.hwf.min=d.hwk==="samen"?15:Math.min(10,hwAgeMin());keepScroll();return}
  if(d.hwday!==undefined){const i=+d.hwday,a=S.hwf.days;S.hwf.days=a.includes(i)?a.filter(x=>x!==i):[...a,i];keepScroll();return}
  if(d.hwwat){S.hwf.wat=d.hwwat;keepScroll();return}
  if(d.hwwhen){S.hwf.when=S.hwf.when===d.hwwhen&&!S.hwf.tijd?"":d.hwwhen;S.hwf.tijd="";keepScroll();return}
  if(d.hwmin){S.hwf.min=+d.hwmin;keepScroll();return}
  if("hwadd" in d){const f=S.hwf;const w=$("#hwwat");if(w)f.wat=w.value.trim();
    if(!f.days.length){toast("Kies eerst een dag");return}if(!f.wat){toast("Kies eerst wat");return}
    const wk=hwWeek(S.hwoff||0);const L=S.hw.w[wk]=S.hw.w[wk]||[];
    f.days.forEach(i=>L.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),d:i,k:f.k,wat:f.wat,min:f.min,when:f.tijd?"":f.when,tijd:f.tijd||""}));
    store.set("hw",S.hw);f.days=[];f.wat="";S.hwnewo=false;toast("In de planning gezet");keepScroll();return}
  if(d.hwdone){const wk=hwWeek(S.hwoff||0);const o=S.hw.done[wk]=S.hw.done[wk]||{};if(o[d.hwdone])delete o[d.hwdone];else{o[d.hwdone]=true;toast("Gedaan! Goed zo.")}store.set("hw",S.hw);keepScroll();return}
  if(d.hwdel){const wk=hwWeek(S.hwoff||0);S.hw.w[wk]=hwBlocks(wk).filter(b=>b.id!==d.hwdel);store.set("hw",S.hw);keepScroll();return}
  if("hwcopy" in d){const off=S.hwoff||0;S.hw.w[hwWeek(off)]=hwBlocks(hwWeek(off-1)).map(b=>({...b,id:Date.now().toString(36)+Math.random().toString(36).slice(2,6)}));store.set("hw",S.hw);toast("Overgenomen. Pas aan wat deze week anders is.");keepScroll();return}
  if("hwex" in d){const m=Math.min(10,hwAgeMin()),id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    S.hw.w[hwWeek(S.hwoff||0)]=[{d:0,k:"leren",wat:"Lezen",min:m,when:"Na school"},{d:0,k:"samen",wat:"Samen spelen",min:15,when:"Na het eten"},{d:1,k:"leren",wat:"Tafels",min:m,when:"Na school"},{d:2,k:"samen",wat:"Buiten wandelen",min:30,when:"Na school"},{d:3,k:"leren",wat:"Lezen",min:m,when:"Voor het eten"},{d:4,k:"samen",wat:"Voorlezen",min:15,when:"Voor het slapen"},{d:5,k:"samen",wat:"Samen koken",min:60,when:"Voor het eten"}].map(b=>({...b,id:id(),tijd:""}));
    store.set("hw",S.hw);toast("Voorbeeld ingevuld. Pas het aan zoals het past.");keepScroll();return}
  if(d.hwprijs){S.hw.prijs=S.hw.prijs===d.hwprijs?"":d.hwprijs;store.set("hw",S.hw);keepScroll();return}
  if("hwdladd" in d){const w=$("#hwdlwat").value.trim(),dt=$("#hwdldate").value;if(!w){toast("Schrijf eerst wat er af moet");return}if(!dt){toast("Kies eerst een datum");return}
    S.hw.dl.push({id:Date.now().toString(36),wat:w,date:dt});store.set("hw",S.hw);keepScroll();return}
  if(d.hwdldel){S.hw.dl=S.hw.dl.filter(x=>x.id!==d.hwdldel);store.set("hw",S.hw);keepScroll();return}
  if(d.dt2){S.dt2=d.dt2;S.mview=null;render();$(".body").scrollTop=0;return}
  if("add" in d){S.adding=true;render();return}
  if("cancel" in d){S.adding=false;render();return}
  if(d.ntype){S.newType=d.ntype;const txt=$("#ntext").value;render();$("#ntext").value=txt;return}
  if("savenew" in d){const txt=$("#ntext").value.trim();if(!txt){toast("Schrijf eerst iets op");return}addDos(S.newType,txt,$("#ndate").value);S.adding=false;render();toast("Bewaard");return}
  if("clearex" in d){S.dos=S.dos.filter(i=>!i.ex);S.tries=S.tries.filter(i=>!i.ex);store.set("dos",S.dos);store.set("tries",S.tries);render();return}
  if("addtry" in d){S.addingTry=true;render();return}
  if("canceltry" in d){S.addingTry=false;render();return}
  if("savetry" in d){const w=$("#t_wat").value.trim();if(!w){toast("Schrijf eerst op wat je vroeg");return}S.tries.unshift({id:Date.now(),wat:w,wie:$("#t_wie").value.trim()||"onbekend",date:$("#t_date").value||today(),reactie:$("#t_reactie").value.trim(),st:$("#t_reactie").value.trim()?"klaar":"wacht"});store.set("tries",S.tries);S.addingTry=false;render();toast("Bewaard");return}
  if(d.who){S.who=d.who;render();return}
  if("savegesprek" in d){const a=$("#gafspr").value.trim();addDos("gesprek","Gesprek met "+WHO[S.who].toLowerCase()+"."+(a?" Afspraken: "+a:""));S.dt2="notes";go("dossier");toast("Bewaard in je dossier");return}
  if("copygesprek" in d){const qs=GQ[S.who].filter((q,i)=>S.checks[S.who+i]);copy("Mijn vragen voor het gesprek ("+WHO[S.who].toLowerCase()+"):\n- "+(qs.length?qs:GQ[S.who]).join("\n- "));return}
  if(d.to){S.to=d.to;render();return}
  if(d.copyid){copy($("#"+d.copyid).value);return}
  if("tried" in d){S.tries.unshift({id:Date.now(),wat:"Brief gestuurd met verzoek om ondersteuning",wie:TO[S.to][0],date:today(),reactie:"",st:"wacht"});store.set("tries",S.tries);toast("Staat bij Wat is al geprobeerd?");return}
  if("savenick" in d){S.nick=$("#nick").value.trim();store.set("nick",S.nick);const me=KIDS.find(k=>k.id===CUR);if(me){me.name=S.nick;store.set("kids",KIDS)}toast("Bijnaam bewaard");return}
  if("wipe" in d){S.confirmWipe=true;render();return}
  if("wipeno" in d){S.confirmWipe=false;render();return}
  if("wipeyes" in d){store.clear();MDB.wipe();S.media=null;S.strong={sterk:[],stappen:[]};S.pad=null;CUR=1;KIDS=[{id:1,name:""}];S.days={};S.dos=[];S.tries=[];S.a={asked:[]};S.nick="";S.school=null;S.heard={};S.confirmWipe=false;render();toast("Alles is gewist");return}
  if(d.theme2){S.theme=d.theme2;render();return}
  if(d.heard){S.heard[d.heard]=!S.heard[d.heard];store.set("heard",S.heard);render();return}
  if("senddeel" in d){toast("In de app gaat dit naar de redactie");return}
});
function keepScroll(){const y=$(".body").scrollTop;render();const b=$(".body");b.style.scrollBehavior="auto";b.scrollTop=y;b.style.scrollBehavior=""}
document.addEventListener("change",e=>{
  const d=e.target.dataset;
  if(d.chk) S.checks[d.chk]=e.target.checked;
  if(d.hwnote){S.hw.notes=S.hw.notes||{};S.hw.notes[d.hwnote]=e.target.value.trim();store.set("hw",S.hw);toast("Bewaard")}
  if(e.target.id==="hwafspr"){S.hw.afspraak=e.target.value.trim();store.set("hw",S.hw);toast("Bewaard")}
  if(e.target.id==="hwtijd"){S.hwf.tijd=e.target.value;if(S.hwf.tijd)S.hwf.when="";keepScroll()}
  if(e.target.id==="hwprijs"){const v=e.target.value.trim();if(v){S.hw.prijs=v;store.set("hw",S.hw);keepScroll()}}
  if(e.target.id==="remtime"){S.rem.time=e.target.value||"20:00";store.set("rem",S.rem);toast("Herinnering om "+S.rem.time+" uur.")}
  if("dc" in d){$("[data-senddeel]").disabled=![...document.querySelectorAll("[data-dc]")].every(x=>x.checked)}
});
document.addEventListener("input",e=>{
  const d=e.target.dataset;
  if(d.f){S.a[d.f]=e.target.value;saveA(); if(S.view==="flow"&&S.step===1){const b=$("[data-next]");if(b)b.textContent=e.target.value?"Volgende":"Overslaan"}}
  if(e.target.id==="bday"){S.bday=e.target.value;store.set("bday",S.bday);keepScroll();return}
  if(e.target.id==="hwwat"){S.hwf.wat=e.target.value}
  if(e.target.id==="schoolq"){S.q=e.target.value;$("#schoolres").innerHTML=schoolRes()}
});
function addDos(type,text,date){S.dos.push({id:Date.now()+Math.random(),type,date:date||today(),text});store.set("dos",S.dos)}
function copy(txt){
  const fail=()=>toast("Kopiëren lukt hier niet. Selecteer de tekst zelf.");
  try{navigator.clipboard.writeText(txt).then(()=>toast("Gekopieerd"),fail)}catch(e){fail()}
}
document.addEventListener("change",e=>{const c=e.target.dataset&&e.target.dataset.hwcalk;if(c){S.hwcalsel[c]=e.target.checked?1:0;return}});
document.addEventListener("change",e=>{const k=e.target.dataset&&e.target.dataset.psel;if(!k)return;S.psel[k]=e.target.checked?1:0;keepScroll()});
/* Opstartbeeld: eerst loopt de blauwe weg het beeld in, dan verschijnen ouder en kind, dan de naam. Alleen bij het openen van de app, ca. 3 seconden. Tik = meteen weg. */
function showSplash(){const host=document.querySelector(".phone")||document.body;const el=document.createElement("div");el.className="splash";el.setAttribute("role","img");el.setAttribute("aria-label","Wegwijs in Limburg");
  el.innerHTML=`<div class="sp-in"><div class="sp-merk"><img class="sp-weg licht" src="img/merk-weg.png" alt=""><img class="sp-fig licht" src="img/merk-figuren.png" alt=""><img class="sp-weg donker" src="img/merk-weg-wit.png" alt=""><img class="sp-fig donker" src="img/merk-figuren-wit.png" alt=""></div><div class="sp-t"><div class="sp-naam">Wegwijs<span>in Limburg</span></div></div><div class="sp-t sp-zin">Een steun en een weg,<br>voor jou en je kind.<i class="sp-streep"></i></div></div>`;
  let t;const weg=()=>{clearTimeout(t);el.classList.add("weg");setTimeout(()=>el.remove(),600)};el.addEventListener("click",weg);host.appendChild(el);t=setTimeout(weg,3500)}
showSplash();
/* OK / Enter op het toetsenbord van de telefoon: bewaar de naam van het kind. */
document.addEventListener("keydown",e=>{if(e.key!=="Enter"||e.isComposing)return;const id=e.target&&e.target.id;const knop=id==="newkid"?"[data-savekid]":id==="renkid"?"[data-saveren]":null;if(!knop)return;e.preventDefault();const b=document.querySelector(knop);if(b){e.target.blur();b.click()}});
render();
if("serviceWorker" in navigator&&location.protocol==="https:") addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
