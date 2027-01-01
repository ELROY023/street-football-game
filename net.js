/* Rooms: people who have the page open play one match together.
   The player who opened the room runs the match; everyone else sends buttons and draws what comes back.
   Everything travels as presence (latest value wins), so one lost message is repaired by the next. */
const Net=(()=>{
const V=1,PRE='kr-';let lobby=null,room=null,code='',host=false,hid='',off=[],cb={},state='off',mine={},hostSeen=0,wait=0;
const num=(v,a,b,d)=>{v=+v;return Number.isFinite(v)?Math.max(a,Math.min(b,v)):d};
/* a player's card as sent by their page: never trusted as is */
function prof(q){q=q||{};const h=Items.HEROES.find(h=>h.id==q.h)||Items.HEROES[0],s=q.hs||{},eq={};for(const c in h.eq)eq[c]=h.eq[c];for(const c in Items.CAT)if(q.eq&&typeof q.eq[c]=='string')eq[c]=q.eq[c];
  return{n:String(q.n||'שחקן').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,14)||'שחקן',h,eq,w:num(q.w,0,1e6,0),hs:{sp:num(s.sp,7,8.7,8),shot:num(s.shot,.9,1.25,1),tk:num(s.tk,1.2,2.05,1.5),dcd:num(s.dcd,1.3,3,2),spin:num(s.spin,.6,1.7,1.2),run:num(s.run,.8,1,.9),ps:num(s.ps,.85,1.25,1),ct:num(s.ct,.75,1,1),kst:num(s.kst,.7,1.3,1)},bd:{a:num((q.bd||{}).a,0,1,0),l:num((q.bd||{}).l,0,1,0),t:num((q.bd||{}).t,0,3,0)|0},ab:(Array.isArray(q.ab)?q.ab:[]).filter(a=>typeof a=='string'&&Object.prototype.hasOwnProperty.call(Items.AB,a)).slice(0,2)}}
async function init(c){cb=c;try{const w=window.claude;if(!w||!w.use)return;const r=await w.use('room');if(!r||!r.join)return;lobby=r;state='idle';r.onPeers(()=>{if(!room)cb.ui()},()=>{lobby=null;state='off';leave();cb.ui()});cb.ui()}catch(e){console.warn('room',e)}}
const peers=()=>room?room.peers().filter(p=>p.kind!='agent'):[];
const me=()=>(peers().find(p=>p.sameTab)||{}).peer;
const hostPeer=()=>peers().find(p=>hid?p.peer==hid:p.presence.host==1&&!p.sameTab);
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function enter(k){const r=await lobby.join(PRE+k);room=r;code=k;hid='';const dead=e=>{if(room==r)lost(e&&e.code=='not_permitted'?'אין כאן הרשאה לחדרים':'החיבור לחדר נותק')};off=[r.onPeers(c=>{if(room==r)changed(c)},dead)]}
function lost(t){leave();cb.gone(t)}
function changed(c){
  if(host){for(const p of c.left)cb.left(p.peer);for(const p of[...c.joined,...c.updated])if(!p.sameTab&&p.kind!='agent')cb.input(p.peer,p.presence)}
  else if(hid){if(c.left.some(p=>p.peer==hid))return lost('מי שפתח את החדר יצא');const h=hostPeer();if(h&&c.updated.includes(h))cb.host(h.presence)}
  cb.ui()}
async function open(p){if(!lobby||room||wait)return'';wait=1;state='busy';cb.ui();try{for(let i=0;i<4;i++){const k=String(1000+Math.floor(Math.random()*9000));await enter(k);await nap(1300);if(!room)return'החיבור לחדר נותק';if(peers().some(q=>!q.sameTab)){leave();continue}host=true;mine=p;await room.presence({v:V,...p,host:1});state='room';return''}return'לא הצלחנו לפתוח חדר, כדאי לנסות שוב'}catch(e){console.warn('open room',e);leave();return e.code=='not_permitted'?'אין כאן הרשאה לפתוח חדרים':'לא הצלחנו לפתוח חדר, כדאי לנסות שוב'}finally{wait=0;if(state=='busy')state='idle';cb.ui()}}
async function join(k,p){k=String(k||'').replace(/\D/g,'');if(!lobby||room||wait)return'';if(k.length!=4)return'קוד חדר הוא 4 ספרות';wait=1;state='busy';cb.ui();try{await enter(k);mine=p;await room.presence({v:V,...p});for(let i=0;i<50&&room;i++){const h=hostPeer();if(h){if(h.presence.v!=V){leave();return'לשחקן השני פתוחה גרסה אחרת. כדאי לרענן את הדף אצל שניכם'}hid=h.peer;state='room';cb.host(h.presence);return''}await nap(100)}leave();return'לא נמצא חדר פתוח עם הקוד הזה'}catch(e){console.warn('join room',e);leave();return'לא הצלחנו להיכנס לחדר, כדאי לנסות שוב'}finally{wait=0;if(state=='busy')state='idle';cb.ui()}}
function leave(){const r=room,h=host;room=null;host=false;hid='';code='';off.forEach(f=>f());off=[];if(state!='off')state=lobby?'idle':'off';if(r)r.leave().catch(()=>{});if(h&&lobby)lobby.presence({rm:null}).catch(()=>{})}
const send=o=>{if(room)room.presence(o).catch(e=>console.warn('send',e.code||e))};
/* the shared lobby lists open rooms, so a friend on the page can tap one */
const advert=(n,c,busy)=>{if(lobby&&host)lobby.presence({rm:{k:code,n,c,b:busy?1:0}}).catch(()=>{})};
const rooms=()=>lobby?lobby.peers().filter(p=>!p.sameTab&&p.presence.rm&&/^\d{4}$/.test(p.presence.rm.k)).map(p=>({k:p.presence.rm.k,n:prof({n:p.presence.rm.n}).n,c:num(p.presence.rm.c,1,6,1),b:!!p.presence.rm.b})).slice(0,8):[];
return{init,open,join,leave,send,advert,rooms,peers,prof,me,num,get on(){return!!room},get host(){return host},get code(){return code},get state(){return state},hostPeer}})();
