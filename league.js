/* Challenges and league points. All counters move only when a match is played to the end. */
const League=(()=>{
const NAME='ליגת הרחוב'; /* shown until the owner saves another name in the settings */
const DAILY=[['g','להבקיע 5 שערים',5,60],['w','לנצח 2 משחקים',2,80],['a','לבשל 3 שערים',3,60],['tk','לחטוף 8 כדורים',8,60],['sty','לצבור 300 נקודות סטייל',300,60],['post','לפגוע פעמיים בקורה או בעמוד',2,70],['hw','לנצח משחק ברמה קשה',1,100],['aw','לנצח משחק חוץ',1,70],['cs','לנצח בלי לספוג שער',1,90],['big','לנצח בהפרש של 3 שערים',1,80]];
const CAREER=[['g','מלך השערים',[10,50,200],[100,250,600],'שערים'],['w','אלוף השכונה',[5,25,100],[120,300,700],'ניצחונות'],['a','השותף המושלם',[10,50,150],[100,250,500],'בישולים'],['m','תמיד במגרש',[10,50,200],[80,250,600],'משחקים'],['tk','הקיר',[25,100,400],[80,200,500],'חטיפות'],['post','סטנגה!',[5,25,75],[80,250,500],'פגיעות בקורה'],['hw','בלי פחד',[1,10,40],[120,350,800],'ניצחונות ברמה קשה'],['cs','שער נקי',[1,10,30],[90,250,600],'ניצחונות בלי ספיגה']];
const KEYS=['g','a','w','m','tk','sty','post','hw','aw','cs','big'],zero=()=>Object.fromEntries(KEYS.map(k=>[k,0]));
const today=()=>{const d=new Date;return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
/* fills in anything an older save lacks, and starts a new day when the date changes */
function ready(sv){if(!sv.tot){const r=Object.values(sv.rec||{});sv.tot={...zero(),w:r.reduce((a,b)=>a+b[0],0),m:r.reduce((a,b)=>a+b[0]+b[1],0)};sv.pts=sv.tot.w*30}if(!sv.done)sv.done=[];if(!sv.pts)sv.pts=0;const d=today();if(!sv.day||sv.day.d!=d)sv.day={d,c:zero(),got:[]};return sv}
function picks(d){let n=[...d].reduce((a,c)=>(a*31+c.charCodeAt(0))%2147483647,7);const L=DAILY.slice(),o=[];for(let i=0;i<3;i++){n=n*16807%2147483647;o.push(L.splice(n%L.length,1)[0])}return o}
/* every challenge as {id,text,sub,have,need,pay,got} */
function list(sv){ready(sv);const D=picks(sv.day.d).map(q=>({id:'d:'+q[0],text:q[1],have:sv.day.c[q[0]],need:q[2],pay:q[3],got:sv.day.got.includes(q[0])}));
  const C=CAREER.map(q=>{let i=0;while(i<2&&sv.done.includes(q[0]+i))i++;return{id:'c:'+q[0]+i,text:q[1],sub:`${q[2][i]} ${q[4]}`,lvl:i+1,have:sv.tot[q[0]],need:q[2][i],pay:q[3][i],got:sv.done.includes(q[0]+i)}});return{D,C}}
const open=sv=>{const{D,C}=list(sv);return[...D,...C].filter(q=>!q.got&&q.have>=q.need)};
function claim(sv,id){const q=open(sv).find(q=>q.id==id);if(!q)return 0;id[0]=='d'?sv.day.got.push(id.slice(2)):sv.done.push(id.slice(2));sv.coins+=q.pay;return q.pay}
function played(sv,st,my,op,diff,away){const before=open(sv).map(q=>q.id),w=my>op?1:0,e={g:st.g,a:st.a,w,m:1,tk:st.tk,sty:Math.round(st.sty),post:st.post,hw:w&&diff==2?1:0,aw:w&&away?1:0,cs:w&&!op?1:0,big:my-op>=3?1:0};for(const k of KEYS){sv.tot[k]+=e[k];sv.day.c[k]+=e[k]}
  const pts=Math.round((w?30:8)*[.8,1,1.4][diff]+(e.g*5+e.a*3+Math.min(20,e.tk))*[.8,1,1.4][diff]);sv.pts+=pts;return{pts,news:open(sv).filter(q=>!before.includes(q.id))}}
/* computer rivals, always marked as such in the table */
const BOTS=[['li',4200,96,410],['jamal',3100,74,300],['rw',2300,55,236],['kay',1600,39,170],['lw',1050,26,112],['eliran',620,16,70],['cm',300,8,31],['cam',110,3,12]];
return{NAME,ready,list,open,claim,played,BOTS,today}})();
