// 갤러리 카드의 표지.
// 분야마다 색과 무늬가 하나씩 있고, 용어마다 그 무늬의 다른 부분을 잘라 보여 준다.
// 무늬는 시작할 때 SVG로 한 번만 만들어 CSS 마스크로 쓰므로 카드가 수백 개여도 DOM이 가볍다.
(function () {
  'use strict';
  const W = 640, H = 240;
  const HUE = { cpp: '#5a5fd8', ds: '#0f8a84', algo: '#2c9a55', game: '#e2602a', arch: '#3d72b8', hw: '#c98708', os: '#7b52cf',
                db: '#0b8fb3', net: '#2a62c4', web: '#6a8f1f', gfx: '#b545a3', ue: '#4a6278', proc: '#b85872' };

  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const f = n => Math.round(n * 10) / 10;
  const bar = (x, y, w, h, rx, o) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="' + rx + '" stroke="none" fill-opacity="' + o + '"/>';
  const box = (x, y, w, h, rx, o) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="' + rx + '" fill="none" stroke-opacity="' + o + '"/>';
  // 두 점을 잇되 양 끝을 trim만큼 줄인다 (원 안으로 선이 들어가지 않게)
  function link(p, q, o, trim, dash) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    return '<line x1="' + f(p[0] + ux * trim) + '" y1="' + f(p[1] + uy * trim) + '" x2="' + f(q[0] - ux * trim) + '" y2="' + f(q[1] - uy * trim) + '" stroke-opacity="' + o + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
  }

  const PAT = {
    // 코드 줄: 들여쓰기가 다른 토큰 막대들
    cpp(r) {
      let s = '';
      for (let y = 12; y < H; y += 16) {
        let x = 10 + 16 * Math.floor(r() * 4);
        for (let part = 0; part < 2; part++) {
          const n = 2 + Math.floor(r() * 4);
          for (let i = 0; i < n && x < W - 40; i++) { const w = 12 + Math.floor(r() * 54); s += bar(x, y, w, 6, 3, r() < 0.22 ? 0.95 : 0.38); x += w + 8; }
          x += 50 + Math.floor(r() * 110);
        }
      }
      return s;
    },
    // 노드와 간선
    ds(r) {
      let s = ''; const P = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) P.push([32 + i * 64 + (r() - 0.5) * 22, 30 + j * 60 + (r() - 0.5) * 20]);
      P.forEach((p, k) => { const i = k % 10, j = (k - i) / 10; if (i < 9 && r() < 0.7) s += link(p, P[k + 1], 0.5, 9); if (j < 3 && r() < 0.55) s += link(p, P[k + 10], 0.5, 9); });
      P.forEach(p => { const on = r() < 0.25; s += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="7" ' + (on ? 'stroke="none" fill-opacity=".95"' : 'fill="none" stroke-opacity=".8"') + '/>'; });
      return s;
    },
    // 정렬 막대
    algo(r) {
      let s = '';
      for (let row = 0; row < 3; row++) { const base = 76 + row * 80; for (let x = 8; x < W - 6; x += 14) { const h = 8 + Math.floor(r() * 56); s += bar(x, base - h, 8, h, 2, r() < 0.18 ? 0.95 : 0.35); } }
      return s;
    },
    // 타일 맵과 지나간 길
    game(r) {
      let s = ''; const C = 24;
      for (let y = 0; y < H; y += C) for (let x = 0; x < W - C; x += C) s += box(x + 3, y + 3, C - 6, C - 6, 4, 0.28);
      for (let k = 0; k < 5; k++) {
        let cx = Math.floor(r() * 18), cy = Math.floor(r() * 10);
        for (let i = 0; i < 9; i++) { s += bar(cx * C + 3, cy * C + 3, C - 6, C - 6, 4, i === 8 ? 0.95 : 0.5); if (r() < 0.6) cx = Math.min(25, cx + 1); else cy = (cy + (r() < 0.5 ? 1 : 9)) % 10; }
      }
      return s;
    },
    // 캐시 라인: 8칸 묶음
    arch(r) {
      let s = '';
      for (let y = 10; y < H; y += 22) for (let g = 0; g < 5; g++) {
        const x0 = 8 + g * 126; s += box(x0, y, 118, 14, 3, 0.4);
        for (let i = 0; i < 8; i++) if (r() < 0.45) s += bar(x0 + 3 + i * 14.2, y + 3, 11, 8, 1.5, r() < 0.3 ? 0.95 : 0.45);
      }
      return s;
    },
    // 회로 배선
    hw(r) {
      let s = '';
      for (let k = 0; k < 34; k++) {
        let x = 20 * Math.floor(1 + r() * 30), y = 20 * Math.floor(1 + r() * 10), d = 'M' + x + ' ' + y;
        s += '<circle cx="' + x + '" cy="' + y + '" r="3.5" stroke="none" fill-opacity=".9"/>';
        for (let i = 0; i < 3; i++) {
          if (i % 2 === 0) x = Math.max(10, Math.min(W - 10, x + 20 * Math.floor(2 + r() * 5) * (r() < 0.5 ? 1 : -1)));
          else y = Math.max(10, Math.min(H - 10, y + 20 * Math.floor(1 + r() * 3) * (r() < 0.5 ? 1 : -1)));
          d += 'L' + x + ' ' + y;
        }
        s += '<path d="' + d + '" fill="none" stroke-opacity=".5"/><circle cx="' + x + '" cy="' + y + '" r="3.5" fill="none" stroke-opacity=".9"/>';
      }
      return s;
    },
    // 스레드 타임라인
    os(r) {
      let s = '';
      for (let y = 12; y < H; y += 20) {
        s += '<line x1="0" y1="' + (y + 5) + '" x2="' + W + '" y2="' + (y + 5) + '" stroke-opacity=".18"/>';
        let x = Math.floor(r() * 40);
        while (x < W - 24) { const w = Math.min(18 + Math.floor(r() * 70), W - x - 6); s += bar(x, y, w, 10, 3, r() < 0.3 ? 0.95 : 0.4); x += w + 10 + Math.floor(r() * 60); }
      }
      return s;
    },
    // 테이블
    db(r) {
      let s = '';
      for (let y = 0; y <= H; y += 20) s += '<line x1="0" y1="' + y + '" x2="' + W + '" y2="' + y + '" stroke-opacity="' + (y % 80 === 0 ? 0.6 : 0.22) + '"/>';
      for (let x = 0; x <= W; x += 80) s += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + H + '" stroke-opacity=".22"/>';
      for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) if (r() < 0.5) s += bar(i * 80 + 8, j * 20 + 7, 16 + Math.floor(r() * 50), 6, 3, j % 4 === 0 ? 0.9 : 0.4);
      return s;
    },
    // 노드 사이를 오가는 패킷
    net(r) {
      let s = ''; const P = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) P.push([54 + i * 106 + (r() - 0.5) * 40, 40 + j * 80 + (r() - 0.5) * 30]);
      P.forEach((p, k) => {
        const i = k % 6;
        [k + 1, k + 6, k + 7].forEach(n => {
          if (n >= P.length || (n !== k + 6 && i === 5) || r() > 0.5) return;
          const q = P[n], u = 0.3 + r() * 0.4;
          s += link(p, q, 0.45, 11, '2 6') + bar(p[0] + (q[0] - p[0]) * u - 4, p[1] + (q[1] - p[1]) * u - 4, 8, 8, 2, 0.9);
        });
      });
      P.forEach(p => { s += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="9" fill="none" stroke-opacity=".8"/><circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="3" stroke="none" fill-opacity=".8"/>'; });
      return s;
    },
    // 계층: 상자 안의 상자
    web(r) {
      let s = '';
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const x = 10 + i * 160, y = 8 + j * 80, n = 2 + Math.floor(r() * 2);
        s += box(x, y, 140, 64, 8, 0.35);
        for (let k = 0; k < n; k++) { const w = 60 + Math.floor(r() * 56), hh = 40 / n, yy = y + 10 + k * (44 / n + 2); s += r() < 0.3 ? bar(x + 10, yy, w, hh, 4, 0.9) : box(x + 10, yy, w, hh, 4, 0.6); }
      }
      return s;
    },
    // 삼각형 메시
    gfx(r) {
      let s = ''; const nx = 17, ny = 7, P = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([i * 40 + (i % (nx - 1) ? (r() - 0.5) * 20 : 0), j * 40 + (j % (ny - 1) ? (r() - 0.5) * 20 : 0)]);
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = P[j * nx + i], b = P[j * nx + i + 1], c = P[(j + 1) * nx + i], d = P[(j + 1) * nx + i + 1];
        [[a, b, c], [b, d, c]].forEach(t => { const o = r(); s += '<path d="M' + f(t[0][0]) + ' ' + f(t[0][1]) + 'L' + f(t[1][0]) + ' ' + f(t[1][1]) + 'L' + f(t[2][0]) + ' ' + f(t[2][1]) + 'Z" stroke-opacity=".42" fill-opacity="' + (o < 0.12 ? 0.85 : o < 0.35 ? 0.3 : 0) + '"/>'; });
      }
      return s;
    },
    // 육각 격자
    ue(r) {
      let s = ''; const R = 20, w = R * Math.sqrt(3);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 18; i++) {
        const cx = 18 + i * w + (j % 2 ? w / 2 : 0), cy = 16 + j * R * 1.5; let d = '';
        for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; d += (k ? 'L' : 'M') + f(cx + (R - 3) * Math.cos(a)) + ' ' + f(cy + (R - 3) * Math.sin(a)); }
        const o = r(); s += '<path d="' + d + 'Z" stroke-opacity=".42" fill-opacity="' + (o < 0.1 ? 0.9 : o < 0.28 ? 0.3 : 0) + '"/>';
      }
      return s;
    },
    // 칸반 보드
    proc(r) {
      let s = '';
      for (let i = 0; i < 8; i++) {
        const x = 6 + i * 80; s += bar(x, 4, 68, 8, 4, 0.8);
        let y = 20; const n = 3 + Math.floor(r() * 7);
        for (let k = 0; k < n && y < H - 22; k++) {
          s += box(x, y, 68, 18, 5, 0.45) + (r() < 0.3 ? bar(x + 5, y + 5, 8, 8, 2, 0.95) : box(x + 5, y + 5, 8, 8, 2, 0.6)) + bar(x + 18, y + 6.5, 18 + Math.floor(r() * 26), 5, 2.5, 0.4);
          y += 24;
        }
      }
      return s;
    },
  };

  function init() {
    let css = '';
    Object.keys(HUE).forEach((k, i) => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" fill="#000" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (PAT[k] || PAT.cpp)(rng(1000 + i * 77)) + '</svg>';
      css += '[data-cat="' + k + '"]{--h:' + HUE[k] + ';--m:url("data:image/svg+xml,' + encodeURIComponent(svg) + '")}';
    });
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const seen = {};
  // 강의가 있는지, 그 안에 그림 · 애니메이션이 있는지 (한 번만 계산)
  function info(id, md) {
    if (seen[id]) return seen[id];
    const m = md ? /!\[[^\]]*\]\((img\/[^)\s]+)\)/.exec(md) : null;
    return seen[id] = { img: m ? m[1] : '', anim: !!md && md.indexOf('```anim') >= 0, lec: !!md };
  }
  // 카드 맨 위에 들어갈 표지 HTML. extra는 추가로 붙일 꼬리표 HTML
  function html(id, md, extra) {
    const h = hash(id), o = info(id, md);
    let tags = '';
    if (o.lec) tags += '<span>강의</span>';
    if (o.anim) tags += '<span>움직이는 그림</span>';
    else if (o.img) tags += '<span>그림</span>';
    tags += extra || '';
    return '<div class="cv' + (o.img ? ' im' : '') + '" style="--x:-' + (h % W) + 'px;--y:-' + ((h >>> 10) % H) + 'px">'
      + (o.img ? '<img src="' + o.img + '" alt="" loading="lazy" decoding="async">' : '')
      + (tags ? '<div class="cvt">' + tags + '</div>' : '') + '</div>';
  }
  window.Cover = { init, html, HUE };
})();
