'use strict';
/* =====================================================================
 * core.js — 모든 단원이 같이 쓰는 공통 엔진
 *   1. 도구 함수       : rnd, pick, f(숫자 표시), tex($수식$ → 예쁜 글꼴)
 *   2. 문제 만들기     : Q.num / Q.mc / Q.ox / Q.bogi / Q.grid
 *   3. 문제 화면·채점   : showProblem (예제 · 따라 풀기 · 혼자 풀기)
 *   4. SVG 그래프      : plot
 *   5. 실험 틀(캔버스)  : makeSim, D(그리기 도구)
 *   6. 기록 저장       : store, PROG
 * 단원 파일(js/sec/*.js)은 LAB.reg({...}) 로 자기 내용을 등록한다.
 * ===================================================================== */
const LAB={secs:[],ex:{},reg(s){this.secs.push(s)},exam(id,a){this.ex[id]=a}}; // exam: 단원별 모의고사 수준 문제(js/exam/*.js)
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const PI=Math.PI;

/* ---------- 1. 도구 함수 ---------- */
const rnd=(a,b,st=1)=>{const n=Math.round((b-a)/st);return +(a+st*Math.floor(Math.random()*(n+1))).toFixed(8)};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const f=(x,d=2)=>{if(!isFinite(x))return '?';let r=+(+x).toFixed(d);if(Object.is(r,-0)||Math.abs(r)<1e-12)r=0;return (r<0?'−':'')+Math.abs(r).toLocaleString('ko-KR',{maximumFractionDigits:d})};
const sg=(x,d=2)=>(x>0?'+':'')+f(x,d);
const fr=(a,b)=>`<span class="fr"><span>${a}</span><span>${b}</span></span>`;
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a};
const frac=(x,maxD=100)=>{for(let d=1;d<=maxD;d++){const n=Math.round(x*d);if(Math.abs(n/d-x)<1e-9){const g=gcd(n,d)||1;return d/g===1?String(n/g):`${n/g}/${d/g}`}}return f(x,3)};
const ratio=(...v)=>{for(let d=1;d<=120;d++){const s=v.map(x=>x/v[v.length-1]*d);if(s.every(x=>Math.abs(x-Math.round(x))<1e-7)){const r=s.map(Math.round);const g=r.reduce(gcd);return r.map(x=>x/g).join(' : ')}}return v.map(x=>f(x,2)).join(' : ')};
const Cn=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Math.round(r)};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* $Q_1 = ΔU + W$ 처럼 쓰면 수식 글꼴로 바꿔 준다. 한 글자 문자는 기울임, _는 아래첨자, ^는 위첨자 */
const UPR=/^(sin|cos|tan|ln|log|max|min|kPa|Pa|atm|mol|kJ|cal|kcal|Hz|ms|cm|mm|km)$/;
const tex=s=>String(s??'').replace(/\$([^$]+)\$/g,(_,m)=>'<span class="m">'+
  m.replace(/\^\{([^}]*)\}|\^([^\s{])/g,(_,a,b)=>'<sup>'+(a??b)+'</sup>')
   .replace(/_\{([^}]*)\}|_([^\s{])/g,(_,a,b)=>'<sub>'+(a??b)+'</sub>')
   .replace(/(<[^>]+>)|(&[a-z]+;)|([A-Za-zα-ωλ]+)/g,(w,tag,ent,word)=>tag||ent||(UPR.test(word)?word:word.replace(/./g,'<i>$&</i>')))+'</span>');

/* ---------- 6. 기록 저장 ---------- */
const store={get(k,d){try{const v=localStorage.getItem('hw-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem('hw-'+k,JSON.stringify(v))}catch(e){}}};
const PROG=store.get('prog',{}); // 유형별 {n:푼 수, c:바로 맞힌 수, s:연속 정답}
const MASTER=3;                   // 혼자 풀기에서 연속 3번 바로 맞히면 '완성'
function record(tid,clean){const r=PROG[tid]||(PROG[tid]={n:0,c:0,s:0});r.n++;if(clean){r.c++;r.s++}else r.s=0;if(r.s>=MASTER)r.m=1;store.set('prog',PROG)}
const mastered=tid=>!!(PROG[tid]&&PROG[tid].m);
function addWrong(p){const w=store.get('wrong',[]);const key=p.q+'|'+p.ans;if(!w.some(x=>x.key===key)){w.unshift({key,p,at:Date.now()});store.set('wrong',w.slice(0,60))}}

/* ---------- 2. 문제 만들기 ---------- */
const CIRC='①②③④⑤⑥';
const RPOOL=['1 : 1','1 : 2','2 : 1','1 : 3','3 : 1','2 : 3','3 : 2','1 : 4','4 : 1','3 : 4','4 : 3'];
const Q={
  num:(q,ans,unit,steps,o={})=>({k:'num',q,ans,unit,steps,...o}),
  mc:(q,right,wrongs,steps,o={})=>{const r=String(right);let w=[...new Set(wrongs.map(String))].filter(x=>x!==r);
    if(w.length<4&&/^\d+ : \d+$/.test(r))w=[...w,...shuffle(RPOOL).filter(x=>x!==r&&!w.includes(x))].slice(0,Math.max(4,w.length));
    const ch=o.keep?[r,...w].sort((a,b)=>o.keep.indexOf(a)-o.keep.indexOf(b)):shuffle([r,...shuffle(w).slice(0,(o.n||5)-1)]);
    return {k:'mc',q,choices:ch,ans:ch.indexOf(r),steps,...o}},
  ox:(q,ans,why,o={})=>({k:'ox',q,ans,steps:[(ans?'맞아(O). ':'틀렸어(X). ')+why],...o}),
  /* 보기형: items = [[문장, 옳은가, 이유], ...] → ㄱ, ㄴ, ㄷ 조합 5지선다 */
  bogi:(q,items,o={})=>{const L='ㄱㄴㄷ',sets=['ㄱ','ㄴ','ㄷ','ㄱ, ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄱ, ㄴ, ㄷ'];
    let right=items.map((it,i)=>it[1]?L[i]:'').filter(Boolean).join(', ');
    const pool=right?sets:[...sets,'없다'];if(!right)right='없다';
    const ch=[right,...shuffle(pool.filter(s=>s!==right)).slice(0,4)].sort((a,b)=>pool.indexOf(a)-pool.indexOf(b));
    return {k:'mc',tag:'보기',q:q+'<ul class="bogi">'+items.map((it,i)=>`<li><b>${L[i]}.</b> ${it[0]}</li>`).join('')+'</ul>',
      choices:ch,ans:ch.indexOf(right),steps:[...(o.pre||[]),...items.map((it,i)=>`<b>${L[i]}.</b> ${it[1]?'옳다':'옳지 않다'} — ${it[2]}`)],...o}},
  grid:(q,rows,cols,ans,opts,steps,o={})=>({k:'grid',q,rows,cols,ans,opts,steps,...o}),
};
const tagOf=p=>p.tag||(p.k==='grid'?'표':p.fig?'그래프':p.k==='num'?'계산':'개념');
const ansText=p=>p.k==='num'?(p.at||`${f(p.ans,p.d??3)} ${p.unit||''}`):p.k==='mc'?`${CIRC[p.ans]} ${/<svg/.test(p.choices[p.ans])?'':p.choices[p.ans]}`:p.k==='ox'?(p.ans?'O':'X'):'표 참고';
function parseNum(s){s=String(s).trim().replace(/[−–]/g,'-').replace(/,/g,'').replace(/\s+/g,'').replace(/[×x]10\^?/i,'e');
  if(!s)return NaN;const m=s.match(/^(-?[\d.]+)\/(-?[\d.]+)$/);if(m)return +m[1]/+m[2];return Number(s)}
const near=(x,y,t=.02)=>Math.abs(x-y)<=Math.max(Math.abs(y)*t,1e-9);
function isRight(p,v){if(p.exact)return Math.abs(v-p.ans)<1e-9;return Math.abs(v-p.ans)<=Math.max(Math.abs(p.ans)*(p.tol??.02),p.abs??1e-9)}
/* 자주 하는 실수 진단: 틀린 값과 정답의 관계를 보고 원인을 짚어 준다 */
function diagnose(p,v){const a=p.ans;if(!isFinite(v)||!isFinite(a))return '';
  for(const [val,msg] of (p.diag||[]))if(near(v,val,.01))return msg;
  if(a!==0&&near(v,-a))return '크기는 맞았어! <b>부호(+, −)</b>를 다시 확인해 봐. 방향이나 흡수·방출, 팽창·압축을 따져 봐.';
  if(a!==0){const r=v/a;
    if(near(r,100)||near(r,.01))return '정확히 <b>100배</b> 차이야. % ↔ 소수 변환(0.2 = 20%)이나 cm ↔ m를 확인해 봐.';
    if(near(r,1000)||near(r,.001))return '정확히 <b>1000배</b> 차이야. kJ ↔ J, L ↔ m³, g ↔ kg 단위를 확인해 봐.';
    if(near(r,10)||near(r,.1))return '정확히 <b>10배</b> 차이야. 자릿수나 단위 접두어를 확인해 봐.';
    if(near(r,2)||near(r,.5))return '정확히 <b>2배</b> 차이야. ½이나 2(예: 왕복 거리, 2π)를 빠뜨렸는지 확인해 봐.';
    if(near(r,4)||near(r,.25))return '<b>4배</b> 차이야. 제곱근(√)을 빠뜨렸거나 제곱을 잘못한 건 아닌지 봐.';
    if(near(v*a,1,.01))return '<b>역수</b>가 나왔어. 분자·분모가 뒤바뀌지 않았니?'}
  if(near(Math.abs(v-a),273,.005))return '<b>273</b> 차이! 섭씨(°C)를 절대온도(K)로 바꿨는지 확인해 봐. (온도 <i>차이</i>에는 273을 더하지 않아)';
  return ''}

/* ---------- 3. 문제 화면·채점 ----------
 * mode: 'ex'(예제: 풀이 전부 보여 줌) · 'guide'(따라 풀기: 앞부분 풀이 제공) · 'solo'(혼자 풀기: 힌트는 요청할 때만)
 * done({clean, solved}) : clean = 힌트 없이 첫 시도에 정답 */
function showProblem(host,p,mode,done){
  host.innerHTML=`<article class="prob"><div class="ph"><span class="chip k">${tagOf(p)}</span>${p.lv?`<span class="chip">${p.lv}</span>`:''}${mode==='ex'?'<span class="chip">예제</span>':''}</div>
  <div class="q">${tex(p.q)}</div>${p.fig?`<figure class="pfig">${p.fig}</figure>`:''}
  <div class="aa"></div><div class="fb" role="status"></div><ol class="steps"></ol><div class="hint-row"></div></article>`;
  const aa=$('.aa',host),fb=$('.fb',host),st=$('.steps',host),hr=$('.hint-row',host),S=p.steps||[];
  let shown=0,tries=0,hints=0,over=false;
  const showSteps=(n,partial)=>{shown=Math.max(shown,Math.min(n,S.length));st.innerHTML=S.slice(0,shown).map(s=>`<li>${tex(s)}</li>`).join('');st.classList.toggle('partial',!!partial&&shown<S.length)};
  const hintBtn=()=>{if(over||shown>=S.length){hr.innerHTML='';return}
    hr.innerHTML=`<button class="btn ghost hb">힌트 보기 (${shown}/${S.length})</button>`;
    $('.hb',hr).onclick=()=>{hints++;showSteps(shown+1,true);hintBtn()}};
  const say=(cls,html)=>{fb.className='fb '+cls;fb.innerHTML=html};
  const finish=ok=>{over=true;showSteps(S.length);st.classList.remove('partial');st.classList.add('done');hr.innerHTML='';
    $$('input,button',aa).forEach(b=>b.disabled=true);done&&done({clean:ok&&tries===1&&hints===0&&mode!=='ex',solved:ok,p})};
  const wrong=(diag)=>{if(tries<2){say('no','아직 아니야. 한 번 더!'+(diag?`<span class="diag">${diag}</span>`:''));if(mode!=='ex'){showSteps(shown+1,true);hintBtn()}}
    else{say('no',`정답은 <b>${tex(ansText(p))}</b>. 아래 풀이를 보고 어디서 갈렸는지 찾아 봐.`);finish(false)}};
  const right=()=>{say('ok',tries===1?(hints?'정답! (힌트를 썼으니 다음엔 힌트 없이 도전)':'정답! 바로 맞혔어.'):'정답! 두 번째에 맞혔어.');finish(true)};

  if(p.k==='num'){
    aa.innerHTML=`<div class="numrow"><input inputmode="decimal" autocomplete="off" aria-label="답 입력" placeholder="답 입력"><span class="unit">${tex(p.unit||'')}</span><button class="btn go">채점</button></div><p class="small mut" style="margin:6px 0 0">분수(예: 16/3)로 써도 돼.</p>`;
    const inp=$('input',aa);
    const go=()=>{if(over)return;const v=parseNum(inp.value);if(isNaN(v)){say('no','숫자로 입력해 줘.');return}
      tries++;isRight(p,v)?right():wrong(diagnose(p,v))};
    $('.go',aa).onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};
    if(mode==='ex'){inp.value=f(p.ans,p.d??3).replace(/,/g,'')}
  }else if(p.k==='mc'){
    const cols=p.choices.some(c=>/<svg/.test(c));
    aa.innerHTML=`<div class="chs${cols?' cols':''}">${p.choices.map((c,i)=>`<button data-i="${i}"><b>${CIRC[i]}</b><span>${tex(c)}</span></button>`).join('')}</div>`;
    $$('.chs button',aa).forEach(b=>b.onclick=()=>{if(over)return;const i=+b.dataset.i;tries++;
      if(i===p.ans){b.classList.add('ok');right()}else{b.classList.add('no');b.disabled=true;
        if(tries>=2||p.choices.length<=2){$$('.chs button',aa)[p.ans].classList.add('ok');tries=2}wrong('')}});
    if(mode==='ex')$$('.chs button',aa)[p.ans].classList.add('ok');
  }else if(p.k==='ox'){
    aa.innerHTML=`<div class="ox"><button data-v="1" aria-label="맞다">O</button><button data-v="0" aria-label="틀리다">X</button></div>`;
    $$('.ox button',aa).forEach(b=>b.onclick=()=>{if(over)return;tries=1;const v=b.dataset.v==='1';
      if(v===p.ans){b.classList.add('ok');right()}else{b.classList.add('no');$$('.ox button',aa)[p.ans?0:1].classList.add('ok');tries=2;wrong('')}});
    if(mode==='ex')$$('.ox button',aa)[p.ans?0:1].classList.add('ok');
  }else if(p.k==='grid'){
    const sel=p.rows.map(()=>p.cols.map(()=>null));
    aa.innerHTML=`<table class="gtab"><tr><th></th>${p.cols.map(c=>`<th>${tex(c)}</th>`).join('')}</tr>${p.rows.map((r,i)=>`<tr><th>${tex(r)}</th>${p.cols.map((c,j)=>`<td data-i="${i}" data-j="${j}"><div>${p.opts.map(o=>`<button aria-pressed="false" data-o="${o}">${o}</button>`).join('')}</div></td>`).join('')}</tr>`).join('')}</table><div class="below"><button class="btn go">채점</button></div>`;
    $$('td',aa).forEach(td=>$$('button',td).forEach(b=>b.onclick=()=>{if(over)return;$$('button',td).forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');sel[td.dataset.i][td.dataset.j]=b.dataset.o;td.classList.remove('ok','no')}));
    const paint=(reveal)=>$$('td',aa).forEach(td=>{const i=td.dataset.i,j=td.dataset.j,a=p.ans[i][j];
      if(reveal)$$('button',td).forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.o===a)));
      td.classList.toggle('ok',sel[i][j]===a||reveal);td.classList.toggle('no',!reveal&&sel[i][j]!==a)});
    $('.go',aa).onclick=()=>{if(over)return;if(sel.flat().some(x=>x==null)){say('no','빈칸을 모두 골라 줘.');return}
      tries++;const bad=p.ans.flat().filter((a,k)=>sel.flat()[k]!==a).length;
      if(!bad){paint(false);right()}else if(tries<2){paint(false);wrong(`${bad}칸이 틀렸어. 빨간 칸을 다시 생각해 봐. 0이 되는 항부터 먼저 찾자!`)}else{paint(true);wrong('')}};
    if(mode==='ex'){p.ans.forEach((r,i)=>r.forEach((a,j)=>sel[i][j]=a));paint(true)}
  }
  if(mode==='ex'){over=true;showSteps(S.length);st.classList.add('done');say('ok',`답: ${tex(ansText(p))}`);$$('input,button',aa).forEach(b=>b.disabled=true)}
  else if(mode==='guide'){showSteps(Math.max(1,Math.ceil(S.length/2)),true);hintBtn()}
  else hintBtn();
  const inp=$('input',aa);if(inp&&mode!=='ex'&&matchMedia('(pointer:fine)').matches)inp.focus({preventScroll:true});
}

/* ---------- 4. SVG 그래프 ----------
 * plot({x:[x0,x1], y:[y0,y1], xl:'V', yl:'P', xt:[값 또는 [값,'표시']], yt:[...],
 *       s:[{p:[[x,y],...], c:'acc', w, dash, arr:true}], pt:[{x,y,l}], t:[{x,y,t}], guide:[[x,y]], area:[{p}], dim:[{x1,x2,y,l}]}) */
const CV=n=>({ink:'var(--ink)',mut:'var(--mut)',acc:'var(--acc)',heat:'var(--heat)',hot:'var(--heat)',wave:'var(--wave)',ok:'var(--ok)',bad:'var(--bad)',cold:'var(--cold)',line:'var(--line)'}[n]||n);
const ah=(x,y,a,c,s=7)=>`<polygon points="${[[0,0],[-s,-s*.55],[-s,s*.55]].map(([u,v])=>(x+u*Math.cos(a)-v*Math.sin(a)).toFixed(1)+','+(y+u*Math.sin(a)+v*Math.cos(a)).toFixed(1)).join(' ')}" style="fill:${CV(c)}"/>`;
const tnorm=t=>(t||[]).map(v=>Array.isArray(v)?v:[v,f(v,2)]);
const curve=(fn,a,b,n=60)=>Array.from({length:n+1},(_,i)=>{const x=a+(b-a)*i/n;return [x,fn(x)]});
function plot(o){
  const W=o.w||360,H=o.h||230,ml=o.ml??44,mr=o.mr??30,mt=o.mt??24,mb=o.mb??30,[x0,x1]=o.x,[y0,y1]=o.y;
  const X=x=>ml+(x-x0)/(x1-x0)*(W-ml-mr),Y=y=>H-mb-(y-y0)/(y1-y0)*(H-mt-mb);
  const ax=X(Math.min(Math.max(0,x0),x1)),ay=Y(Math.min(Math.max(0,y0),y1)),n=v=>(+v).toFixed(1);
  const T=(x,y,t,c='ink',a='middle',sz=12,w=600)=>`<text x="${n(x)}" y="${n(y)}" text-anchor="${a}" style="fill:${CV(c)};font-size:${sz}px;font-weight:${w}">${t}</text>`;
  let s=`<svg class="plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.al||'그래프')}">`;
  if(o.grid){tnorm(o.xt).forEach(([v])=>s+=`<line class="gr" x1="${n(X(v))}" y1="${n(Y(y0))}" x2="${n(X(v))}" y2="${n(Y(y1))}"/>`);tnorm(o.yt).forEach(([v])=>s+=`<line class="gr" x1="${n(X(x0))}" y1="${n(Y(v))}" x2="${n(X(x1))}" y2="${n(Y(v))}"/>`)}
  (o.area||[]).forEach(a=>s+=`<polygon points="${a.p.map(([x,y])=>n(X(x))+','+n(Y(y))).join(' ')}" style="fill:${CV(a.c||'acc')};opacity:${a.o??.15}"/>`);
  s+=`<line class="ax" x1="${n(X(x0))}" y1="${n(ay)}" x2="${n(W-mr+12)}" y2="${n(ay)}"/>`+ah(W-mr+16,ay,0,'ink',7);
  s+=`<line class="ax" x1="${n(ax)}" y1="${n(Y(y0))}" x2="${n(ax)}" y2="${n(mt-10)}"/>`+ah(ax,mt-14,-PI/2,'ink',7);
  if(o.xl)s+=T(W-2,ay+(ay>H-mb-4?20:-8),o.xl,'mut','end',12);
  if(o.yl)s+=T(ax+8,mt-6,o.yl,'mut','start',12);
  if(o.O!==false&&x0<=0&&y0<=0)s+=T(ax-8,ay+15,'O','mut','middle',12,500);
  tnorm(o.xt).forEach(([v,l])=>s+=`<line class="ax" x1="${n(X(v))}" y1="${n(ay-3)}" x2="${n(X(v))}" y2="${n(ay+3)}"/>`+(l===''?'':T(X(v),ay+16,l,'mut','middle',11,500)));
  tnorm(o.yt).forEach(([v,l])=>s+=`<line class="ax" x1="${n(ax-3)}" y1="${n(Y(v))}" x2="${n(ax+3)}" y2="${n(Y(v))}"/>`+(l===''?'':T(ax-6,Y(v)+4,l,'mut','end',11,500)));
  (o.guide||[]).forEach(([x,y])=>s+=`<polyline class="gd" points="${n(X(x))},${n(ay)} ${n(X(x))},${n(Y(y))} ${n(ax)},${n(Y(y))}"/>`);
  (o.s||[]).forEach(L=>{const P=L.p.map(([x,y])=>[X(x),Y(y)]);
    s+=`<polyline points="${P.map(q=>n(q[0])+','+n(q[1])).join(' ')}" style="fill:none;stroke:${CV(L.c||'acc')};stroke-width:${L.w||2.4}${L.dash?';stroke-dasharray:'+L.dash:''}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if(L.arr&&P.length>1){let a,b;if(P.length===2){a=P[0];b=P[1];const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];s+=ah(m[0]+4*Math.cos(Math.atan2(b[1]-a[1],b[0]-a[0])),m[1]+4*Math.sin(Math.atan2(b[1]-a[1],b[0]-a[0])),Math.atan2(b[1]-a[1],b[0]-a[0]),L.c||'acc',9)}
      else{const i=Math.floor(P.length/2);a=P[i-1];b=P[i];s+=ah(b[0],b[1],Math.atan2(b[1]-a[1],b[0]-a[0]),L.c||'acc',9)}}
    if(L.l){const q=P[L.li??P.length-1];s+=T(q[0]+(L.ldx??6),q[1]+(L.ldy??-6),L.l,L.c||'acc','start',12,700)}});
  (o.dim||[]).forEach(d=>{const y=Y(d.y),a=X(d.x1),b=X(d.x2);s+=`<line x1="${n(a)}" y1="${n(y)}" x2="${n(b)}" y2="${n(y)}" style="stroke:${CV(d.c||'ink')};stroke-width:1.3"/>`+ah(b,y,0,d.c||'ink',6)+ah(a,y,PI,d.c||'ink',6)+T((a+b)/2,y-6,d.l,d.c||'ink','middle',12,700)});
  (o.pt||[]).forEach(q=>{s+=`<circle cx="${n(X(q.x))}" cy="${n(Y(q.y))}" r="${q.r||3.8}" style="fill:${CV(q.c||'ink')}"/>`;if(q.l)s+=T(X(q.x)+(q.dx??8),Y(q.y)+(q.dy??-8),q.l,q.c||'ink',q.a||'start',13,800)});
  (o.t||[]).forEach(q=>s+=T(X(q.x)+(q.dx||0),Y(q.y)+(q.dy||0),q.t,q.c||'ink',q.a||'middle',q.sz||12,q.w||600));
  return s+(o.extra||'')+'</svg>'}
/* 작은 선택지용 그래프 */
const mini=(o)=>plot({w:200,h:120,ml:22,mr:22,mt:18,mb:16,O:false,...o});

/* ---------- 5. 실험 틀 ---------- */
const PALS={light:{bg:'#ffffff',ink:'#15171c',mut:'#596070',line:'#dde3ee',soft:'#f0f3f9',heat:'#d9430c',wave:'#2443d8',hi:'#ffe94a',ok:'#0b7a43',bad:'#c8261b',cold:'#1d7fc4'},
            dark:{bg:'#141a26',ink:'#e8ebf2',mut:'#9aa3b7',line:'#283149',soft:'#1a2132',heat:'#ff7a45',wave:'#7d93ff',hi:'#c9b100',ok:'#4fd18b',bad:'#ff6b5e',cold:'#5cb8ff'}};
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const D={
  ln(c,pts,col,w=2,dash){c.beginPath();c.setLineDash(dash||[]);pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=col;c.lineWidth=w;c.lineJoin='round';c.stroke();c.setLineDash([])},
  poly(c,pts,fill,stroke,w=1.5){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}},
  tx(c,s,x,y,col,o={}){c.font=`${o.w||600} ${o.s||13}px "Noto Sans KR",sans-serif`;c.textAlign=o.a||'left';c.textBaseline=o.b||'middle';
    if(o.bg){const m=c.measureText(s).width,h=(o.s||13)+6,x0=o.a==='center'?x-m/2:o.a==='right'?x-m:x;c.fillStyle=o.bg;c.fillRect(x0-4,y-h/2,m+8,h)}c.fillStyle=col;c.fillText(s,x,y)},
  arw(c,x1,y1,x2,y2,col,w=2,h=9){const a=Math.atan2(y2-y1,x2-x1),L=Math.hypot(x2-x1,y2-y1);if(L<2)return;D.ln(c,[[x1,y1],[x2-Math.cos(a)*h*.6,y2-Math.sin(a)*h*.6]],col,w);
    c.beginPath();c.moveTo(x2,y2);c.lineTo(x2-h*Math.cos(a-.42),y2-h*Math.sin(a-.42));c.lineTo(x2-h*Math.cos(a+.42),y2-h*Math.sin(a+.42));c.closePath();c.fillStyle=col;c.fill()},
  dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()},
  rr(c,x,y,w,h,r,fill,stroke,lw=1.5){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}},
  /* 그래프 축: 영역(x,y,w,h)에 값 범위 xr, yr → {X,Y} 좌표 변환 함수 반환 */
  axes(c,g,K){const {x,y,w,h,xr,yr}=g,X=v=>x+(v-xr[0])/(xr[1]-xr[0])*w,Y=v=>y+h-(v-yr[0])/(yr[1]-yr[0])*h;
    const ay=Y(Math.min(Math.max(0,yr[0]),yr[1])),ax=X(Math.min(Math.max(0,xr[0]),xr[1]));
    D.arw(c,x,ay,x+w+10,ay,K.ink,1.3,7);D.arw(c,ax,y+h,ax,y-8,K.ink,1.3,7);
    if(g.xl)D.tx(c,g.xl,x+w+8,ay+(ay>y+h-12?14:-10),K.mut,{a:'right',s:12});if(g.yl)D.tx(c,g.yl,ax+6,y-4,K.mut,{s:12});
    (g.xt||[]).forEach(([v,l])=>{D.ln(c,[[X(v),ay-3],[X(v),ay+3]],K.ink,1);D.tx(c,l,X(v),ay+13,K.mut,{a:'center',s:11,w:500})});
    (g.yt||[]).forEach(([v,l])=>{D.ln(c,[[ax-3,Y(v)],[ax+3,Y(v)]],K.ink,1);D.tx(c,l,ax-6,Y(v),K.mut,{a:'right',s:11,w:500})});
    return {X,Y}},
  /* 온도 → 색 (차가움 파랑 ~ 뜨거움 빨강) */
  tcol(t){t=Math.max(0,Math.min(1,t));const a=[[40,110,220],[150,90,200],[230,70,40]],k=t<.5?0:1,u=t<.5?t*2:(t-.5)*2;return `rgb(${a[k].map((v,i)=>Math.round(v+(a[k+1][i]-v)*u)).join(',')})`},
};
const SIMS=new Set();
/* makeSim(host, {h, ctl:[{id,l,min,max,st,v,u,fmt} | {id,l,opts:[[값,'이름']],v}], btn:[{l,on(S,P)}],
 *   init(S,P), change(S,P,id), step(S,P,dt), draw(c,W,H,S,P,K), ro(S,P)→[[이름,값]], say(S,P)→문장, down(S,P,x,y,W,H)}) */
function makeSim(host,cfg){
  const P={},S={};(cfg.ctl||[]).forEach(c=>P[c.id]=c.v);
  const hh=typeof cfg.h==='function'?cfg.h(host.clientWidth||800):cfg.h||360;
  host.innerHTML=`<div class="sim"><div class="stage" style="height:${hh}px"><canvas></canvas></div><div class="side"><div class="ctl"></div><div class="row-btns"></div><dl class="ro"></dl><p class="say"></p></div></div>`;
  const cv=$('canvas',host),stg=$('.stage',host),ctl=$('.ctl',host),bt=$('.row-btns',host),ro=$('.ro',host),sy=$('.say',host);
  const fmt=c=>c.fmt?c.fmt(P[c.id],P):`${f(P[c.id],3)} ${c.u||''}`;
  const build=()=>{ctl.innerHTML=(cfg.ctl||[]).map(c=>{if(c.show&&!c.show(P))return '';
    return c.opts?`<div class="seg" data-id="${c.id}"><span>${c.l}</span><div>${c.opts.map(([v,l])=>`<button data-v="${v}" aria-pressed="${String(P[c.id])===String(v)}">${l}</button>`).join('')}</div></div>`
      :`<label class="rg"><span>${c.l}</span><output>${fmt(c)}</output><input type="range" data-id="${c.id}" min="${c.min}" max="${c.max}" step="${c.st}" value="${P[c.id]}"></label>`}).join('')};
  build();
  ctl.addEventListener('input',e=>{const id=e.target.dataset.id;if(!id)return;const c=cfg.ctl.find(x=>x.id===id);P[id]=+e.target.value;e.target.previousElementSibling.textContent=fmt(c);cfg.change&&cfg.change(S,P,id)});
  ctl.addEventListener('click',e=>{const b=e.target.closest('.seg button');if(!b)return;const id=b.closest('.seg').dataset.id,c=cfg.ctl.find(x=>x.id===id);
    const v=c.opts.find(o=>String(o[0])===b.dataset.v)[0];P[id]=v;cfg.change&&cfg.change(S,P,id);build()});
  bt.innerHTML=(cfg.btn||[]).map((b,i)=>`<button class="btn ${i?'ghost':''}" data-i="${i}">${b.l}</button>`).join('');
  bt.onclick=e=>{const b=e.target.closest('button');if(b){cfg.btn[+b.dataset.i].on(S,P,b);build()}};
  if(cfg.down)stg.addEventListener('pointerdown',e=>{const r=cv.getBoundingClientRect();cfg.down(S,P,e.clientX-r.left,e.clientY-r.top,r.width,r.height)});
  let W=0,H=0,dpr=1,vis=true,lastRo='',lastSay='';
  const fit=()=>{dpr=Math.min(2,devicePixelRatio||1);W=stg.clientWidth;H=stg.clientHeight;cv.width=W*dpr;cv.height=H*dpr};
  const roObs=new ResizeObserver(fit);roObs.observe(stg);fit();
  const ioObs=new IntersectionObserver(es=>{vis=es[0].isIntersecting});ioObs.observe(stg);
  cfg.init&&cfg.init(S,P);
  const sim={el:host,tick(dt){if(!vis||!W)return;cfg.step&&cfg.step(S,P,dt);
    const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);const K={...(isDark()?PALS.dark:PALS.light)};K.acc=cfg.u==='wave'?K.wave:K.heat;
    c.fillStyle=K.bg;c.fillRect(0,0,W,H);cfg.draw(c,W,H,S,P,K);
    if(cfg.ro){const r=cfg.ro(S,P).map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');if(r!==lastRo){ro.innerHTML=tex(r);lastRo=r}}
    if(cfg.say){const t=cfg.say(S,P)||'';if(t!==lastSay){sy.innerHTML=tex(t);lastSay=t}}}};
  SIMS.add(sim);return {S,P,build};
}
let _last=0;
function _loop(ts){const dt=Math.min(.05,(ts-_last)/1000||0);_last=ts;for(const s of SIMS){if(!s.el.isConnected){SIMS.delete(s);continue}try{s.tick(dt)}catch(e){console.error(e);SIMS.delete(s)}}requestAnimationFrame(_loop)}
requestAnimationFrame(_loop);
