{
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let NAME=()=>'',HAS=()=>false;
const inl=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\[\[([a-z]+):([^\]|]+)(?:\|([^\]]+))?\]\]/g,(m,c,t,l)=>{const k=c+'|'+t,lab=l||esc(NAME(k))||t;return HAS(k)?'<button type="button" class="xref" data-k="'+k+'">'+lab+'</button>':TERM(k)?'<button type="button" class="gl" data-k="'+k+'">'+lab+'</button>':'<b>'+lab+'</b>'});
const tw=s=>{let w=0;for(const ch of String(s))w+=ch.charCodeAt(0)<128?7.6:13.6;return w};
const fig=(inner,cap,cls)=>'<figure class="dg'+(cls?' '+cls:'')+'">'+inner+(cap?'<figcaption>'+inl(cap)+'</figcaption>':'')+'</figure>';

function dArray(d){return fig('<div class="scroll"><div class="arr">'+d.rows.map(r=>{const hl=new Set(r.hl||[]),dim=new Set(r.dim||[]),tag=r.tag||{};
const cells=(r.v&&r.v.length)?r.v.map((v,i)=>'<span class="cell'+(hl.has(i)?' hl':'')+(dim.has(i)?' dim':'')+'"><b>'+esc(v)+'</b><small>'+esc(tag[i]||'')+'</small></span>').join(''):'<span class="cell none"><b>비어 있음</b><small></small></span>';
return'<div class="ar"><span class="al">'+esc(r.l||'')+'</span><div class="cells">'+cells+'</div></div>'}).join('')+'</div></div>',d.cap)}

function dTable(d){const hl=new Set((d.hl||[]).map(a=>a[0]+','+a[1]));const wrap=[d.head,...d.rows].some(r=>r.some(c=>String(c).length>16));return fig('<div class="scroll"><table class="dt-t'+(wrap?' wrap':'')+'"><thead><tr>'+d.head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+d.rows.map((r,ri)=>'<tr>'+r.map((c,ci)=>ci===0?'<th>'+esc(c)+'</th>':'<td'+(hl.has(ri+','+ci)?' class="hl"':'')+'>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>',d.cap)}

function dFlow(d){const hl=new Set(d.hl||[]);
if(d.s)return fig('<div class="flow">'+d.s.map((s,i)=>(i?'<span class="ar-r" aria-hidden="true">→</span>':'')+'<span class="box'+(hl.has(i)?' hl':'')+'">'+inl(s)+'</span>').join('')+'</div>',d.cap);
return fig('<div class="flowv">'+d.rows.map((row,i)=>(i?'<div class="ar-d" aria-hidden="true">↓</div>':'')+'<div class="frow">'+row.map(s=>'<span class="box'+(hl.has(i)?' hl':'')+'">'+inl(s)+'</span>').join('')+'</div>').join('')+'</div>',d.cap)}

function dStack(d){const hl=new Set(d.hl||[]),n=d.s.length;return fig('<div class="stk">'+d.s.map((r,i)=>'<div class="sb'+(hl.has(i)?' hl':'')+'" style="'+(d.widen?'width:'+Math.round(52+48*i/Math.max(1,n-1))+'%':'')+'"><b>'+inl(r[0])+'</b><span>'+inl(r[1]||'')+'</span></div>').join('')+'</div>',d.cap)}

function dSeq(d){const n=d.a.length;const head='<div class="sq-h" style="grid-template-columns:repeat('+n+',minmax(0,1fr))">'+d.a.map(a=>'<span>'+esc(a)+'</span>').join('')+'</div>';
const rows=d.m.map(([f,t,l])=>{if(f===t)return'<div class="sq-r" style="grid-template-columns:repeat('+n+',minmax(0,1fr))"><div class="sq-self" style="grid-column:'+(f+1)+'"><span>'+inl(l)+'</span></div></div>';
const a=Math.min(f,t),b=Math.max(f,t),span=b-a+1,half=(50/span).toFixed(3)+'%';
return'<div class="sq-r" style="grid-template-columns:repeat('+n+',minmax(0,1fr))"><div class="sq-m" style="grid-column:'+(a+1)+' / '+(b+2)+'"><div class="sq-in" style="margin-left:'+half+';margin-right:'+half+'"><span>'+inl(l)+'</span><i class="'+(t>f?'to-r':'to-l')+'"></i></div></div></div>'}).join('');
const ll=d.a.map((_,k)=>'<i class="ll" style="left:'+((k+.5)*100/n).toFixed(3)+'%"></i>').join('');
return fig('<div class="sq">'+head+'<div class="sq-b">'+ll+rows+'</div></div>',d.cap)}

function dGrid(d){const path=new Map((d.path||[]).map((p,i)=>[p[0]+','+p[1],i]));return fig('<div class="scroll"><div class="gridd" style="grid-template-columns:repeat('+d.g[0].length+',36px)">'+d.g.map((row,r)=>[...row].map((ch,c)=>{const k=r+','+c,on=path.has(k);const piece=ch!=='.'&&ch!=='#'&&ch!=='S'&&ch!=='G';const cls=ch==='#'?'wall':piece?'piece':(on?'path':'');const txt=ch==='S'||ch==='G'||piece?ch:(on?path.get(k):'');return'<span class="gc '+cls+'">'+esc(txt)+'</span>'}).join('')).join('')+'</div></div>',d.cap)}

function nodeSize(label,box,pt){if(pt)return{w:10,h:10};if(!box&&String(label).length<=3)return{w:36,h:36,c:1};return{w:Math.max(44,tw(label)+22),h:34}}
function clip(from,to,sz){const dx=to.x-from.x,dy=to.y-from.y;if(!dx&&!dy)return{x:from.x,y:from.y};
if(sz.c){const L=Math.hypot(dx,dy),r=sz.w/2+1;return{x:from.x+dx/L*r,y:from.y+dy/L*r}}
const hw=sz.w/2+1,hh=sz.h/2+1;const t=Math.min(dx?hw/Math.abs(dx):1e9,dy?hh/Math.abs(dy):1e9);return{x:from.x+dx*t,y:from.y+dy*t}}
let GSEQ=0;
function svgGraph(d){const G=++GSEQ;const N={},S={},LB={};d.n.forEach(([id,x,y,lab])=>{N[id]={x,y};LB[id]=lab===undefined?id:lab;S[id]=nodeSize(LB[id],d.box,d.pt)});
const hs=new Set(d.hs||[]),he=new Set((d.he||[]).map(e=>e[0]+'\u0001'+e[1])),badge=d.badge||{},bpos=d.bpos||{};
const ek=new Set(d.e.map(e=>e[0]+'\u0001'+e[1]));
let minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;const grow=(x0,y0,x1,y1)=>{minX=Math.min(minX,x0);minY=Math.min(minY,y0);maxX=Math.max(maxX,x1);maxY=Math.max(maxY,y1)};
let body='';
for(const [a,b,w] of d.e){const A=N[a],B=N[b];if(!A||!B)continue;let p=clip(A,B,S[a]),q=clip(B,A,S[b]);const on=he.has(a+'\u0001'+b)||he.has(b+'\u0001'+a);
const L=Math.hypot(q.x-p.x,q.y-p.y)||1,nx=-(q.y-p.y)/L,ny=(q.x-p.x)/L;const par=ek.has(b+'\u0001'+a)?7:0;
p={x:p.x+nx*par,y:p.y+ny*par};q={x:q.x+nx*par,y:q.y+ny*par};
body+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" class="ge'+(on?' on':'')+'"'+(d.dir?' marker-end="url(#'+(on?'ahp':'ahk')+G+')"':'')+'/>';
if(w!==undefined&&w!==''){const off=11+par,tx=(p.x+q.x)/2+nx*off,ty=(p.y+q.y)/2+ny*off+4,hw=tw(w)/2;grow(tx-hw,ty-14,tx+hw,ty+4);body+='<text x="'+tx+'" y="'+ty+'" class="gw" text-anchor="middle">'+esc(w)+'</text>'}}
for(const [id] of d.n){const P=N[id],z=S[id],lab=LB[id],on=hs.has(lab)||hs.has(id);
if(d.pt){grow(P.x-6,P.y-24,P.x+12+tw(lab),P.y+6);body+='<circle cx="'+P.x+'" cy="'+P.y+'" r="5" class="gp'+(on?' on':'')+'"/><text x="'+(P.x+9)+'" y="'+(P.y-8)+'" class="gl">'+esc(lab)+'</text>'}
else{grow(P.x-z.w/2,P.y-z.h/2,P.x+z.w/2,P.y+z.h/2);
if(z.c)body+='<circle cx="'+P.x+'" cy="'+P.y+'" r="18" class="gn'+(on?' on':'')+'"/>';
else body+='<rect x="'+(P.x-z.w/2)+'" y="'+(P.y-z.h/2)+'" width="'+z.w+'" height="'+z.h+'" rx="8" class="gn'+(on?' on':'')+'"/>';
body+='<text x="'+P.x+'" y="'+(P.y+5)+'" text-anchor="middle" class="gt'+(on?' on':'')+'">'+esc(lab)+'</text>'}
const bv=badge[lab]!==undefined?badge[lab]:badge[id];
if(bv!==undefined){const pos=bpos[lab]||bpos[id]||'t';let bx=P.x,by=P.y-z.h/2-8,an='middle';
if(pos==='b')by=P.y+z.h/2+18;else if(pos==='l'){bx=P.x-z.w/2-6;by=P.y+5;an='end'}else if(pos==='r'){bx=P.x+z.w/2+6;by=P.y+5;an='start'}
const bw=tw(bv);grow(an==='end'?bx-bw:an==='start'?bx:bx-bw/2,by-14,an==='end'?bx:an==='start'?bx+bw:bx+bw/2,by+4);
body+='<text x="'+bx+'" y="'+by+'" text-anchor="'+an+'" class="gb">'+esc(bv)+'</text>'}}
const M=10;minX-=M;minY-=M;maxX+=M;maxY+=M;const W=Math.ceil(maxX-minX),H=Math.ceil(maxY-minY);
return'<svg class="gsvg" width="'+W+'" height="'+H+'" viewBox="'+minX+' '+minY+' '+W+' '+H+'" role="img"><defs><marker id="ahk'+G+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--mute)"/></marker><marker id="ahp'+G+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--pink)"/></marker></defs>'+body+'</svg>'}
function dGraph(d){return fig('<div class="scroll gwrap">'+svgGraph(d)+'</div>',d.cap)}

function dTree(d){const nodes=[],edges=[];let leaf=0,maxW=0,maxD=0,uid=0;
function walk(t,depth){const label=t[0],kids=t.slice(1);maxW=Math.max(maxW,nodeSize(label,false).w);maxD=Math.max(maxD,depth);
const me={id:'t'+(uid++),label,depth};nodes.push(me);if(!kids.length){me.slot=leaf++}else{const cs=kids.map(k=>walk(k,depth+1));cs.forEach(c=>edges.push([me.id,c.id]));me.slot=(cs[0].slot+cs[cs.length-1].slot)/2}return me}
walk(d.tree,0);const gap=Math.max(56,maxW+14);
return fig('<div class="scroll gwrap">'+svgGraph({n:nodes.map(n=>[n.id,n.slot*gap,n.depth*72,n.label]),e:edges,hs:d.hs,badge:d.badge})+'</div>',d.cap)}

function dSteps(d){const n=d.frames.length;return'<figure class="dg steps" data-i="0"><div class="st-bar"><button type="button" class="st-prev" disabled>◀ 이전</button><span class="st-n">1 / '+n+'</span><button type="button" class="st-next"'+(n<2?' disabled':'')+'>다음 ▶</button>'+(n>1?'<button type="button" class="st-auto" aria-pressed="false">▶ 자동으로 넘기기</button>':'')+'</div>'+d.frames.map((f,i)=>'<div class="st-f"'+(i?' hidden':'')+'>'+(R[f.t]?R[f.t](f):'')+(f.note?'<p class="st-note"><b>'+(i+1)+'단계</b> '+inl(f.note)+'</p>':'')+'</div>').join('')+(d.cap?'<figcaption>'+inl(d.cap)+'</figcaption>':'')+'</figure>'}
const R={array:dArray,table:dTable,flow:dFlow,stack:dStack,seq:dSeq,grid:dGrid,graph:dGraph,tree:dTree,steps:dSteps};
function diagram(src){try{const d=JSON.parse(src);return(R[d.t]||(()=>''))(d)}catch(e){return''}}

function code(src){const body=esc(src).split('\n').map(line=>{const i=line.indexOf('//');return i<0?line:line.slice(0,i)+'<span class="cm">'+line.slice(i)+'</span>'}).join('\n');
return'<div class="code"><button class="copy" type="button">복사</button><pre><code>'+body+'</code></pre></div>'}

// 긴 글을 문단으로 나눈다: 한국어 문장 끝(가-힣 + . ! ?)에서 자르고, 두 문장 또는 120자쯤마다 문단을 바꾼다.
// `코드`, **굵게**, [[링크]]가 문장 경계에 걸리면 자르지 않는다.
function splitParas(s,lim){
  lim=lim||120;if(!s||s.length<lim+10)return[s];
  const re=/(?:[가-힣)\]][.!?]|[A-Za-z0-9][.!?](?=\s+[가-힣]))["'”’)]?(?=\s)/g;const sents=[];let last=0,buf='',m;
  const ok=t=>((t.match(/`/g)||[]).length%2===0)&&((t.match(/\*\*/g)||[]).length%2===0)&&((t.match(/\[\[/g)||[]).length===(t.match(/\]\]/g)||[]).length);
  while((m=re.exec(s))){const end=m.index+m[0].length;buf+=s.slice(last,end);last=end;if(ok(buf)){sents.push(buf.trim());buf=''}}
  buf+=s.slice(last);if(buf.trim())sents.push(buf.trim());
  const out=[];let cur=[];
  for(const t of sents){cur.push(t);const len=cur.join(' ').length;if(cur.length>=2||len>=lim){out.push(cur.join(' '));cur=[]}}
  if(cur.length){const t=cur.join(' ');if(out.length&&t.length<Math.min(45,lim/2))out[out.length-1]+=' '+t;else out.push(t)}
  return out.length?out:[s];
}
window.splitParas=splitParas;
function anim(src){try{const o=JSON.parse(src);if(!o.k)return'';const cap=o.cap||'';const lab=cap.replace(/[*`\[\]]/g,'');return'<figure class="dg anim" data-k="'+esc(o.k)+'" data-o="'+esc(JSON.stringify(o))+'"><div class="an-stage"><canvas role="img" aria-label="'+esc(lab||'애니메이션')+'"></canvas></div><div class="an-bar"></div>'+(cap?'<figcaption>'+inl(cap)+'</figcaption>':'')+'</figure>'}catch(e){return''}}
function quiz(src){try{const q=JSON.parse(src);return'<details class="quiz"><summary><b>확인 문제</b> '+inl(q.q)+'</summary><div class="qa">'+splitParas(q.a).map(inl).join('<span class="pb"></span>')+'</div></details>'}catch(e){return''}}
let TERM=()=>false;
function meta(src){let m;try{m=JSON.parse(src)}catch(e){return''}const st=n=>'★'.repeat(n)+'☆'.repeat(3-n);
let h='<section class="lmeta"><div class="mrow"><span>난이도 <b class="stars">'+st(Math.max(1,Math.min(3,m.lv||1)))+'</b></span>'+(m.min?'<span>약 '+m.min+'분</span>':'')+'</div>';
if(m.goals&&m.goals.length)h+='<h4>이 강의를 마치면</h4><ul>'+m.goals.map(g=>'<li>'+inl(g)+'</li>').join('')+'</ul>';
if(m.pre&&m.pre.length)h+='<h4>미리 알면 좋은 것</h4><ul class="pre">'+m.pre.map(g=>'<li>'+inl(g)+'</li>').join('')+'</ul>';
return h+'</section>'}
function block(lines){let h='',i=0;
while(i<lines.length){const L=lines[i];
if(L.startsWith('```')){const kind=L.slice(3).trim();const buf=[];i++;while(i<lines.length&&!lines[i].startsWith('```'))buf.push(lines[i++]);i++;h+=kind==='diagram'?diagram(buf.join('\n')):kind==='quiz'?quiz(buf.join('\n')):kind==='anim'?anim(buf.join('\n')):kind==='meta'?meta(buf.join('\n')):code(buf.join('\n'));continue}
if(L.startsWith('?> ')){const title=L.slice(3);const buf=[];i++;while(i<lines.length&&lines[i].trim()!=='?>')buf.push(lines[i++]);i++;h+='<details class="basic"><summary><span>잠깐,</span> '+inl(title)+'</summary><div class="bb">'+block(buf)+'</div></details>';continue}
if(L.startsWith('*> ')){h+='<p class="key">'+inl(L.slice(3))+'</p>';i++;continue}
const im=/^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(L);if(im){h+='<figure class="dg img"><img src="'+esc(im[2])+'" alt="'+esc(im[1])+'" loading="lazy"><figcaption>'+inl(im[1])+'</figcaption></figure>';i++;continue}
if(L.startsWith('> ')||L.startsWith('!> ')){const warn=L.startsWith('!');const buf=[];while(i<lines.length&&(warn?lines[i].startsWith('!> '):lines[i].startsWith('> ')))buf.push(lines[i++].replace(/^!?> /,''));h+='<aside class="call'+(warn?' warn':'')+'">'+buf.flatMap(x=>splitParas(x)).map(x=>'<p>'+inl(x)+'</p>').join('')+'</aside>';continue}
if(L.startsWith('## ')){h+='<h3>'+inl(L.slice(3))+'</h3>';i++;continue}
if(/^\d+\. /.test(L)){h+='<ol>';while(i<lines.length&&/^\d+\. /.test(lines[i]))h+='<li>'+inl(lines[i++].replace(/^\d+\. /,''))+'</li>';h+='</ol>';continue}
if(L.startsWith('- ')){h+='<ul>';while(i<lines.length&&lines[i].startsWith('- '))h+='<li>'+inl(lines[i++].slice(2))+'</li>';h+='</ul>';continue}
if(!L.trim()){i++;continue}
const buf=[];while(i<lines.length&&lines[i].trim()&&!/^(```|## |- |\d+\. |> |!> |\?> |\*> |!\[)/.test(lines[i]))buf.push(lines[i++]);h+=splitParas(buf.join(' ')).map(x=>'<p>'+inl(x)+'</p>').join('')}
return h}
window.renderLecture=function(md,has,term,name){HAS=has||(()=>false);TERM=term||(()=>false);NAME=name||(()=>'');return block(md.split('\n'))};
}
