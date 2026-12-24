'use strict';
/* app.js — 화면 구성: 홈 · 단원(개념/실험/대표유형/서술형) · 섞어 풀기 · 공식 카드 · 오답 노트 · 한 장 요약 */
{
const main=$('#main'),nav=$('#nav');
const SECS=LAB.secs;
SECS.forEach(s=>s.types.forEach((t,i)=>{t.tid=s.id+t.id;t.sec=s;t.no=i+1}));
const ALLT=SECS.flatMap(s=>s.types),byT=Object.fromEntries(ALLT.map(t=>[t.tid,t]));
const UI=store.get('ui',{tab:{},type:{},step:{}});const saveUI=()=>store.set('ui',UI);
const gen=(t,g)=>{for(let k=0;k<40;k++){try{const p=(g||pick(t.gens))();p.tid=t.tid;return p}catch(e){console.error(t.tid,e)}}};
const secProg=s=>s.types.filter(t=>mastered(t.tid)).length;
const dots=tid=>{const s=Math.min(MASTER,(PROG[tid]||{}).s||0);return mastered(tid)?'<span class="star">완성</span>':`<span class="dots" aria-label="연속 ${s}번">${Array.from({length:MASTER},(_,i)=>`<i class="${i<s?'on':''}"></i>`).join('')}</span>`};

nav.innerHTML=`<a href="#home" data-r="home">홈</a><span class="sep"></span>`+SECS.map(s=>`<a href="#${s.id}" data-r="${s.id}" class="${s.u==='wave'?'w':''}"><i>${s.no}</i>${s.short}</a>`).join('')+
 `<span class="sep"></span><a href="#mix" data-r="mix">섞어 풀기</a><a href="#cards" data-r="cards">공식 카드</a><a href="#wrong" data-r="wrong">오답 노트</a><a href="#sum" data-r="sum">한 장 요약</a>`;

/* ---------------- 홈 ---------------- */
function home(){
  main.dataset.u='heat';
  const tot=ALLT.length,done=ALLT.filter(t=>mastered(t.tid)).length,last=SECS.find(s=>s.id===store.get('last',''));
  const weak=ALLT.filter(t=>PROG[t.tid]&&!mastered(t.tid)).sort((a,b)=>(PROG[a.tid].c/PROG[a.tid].n)-(PROG[b.tid].c/PROG[b.tid].n)).slice(0,3);
  const next=weak.length?weak:ALLT.filter(t=>!PROG[t.tid]).slice(0,3);
  // 학습 지도: 7개 단원을 잇는 길
  const N=SECS.length,mapW=520,mapH=300,pts=SECS.map((s,i)=>[60+(i%4)*133+(Math.floor(i/4)?66:0),Math.floor(i/4)?220:84]);
  const path=pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' ');
  const map=`<svg viewBox="0 0 ${mapW} ${mapH}" role="img" aria-label="단원 학습 지도"><path d="${path}" style="fill:none;stroke:var(--line);stroke-width:10;stroke-linecap:round;stroke-linejoin:round"/>
  ${SECS.map((s,i)=>{const [x,y]=pts[i],r=34,fr0=secProg(s)/s.types.length,col=s.u==='wave'?'var(--wave)':'var(--heat)',a=2*PI*fr0,ex=x+r*Math.sin(a),ey=y-r*Math.cos(a);
    return `<a href="#${s.id}"><circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--paper);stroke:var(--line);stroke-width:7"/>
    ${fr0>=1?`<circle cx="${x}" cy="${y}" r="${r}" style="fill:none;stroke:${col};stroke-width:7"/>`:fr0>0?`<path d="M${x} ${y-r} A${r} ${r} 0 ${a>PI?1:0} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" style="fill:none;stroke:${col};stroke-width:7;stroke-linecap:round"/>`:''}
    <text x="${x}" y="${y+6}" text-anchor="middle" style="font:800 17px 'Gothic A1';fill:${col}">${s.no}</text>
    <text x="${x}" y="${y+r+22}" text-anchor="middle" style="font:700 13px 'Noto Sans KR';fill:var(--ink)">${s.short}</text></a>`}).join('')}
  <text x="16" y="26" style="font:700 13px 'Noto Sans KR';fill:var(--heat)">Ⅱ 열과 에너지</text><text x="${mapW-16}" y="${mapH-10}" text-anchor="end" style="font:700 13px 'Noto Sans KR';fill:var(--wave)">Ⅲ 탄성파와 소리</text></svg>`;
  main.innerHTML=`<div class="wrap"><section class="hero"><div><h1>기말 대표유형, 여기서 완성하자</h1>
  <p class="lead">교과서 49~97쪽(Ⅱ 열과 에너지 01~05, Ⅲ 단진동·탄성파)의 개념을 실험으로 익히고, 시험에 자주 나오는 대표유형 ${tot}개를 예제 → 따라 풀기 → 혼자 풀기로 끝까지 풀어 보는 노트야.</p>
  <div class="row-btns"><a class="btn acc" href="#${last?last.id:SECS[0].id}">${last?`이어서 하기: ${last.no} ${last.short}`:'Ⅱ-01부터 시작하기'}</a><a class="btn ghost" href="#mix">섞어 풀기</a></div>
  <div style="margin-top:22px;max-width:420px"><div class="small" style="display:flex;justify-content:space-between"><span>완성한 대표유형</span><b>${done} / ${tot}</b></div><div class="meter"><span style="width:${done/tot*100}%"></span></div></div></div>
  <div class="map">${map}<p class="small mut" style="margin:6px 4px 0">원 둘레가 차오를수록 그 단원의 대표유형을 완성한 거야. 원을 누르면 단원으로 이동해.</p></div></section>
  <h2>이렇게 공부하면 돼</h2><div class="how">
   <div><b>개념 + 빈칸</b>학습지 빈칸을 가린 채로 떠올려 보고 눌러서 확인. 읽기만 하는 것보다 꺼내 보는 연습이 훨씬 오래 남아.</div>
   <div><b>실험: 먼저 예상</b>슬라이더를 만지기 전에 결과를 먼저 예상하고, 실험으로 확인해. 틀린 예상이 가장 많이 가르쳐 줘.</div>
   <div><b>대표유형 3단계</b>예제(풀이 전체) → 따라 풀기(앞부분만 제공) → 혼자 풀기. 혼자 풀기에서 연속 ${MASTER}번 맞히면 완성.</div>
   <div><b>섞어 풀기</b>여러 유형을 섞어서 풀면 더 어렵게 느껴지지만, 시험에서 "이게 무슨 유형이지?"를 알아보는 힘이 커져.</div></div>
  ${next.length?`<h2>${weak.length?'다시 볼 유형 (정답률이 낮은 순)':'아직 시작 안 한 유형'}</h2><div class="chiprow">${next.map(t=>`<a class="btn ghost" href="#${t.tid}">${t.sec.no} · ${t.name}</a>`).join('')}</div>`:''}
  <h2 style="margin-top:28px">단원</h2><div class="secgrid">${SECS.map(s=>{const m=secProg(s);return `<a class="sc ${s.u==='wave'?'w':''}" href="#${s.id}"><span class="n">${s.no}</span><h3>${s.title}</h3><span class="small mut">${s.lead}</span>
   <span class="small">대표유형 ${s.types.length}개 · 실험 ${s.sims.length}개 · 완성 ${m}/${s.types.length}</span><div class="meter"><span style="width:${m/s.types.length*100}%"></span></div></a>`}).join('')}</div></div>`;
}

/* ---------------- 단원 ---------------- */
const TABS=[['concept','개념'],['sim','실험'],['types','대표유형'],['essay','서술형']];
function section(s,tab,type){
  tab=tab||UI.tab[s.id]||'concept';UI.tab[s.id]=tab;saveUI();store.set('last',s.id);
  main.dataset.u=s.u;const i=SECS.indexOf(s),m=secProg(s);
  const cnt={concept:s.blanks.length,sim:s.sims.length,types:s.types.length,essay:(s.essay||[]).length};
  main.innerHTML=`<div class="wrap"><header class="head"><div class="row"><div class="no">${s.no}</div><div style="flex:1 1 320px"><h1>${s.title}</h1><p class="lead">${s.lead} <span class="small">(${s.pages})</span></p></div>
   <div class="prog"><div class="small"><span>대표유형 완성</span><b>${m} / ${s.types.length}</b></div><div class="meter"><span style="width:${m/s.types.length*100}%"></span></div></div></div></header>
   <nav class="tabs" role="tablist">${TABS.filter(([k])=>cnt[k]).map(([k,l])=>`<button role="tab" data-t="${k}" aria-selected="${k===tab}">${l}<span>${cnt[k]}</span></button>`).join('')}</nav>
   <div id="tb"></div>
   <nav class="pager">${i>0?`<a class="btn ghost" href="#${SECS[i-1].id}">← ${SECS[i-1].no} ${SECS[i-1].short}</a>`:'<span></span>'}${i<SECS.length-1?`<a class="btn ghost" href="#${SECS[i+1].id}">${SECS[i+1].no} ${SECS[i+1].short} →</a>`:`<a class="btn ghost" href="#mix">섞어 풀기 →</a>`}</nav></div>`;
  $$('.tabs button').forEach(b=>b.onclick=()=>section(s,b.dataset.t));
  const tb=$('#tb');
  ({concept:conceptTab,sim:simTab,types:typesTab,essay:essayTab})[tab](s,tb,type);
}
function conceptTab(s,tb){
  tb.innerHTML=`<div class="grid2"><div class="card concept">${tex(s.concept)}</div><div class="stack">
  <div class="card"><h3>학습지 빈칸 채우기</h3><p class="small mut">빈칸에 들어갈 말을 먼저 떠올린 다음 눌러서 확인해.</p>
   <ol class="blanks">${s.blanks.map(b=>`<li>${tex(b.replace(/\{\{([^}]+)\}\}/g,(_,a)=>`<button class="blank" aria-label="빈칸, 눌러서 확인">${a}</button>`))}</li>`).join('')}</ol>
   <div class="row-btns"><button class="btn ghost" id="bAll">모두 보기</button><button class="btn ghost" id="bHide">다시 가리기</button><span class="small mut" id="bCnt"></span></div></div>
  <div class="card"><h3>꼭 외울 공식</h3><div class="fm">${s.formulas.map(([n,e,d])=>`<div><span>${n}</span><b>${tex(e)}${d?`<em>${tex(d)}</em>`:''}</b></div>`).join('')}</div></div>
  <a class="btn acc" href="#${s.id}" id="goT">대표유형 풀러 가기 →</a></div></div>`;
  const bl=$$('.blank',tb),cnt=()=>{$('#bCnt').textContent=`${bl.filter(b=>b.classList.contains('on')).length} / ${bl.length} 확인`};
  bl.forEach(b=>b.onclick=()=>{b.classList.add('on');b.setAttribute('aria-label',b.textContent);cnt()});
  $('#bAll').onclick=()=>{bl.forEach(b=>b.classList.add('on'));cnt()};$('#bHide').onclick=()=>{bl.forEach(b=>b.classList.remove('on'));cnt()};cnt();
  $('#goT').onclick=e=>{e.preventDefault();section(s,'types');scrollTo(0,0)};
}
function simTab(s,tb){
  tb.innerHTML=s.sims.map((x,i)=>`<section class="simblock"><h3>${x.t}</h3><p class="mut">${tex(x.d)}</p><div class="card poe" id="poe${i}"></div><div id="sim${i}"></div></section>`).join('');
  s.sims.forEach((x,i)=>{makeSim($('#sim'+i),{...x.cfg,u:s.u});poe($('#poe'+i),x.poe||[])});
}
function poe(el,qs){if(!qs.length){el.remove();return}let k=0;
  const draw=()=>{const q=qs[k];el.innerHTML=`<div class="small mut" style="font-weight:700;margin-bottom:4px">먼저 예상해 보기 (${k+1}/${qs.length})</div><div class="qq">${tex(q.q)}</div><div class="opts">${q.o.map((o,i)=>`<button data-i="${i}">${tex(o)}</button>`).join('')}</div><div class="why"></div>`;
    $$('.opts button',el).forEach(b=>b.onclick=()=>{if(el.dataset.done)return;el.dataset.done=1;const i=+b.dataset.i;b.classList.add(i===q.a?'ok':'no');$$('.opts button',el)[q.a].classList.add('ok');
      $('.why',el).innerHTML=`<b style="color:var(--${i===q.a?'ok':'bad'})">${i===q.a?'예상 적중!':'예상과 달랐지?'}</b> ${tex(q.why)} <span class="mut">아래 실험으로 직접 확인해 봐.</span>`+(k<qs.length-1?`<div class="poe-nav"><button class="btn ghost" id="pn">다음 질문</button></div>`:'');
      const pn=$('#pn',el);if(pn)pn.onclick=()=>{k++;delete el.dataset.done;draw()}})};draw()}
function typesTab(s,tb,type){
  const nx=(LAB.ex[s.id]||[]).length,isEx=nx>0&&(type==='exam'||(!type&&UI.type[s.id]==='exam'));
  const t=isEx?null:(type&&type!=='exam'?type:null)||s.types.find(x=>x.tid===UI.type[s.id])||s.types[0];UI.type[s.id]=isEx?'exam':t.tid;saveUI();
  tb.innerHTML=`<div class="tlay"><div class="tlist" role="list">${s.types.map(x=>`<button role="listitem" data-t="${x.tid}" aria-current="${x===t}"><b>${x.no}</b><span>${x.name}</span>${dots(x.tid)}</button>`).join('')}${nx?`<button role="listitem" class="exbtn" data-t="exam" aria-current="${isEx}"><b>★</b><span>모의고사 수준 문제 풀기</span>${exBadge(s)}</button>`:''}</div><div id="tp"></div></div>`;
  $$('.tlist button',tb).forEach(b=>b.onclick=()=>{typesTab(s,tb,b.dataset.t==='exam'?'exam':byT[b.dataset.t]);if(innerWidth<900)$('#tp').scrollIntoView({behavior:'smooth',block:'start'})});
  isEx?examPanel(s,$('#tp'),tb):typePanel(s,t,$('#tp'),tb);
}
/* ---------------- 모의고사 수준 문제 ---------------- */
const EXS=store.get('exam',{}); // 단원별 [문제 번호] = 'ok'(바로 맞힘) | 'hint'(힌트·두 번째) | 'no'(틀림)
const exBadge=s=>{const st=EXS[s.id]||[],n=(LAB.ex[s.id]||[]).length,ok=st.filter(x=>x==='ok').length;return `<span class="exb">${ok}/${n}</span>`};
const exGen=(s,k)=>{const it=LAB.ex[s.id][k];for(let r=0;r<40;r++){try{const p=it.g();p.tid=s.id+'X';p.exl=`${s.no} · 모의고사 ${k+1}번 · ${it.t}`;p.lv='모의고사';return p}catch(e){if(r===39)console.error(s.id,k,e)}}};
function examPanel(s,host,tb){
  const X=LAB.ex[s.id],st=EXS[s.id]||(EXS[s.id]=[]);UI.exi=UI.exi||{};let k=Math.min(UI.exi[s.id]||0,X.length-1),t0=0,tick=null;
  host.innerHTML=`<h2>모의고사 수준 문제</h2><div class="tip"><b class="t">이 칸은</b><ul><li>개념 2~3개를 엮은 <b>실전·고난도</b> 문제 ${X.length}개야. 대표유형을 먼저 익힌 다음 도전하자.</li><li>힌트 없이 끝까지 풀어 보고, 막히면 <b>힌트 보기</b>로 풀이를 한 줄씩 열어. 권장 시간을 넘기면 시계가 빨개져.</li><li><b>새 수치로</b>를 누르면 숫자와 보기가 바뀐 문제가 다시 나와. 틀린 문제는 오답 노트에 저장돼.</li></ul></div>
   <div class="exbar"><div class="exnav" role="group" aria-label="문제 번호"></div><span class="extime" id="ext" aria-live="off"></span></div>
   <h3 class="exttl" id="exh"></h3><div id="pz"></div>
   <div class="below"><button class="btn ghost" id="xp">← 이전</button><button class="btn ghost" id="xr">새 수치로</button><button class="btn" id="xn">다음 문제 →</button></div><p class="small mut" id="xs"></p>`;
  const nav=()=>{$('.exnav',host).innerHTML=X.map((x,i)=>`<button data-k="${i}" class="${st[i]||''}" aria-current="${i===k}" aria-label="${i+1}번${st[i]?' ('+{ok:'바로 맞힘',hint:'힌트 사용',no:'틀림'}[st[i]]+')':''}">${i+1}</button>`).join('');
    $$('.exnav button',host).forEach(b=>b.onclick=()=>{k=+b.dataset.k;show()});
    const ok=st.filter(x=>x==='ok').length,tried=st.filter(Boolean).length;
    $('#xs').innerHTML=tried?`푼 문제 ${tried} / ${X.length} · 바로 맞힘 <b>${ok}</b>${tried===X.length?(ok===X.length?' — <b style="color:var(--ok)">전부 바로 맞혔어! 이 단원 고난도까지 완성.</b>':' — 빨간·노란 번호를 새 수치로 다시 풀어 보자.'):''}`:'아직 푼 문제 없음';
    const b=$('.exbtn .exb',tb);if(b)b.outerHTML=exBadge(s)};
  const clock=()=>{const el=$('#ext');if(!el||!el.isConnected){clearInterval(tick);return}const sec=Math.floor((Date.now()-t0)/1000),lim=(X[k].tm||3)*60;
    el.textContent=`⏱ ${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')} / 권장 ${X[k].tm||3}분`;el.classList.toggle('over',sec>lim)};
  const show=()=>{UI.exi[s.id]=k;saveUI();clearInterval(tick);t0=Date.now();clock();tick=setInterval(clock,1000);
    $('#exh').innerHTML=`<span>${k+1}번</span> ${X[k].t}`;const p=exGen(s,k);nav();
    showProblem($('#pz'),p,'solo',r=>{clearInterval(tick);st[k]=r.clean?'ok':r.solved?'hint':'no';store.set('exam',EXS);if(!r.clean)addWrong(p);nav()});
    $('#xp').disabled=k===0;$('#xn').textContent=k<X.length-1?'다음 문제 →':'처음 문제로 ↺'};
  $('#xp').onclick=()=>{if(k>0){k--;show()}};$('#xr').onclick=()=>show();
  $('#xn').onclick=()=>{k=k<X.length-1?k+1:0;show();$('#exh').scrollIntoView({behavior:'smooth',block:'nearest'})};
  show();
}
function typePanel(s,t,host,tb){
  let step=UI.step[t.tid]||'ex';
  const ST=[['ex','① 예제 보기','풀이 전체를 읽기'],['guide','② 따라 풀기','앞부분 풀이 제공'],['solo','③ 혼자 풀기',`연속 ${MASTER}번 맞히면 완성`]];
  host.innerHTML=`<h2>${t.name}</h2><div class="tip"><b class="t">풀이 공식 · 팁</b>${tex(t.tip)}</div>${t.trap?`<div class="trap" style="margin-top:10px"><b class="t">자주 하는 실수</b>${tex(t.trap)}</div>`:''}
   <div class="steps3" role="group" aria-label="풀이 단계">${ST.map(([k,l,d])=>`<button data-s="${k}" aria-pressed="${k===step}">${l}<small>${d}</small></button>`).join('')}</div>
   <div id="pz"></div><div class="below"><button class="btn ghost" id="nx">문제 바꾸기</button><button class="btn" id="nxs"></button><span class="small mut" id="pst"></span></div>`;
  let gi=0;
  const stat=()=>{const r=PROG[t.tid];$('#pst').innerHTML=r?`혼자 풀기 ${r.n}문제 · 바로 맞힘 ${r.c} · 연속 ${r.s} ${dots(t.tid)}`:'아직 혼자 풀기 기록 없음';
    const b=$(`.tlist button[data-t="${t.tid}"]`,tb);if(b)b.lastElementChild.outerHTML=dots(t.tid)};
  const nxs=$('#nxs');
  const render=()=>{$$('.steps3 button',host).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===step)));UI.step[t.tid]=step;saveUI();
    const p=gen(t,step==='ex'?t.gens[gi++%t.gens.length]:null);
    nxs.textContent=step==='ex'?'이해했어, 따라 풀기 →':step==='guide'?'혼자 풀기 →':(()=>{const i=s.types.indexOf(t);return i<s.types.length-1?'다음 유형 →':(LAB.ex[s.id]||[]).length?'모의고사 수준 문제 →':'섞어 풀기 →'})();
    showProblem($('#pz'),p,step,r=>{if(step==='solo'){record(t.tid,r.clean);if(!r.clean)addWrong(p);stat();
      if(r.clean&&PROG[t.tid].s===MASTER){$('#pst').insertAdjacentHTML('afterbegin','<b style="color:var(--ok)">이 유형 완성! </b>')}}
      $('#nx').textContent='다음 문제';$('#nx').className='btn acc'});
    $('#nx').textContent='문제 바꾸기';$('#nx').className='btn ghost';stat()};
  $$('.steps3 button',host).forEach(b=>b.onclick=()=>{step=b.dataset.s;render()});
  $('#nx').onclick=()=>{render();$('#pz').scrollIntoView({behavior:'smooth',block:'nearest'})};
  nxs.onclick=()=>{if(step==='ex'){step='guide';render()}else if(step==='guide'){step='solo';render()}else{const i=s.types.indexOf(t);if(i<s.types.length-1){typesTab(s,tb,s.types[i+1]);$('#tp').scrollIntoView({behavior:'smooth',block:'start'})}else if((LAB.ex[s.id]||[]).length){typesTab(s,tb,'exam');$('#tp').scrollIntoView({behavior:'smooth',block:'start'})}else location.hash='mix'}};
  render();
}
function essayTab(s,tb){
  const drafts=store.get('essay',{});
  tb.innerHTML=`<p class="mut">먼저 직접 써 본 다음 모범 답안과 비교해. 핵심 단어가 들어갔는지 자동으로 표시돼.</p>`+s.essay.map((e,i)=>`<div class="card" style="margin-bottom:16px"><h3>서술형 ${i+1}</h3><p>${tex(e.q)}</p>
   <textarea id="es${i}" aria-label="답안 작성">${esc(drafts[s.id+i]||'')}</textarea><div class="below"><button class="btn" data-i="${i}">모범 답안 보기</button></div><div class="model" id="em${i}" hidden></div></div>`).join('');
  s.essay.forEach((e,i)=>{const ta=$('#es'+i);ta.oninput=()=>{drafts[s.id+i]=ta.value;store.set('essay',drafts)};
    $(`button[data-i="${i}"]`,tb).onclick=()=>{const v=ta.value,em=$('#em'+i);em.hidden=false;const hit=e.keys.filter(k=>v.includes(k)).length;
      em.innerHTML=`<div class="tip"><b class="t">모범 답안</b>${tex(e.model)}</div><p style="margin:12px 0 6px;font-weight:700">핵심 단어 체크 (${hit}/${e.keys.length})</p><ul class="keys">${e.keys.map(k=>`<li class="${v.includes(k)?'hit':''}">${k}</li>`).join('')}</ul><p class="small mut">핵심 단어가 빠졌다면 그 부분을 보충해서 다시 써 봐. 학교 채점에서도 이 단어들이 기준이 되는 경우가 많아.</p>`}});
}

/* ---------------- 섞어 풀기 ---------------- */
const TAGS=['계산','개념','그래프','보기','표'];
function mix(){
  main.dataset.u='heat';const cf=store.get('mixcf',{secs:SECS.map(s=>s.id),tag:'',n:10});
  main.innerHTML=`<div class="wrap"><header class="head"><h1>섞어 풀기</h1><p class="lead">여러 단원·유형의 문제가 섞여서 나와. 문제를 보고 "어떤 유형인지"부터 알아보는 연습이야. 틀린 문제는 오답 노트에 저장돼.</p></header>
  <div class="card"><h3>범위</h3><div class="chiprow" id="cs">${SECS.map(s=>`<button data-s="${s.id}" aria-pressed="${cf.secs.includes(s.id)}">${s.no} ${s.short}</button>`).join('')}</div>
  <h3>문제 형식</h3><div class="chiprow" id="ct"><button data-t="" aria-pressed="${!cf.tag}">전부 섞기</button>${TAGS.map(t=>`<button data-t="${t}" aria-pressed="${cf.tag===t}">${t}형</button>`).join('')}</div>
  <h3>문제 수</h3><div class="chiprow" id="cn">${[5,10,20].map(n=>`<button data-n="${n}" aria-pressed="${cf.n===n}">${n}문제</button>`).join('')}</div>
  <button class="btn acc" id="go">시작하기</button></div><div id="run"></div></div>`;
  const sync=()=>{store.set('mixcf',cf);$$('#cs button').forEach(b=>b.setAttribute('aria-pressed',String(cf.secs.includes(b.dataset.s))));$$('#ct button').forEach(b=>b.setAttribute('aria-pressed',String(cf.tag===b.dataset.t)));$$('#cn button').forEach(b=>b.setAttribute('aria-pressed',String(cf.n===+b.dataset.n)))};
  $('#cs').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.s;cf.secs=cf.secs.includes(id)?cf.secs.filter(x=>x!==id):[...cf.secs,id];if(!cf.secs.length)cf.secs=[id];sync()};
  $('#ct').onclick=e=>{const b=e.target.closest('button');if(b){cf.tag=b.dataset.t;sync()}};
  $('#cn').onclick=e=>{const b=e.target.closest('button');if(b){cf.n=+b.dataset.n;sync()}};
  $('#go').onclick=()=>runMix(cf);
}
function runMix(cf){
  const types=ALLT.filter(t=>cf.secs.includes(t.sec.id));const list=[];let prev=null,guard=0;
  while(list.length<cf.n&&guard++<600){const t=pick(types);if(t===prev&&types.length>1)continue;let p=null;
    for(let k=0;k<(cf.tag?25:1);k++){const q=gen(t);if(!cf.tag||tagOf(q)===cf.tag){p=q;break}}if(p){list.push(p);prev=t}}
  if(!list.length){$('#run').innerHTML='<p class="card">이 조건에 맞는 문제가 없어. 범위나 형식을 바꿔 봐.</p>';return}
  const res=[];let k=0;const run=$('#run');run.scrollIntoView({behavior:'smooth'});
  const one=()=>{const p=list[k];run.innerHTML=`<div style="margin:24px 0 10px;display:flex;justify-content:space-between;gap:10px;align-items:center"><b>${k+1} / ${list.length}</b><div class="meter" style="flex:1;max-width:400px"><span style="width:${k/list.length*100}%"></span></div></div><div id="mp"></div><div class="below" id="mb"></div>`;
    main.dataset.u=byT[p.tid].sec.u;
    showProblem($('#mp'),p,'solo',r=>{record(p.tid,r.clean);if(!r.clean)addWrong(p);res.push({p,ok:r.clean});
      $('#mb').innerHTML=`<span class="small mut">유형: ${byT[p.tid].sec.no} · ${byT[p.tid].name}</span><button class="btn acc" id="mn">${k<list.length-1?'다음 문제 →':'결과 보기'}</button>`;
      $('#mn').onclick=()=>{k++;k<list.length?one():result()}})};
  const result=()=>{main.dataset.u='heat';const sc=res.filter(r=>r.ok).length;
    run.innerHTML=`<div class="card" style="margin-top:24px"><h2>${sc} / ${res.length} 바로 맞힘</h2><p class="mut">힌트 없이 첫 시도에 맞힌 것만 셌어. 틀린 문제는 오답 노트에 들어갔어.</p>
    <table class="res"><tr><th>#</th><th>유형</th><th>형식</th><th class="r">결과</th></tr>${res.map((r,i)=>{const t=byT[r.p.tid];return `<tr><td>${i+1}</td><td><a href="#${t.tid}">${t.sec.no} · ${t.name}</a></td><td>${tagOf(r.p)}</td><td class="r" style="color:var(--${r.ok?'ok':'bad'});font-weight:700">${r.ok?'O':'X'}</td></tr>`}).join('')}</table>
    <div class="below"><button class="btn acc" id="again">같은 조건으로 다시</button><a class="btn ghost" href="#wrong">오답 노트</a></div></div>`;$('#again').onclick=()=>runMix(cf)};
  one();
}

/* ---------------- 공식 카드 ---------------- */
function cards(){
  main.dataset.u='heat';const lv=store.get('cards',{});
  const all=SECS.flatMap(s=>s.formulas.map(([n,e,d])=>({s,n,e,d,key:s.id+n})));
  let cur=null,open=false;
  main.innerHTML=`<div class="wrap"><header class="head"><h1>공식 카드</h1><p class="lead">공식 이름을 보고 공식을 먼저 떠올린 다음 카드를 눌러 확인해. 모르는 카드는 더 자주 나와.</p></header>
   <div class="card flash" id="fc" tabindex="0" role="button" aria-label="카드 뒤집기"></div>
   <div class="below" style="justify-content:center"><button class="btn ghost" id="no">몰랐어</button><button class="btn" id="yes">알았어</button></div>
   <p class="small mut" style="text-align:center" id="fcn"></p>
   <details class="card" style="margin-top:20px"><summary style="cursor:pointer;font-weight:700">공식 전체 목록 보기</summary><div class="fm" style="margin-top:12px">${all.map(c=>`<div><span>${c.s.no} ${c.n}</span><b>${tex(c.e)}</b></div>`).join('')}</div></details></div>`;
  const draw=()=>{const fc=$('#fc');fc.innerHTML=open?`<span class="small mut">${cur.s.no} ${cur.s.title}</span><div class="big">${cur.n}</div><div class="eq">${tex(cur.e)}</div>${cur.d?`<div class="mut">${tex(cur.d)}</div>`:''}`
    :`<span class="small mut">${cur.s.no} ${cur.s.title}</span><div class="big">${cur.n}</div><span class="mut">공식을 떠올리고 눌러 봐 (스페이스 키)</span>`;
    $('#fcn').textContent=`외운 공식 ${all.filter(c=>(lv[c.key]||0)>=2).length} / ${all.length}`};
  const next=()=>{const w=all.map(c=>c===cur?0:1/(1+(lv[c.key]||0))**2),sum=w.reduce((a,b)=>a+b,0);let r=Math.random()*sum;cur=all.find((c,i)=>(r-=w[i])<=0)||all[0];open=false;draw()};
  $('#fc').onclick=()=>{open=!open;draw()};$('#fc').onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();open=!open;draw()}};
  $('#no').onclick=()=>{lv[cur.key]=0;store.set('cards',lv);next()};$('#yes').onclick=()=>{lv[cur.key]=(lv[cur.key]||0)+1;store.set('cards',lv);next()};next();
}

/* ---------------- 오답 노트 ---------------- */
function wrong(){
  main.dataset.u='heat';const w=store.get('wrong',[]);
  main.innerHTML=`<div class="wrap"><header class="head"><h1>오답 노트</h1><p class="lead">이 노트에서 틀렸거나 힌트를 쓴 문제가 모여. 다시 풀어서 바로 맞히면 노트에서 빠져.</p></header>
   ${w.length?`<div class="wl">${w.map((x,i)=>{const t=byT[x.p.tid];return `<div class="card"><div class="row-btns" style="justify-content:space-between"><b>${t?t.sec.no+' · '+t.name:(x.p.exl||'')}</b><span class="row-btns"><button class="btn" data-r="${i}">다시 풀기</button><button class="btn ghost" data-d="${i}">삭제</button></span></div><div id="w${i}" style="margin-top:12px"></div></div>`}).join('')}</div>
   <div class="below"><button class="btn ghost" id="clr">오답 노트 비우기</button></div>`:'<div class="card"><p>아직 오답이 없어. 혼자 풀기나 섞어 풀기에서 틀린 문제가 여기에 모여.</p><a class="btn acc" href="#mix">섞어 풀기 하러 가기</a></div>'}</div>`;
  $$('[data-r]').forEach(b=>b.onclick=()=>{const i=+b.dataset.r,x=w[i];main.dataset.u=(byT[x.p.tid]||{sec:SECS.find(z=>z.id===String(x.p.tid).slice(0,3))||{u:'heat'}}).sec.u;
    showProblem($('#w'+i),x.p,'solo',r=>{if(r.clean){const all=store.get('wrong',[]).filter(y=>y.key!==x.key);store.set('wrong',all);$('#w'+i).insertAdjacentHTML('beforeend','<p class="fb ok">해결! 오답 노트에서 뺐어.</p>')}})});
  $$('[data-d]').forEach(b=>b.onclick=()=>{const x=w[+b.dataset.d];store.set('wrong',store.get('wrong',[]).filter(y=>y.key!==x.key));wrong()});
  const c=$('#clr');if(c)c.onclick=()=>{if(c.dataset.sure){store.set('wrong',[]);wrong()}else{c.dataset.sure=1;c.textContent='정말 비울까? 한 번 더 누르면 비워져'}};
}

/* ---------------- 한 장 요약 ---------------- */
function sum(){
  main.dataset.u='heat';
  main.innerHTML=`<div class="wrap sum"><header class="head"><h1>시험 직전 한 장 요약</h1><p class="lead">단원별 공식과 대표유형 풀이 팁, 자주 하는 실수만 모았어.</p></header>
  ${SECS.map(s=>`<section><h2 style="color:var(--${s.u})">${s.no} ${s.title}</h2><div class="sumgrid"><div class="card"><h4>공식</h4><div class="fm">${s.formulas.map(([n,e])=>`<div><span>${n}</span><b>${tex(e)}</b></div>`).join('')}</div></div>
   ${s.types.map(t=>`<div class="card"><h4><a href="#${t.tid}" style="color:inherit">${t.name}</a></h4><div class="small">${tex(t.tip)}</div>${t.trap?`<p class="small" style="color:var(--bad);margin:6px 0 0"><b>주의</b> ${tex(t.trap)}</p>`:''}</div>`).join('')}</div></section>`).join('')}</div>`;
}

/* ---------------- 이동 ---------------- */
const VIEWS={home,mix,cards,wrong,sum};
function route(){
  const h=decodeURIComponent(location.hash.slice(1))||'home';
  const s=SECS.find(x=>x.id===h);
  const xs=/x$/.test(h)&&SECS.find(x=>x.id===h.slice(0,-1));
  if(byT[h])section(byT[h].sec,'types',byT[h]);else if(xs)section(xs,'types','exam');else if(s)section(s);else (VIEWS[h]||home)();
  const r=byT[h]?byT[h].sec.id:xs?xs.id:s?s.id:VIEWS[h]?h:'home';
  $$('a',nav).forEach(a=>a.dataset.r===r?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  const cur=$('[aria-current=page]',nav);if(cur){const nr=nav.getBoundingClientRect(),cr=cur.getBoundingClientRect();nav.scrollBy({left:cr.left-nr.left-(nr.width-cr.width)/2,behavior:'smooth'})}
  scrollTo(0,0);
}
addEventListener('hashchange',route);
$('#foot').insertAdjacentHTML('beforeend',' · 기록은 이 브라우저에만 저장돼. <button class="btn ghost" id="reset" style="min-height:34px;margin-left:6px">기록 초기화</button>');
$('#reset').onclick=e=>{const b=e.target;if(b.dataset.sure){try{Object.keys(localStorage).filter(k=>k.startsWith('hw-')).forEach(k=>localStorage.removeItem(k))}catch(_){}location.reload()}else{b.dataset.sure=1;b.textContent='정말 지울까? 한 번 더 누르기'}};
route();
}
