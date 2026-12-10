{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const rich=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>');
const richP=s=>(window.splitParas?window.splitParas(s,80):[s]).map(rich).join('<span class="pb"></span>');
const KEY='devgloss-known-v1',MKEY='devgloss-mode-v1',LKEY='devgloss-learned-v1',TKEY='devgloss-tab-v1';
const load=k=>{try{return JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){return{}}};
const store=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
let known=load(KEY),learned=load(LKEY);
const RKEY='devgloss-srs-v1',IKEY='devgloss-iv-v1';
let srs=load(RKEY),ivr=load(IKEY),IV={},rvQ=[],rvCur=null,rvShow=false,ivMode='one',ivFilt='all',ivIdx=0,ivTimer=null,ivSt={open:false,fu:0,fa:{},rel:null};
let mode='r',tab='main';try{mode=localStorage.getItem(MKEY)==='d'?'d':'r';const tv=localStorage.getItem(TKEY);tab=['learn','review','iv'].includes(tv)?tv:'main'}catch(e){}
const kid=t=>t.c+'|'+t.k;
let NM={},S=[],ALL=[],cat='all',cur=null,LEC={},lecList=[],lecIdx=-1,lecReturn=null,lecHist=[];

const inMain=t=>!t.l||!!learned[kid(t)];
const inLearn=t=>t.l&&!learned[kid(t)];
function hl(s,q,fmt){const e=fmt?richP(s):esc(s);if(!q)return e;const eq=esc(q);const i=e.toLowerCase().indexOf(eq.toLowerCase());if(i<0||e.lastIndexOf('<',i)>e.lastIndexOf('>',i))return e;return e.slice(0,i)+'<mark>'+e.slice(i,i+eq.length)+'</mark>'+e.slice(i+eq.length)}
function mainPool(){return ALL.filter(t=>inMain(t)&&(cat==='all'||t.c===cat)&&(!$('mWarn').checked||t.f==='w')&&(!$('mKnown').checked||!known[kid(t)]))}
function pool(){const q=$('q').value.trim().toLowerCase();let base=tab==='learn'?ALL.filter(t=>inLearn(t)&&(cat==='all'||t.c===cat)):mainPool();if($('mLec').checked)base=base.filter(t=>LEC[kid(t)]);return q?base.filter(t=>(t.kn+' '+t.d+' '+t.x+' '+t.dt).toLowerCase().includes(q)):base}
function stats(){const m=ALL.filter(inMain);const k=m.filter(t=>known[kid(t)]).length;const w=m.filter(t=>t.f==='w').length;const l=ALL.filter(inLearn).length;
$('stats').innerHTML=[[m.length,'단어장 용어'],[w,'헷갈렸던 것'],[k,'외운 것'],[l,'추가 학습 남음']].map(a=>'<div><b class="lat">'+a[0]+'</b><span>'+a[1]+'</span></div>').join('');
$('cMain').textContent=m.length;$('cLearn').textContent=l;const td=today();$('cReview').textContent=m.filter(t=>{const r=srs[kid(t)];return r&&r.due<=td}).length||'';$('cIv').textContent=ivAll().length||''}
function chips(){const f=tab==='learn'?inLearn:inMain;const n=tab==='iv'?id=>ivAll().filter(q=>id==='all'||q.c===id).length:id=>ALL.filter(t=>f(t)&&(id==='all'||t.c===id)).length;
$('chips').innerHTML=[{id:'all',n:'전체'}].concat(S).filter(c=>c.id==='all'||n(c.id)>0||cat===c.id).map(c=>'<button class="chip" type="button" data-c="'+c.id+'" aria-pressed="'+(cat===c.id)+'">'+esc(c.n)+'<small>'+n(c.id)+'</small></button>').join('')}
function card(t,q){const id=kid(t),on=!!known[id],lt=tab==='learn';
let h='<article class="c'+(t.f==='w'?' w':'')+(on&&!lt?' k':'')+'" data-id="'+esc(id)+'" tabindex="0"><h3 class="lat">'+hl(t.kn,q)+(t.f==='i'?' <span title="면접 단골" style="font-size:12px;color:var(--mute);font-weight:400">· 면접</span>':'')+(t.l&&!lt?'<span class="tagn">새로 배움</span>':'')+'</h3><p>'+hl(t.d,q)+'</p>';
if(t.dt)h+='<p class="dt">'+hl(t.dt,q,1)+'</p><button class="mo" type="button" aria-expanded="false">자세히 ▾</button>';
if(t.x)h+='<div class="n">⚠ '+esc(t.x)+'</div>';
if(LEC[id])h+='<button class="lecb" type="button">강의 보기 ▸</button>';
if(lt)h+='<button class="done" type="button">학습 완료 → 단어장으로</button>';
else{h+='<button class="ck" type="button" aria-label="외웠어요 표시" aria-pressed="'+on+'">✓</button>';if(t.l)h+='<button class="undo" type="button">추가 학습으로 되돌리기</button>'}
return h+'</article>'}
function intro(){const tot=ALL.filter(t=>t.l).length,done=tot-ALL.filter(inLearn).length;return'<div class="intro"><p>노트에는 아직 없지만 게임 클라이언트·서버 개발자로서 알아 두면 좋은 개념이에요. 다 공부했으면 <b>학습 완료</b>를 눌러 주세요. 단어장 탭의 리마인드·상세 보기로 옮겨 갑니다.</p><div class="prog"><i><b style="width:'+(tot?Math.round(done/tot*100):0)+'%"></b></i>'+done+' / '+tot+' 완료</div></div>'}
function render(){if(tab==='review'){renderReview();return}if(tab==='iv'){renderIv();return}const q=$('q').value.trim();const P=pool();const top=tab==='learn'?intro():'';
if(!P.length){$('list').innerHTML=top+'<p class="empty">'+(tab==='learn'&&!q&&cat==='all'?'추가 학습 항목을 모두 끝냈어요. 단어장 탭에서 복습해 보세요.':'조건에 맞는 용어가 없어요. 검색어나 필터를 바꿔 보세요.')+'</p>';return}
$('list').innerHTML=top+S.map(c=>{const r=P.filter(t=>t.c===c.id);if(!r.length)return'';return'<section class="sec" id="s-'+c.id+'"><div class="sh"><h2>'+esc(c.n)+'</h2><p>'+r.length+'개</p>'+'</div><div class="grid">'+r.map(t=>card(t,q)).join('')+'</div></section>'}).join('')}
function setMode(m){mode=m;document.body.classList.toggle('det',m==='d');$('vR').setAttribute('aria-pressed',m==='r');$('vD').setAttribute('aria-pressed',m==='d');store(MKEY,m);if(cur&&!$('bdef').classList.contains('hid'))$('bdet').hidden=m!=='d'}
function tabUI(){document.body.classList.toggle('learn',tab==='learn');document.body.classList.toggle('rv',tab==='review');document.body.classList.toggle('ivtab',tab==='iv');[['tMain','main'],['tLearn','learn'],['tReview','review'],['tIv','iv']].forEach(([i,v])=>$(i).setAttribute('aria-selected',tab===v))}
function setTab(t){tab=t;tabUI();store(TKEY,t);cat='all';if(t==='review')rvBuild();if(t==='iv'){ivIdx=0;ivReset()}chips();render();if(t==='review'&&$('rvc'))$('rvc').focus({preventScroll:true})}
function deal(){const P=mainPool();const src=P.length?P:ALL.filter(inMain);cur=src[Math.floor(Math.random()*src.length)];$('bcat').textContent=cur.cn+(cur.f==='w'?'  ·  헷갈렸던 것':'');$('bterm').textContent=cur.kn;$('bdef').textContent=cur.d;$('bdef').classList.add('hid');$('bdet').innerHTML=richP(cur.dt);$('bdet').hidden=true;$('bnote').textContent=cur.x?'⚠ '+cur.x:'';$('bnote').hidden=true;$('bflip').textContent='뜻 보기';$('bknow').textContent=known[kid(cur)]?'외움 취소':'외웠어요';$('blec').hidden=!LEC[kid(cur)]}
function flip(){const h=$('bdef').classList.toggle('hid');$('bnote').hidden=h||!cur.x;$('bdet').hidden=h||mode!=='d'||!cur.dt;$('bflip').textContent=h?'뜻 보기':'다시 가리기'}
function all(){stats();chips();render()}
function toggleLearned(id,on){if(on)learned[id]=1;else{delete learned[id];delete known[id];store(KEY,known)}store(LKEY,learned);all();if(cur&&kid(cur)===id&&!on)deal()}

// ---------- 복습 (간격 반복) ----------
const INTV=[0,1,2,4,8,16];
const dstr=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dstr(new Date());
const plus=n=>{const d=new Date();d.setDate(d.getDate()+n);return dstr(d)};
const days=s=>{const [y,m,d]=s.split('-').map(Number);return Math.round((new Date(y,m-1,d)-new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()))/864e5)};
function rvMeta(){const m=srs._m||{};if(m.d!==today()){m.d=today();m.n=0;m.nw=0}srs._m=m;return m}
const rvLim=()=>srs._lim||15;
function rvTerms(){return ALL.filter(t=>inMain(t)&&(cat==='all'||t.c===cat))}
function rvBuild(){const T=rvTerms(),td=today(),m=rvMeta();
const due=T.filter(t=>{const r=srs[kid(t)];return r&&r.due<=td}).sort((a,b)=>srs[kid(a)].b-srs[kid(b)].b||(srs[kid(a)].due<srs[kid(b)].due?-1:1));
const nw=T.filter(t=>!srs[kid(t)]).sort((a,b)=>(b.f==='w')-(a.f==='w')||(!!LEC[kid(b)])-(!!LEC[kid(a)])).slice(0,Math.max(0,rvLim()-m.nw));
rvQ=due.concat(nw).map(kid);rvCur=rvQ.shift()||null;rvShow=false}
function srsMark(id,g){const r=srs[id]||{b:0,n:0},m=rvMeta();if(!srs[id])m.nw++;let b=r.b;
if(g===0){b=1;srs[id]={b,due:today(),n:r.n+1}}
else if(g===1){b=Math.max(1,b);srs[id]={b,due:plus(1),n:r.n+1}}
else{b=Math.min(5,Math.max(2,b+1));srs[id]={b,due:plus(INTV[b]),n:r.n+1}}
m.n++;store(RKEY,srs)}
window.SRS={mark:(id,g)=>{srsMark(id,g);stats()},get:id=>srs[id]};
function grade(g){const id=rvCur;if(!id)return;srsMark(id,g);if(g===0)rvQ.push(id);rvCur=rvQ.shift()||null;rvShow=false;stats();renderReview();const c=$('rvc');if(c)c.focus({preventScroll:true})}
function nextLabel(g){const r=srs[rvCur]||{b:0};if(g===0)return'오늘 다시';if(g===1)return'내일';const b=Math.min(5,Math.max(2,r.b+1));return INTV[b]+'일 뒤'}
function renderReview(){const T=rvTerms(),td=today(),m=rvMeta();
const due=T.filter(t=>{const r=srs[kid(t)];return r&&r.due<=td}).length,fresh=T.filter(t=>!srs[kid(t)]).length;
const box=[1,2,3,4,5].map(b=>T.filter(t=>{const r=srs[kid(t)];return r&&r.b===b}).length);
const left=rvQ.length+(rvCur?1:0);
let h='<div class="rv"><div class="rvhead"><div class="rvst">'+[[left,'이번에 볼 카드'],[due,'오늘 복습할 카드'],[m.n,'오늘 넘긴 횟수'],[fresh,'아직 안 본 카드']].map(a=>'<div><b class="lat">'+a[0]+'</b><span>'+a[1]+'</span></div>').join('')+'</div>';
h+='<div class="boxes" aria-label="상자별 카드 수">'+box.map((n,i)=>'<div class="bx"><i style="height:'+Math.max(4,Math.round(n/Math.max(1,...box)*56))+'px"></i><b>'+n+'</b><span>상자 '+(i+1)+'<br>'+(i?INTV[i+1]+'일':'매일')+'</span></div>').join('')+'</div>';
h+='<div class="rvset"><span>새 카드 하루</span>'+[10,15,30,50].map(n=>'<button type="button" class="rvlim" data-n="'+n+'" aria-pressed="'+(rvLim()===n)+'">'+n+'장</button>').join('')+'</div></div>';
if(!rvCur){h+='<div class="rvdone"><h2>오늘 복습 끝!</h2><p>'+(fresh?'새 카드를 더 보고 싶으면 아래 버튼을 눌러요. 내일이 되면 복습할 카드가 다시 생겨요.':'이 분야의 카드를 모두 한 번 이상 봤어요. 정해진 날짜가 되면 다시 나와요.')+'</p>'+(fresh?'<button type="button" class="btn pri" id="rvmore">새 카드 10장 더 보기</button>':'')+'</div></div>';$('list').innerHTML=h;return}
const t=byId(rvCur),r=srs[rvCur];
h+='<article class="rvc" id="rvc" tabindex="-1"><div class="cat">'+esc(t.cn)+' · '+(r?'상자 '+r.b:'새 카드')+(t.f==='w'?' · <span class="warn">헷갈렸던 것</span>':'')+'</div><h2 class="term lat">'+esc(t.kn)+'</h2>';
if(!rvShow)h+='<p class="hint">뜻을 먼저 소리 내어 설명해 보세요. 한두 문장으로 말할 수 있으면 아는 거예요.</p><div class="row"><button type="button" class="btn pri" id="rvshow">뜻 보기 <kbd>Space</kbd></button></div>';
else{h+='<p class="def">'+esc(t.d)+'</p>'+(t.dt?'<p class="bd">'+richP(t.dt)+'</p>':'')+(t.x?'<p class="n">⚠ '+esc(t.x)+'</p>':'')+(LEC[rvCur]?'<button type="button" class="lecb" id="rvlec">강의 보기 ▸</button>':'');
h+='<div class="grades">'+[['몰랐어요',0],['헷갈려요',1],['알았어요',2]].map(([l,g])=>'<button type="button" class="gr g'+g+'" data-g="'+g+'"><b>'+l+' <kbd>'+(g+1)+'</kbd></b><span>'+nextLabel(g)+'</span></button>').join('')+'</div>'}
h+='</article></div>';$('list').innerHTML=h}
function rvClick(e){if(e.target.closest('#rvshow')){rvShow=true;renderReview();return}
const g=e.target.closest('.gr');if(g){grade(+g.dataset.g);return}
if(e.target.closest('#rvlec')){openLec(rvCur,e.target.closest('#rvlec'));return}
const l=e.target.closest('.rvlim');if(l){srs._lim=+l.dataset.n;store(RKEY,srs);rvBuild();renderReview();return}
if(e.target.closest('#rvmore')){const m=rvMeta();m.nw=Math.max(0,m.nw-10);store(RKEY,srs);rvBuild();renderReview()}}

// ---------- 면접 질문 ----------
function ivAll(){return S.flatMap(c=>(IV[c.id]||[]).map(q=>Object.assign({},q,{c:c.id,cn:c.n})))}
function ivPool(){let P=ivAll().filter(q=>cat==='all'||q.c===cat);if(ivFilt==='bad')P=P.filter(q=>ivr[q.id]==='bad'||ivr[q.id]==='meh');else if(ivFilt==='new')P=P.filter(q=>!ivr[q.id]);return P}
function ivReset(){ivSt={open:false,fu:0,fa:{},rel:null};if(ivTimer){clearInterval(ivTimer);ivTimer=null}}
const RT={good:'잘 답했어요',meh:'애매했어요',bad:'못 답했어요'};
function relHtml(q){return(q.t||[]).filter(k=>byId(k)).map(k=>{const t=byId(k);return'<button type="button" class="rel" data-k="'+esc(k)+'">'+esc(t.kn)+(LEC[k]?' ▸':'')+'</button>'}).join('')}
function ansHtml(q,all){let h='<div class="ans"><h4>모범 답안</h4><p>'+richP(q.a)+'</p>';
if(q.p&&q.p.length)h+='<h4>꼭 들어가야 할 포인트</h4><ul>'+q.p.map(x=>'<li>'+rich(x)+'</li>').join('')+'</ul>';
const F=q.f||[];if(F.length){h+='<h4>꼬리 질문</h4>';const n=all?F.length:ivSt.fu;F.slice(0,n).forEach((f,i)=>{const open=all||ivSt.fa[i];h+='<div class="fu"><p class="fq">'+(i+1)+'. '+rich(f[0])+'</p>'+(open?'<p class="fa">'+richP(f[1])+'</p>':'<button type="button" class="fub" data-i="'+i+'">답 보기</button>')+'</div>'});
if(!all&&ivSt.fu<F.length)h+='<button type="button" class="btn" id="ivfu">'+(ivSt.fu?'다음 꼬리 질문':'꼬리 질문 받기')+' ('+(F.length-ivSt.fu)+'개 남음)</button>'}
const rel=relHtml(q);if(rel)h+='<h4>관련 개념</h4><div class="rels">'+rel+'</div>'+(ivSt.rel&&!all?'<div class="relbox">'+ivSt.rel+'</div>':'');
return h+'</div>'}
function rateHtml(q){return'<div class="rate">'+Object.entries(RT).map(([k,l])=>'<button type="button" class="rt '+k+'" data-r="'+k+'" aria-pressed="'+(ivr[q.id]===k)+'">'+l+'</button>').join('')+'</div>'}
function renderIv(){const P=ivPool(),A=ivAll().filter(q=>cat==='all'||q.c===cat);
const cntR=k=>A.filter(q=>ivr[q.id]===k).length;
let h='<div class="iv"><div class="ivhead"><div class="seg2">'+[['one','하나씩 연습'],['list','목록으로 보기']].map(([v,l])=>'<button type="button" class="ivm" data-m="'+v+'" aria-pressed="'+(ivMode===v)+'">'+l+'</button>').join('')+'</div><div class="seg2">'+[['all','전체'],['new','아직 안 푼 것'],['bad','애매·못 답한 것']].map(([v,l])=>'<button type="button" class="ivf" data-f="'+v+'" aria-pressed="'+(ivFilt===v)+'">'+l+'</button>').join('')+'</div><p class="ivp">'+A.length+'문항 · 잘함 '+cntR('good')+' · 애매 '+cntR('meh')+' · 못함 '+cntR('bad')+'</p></div>';
if(!A.length){$('list').innerHTML=h+'<p class="empty">이 분야의 면접 질문은 준비 중이에요.</p></div>';return}
if(!P.length){$('list').innerHTML=h+'<p class="empty">조건에 맞는 질문이 없어요. 필터를 바꿔 보세요.</p></div>';return}
if(ivMode==='list'){h+=P.map(q=>'<details class="ivd" data-q="'+esc(q.id)+'"><summary><span class="cat">'+esc(q.cn)+'</span>'+(ivr[q.id]?'<span class="badge '+ivr[q.id]+'">'+RT[ivr[q.id]]+'</span>':'')+'<b>'+rich(q.q)+'</b></summary>'+ansHtml(q,true)+rateHtml(q)+'</details>').join('');$('list').innerHTML=h+'</div>';return}
ivIdx=Math.max(0,Math.min(ivIdx,P.length-1));const q=P[ivIdx];
h+='<article class="ivc" data-q="'+esc(q.id)+'"><div class="cat">'+esc(q.cn)+' · '+(ivIdx+1)+' / '+P.length+(ivr[q.id]?' · <span class="badge '+ivr[q.id]+'">'+RT[ivr[q.id]]+'</span>':'')+'</div><h2 class="q">'+rich(q.q)+'</h2>';
if(!ivSt.open)h+='<p class="hint">면접관 앞이라고 생각하고 30초~1분 동안 소리 내어 답해 보세요.</p><div class="row"><button type="button" class="btn" data-t="30">30초 타이머</button><button type="button" class="btn" data-t="60">1분 타이머</button><span class="tm" id="ivtm" aria-live="polite"></span></div><div class="row"><button type="button" class="btn pri" id="ivshow">모범 답안 보기</button></div>';
else h+=ansHtml(q,false)+'<h4>스스로 평가</h4>'+rateHtml(q);
h+='<div class="ivnav"><button type="button" class="btn" id="ivprev"'+(ivIdx?'':' disabled')+'>← 이전 질문</button><button type="button" class="btn" id="ivnext"'+(ivIdx<P.length-1?'':' disabled')+'>다음 질문 →</button></div></article></div>';
$('list').innerHTML=h}
function ivClick(e){const T=e.target;
const m=T.closest('.ivm');if(m){ivMode=m.dataset.m;ivReset();renderIv();return}
const f=T.closest('.ivf');if(f){ivFilt=f.dataset.f;ivIdx=0;ivReset();renderIv();return}
const tb=T.closest('[data-t]');if(tb){if(ivTimer)clearInterval(ivTimer);let s=+tb.dataset.t;const out=$('ivtm');const tick=()=>{if(!$('ivtm')){clearInterval(ivTimer);ivTimer=null;return}$('ivtm').textContent=s>0?'남은 시간 '+s+'초':'시간 끝! 답안을 확인해 보세요';if(s--<=0){clearInterval(ivTimer);ivTimer=null}};tick();ivTimer=setInterval(tick,1000);return}
if(T.closest('#ivshow')){ivSt.open=true;if(ivTimer){clearInterval(ivTimer);ivTimer=null}renderIv();return}
if(T.closest('#ivfu')){ivSt.fu++;renderIv();return}
const fb=T.closest('.fub');if(fb){ivSt.fa[+fb.dataset.i]=1;renderIv();return}
const rl=T.closest('.rel');if(rl){const k=rl.dataset.k;if(LEC[k]){openLec(k,rl);return}const t=byId(k);if(!t)return;const html='<b>'+esc(t.kn)+'</b> — '+esc(t.d)+(t.dt?'<br>'+richP(t.dt):'');
if(ivMode==='list'){let box=rl.closest('.ans').querySelector('.relbox');if(!box){box=document.createElement('div');box.className='relbox';rl.closest('.rels').after(box)}box.innerHTML=html}else{ivSt.rel=ivSt.rel===html?null:html;renderIv()}return}
const rt=T.closest('.rt');if(rt){const id=rt.closest('[data-q]').dataset.q;if(ivr[id]===rt.dataset.r)delete ivr[id];else ivr[id]=rt.dataset.r;store(IKEY,ivr);if(ivMode==='list'){const d=rt.closest('details');const o=d.open;renderIv();const nd=document.querySelector('.ivd[data-q="'+CSS.escape(id)+'"]');if(nd)nd.open=o}else renderIv();return}
if(T.closest('#ivprev')){ivIdx--;ivReset();renderIv();return}
if(T.closest('#ivnext')){ivIdx++;ivReset();renderIv();return}}
document.addEventListener('keydown',e=>{if(!$('lec').hidden||e.target.closest('input,textarea,select'))return;
if(tab==='review'&&rvCur){if((e.key===' '||e.key==='Enter')&&!rvShow&&!e.target.closest('button')){e.preventDefault();rvShow=true;renderReview()}else if(rvShow&&['1','2','3'].includes(e.key)){grade(+e.key-1)}}
else if(tab==='iv'&&ivMode==='one'&&!e.target.closest('button')){if(e.key==='ArrowRight'&&$('ivnext')&&!$('ivnext').disabled)$('ivnext').click();else if(e.key==='ArrowLeft'&&$('ivprev')&&!$('ivprev').disabled)$('ivprev').click()}});

function start(D){
S=D.map(c=>({id:c.id,n:c.n,s:c.s,t:c.t.map(r=>({c:c.id,cn:c.n,k:r[0],kn:NM[c.id+'|'+r[0]]||r[0],d:r[1],f:r[2]||'',x:r[3]||'',dt:r[4]||'',l:!!r[5]}))}));
ALL=S.flatMap(c=>c.t);
setMode(mode);tabUI();if(tab==='review')rvBuild();
all();deal();
}

$('tMain').addEventListener('click',()=>setTab('main'));
$('tLearn').addEventListener('click',()=>setTab('learn'));
$('tReview').addEventListener('click',()=>setTab('review'));
$('tIv').addEventListener('click',()=>setTab('iv'));
$('vR').addEventListener('click',()=>setMode('r'));
$('vD').addEventListener('click',()=>setMode('d'));
$('bflip').addEventListener('click',flip);$('bdef').addEventListener('click',flip);
$('bnext').addEventListener('click',deal);
$('bknow').addEventListener('click',()=>{const id=kid(cur);if(known[id])delete known[id];else known[id]=1;store(KEY,known);all();deal()});
$('q').addEventListener('input',render);
['mWarn','mKnown','mLec'].forEach(i=>$(i).addEventListener('change',render));
$('mHide').addEventListener('change',e=>document.body.classList.toggle('hide',e.target.checked));
$('chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;cat=b.dataset.c;if(tab==='review')rvBuild();if(tab==='iv'){ivIdx=0;ivReset()}chips();render();window.scrollTo({top:$('list').offsetTop-80,behavior:'smooth'})});
$('list').addEventListener('click',e=>{if(tab==='review'){rvClick(e);return}if(tab==='iv'){ivClick(e);return}const c=e.target.closest('.c');if(!c)return;const id=c.dataset.id;
if(e.target.closest('.lecb')){openLec(id,e.target.closest('.lecb'));return}
if(e.target.closest('.done')){toggleLearned(id,true);return}
if(e.target.closest('.undo')){toggleLearned(id,false);return}
const ck=e.target.closest('.ck');if(ck){if(known[id])delete known[id];else known[id]=1;store(KEY,known);stats();if($('mKnown').checked)render();else{c.classList.toggle('k',!!known[id]);ck.setAttribute('aria-pressed',!!known[id])}return}
const mo=e.target.closest('.mo');if(mo){const x=c.classList.toggle('x');mo.textContent=x?'접기 ▴':'자세히 ▾';mo.setAttribute('aria-expanded',x);if(document.body.classList.contains('hide'))c.classList.add('open');return}
if(document.body.classList.contains('hide')&&tab==='main')c.classList.toggle('open')});
$('list').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('c')&&document.body.classList.contains('hide')&&tab==='main'){e.preventDefault();e.target.classList.toggle('open')}});


const byId=id=>ALL.find(t=>kid(t)===id);
function showLec(){const id=lecList[lecIdx],t=byId(id);if(!t)return;
$('lecCat').textContent=t.cn+(t.l&&!learned[id]?' · 추가 학습':'');$('lecT').textContent=t.kn;$('lecSum').textContent=t.d;
stopLecMotion();$('lecB').innerHTML=window.renderLecture?window.renderLecture(LEC[id],k=>!!LEC[k]&&!!byId(k),k=>!!byId(k),k=>NM[k]||''):'';lecDeco(id);if(window.initAnims)window.initAnims($('lecB'));$('glpop').hidden=true;$('lecBack').hidden=!lecHist.length;$('lecB').scrollTop=0;
const p=byId(lecList[lecIdx-1]),n=byId(lecList[lecIdx+1]);
$('lecPrev').disabled=!p;$('lecPrev').textContent=p?'← '+p.kn:'← 이전 강의';$('lecNext').disabled=!n;$('lecNext').textContent=n?n.kn+' →':'다음 강의 →'}

function lecDeco(id){const B=$('lecB'),hs=[...B.querySelectorAll(':scope > h3')];
if(hs.length>=4){const nav=document.createElement('nav');nav.className='toc';nav.setAttribute('aria-label','강의 목차');nav.innerHTML='<b>목차</b>'+hs.map((h,i)=>{h.id='lh'+i;return'<button type="button" data-h="lh'+i+'">'+esc(h.textContent)+'</button>'}).join('');const m=B.querySelector(':scope > .lmeta');if(m)m.after(nav);else B.prepend(nav)}
const r=srs[id],d=document.createElement('div');d.className='lecdone';
d.innerHTML='<p>이 강의, 이해됐나요?</p><button type="button" class="ok" data-g="2">이해했어요</button><button type="button" class="again" data-g="0">다시 볼래요</button><small>'+(r?'복습 상자 '+r.b+' · 다음 복습 '+(r.due<=today()?'오늘':r.due):'누르면 복습 탭 일정에 반영돼요.')+'</small>';B.appendChild(d);lecProgress()}
function lecProgress(){const B=$('lecB'),m=B.scrollHeight-B.clientHeight;$('lecProg').style.width=(m>0?Math.min(100,B.scrollTop/m*100):100)+'%'}
$('lecB').addEventListener('scroll',()=>{lecProgress();$('glpop').hidden=true},{passive:true});
function glShow(btn){const t=byId(btn.dataset.k),P=$('glpop');if(!t)return;
P.innerHTML='<button type="button" class="gx" aria-label="닫기">×</button><b>'+esc(t.kn)+'</b>'+esc(t.d)+(t.dt?'<p style="margin:6px 0 0;color:var(--mute);font-size:14px">'+richP(t.dt.length>260?t.dt.slice(0,260)+'…':t.dt)+'</p>':'');
P.hidden=false;const S=$('lec').querySelector('.sheet-in').getBoundingClientRect(),b=btn.getBoundingClientRect();
let top=b.bottom-S.top+6;const left=Math.max(12,Math.min(b.left-S.left,S.width-P.offsetWidth-12));
if(top+P.offsetHeight>S.height-12)top=Math.max(12,b.top-S.top-P.offsetHeight-6);P.style.top=top+'px';P.style.left=left+'px'}
$('glpop').addEventListener('click',e=>{if(e.target.closest('.gx'))$('glpop').hidden=true});
function openLec(id,from){lecReturn=from||document.activeElement;lecList=pool().filter(t=>LEC[kid(t)]).map(kid);if(!lecList.includes(id))lecList=[id];lecIdx=lecList.indexOf(id);
showLec();$('lec').hidden=false;document.body.classList.add('noscroll');$('lecX').focus()}
function stepGo(f,i){const fr=[...f.querySelectorAll(':scope > .st-f')];i=Math.max(0,Math.min(fr.length-1,i));f.dataset.i=i;fr.forEach((x,j)=>x.hidden=j!==i);f.querySelector('.st-n').textContent=(i+1)+' / '+fr.length;f.querySelector('.st-prev').disabled=i===0;f.querySelector('.st-next').disabled=i===fr.length-1;return i<fr.length-1}
function stepAuto(f,on){clearTimeout(f._auto);f._auto=0;const b=f.querySelector('.st-auto');if(!b)return;b.setAttribute('aria-pressed',String(!!on));b.textContent=on?'❚❚ 멈춤':'▶ 자동으로 넘기기';if(!on)return;
const wait=()=>{const n=f.querySelector(':scope > .st-f:not([hidden]) .st-note');return Math.min(7000,1600+(n?n.textContent.length*42:0))};
const next=()=>{if(stepGo(f,+f.dataset.i+1))f._auto=setTimeout(next,wait());else stepAuto(f,false)};f._auto=setTimeout(next,wait())}
function stopLecMotion(){if(window.stopAnims)window.stopAnims();document.querySelectorAll('#lecB .steps').forEach(f=>{clearTimeout(f._auto);f._auto=0})}
function closeLec(){stopLecMotion();lecHist=[];$('lec').hidden=true;document.body.classList.remove('noscroll');if(lecReturn&&lecReturn.focus)lecReturn.focus()}
$('lecX').addEventListener('click',closeLec);
$('lec').addEventListener('click',e=>{if(e.target===$('lec'))closeLec()});
document.addEventListener('keydown',e=>{if($('lec').hidden)return;if(e.key==='Escape'){if(!$('glpop').hidden){$('glpop').hidden=true;return}closeLec()}else if(e.key==='ArrowRight'&&!$('lecNext').disabled&&!e.target.closest('input,.steps'))$('lecNext').click();else if(e.key==='ArrowLeft'&&!$('lecPrev').disabled&&!e.target.closest('input,.steps'))$('lecPrev').click()});
$('lecBack').addEventListener('click',()=>{const h=lecHist.pop();if(!h)return;lecList=h.list;lecIdx=h.idx;showLec();$('lecB').scrollTop=h.top});
$('lecPrev').addEventListener('click',()=>{if(lecIdx>0){lecIdx--;showLec()}});
$('lecNext').addEventListener('click',()=>{if(lecIdx<lecList.length-1){lecIdx++;showLec()}});
$('lecB').addEventListener('click',e=>{const gl=e.target.closest('.gl');if(gl){glShow(gl);return}$('glpop').hidden=true;
const tc=e.target.closest('.toc button');if(tc){const h=document.getElementById(tc.dataset.h);if(h)$('lecB').scrollTo({top:h.offsetTop-12,behavior:'smooth'});return}
const ld=e.target.closest('.lecdone button');if(ld){const id=lecList[lecIdx];srsMark(id,+ld.dataset.g);stats();const r=srs[id];ld.parentElement.querySelector('small').textContent=(+ld.dataset.g?'좋아요! ':'알겠어요. ')+'복습 탭에서 '+(r.due<=today()?'오늘':days(r.due)+'일 뒤')+' 다시 보여 드릴게요.';return}
const sa=e.target.closest('.st-auto');if(sa){const f=sa.closest('.steps');if(f._auto)stepAuto(f,false);else{if(+f.dataset.i>=f.querySelectorAll(':scope > .st-f').length-1)stepGo(f,0);stepAuto(f,true)}return}
const st=e.target.closest('.st-prev,.st-next');if(st){const f=st.closest('.steps');stepAuto(f,false);stepGo(f,+f.dataset.i+(st.classList.contains('st-next')?1:-1));return}
const xr=e.target.closest('.xref');if(xr){const k=xr.dataset.k;if(LEC[k]&&byId(k)){lecHist.push({list:lecList,idx:lecIdx,top:$('lecB').scrollTop});lecList=[k];lecIdx=0;showLec()}return}
const b=e.target.closest('.copy');if(!b)return;const txt=b.parentElement.querySelector('pre').textContent;
const done=ok=>{b.textContent=ok?'복사됨':'복사 실패';setTimeout(()=>{b.textContent='복사'},1500)};
try{navigator.clipboard.writeText(txt).then(()=>done(true),()=>done(false))}catch(err){done(false)}});
$('blec').addEventListener('click',()=>{if(cur)openLec(kid(cur),$('blec'))});
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
Promise.all([get('data.json'),get('lectures.json').catch(()=>({})),get('interview.json').catch(()=>({})),get('names.json').catch(()=>({}))]).then(([d,l,iv,nm])=>{LEC=l||{};IV=iv||{};NM=nm||{};start(d)}).catch(()=>{$('list').innerHTML='<p class="empty">용어 데이터를 불러오지 못했어요. 새로고침해 보세요.</p>'});
}
