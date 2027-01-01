/* Cloudflare Worker: checks a Google Play purchase with Google, then records it for the player.
   Secrets/vars: SERVICE_ACCOUNT (JSON key), FIREBASE_PROJECT, DATABASE_URL, PACKAGE_NAME, ORIGIN. */
const SKU={legend_bundle:'once',street_gold:'once',street_legend:'once',skills_all:'once',skill_run:'once',skill_pass:'once',skill_tackle:'once',skill_spin:'once',skill_shot:'once',stangot_500:'pack',stangot_1200:'pack',stangot_3000:'pack'};
const JWKS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const RSA={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},enc=new TextEncoder,unb=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
class Stop extends Error{constructor(status,code){super(code);this.status=status;this.code=code}}
/* writes why a service said no to the worker's log; never the key or the purchase token */
const why=async(step,r)=>console.error(step,r.status,(await r.clone().text()).slice(0,400));
/* who is asking: a Firebase ID token, checked as Firebase documents it */
export async function who(jwt,project,now=Date.now()/1000){
  const a=String(jwt||'').split('.');let h,c;try{h=JSON.parse(new TextDecoder().decode(unb(a[0])));c=JSON.parse(new TextDecoder().decode(unb(a[1])))}catch(e){throw new Stop(401,'sign_in')}
  if(a.length!=3||h.alg!='RS256'||c.aud!=project||c.iss!='https://securetoken.google.com/'+project||!(c.exp>now)||!(c.iat<=now+60)||typeof c.sub!='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(c.sub))throw new Stop(401,'sign_in');
  const r=await fetch(JWKS,{cf:{cacheTtl:3600,cacheEverything:true}});if(!r.ok)throw new Stop(502,'google');const k=(await r.json()).keys.find(k=>k.kid==h.kid);if(!k)throw new Stop(401,'sign_in');
  const key=await crypto.subtle.importKey('jwk',k,RSA,false,['verify']);if(!await crypto.subtle.verify(RSA.name,key,unb(a[2]),enc.encode(a[0]+'.'+a[1])))throw new Stop(401,'sign_in');return c.sub}
let tok=null;
async function access(env){const now=Math.floor(Date.now()/1000);if(tok&&tok.exp>now+60)return tok.t;const sa=JSON.parse(env.SERVICE_ACCOUNT),part=o=>b64(enc.encode(JSON.stringify(o)));
  const head=part({alg:'RS256',typ:'JWT'})+'.'+part({iss:sa.client_email,scope:'https://www.googleapis.com/auth/androidpublisher https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const key=await crypto.subtle.importKey('pkcs8',unb(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),RSA,false,['sign']),sig=b64(await crypto.subtle.sign(RSA.name,key,enc.encode(head)));
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+sig})});if(!r.ok){await why('google token',r);throw new Stop(502,'google')}const j=await r.json();tok={t:j.access_token,exp:now+j.expires_in};return tok.t}
export async function handle(req,env){
  const uid=await who((req.headers.get('authorization')||'').replace(/^Bearer /,''),env.FIREBASE_PROJECT);let b;try{b=await req.json()}catch(e){throw new Stop(400,'bad_request')}
  const{sku,token}=b||{};if(typeof sku!='string'||!Object.hasOwn(SKU,sku)||typeof token!='string'||token.length<10||token.length>2000)throw new Stop(400,'bad_request');
  const auth={authorization:'Bearer '+await access(env)},at=`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${env.PACKAGE_NAME}/purchases/products/${sku}/tokens/${encodeURIComponent(token)}`;
  const r=await fetch(at,{headers:auth});if(!r.ok)await why('play purchase',r);if([400,404,410].includes(r.status))throw new Stop(403,'not_bought');if(!r.ok)throw new Stop(502,'google');const g=await r.json();
  if(g.purchaseState===2)throw new Stop(409,'pending');if(g.purchaseState!==0)throw new Stop(403,'not_bought');
  const id=b64(await crypto.subtle.digest('SHA-256',enc.encode(token))),db=p=>`${env.DATABASE_URL}/${p}.json`,J={...auth,'content-type':'application/json'};
  /* one purchase belongs to one account: the first claim wins, even if two arrive together */
  const c=await fetch(db('purchases/'+id),{method:'PUT',headers:{...J,'if-match':'null_etag'},body:JSON.stringify({uid,sku,t:Date.now()})});
  if(c.status==412){const o=await(await fetch(db('purchases/'+id),{headers:auth})).json();if(!o||o.uid!=uid)throw new Stop(409,'other_account')}else if(!c.ok){await why('database purchase',c);throw new Stop(502,'database')};
  /* grant first, tell Google second: if the second step fails the next start of the app repeats it, and nothing is granted twice */
  const e=await fetch(db(`entitlements/${uid}/p/${id}`),{method:'PUT',headers:J,body:JSON.stringify(sku)});if(!e.ok){await why('database entitlement',e);throw new Stop(502,'database')};
  if(SKU[sku]=='pack'?g.consumptionState!==1:g.acknowledgementState!==1){const f=await fetch(at+(SKU[sku]=='pack'?':consume':':acknowledge'),{method:'POST',headers:J,body:SKU[sku]=='pack'?undefined:'{}'});if(!f.ok){await why('play finish',f);throw new Stop(502,'google')}}
  return{ok:true}}
export default{async fetch(req,env){
  const H={'access-control-allow-origin':env.ORIGIN,'access-control-allow-headers':'authorization, content-type','access-control-allow-methods':'POST','vary':'origin','content-type':'application/json'};
  if(req.method=='OPTIONS')return new Response(null,{status:204,headers:H});if(req.method!='POST')return new Response('{"error":"method"}',{status:405,headers:H});
  try{return new Response(JSON.stringify(await handle(req,env)),{headers:H})}catch(e){if(!(e instanceof Stop))console.error(e);return new Response(JSON.stringify({error:e.code||'server'}),{status:e.status||500,headers:H})}}};
