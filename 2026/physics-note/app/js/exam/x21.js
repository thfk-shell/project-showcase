/* Ⅱ-01 모의고사 수준 — 열전도(직렬·병렬·그래프), 열팽창 간격, 바이메탈 추론 */
(()=>{
const rodFig=(ks,ls,TH,TC)=>{let x=40,s='';const W=360,tot=ls.reduce((a,b)=>a+b,0),sc=260/tot;
  ks.forEach((k,i)=>{const w=ls[i]*sc;s+=`<rect x="${x}" y="36" width="${w}" height="34" rx="3" style="fill:var(--soft);stroke:var(--ink)"/><text x="${x+w/2}" y="58" text-anchor="middle" style="font-size:13px;font-weight:800;fill:var(--ink)">${'ABC'[i]}</text><text x="${x+w/2}" y="90" text-anchor="middle" style="font-size:11px;fill:var(--mut)">${k===1?"":k}k, ${ls[i]===1?"":ls[i]}L</text>`;x+=w});
  return `<svg viewBox="0 0 ${W} 100" class="plot" role="img" aria-label="이어 붙인 막대"><rect x="8" y="26" width="32" height="54" rx="4" style="fill:var(--heat);opacity:.85"/><text x="24" y="20" text-anchor="middle" style="font-size:11px;font-weight:700;fill:var(--heat)">${TH}°C</text><rect x="${x}" y="26" width="32" height="54" rx="4" style="fill:var(--cold);opacity:.85"/><text x="${x+16}" y="20" text-anchor="middle" style="font-size:11px;font-weight:700;fill:var(--cold)">${TC}°C</text>${s}</svg>`};
LAB.exam('s21',[
{t:'세 막대 직렬 연결 — 접합면 온도',tm:3,g(){const ks=shuffle([1,2,4]),ls=[pick([1,2]),pick([1,2]),pick([1,2])],TH=pick([100,120,140]),TC=pick([0,20]);
  const R=ks.map((k,i)=>ls[i]/k),Rt=R.reduce((a,b)=>a+b,0),q=pick([1,2]),T=TH-(TH-TC)*R.slice(0,q).reduce((a,b)=>a+b,0)/Rt;
  return Q.num(`그림과 같이 단면적이 같은 막대 A, B, C를 이어 붙이고 양 끝을 ${TH}°C, ${TC}°C인 열원에 접촉시켰다. 각 막대의 열전도율과 길이는 그림과 같다. 충분한 시간이 지난 후 ${q===1?'A와 B':'B와 C'}의 접합면 온도는 몇 °C인가? (막대 옆면은 단열)`,T,'°C',
   ['정상 상태에서는 세 막대를 지나는 <b>단위 시간당 열량이 모두 같다</b>: $'+fr('Q','t')+' = kA'+fr('ΔT','L')+'$ → 각 막대의 온도 차 $ΔT ∝ '+fr('L','k')+'$',
    `$L/k$: A = ${frac(R[0])}, B = ${frac(R[1])}, C = ${frac(R[2])} → 합 ${frac(Rt)}`,
    `전체 온도 차 ${TH-TC}°C를 이 비율로 나눈다: ${q===1?'A':'A+B'}에서 떨어지는 온도 = ${TH-TC} × (${frac(R.slice(0,q).reduce((a,b)=>a+b,0))} ÷ ${frac(Rt)}) = ${f(TH-T,2)}°C`,
    `접합면 온도 = ${TH} − ${f(TH-T,2)} = <b>${f(T,2)}°C</b>`],{fig:rodFig(ks,ls,TH,TC),tol:.01})}},
{t:'직렬 vs 병렬 — 열 흐름 비교',tm:3,g(){const r=pick([2,3,4]),ratio=(1+r)**2/r;
  return Q.num(`길이와 단면적이 같은 막대 A, B의 열전도율은 각각 $k$, ${r}$k$이다. (가)는 A, B를 길게 이어 붙여(직렬) 두 열원 사이에 놓은 것이고, (나)는 A, B를 나란히(병렬) 각각 같은 두 열원 사이에 놓은 것이다. 단위 시간당 이동하는 전체 열량은 (나)가 (가)의 몇 배인가?`,ratio,'배',
   ['단위 시간당 열량 = $'+fr('ΔT','L/(kA)')+'$ — $L/(kA)$를 "열 저항"처럼 생각하면 편하다',
    `(가) 직렬: 열 저항 = $${fr('L','kA')} + ${fr('L',r+'kA')}$ = $${fr('L','kA')}$ × ${frac(1+1/r)} → 열량 ∝ ${frac(r/(1+r))}`,
    `(나) 병렬: 두 막대의 열량을 더한다 → 열량 ∝ 1 + ${r} = ${1+r}`,
    `비 = ${1+r} ÷ ${frac(r/(1+r))} = <b>${frac(ratio)}</b>배`],{at:frac(ratio)+' 배',diag:[[1+r,'직렬일 때 열 저항을 더해야 해. 직렬의 열량은 1이 아니야.'],[(1+r)/r,'직렬 열량을 다시 계산해 봐: 열 저항의 합의 역수.']]})}},
{t:'온도–위치 그래프 해석',tm:3,g(){const Tj=pick([60,75,80]),kr=Tj/(100-Tj),shorter=pick([true,false]);
  const fig=plot({x:[0,2.3],y:[0,115],xl:'위치',yl:'T(°C)',xt:[[1,'L'],[2,'2L']],yt:[[100,'100'],[Tj,String(Tj)]],grid:true,s:[{p:[[0,100],[1,Tj]],c:'heat',l:'A',li:0,ldx:10,ldy:-4},{p:[[1,Tj],[2,0]],c:'cold',l:'B',li:0,ldx:16,ldy:-2}],guide:[[1,Tj]]});
  return Q.bogi('그림은 길이가 같고 단면적이 같은 막대 A, B를 이어 붙이고 왼쪽 끝을 100°C, 오른쪽 끝을 0°C로 유지할 때, 충분한 시간이 지난 후 위치에 따른 온도를 나타낸 것이다. 이에 대한 설명으로 옳은 것만을 있는 대로 고른 것은?',[
    pick([[`열전도율은 A가 B의 ${frac(kr)}배이다.`,true,`단위 시간당 열량이 같으므로 $k ∝ 1/(기울기)$. A의 기울기 ${100-Tj}, B의 기울기 ${Tj} → $k_A/k_B$ = ${Tj}/${100-Tj} = ${frac(kr)}.`],[`열전도율은 B가 A의 ${frac(kr)}배이다.`,false,`기울기가 완만한 쪽(A)이 열전도율이 크다. $k_A/k_B$ = ${frac(kr)}.`]]),
    pick([['단위 시간당 A를 지나는 열량은 B를 지나는 열량보다 크다.',false,'정상 상태에서는 이어 붙인 막대를 지나는 열량이 같다(중간에 쌓이지 않음).'],['단위 시간당 A를 지나는 열량과 B를 지나는 열량은 같다.',true,'정상 상태 → 같은 열 흐름.']]),
    shorter?['B의 길이만 절반으로 줄이면 접합면의 온도는 낮아진다.',true,'B의 열 저항이 줄어들면 B에서 떨어지는 온도 몫이 줄고 A가 더 많이 떨어진다 → 접합면 온도 하강.']:['B의 길이만 2배로 늘이면 접합면의 온도는 낮아진다.',false,'B의 열 저항이 커지면 B가 더 큰 온도 차를 맡는다 → 접합면 온도는 높아진다.']],{fig})}},
{t:'두 막대의 열팽창과 틈',tm:3,g(){const aA=pick([24,23]),aB=12,LA=pick([1,2]),LB=pick([1,2,3]),T0=20;
  const per=(aA*LA+aB*LB)*1e-6,d=+(per*pick([20,30,40])*1000).toFixed(3),dT=d/1000/per;
  return Q.num(`두 벽 사이에 길이 ${LA} m인 알루미늄 막대(선팽창 계수 ${aA}×10⁻⁶ /K)와 길이 ${LB} m인 철 막대(선팽창 계수 12×10⁻⁶ /K)를 일직선으로 놓았더니 ${T0}°C에서 막대와 벽 사이에 ${f(d,3)} mm의 틈이 남았다. 온도를 몇 °C까지 올리면 틈이 사라지는가? (벽은 팽창하지 않는다)`,T0+dT,'°C',
   ['늘어난 길이 $ΔL = αLΔT$ — 두 막대가 늘어난 길이의 합이 틈과 같아지면 된다',
    `$(${aA}×10^{−6} × ${LA} + 12×10^{−6} × ${LB}) × ΔT = ${f(d,3)}×10^{−3}$ m`,
    `$ΔT$ = ${f(d/1000,6)} ÷ ${f(per,8)} = ${f(dT,1)} K`,
    `최종 온도 = ${T0} + ${f(dT,1)} = <b>${f(T0+dT,1)}°C</b>`],{tol:.01,diag:[[dT,'구한 것은 온도 변화량이야. 처음 온도를 더해야 해.']]})}},
{t:'바이메탈 세 개로 팽창 계수 추론',tm:4,g(){const ord=pick([['X','Y','Z'],['Z','Y','X']]),rank={};ord.forEach((m,i)=>rank[m]=i);// Y가 항상 가운데
  const obs=(a,b)=>{const heat=pick([true,false]),big=rank[a]>rank[b]?a:b,small=big===a?b:a,toward=heat?small:big;return {heat,toward,txt:`${a}(위)와 ${b}(아래)로 만든 바이메탈을 ${heat?'가열':'냉각'}하였더니 ${toward===a?'위':'아래'}쪽으로 휘었다`}};
  const o1=obs('X','Y'),o2=obs('Y','Z');
  return Q.bogi(`금속 X, Y, Z로 바이메탈을 만들어 실험하였다. (가) ${o1.txt}. (나) ${o2.txt}. 이에 대한 설명으로 옳은 것만을 있는 대로 고른 것은?`,[
    [`선팽창 계수는 X가 Y보다 크다.`,rank.X>rank.Y,`가열하면 팽창 계수가 <b>작은</b> 금속 쪽으로, 냉각하면 <b>큰</b> 금속 쪽으로 휜다. (가)에서 ${o1.heat?'가열':'냉각'} → ${o1.toward} 쪽 → ${o1.heat?o1.toward+'가 작다':o1.toward+'가 크다'}.`],
    [`선팽창 계수는 Z가 Y보다 크다.`,rank.Z>rank.Y,`(나)에서 ${o2.heat?'가열':'냉각'} → ${o2.toward} 쪽으로 휨 → ${o2.heat?o2.toward+'가 작다':o2.toward+'가 크다'}.`],
    pick([[`X(위)와 Z(아래)로 만든 바이메탈을 가열하면 위쪽으로 휜다.`,rank.X<rank.Z,`팽창 계수 순서 ${ord.join(' < ')} → 가열하면 작은 쪽(${rank.X<rank.Z?'X, 위':'Z, 아래'})으로 휜다.`],[`X(위)와 Z(아래)로 만든 바이메탈을 냉각하면 위쪽으로 휜다.`,rank.X>rank.Z,`팽창 계수 순서 ${ord.join(' < ')} → 냉각하면 큰 쪽(${rank.X>rank.Z?'X, 위':'Z, 아래'})으로 휜다.`]])],{pre:['핵심: 가열 → 많이 늘어나는 금속이 바깥(볼록한 쪽) → <b>작은</b> 쪽으로 휜다. 냉각은 반대.']})}},
{t:'이중창의 단열 효과',tm:3,g(){const n=pick([20,25,40]),r=2+n;
  return Q.num(`두께 $d$인 유리 한 장으로 된 홑창과, 두께 $d$인 유리 두 장 사이에 두께 $d$인 공기층을 둔 이중창이 있다. 공기의 열전도율은 유리의 ${fr(1,n)}이다. 안팎의 온도 차가 같을 때, 같은 면적을 통해 단위 시간당 빠져나가는 열량은 홑창이 이중창의 몇 배인가? (대류와 복사는 무시)`,r,'배',
   ['직렬로 놓인 층의 열 저항 $'+fr('d','k')+'$를 더한다',`홑창: $${fr('d','k')}$ (유리 1장)`,`이중창: 유리 2장 $2 · ${fr('d','k')}$ + 공기층 $${fr('d',`k/${n}`)} = ${n} · ${fr('d','k')}$ → 합 ${r} $· ${fr('d','k')}$`,`열량은 열 저항에 반비례 → <b>${r}배</b>. 공기층(정지한 공기)이 단열의 핵심!`],{diag:[[n,'유리 두 장의 열 저항도 더해야 해.'],[3,'공기의 열전도율이 작다는 걸 반영해야 해.']]})}}]);
})();
