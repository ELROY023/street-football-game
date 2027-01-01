/* Real-money shop. Sells only inside the Android app from Google Play (Digital Goods API + Payment Request API).
   What an account owns is written by the verify server to entitlements/<uid>/p/<purchase>: <sku>. The game only reads it. */
const Store=(()=>{
const C=window.STORE_CONFIG||{},PAY='https://play.google.com/billing',S=window.SITE||null,KEY='slil-ent';
/* prices here are shown until Google Play returns the real, local price */
const SKUS=[
 {id:'legend_bundle',kind:'once',gives:['street_gold','street_legend'],n:'מלך השכונה',d:'זהב הרחוב ושחקן אגדה ביחד, במחיר מוזל',ils:29.9,was:34.8},
 {id:'street_gold',kind:'once',gives:['street_gold'],n:'זהב הרחוב',d:'סט מלא בשחור וזהב: חולצה, טרנינג, נעליים, כובע ומשקפיים. מראה בלבד, לכל הדמויות',ils:14.9},
 {id:'street_legend',kind:'once',gives:['street_legend'],n:'שחקן אגדה',d:'יכולת מיוחדת: מד העוצמה מתמלא פי 1.4, הדאש נטען מהר ב-25%, ועוד 20% סטנגות בסוף משחק',ils:19.9},
 {id:'skills_all',kind:'skill',gives:['sk_run','sk_pass','sk_tackle','sk_spin','sk_shot'],n:'כל המיומנויות',d:'חמש המיומנויות ביחד, במחיר מוזל',ils:19.9,was:31.5},
 {id:'skill_run',kind:'skill',gives:['sk_run'],n:'ספרינט רחוב',ils:4.9},
 {id:'skill_pass',kind:'skill',gives:['sk_pass'],n:'פס מדויק',ils:5.9},
 {id:'skill_tackle',kind:'skill',gives:['sk_tackle'],n:'תיקול נקי',ils:5.9},
 {id:'skill_spin',kind:'skill',gives:['sk_spin'],n:'סיבוב קסם',ils:6.9},
 {id:'skill_shot',kind:'skill',gives:['sk_shot'],n:'בעיטה עוצמתית',ils:7.9},
 {id:'stangot_500',kind:'pack',coins:500,n:'500 סטנגות',ils:4.9},
 {id:'stangot_1200',kind:'pack',coins:1200,n:'1,200 סטנגות',ils:9.9},
 {id:'stangot_3000',kind:'pack',coins:3000,n:'3,000 סטנגות',ils:19.9}];
const by=id=>SKUS.find(s=>s.id==id),uid=()=>S&&S.uid||'';
let p={},svc=null,prices={},busy='',msg='',ui=()=>{},credit=()=>{};
const read=()=>{try{/* offline, the account is not known yet, so the last one on this device counts */const o=JSON.parse(localStorage.getItem(KEY)||'{}');p=o.uid&&o.uid==(uid()||localStorage.getItem('slil-uid'))&&o.p||{}}catch(e){p={}}},keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({uid:uid(),p}))}catch(e){}};
const has=g=>Object.values(p).some(id=>{const s=by(id);return!!s&&s.gives&&s.gives.includes(g)});
/* adds every paid pack to this career once; sv.paid travels with the save, so other devices do not add it again */
function collect(sv){sv.paid=sv.paid||{};let n=0;for(const k in p){const s=by(p[k]);if(s&&s.coins&&!sv.paid[k]){sv.paid[k]=1;n+=s.coins}}sv.coins+=n;return n}
const price=s=>prices[s.id]||`₪${s.ils.toFixed(2)}`;
const state=()=>!S?'off':!svc?'web':!C.verify?'soon':!uid()?'login':'ready';
async function verify(sku,token){const r=await fetch(C.verify,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+await S.token()},body:JSON.stringify({sku,token})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(j.error||'http '+r.status),{code:j.error});return j}
const TXT={pending:'התשלום ממתין לאישור של Google. הפריט ייפתח לבד כשהתשלום יאושר.',other_account:'הרכישה הזו כבר שייכת לחשבון אחר במשחק.'},LATE='התשלום התקבל, אבל האישור מתעכב. נסגור ופותחים את המשחק שוב, והפריט ייפתח.';
async function buy(id){const s=by(id);if(!s||busy||state()!='ready')return;busy=id;msg='';ui();let paid=false;
  try{const q=new PaymentRequest([{supportedMethods:PAY,data:{sku:id}}],{total:{label:s.n,amount:{currency:'ILS',value:'0'}}}),r=await q.show(),t=r.details&&r.details.purchaseToken;paid=true;
    let ok=false;try{await verify(id,t);ok=true}finally{await r.complete(ok?'success':'fail').catch(()=>{})}msg='הרכישה הושלמה. תודה!'}
  catch(e){console.warn('purchase',e);msg=TXT[e.code]||(paid?LATE:e.name=='AbortError'?'':'הרכישה לא הושלמה. לא בוצע חיוב.')}
  busy='';ui()}
/* purchases Google knows about but the account does not have yet: a dropped connection, a late payment, a new phone */
async function restore(){if(state()!='ready')return;try{for(const x of await svc.listPurchases())if(by(x.itemId))await verify(x.itemId,x.purchaseToken).catch(e=>console.warn('restore',x.itemId,e.code||e))}catch(e){console.warn('restore',e)}}
async function init(o){ui=o.ui;credit=o.credit;read();credit();if(!S)return;
  if('getDigitalGoodsService'in window)try{svc=await window.getDigitalGoodsService(PAY);for(const d of await svc.getDetails(SKUS.map(s=>s.id)))prices[d.itemId]=new Intl.NumberFormat('he-IL',{style:'currency',currency:d.price.currency}).format(d.price.value)}catch(e){console.warn('play billing',e)}
  if(S.owned)S.owned(v=>{p=v||{};keep();credit();ui()}).catch(e=>console.warn('entitlements',e));
  ui();restore()}
return{SKUS,init,has,collect,buy,price,state,app:C.app||'',get busy(){return busy},get msg(){return msg},set msg(v){msg=v}}})();
