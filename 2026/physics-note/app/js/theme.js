/* 라이트/다크 모드: 고른 모드를 이 브라우저에 기억한다(기록 초기화와 상관없이 유지). 처음엔 기기 설정을 따른다. */
(()=>{const K='lab-theme',root=document.documentElement;
  const get=()=>{try{return localStorage.getItem(K)}catch(e){return null}};
  const cur=()=>root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  const t=get();if(t==='light'||t==='dark')root.dataset.theme=t;
  const paint=b=>{const d=cur()==='dark';b.innerHTML=`<span aria-hidden="true">${d?'☀️':'🌙'}</span><span class="tl">${d?'라이트':'다크'}</span>`;b.setAttribute('aria-label',d?'라이트 모드로 바꾸기':'다크 모드로 바꾸기');b.title=b.getAttribute('aria-label')};
  addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('themebtn');if(!b)return;paint(b);
    b.onclick=()=>{const n=cur()==='dark'?'light':'dark';root.dataset.theme=n;try{localStorage.setItem(K,n)}catch(e){}paint(b)};
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>paint(b))});
})();
