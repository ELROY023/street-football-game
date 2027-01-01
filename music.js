/* Background music. Starts on the first tap (browsers do not allow sound before that) and stops when the page is hidden.
   To add a track: put the file in music/ and add a line to L. */
const Music=(()=>{
const L=[['1','Soccer samba','music/rush1.mp3'],['2','World Football','music/rush2.mp3'],['3','Soccer song','music/rush3.mp3']],V=[.16,.34,.6],KEY='slil-music';
let t='mix',v=1,cur=0,el=null,gain=null,cx=null,woke=false,muted=false,bad=0;
try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');if(o.t=='off'||o.t=='mix'||L.some(x=>x[0]==o.t))t=o.t;if(V[o.v])v=o.v}catch(e){}
cur=t=='mix'?Math.floor(Math.random()*L.length):Math.max(0,L.findIndex(x=>x[0]==t));
const want=()=>woke&&t!='off'&&!muted&&!document.hidden;
function make(){cx=new(window.AudioContext||window.webkitAudioContext)();el=new Audio();gain=cx.createGain();cx.createMediaElementSource(el).connect(gain).connect(cx.destination);
  el.onended=()=>{cur=(cur+1)%L.length;sync()};el.onplaying=()=>{bad=0};
  el.onerror=()=>{console.warn('music',el.src);if(t=='mix'&&++bad<L.length){cur=(cur+1)%L.length;sync()}}}
function sync(){if(!want()){if(el)el.pause();return}
  if(!el)make();const src=L[cur][2];if(el.getAttribute('src')!=src)el.src=src;el.loop=t!='mix';gain.gain.value=V[v];
  if(cx.state!='running')cx.resume().catch(()=>{});if(el.paused)el.play().catch(e=>{if(e.name!='AbortError')console.warn('music',e.name)})}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({t,v}))}catch(e){}};
const wake=()=>{if(!woke||el&&el.paused||cx&&cx.state!='running'){woke=true;sync()}};
for(const e of['pointerup','keydown'])addEventListener(e,wake,true);
document.addEventListener('visibilitychange',sync);
function pick(x){t=x;bad=0;if(x!='off'&&x!='mix')cur=L.findIndex(y=>y[0]==x);woke=true;keep();sync()}
const row=()=>`<div class="seg mus" role="group" aria-label="מוזיקה">${[['off','כבוי'],...L,['mix','הכול']].map(x=>`<button data-mus="${x[0]}" aria-pressed="${x[0]==t}">${x[1]}</button>`).join('')}</div>${t=='off'?'':`<div class="seg mus" role="group" aria-label="עוצמת המוזיקה">${['חלש','בינוני','חזק'].map((n,i)=>`<button data-vol="${i}" aria-pressed="${i==v}">${n}</button>`).join('')}</div>`}`;
/* true when the tap was on one of the buttons above */
const tap=d=>{if(d.mus)pick(d.mus);else if(d.vol){v=+d.vol;keep();sync()}else return false;return true};
return{row,tap,mute(m){muted=m;sync()},get s(){return{t,v,cur,on:!!el&&!el.paused,at:el?el.currentTime:0,gain:gain?gain.gain.value:0,ctx:cx&&cx.state}}}})();
