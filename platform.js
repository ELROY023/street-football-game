/* The game asks window.claude.use() for three services: 'user', 'db' and 'room'.
   On this site they are backed by Google sign-in and the Firebase Realtime Database. */
(()=>{
const cfg=window.FIREBASE_CONFIG||{},on=!!(cfg.apiKey&&cfg.databaseURL),emu=location.hostname=='localhost'&&/[?&]emu\b/.test(location.search);
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
/* Google refuses to sign people in inside the browsers of WhatsApp, Instagram and similar apps */
const inApp=/FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|musical_ly|BytedanceWebview|; wv\)/i.test(navigator.userAgent);
let A,D,auth,db,uid='',closing=false;
const boot=on?(async()=>{const[a,b,c]=await Promise.all([import('./vendor/firebase-app.js'),import('./vendor/firebase-auth.js'),import('./vendor/firebase-database.js')]);A=b;D=c;const app=a.initializeApp(cfg);auth=A.initializeAuth(app,{persistence:A.browserLocalPersistence,popupRedirectResolver:A.browserPopupRedirectResolver});auth.languageCode='he';db=D.getDatabase(app);if(emu){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});D.connectDatabaseEmulator(db,'127.0.0.1',9000)}await auth.authStateReady();uid=auth.currentUser?auth.currentUser.uid:'';
  /* progress left on this device by another account must not flow into this one */
  if(uid&&LS.get('slil-uid')!=uid){await adopt(uid);location.reload();await new Promise(()=>{})}
  return true})():Promise.resolve(false);
boot.catch(e=>console.warn('sign-in service',e));
const R=p=>D.ref(db,p);
/* first visit of an account on this device: its saved career wins; a new account keeps what was played as a guest */
async function adopt(id){const s=await D.get(R('saves/'+id));if(s.exists())LS.set('slil',s.val().j);else if(LS.get('slil-uid'))LS.del('slil');LS.set('slil-uid',id);LS.del('slil-guest')}
const doc=p=>{const m=/^data\/users\/([^/]+)\/save$/.exec(p),snap=(id,v)=>({id,exists:v!=null,data:()=>v,metadata:{fromCache:false}});
  return m?{get:async()=>{const v=(await D.get(R('saves/'+m[1]))).val();return snap('save',v?JSON.parse(v.j):null)},set:async v=>{if(closing)return;await D.set(R('saves/'+m[1]),{j:JSON.stringify(v),t:v.t||0})}}
  :{get:async()=>snap(p.split('/').pop(),(await D.get(R(p))).val()),set:async v=>{if(!closing)await D.set(R(p),v)}}};
const DB={doc,collection:c=>({orderBy:k=>({limit:n=>({get:async()=>{const s=await D.get(D.query(R(c),D.orderByChild(k),D.limitToLast(n))),docs=[];s.forEach(x=>{docs.unshift({id:x.key,data:()=>x.val()})});return{docs}}})})})};
const USER={id:async()=>uid,canEdit:async()=>(await D.get(R('admins/'+uid))).val()===true};
/* ---------- rooms: rooms/<name>/<page>/{u: account, d: {field: json}} ---------- */
const PID=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
function mk(name){const at=`rooms/${name}`,mine={},dirty=new Set,ps=new Map,hs=new Set,offs=[];let live=false,closed=false,timer=0,snap=[],ch=null,first;const ready=new Promise((a,b)=>first=[a,b]);
  const peer=(id,pr)=>Object.freeze({peer:id,by:null,isMe:id==PID,sameTab:id==PID,kind:'viewer',guest:false,presence:Object.freeze(pr),updatedAt:Date.now()});
  const self=()=>{ps.set(PID,peer(PID,{...mine}));snap=[...ps.values()]};self();
  const note=(k,id,p)=>{if(!ch){ch={joined:new Map,updated:new Map,left:new Map};queueMicrotask(()=>{const c=ch;ch=null;if(closed)return;const o={peers:snap,joined:[...c.joined.values()],updated:[...c.updated.values()],left:[...c.left.values()]};hs.forEach(h=>h.f(o))})}if(k=='updated'&&ch.joined.has(id))k='joined';if(k=='left'){ch.joined.delete(id);ch.updated.delete(id)}ch[k].set(id,p);snap=[...ps.values()]};
  const raw=new Map,take=(s,kind)=>{const id=s.key;if(id==PID||closed)return;const d=(s.val()||{}).d||{},o=raw.get(id)||{},pr={};for(const k in d){if(o[k]&&o[k][0]===d[k])pr[k]=o[k][1];else try{pr[k]=JSON.parse(d[k])}catch(e){continue}o[k]=[d[k],pr[k]]}raw.set(id,o);const p=peer(id,pr);ps.set(id,p);note(kind,id,p)};
  const bad=e=>{if(closed)return;const c={code:/permission/i.test(e.code||e.message)?'not_permitted':'upstream_error',message:String(e.message||e)};first[1](c);if(name!='lobby'){close();hs.forEach(h=>h.e&&h.e(c))}else console.warn('lobby',c)};
  const mineAt=R(`${at}/${PID}`),whole=()=>({u:uid,...(Object.keys(mine).length?{d:Object.fromEntries(Object.entries(mine).map(([k,v])=>[k,JSON.stringify(v)]))}:{})});
  /* after a dropped connection the server has already removed this page, so everything is written again */
  offs.push(D.onValue(R('.info/connected'),s=>{live=false;if(s.val()!==true||closed)return;(async()=>{await D.onDisconnect(mineAt).remove();if(closed)return;dirty.clear();const w=D.set(mineAt,whole());live=true;await w;first[0]()})().catch(bad)}));
  offs.push(D.onChildAdded(R(at),s=>take(s,ps.has(s.key)?'updated':'joined'),bad),D.onChildChanged(R(at),s=>take(s,'updated')),D.onChildRemoved(R(at),s=>{const p=ps.get(s.key);if(!p||s.key==PID)return;ps.delete(s.key);raw.delete(s.key);note('left',s.key,p)}));
  const flush=()=>{timer=0;if(!live||closed||!dirty.size)return;const u={};for(const k of dirty)u[`d/${k}`]=k in mine?JSON.stringify(mine[k]):null;dirty.clear();D.update(mineAt,u).catch(e=>console.warn('room write',e.code||e))};
  function close(){if(closed)return;closed=true;live=false;clearTimeout(timer);offs.forEach(f=>f());D.onDisconnect(mineAt).cancel().catch(()=>{});D.remove(mineAt).catch(()=>{})}
  return{name,ready,presence:async o=>{if(closed)throw{code:'invalid_argument'};for(const k in o){if(o[k]===null){if(k in mine){delete mine[k];dirty.add(k)}}else if(JSON.stringify(o[k])!==JSON.stringify(mine[k])){mine[k]=JSON.parse(JSON.stringify(o[k]));dirty.add(k)}}self();if(dirty.size&&!timer)timer=setTimeout(flush,8)},peers:()=>snap,onPeers:(f,e)=>{const h={f,e};hs.add(h);queueMicrotask(()=>hs.has(h)&&f({peers:snap,joined:snap,left:[],updated:[]}));return()=>hs.delete(h)},leave:async()=>close()}}
let lobby=null;const ROOM=()=>{if(!lobby){lobby=mk('lobby');lobby.ready.catch(()=>{});lobby.join=async n=>{const r=mk(n);let t;try{await Promise.race([r.ready,new Promise((_,j)=>t=setTimeout(()=>j({code:'upstream_error'}),10000))])}catch(e){r.leave();throw e}finally{clearTimeout(t)}return r}}return lobby};
window.claude={use:async n=>{if(!await boot.catch(()=>false)||!uid)return null;return n=='user'?USER:n=='db'?DB:n=='room'?ROOM():null}};
/* ---------- account ---------- */
const ERR={'auth/popup-blocked':'הדפדפן חסם את חלון הכניסה. צריך לאשר חלונות קופצים ולנסות שוב.','auth/network-request-failed':'אין חיבור לאינטרנט. כדאי לנסות שוב.','auth/unauthorized-domain':'הכתובת של האתר עוד לא אושרה ב-Firebase (Authentication, Settings, Authorized domains).','auth/operation-not-allowed':'הכניסה עם גוגל עוד לא הופעלה ב-Firebase.','auth/configuration-not-found':'הכניסה עם גוגל עוד לא הופעלה ב-Firebase.'};
const quiet=e=>['auth/popup-closed-by-user','auth/cancelled-popup-request','auth/user-cancelled'].includes(e.code);
async function login(cred){if(!on)return'הכניסה עם גוגל עוד לא הוגדרה באתר.';if(!auth)return'שירות הכניסה עוד נטען. כדאי לנסות שוב בעוד רגע.';try{const r=cred?await A.signInWithCredential(auth,A.GoogleAuthProvider.credential(cred)):await A.signInWithPopup(auth,new A.GoogleAuthProvider);await adopt(r.user.uid);location.reload();return''}catch(e){if(quiet(e))return'';console.warn('login',e);return ERR[e.code]||'הכניסה לא הצליחה. כדאי לנסות שוב.'}}
const wipe=()=>{LS.del('slil');LS.del('slil-uid');LS.del('slil-guest');LS.del('slil-ent')};
/* the last seconds of play may not have reached the server yet, so save once more before leaving; if that fails, stay */
async function logout(){try{const j=LS.get('slil');if(j){const v=JSON.parse(j);if(v.reg)await Promise.race([D.set(R('saves/'+uid),{j,t:v.t||0}),new Promise((_,x)=>setTimeout(()=>x(Error('slow')),6000))])}if(lobby)await lobby.leave();await A.signOut(auth);wipe();location.reload();return''}catch(e){console.warn('logout',e);return'לא הצלחנו לשמור לפני היציאה. כדאי לבדוק את החיבור ולנסות שוב.'}}
async function erase(){closing=true;try{const u=auth.currentUser;if(Date.now()-new Date(u.metadata.lastSignInTime)>4*60e3)await A.reauthenticateWithPopup(u,new A.GoogleAuthProvider);if(lobby)await lobby.leave();await D.remove(R('leaders/'+uid));await D.remove(R('saves/'+uid));await D.remove(R('entitlements/'+uid)).catch(e=>console.warn('entitlements',e));await A.deleteUser(u);wipe();location.reload();return''}catch(e){closing=false;if(quiet(e))return'המחיקה בוטלה.';console.warn('erase',e);return'המחיקה לא הושלמה. כדאי לנסות שוב.'}}
/* for store.js: a proof of who is asking, and a live list of what the account bought */
const token=()=>auth.currentUser.getIdToken(),owned=async f=>{if(!await boot.catch(()=>false)||!uid)return;D.onValue(R(`entitlements/${uid}/p`),s=>f(s.val()),e=>console.warn('entitlements',e.code||e))};
/* upright view on a wide computer screen: tall.html shows this same page in a phone-shaped frame */
const framed=window!==window.top,wide=!matchMedia('(pointer:coarse)').matches;
function tall(v){v?LS.set('slil-tall','1'):LS.del('slil-tall');window.top.location.href=(v?'tall.html':'./')+location.search}
if(!framed&&wide&&LS.get('slil-tall')&&innerWidth>innerHeight){location.replace('tall.html'+location.search);return}
window.SITE={framed,wide,tall,on,token,owned,inApp,login,logout,erase,get uid(){return uid},get mail(){return auth&&auth.currentUser&&auth.currentUser.email||''},link:location.origin+location.pathname};
/* ---------- welcome screen ---------- */
const G='<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.600 1.200 9.100 3.600l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.100C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-7.900-6.200a24 24 0 0 0 0 21.500z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg>';
async function gate(force){if(document.getElementById('gate'))return;if(!force){if(LS.get('slil-guest'))return;await boot.catch(()=>false);if(uid)return}
  const g=document.createElement('div');g.id='gate';g.setAttribute('role','dialog');g.setAttribute('aria-modal','true');g.setAttribute('aria-label','כניסה למשחק');g.innerHTML=`<div><b class="gt">כדורגל רחוב</b><p>נכנסים עם חשבון גוגל כדי לשחק עם חברים, להופיע בטבלת המובילים ולשמור את ההתקדמות בכל מכשיר.</p>${inApp?'<p class="ge">הדף נפתח בתוך אפליקציה, וגוגל לא מאפשרת להיכנס מכאן. צריך לפתוח את התפריט ולבחור "פתיחה בדפדפן".</p>':''}<button class="gg" ${on?'':'disabled'}>${G}<span>כניסה עם Google</span></button><p class="ge" role="alert">${on?'':'הכניסה עם גוגל עוד לא הוגדרה באתר.'}</p><button class="gs">לשחק בלי חשבון, מול המחשב</button><p style="font-size:15px">מי שנכנס למשחק מסכים לתקנון.</p><p><a href="terms.html">תקנון</a><a href="help.html">איך משחקים</a><a href="privacy.html">פרטיות</a></p></div>`;document.body.append(g);
  const b=g.querySelector('.gg'),e=g.querySelector('[role=alert]');b.onclick=async()=>{b.disabled=true;e.textContent='';const t=await login();e.textContent=t;b.disabled=false};g.querySelector('.gs').onclick=()=>{LS.set('slil-guest','1');g.remove()};b.focus()}
SITE.gate=gate;gate();
})();
