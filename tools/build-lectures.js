#!/usr/bin/env node
// content/lectures/*.md → site/lectures.json
//
// 각 강의는 `@@@ 분야|용어` 줄로 시작한다. 빌드하면서 다음을 검사하고, 하나라도 틀리면 실패(exit 1)한다.
//  - ```meta / ```quiz / ```diagram / ```anim 블록이 올바른 JSON인지 (anim은 site/anim.js에 있는 종류인지도)
//  - 그림 파일이 site/ 아래에 실제로 있는지, 기초 상자(?>)가 짝이 맞는지
//  - [[분야:용어]] 링크가 강의나 용어 데이터에 있는지
//  - --verify: 모든 ```cpp 예제를 ASan/UBSan으로 컴파일 · 실행해서 `// 출력:` 주석과 같은지
//
// 사용법: node tools/build-lectures.js [--verify]
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'lectures');
const SITE = path.join(ROOT, 'site');
const OUT = path.join(SITE, 'lectures.json');
const CACHE = path.join(ROOT, '.cache', 'verified.json');
const VERIFY = process.argv.includes('--verify');
const CXX = process.env.CXX || 'g++';

const errors = [];
const fail = (key, msg) => errors.push(`${key}: ${msg}`);
const norm = s => s.trim().split(/\s+/).join(' ');

let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch (e) { /* 첫 빌드 */ }

// site/anim.js에 정의된 애니메이션 종류 (DEFS.이름 = { ... })
const ANIM_KINDS = new Set((fs.readFileSync(path.join(SITE, 'anim.js'), 'utf8').match(/^  DEFS\.(\w+) = \{/gm) || []).map(x => x.match(/DEFS\.(\w+)/)[1]));

const lectures = {};
let diagrams = 0, examples = 0, verified = 0, animations = 0;

for (const file of fs.readdirSync(SRC).filter(f => f.endsWith('.md')).sort()) {
  const parts = fs.readFileSync(path.join(SRC, file), 'utf8').split(/^@@@ /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const key = part.slice(0, nl).trim();
    const body = part.slice(nl + 1).trim();
    if (lectures[key]) fail(key, `중복된 강의 (${file})`);
    lectures[key] = body;

    for (const m of body.matchAll(/```meta\n([\s\S]*?)\n```/g)) {
      try { if (!JSON.parse(m[1]).goals) throw new Error('goals 없음'); } catch (e) { fail(key, `meta: ${e.message}`); }
    }
    for (const m of body.matchAll(/```quiz\n([\s\S]*?)\n```/g)) {
      try { const q = JSON.parse(m[1]); if (!q.q || !q.a) throw new Error('q/a 없음'); } catch (e) { fail(key, `quiz: ${e.message}`); }
    }
    for (const m of body.matchAll(/```diagram\n([\s\S]*?)\n```/g)) {
      try { checkDiagram(JSON.parse(m[1])); diagrams++; } catch (e) { fail(key, `diagram: ${e.message}`); }
    }
    for (const m of body.matchAll(/```anim\n([\s\S]*?)\n```/g)) {
      try { const q = JSON.parse(m[1]); if (!ANIM_KINDS.has(q.k)) throw new Error(`없는 애니메이션 종류: ${q.k}`); animations++; } catch (e) { fail(key, `anim: ${e.message}`); }
    }
    for (const m of body.matchAll(/^!\[[^\]]*\]\(([^)]+)\)$/gm)) {
      if (!fs.existsSync(path.join(SITE, m[1]))) fail(key, `그림 없음: ${m[1]}`);
    }
    const opens = (body.match(/^\?> /gm) || []).length, closes = (body.match(/^\?>\s*$/gm) || []).length;
    if (opens !== closes) fail(key, `기초 상자 짝이 안 맞음 (${opens}/${closes})`);

    for (const m of body.matchAll(/```cpp\n([\s\S]*?)\n```/g)) {
      examples++;
      if (VERIFY) verified += verifyCpp(key, m[1]);
    }
  }
}

// 링크 검사: 강의가 있거나, 용어 데이터에 있으면 OK
const data = JSON.parse(fs.readFileSync(path.join(SITE, 'data.json'), 'utf8'));
const terms = new Set(data.flatMap(c => c.t.map(r => `${c.id}|${r[0]}`)));
for (const key of Object.keys(lectures)) if (!terms.has(key)) fail(key, '용어 데이터에 없는 강의 키');
for (const [key, body] of Object.entries(lectures)) {
  for (const m of body.matchAll(/\[\[([a-z]+):([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
    const ref = `${m[1]}|${m[2]}`;
    if (!lectures[ref] && !terms.has(ref)) fail(key, `깨진 링크 [[${m[1]}:${m[2]}]]`);
  }
}

fs.writeFileSync(OUT, JSON.stringify(lectures));
if (VERIFY) { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(cache)); }

console.log(`강의 ${Object.keys(lectures).length}개, 다이어그램 ${diagrams}개, 애니메이션 ${animations}개, C++ 예제 ${examples}개` +
  (VERIFY ? ` (검증 ${verified}개 실행, 나머지는 캐시)` : ' (--verify 없이 빌드: 예제는 실행하지 않음)'));
if (errors.length) {
  console.error(`\n실패 ${errors.length}건`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}

// ---------------------------------------------------------------------------

function checkDiagram(d) {
  if (d.t === 'steps') { (d.frames || []).forEach(checkDiagram); return; }
  if (d.t === 'graph') {
    for (const n of d.n || []) {
      if (typeof n[1] !== 'number' || typeof n[2] !== 'number') throw new Error(`graph 노드 좌표는 숫자여야 함: ${JSON.stringify(n)}`);
    }
  }
}

// 예제 하나를 컴파일 · 실행해서 출력 주석과 비교. 실제로 실행했으면 1, 캐시로 건너뛰면 0
function verifyCpp(key, code) {
  const expected = (code.match(/\/\/ 출력: (.*)$/m) || [])[1];
  if (expected === undefined) { fail(key, 'C++ 예제에 `// 출력:` 주석이 없음'); return 0; }
  const hash = crypto.createHash('sha1').update(code).digest('hex');
  if (cache[hash] === norm(expected)) return 0;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lec-'));
  const src = path.join(dir, 'main.cpp'), bin = path.join(dir, 'main');
  fs.writeFileSync(src, code);
  try {
    cp.execFileSync(CXX, ['-std=c++17', '-O1', '-g', '-Wall', '-Wno-array-bounds',
      '-fsanitize=address,undefined', '-fno-sanitize-recover=all', '-pthread', '-o', bin, src], { stdio: 'pipe' });
  } catch (e) {
    fail(key, `컴파일 실패\n${String(e.stderr).slice(0, 800)}`); return 1;
  }
  let out;
  try {
    out = cp.execFileSync(bin, [], { encoding: 'utf8', timeout: 20000, env: { ...process.env, ASAN_OPTIONS: 'detect_leaks=0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    fail(key, `실행 실패 (새니타이저 오류 또는 시간 초과)\n${String(e.stderr || '').slice(0, 800)}`); return 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (norm(out) !== norm(expected)) fail(key, `출력이 다름\n   기대: ${norm(expected)}\n   실제: ${norm(out)}`);
  else cache[hash] = norm(expected);
  return 1;
}
