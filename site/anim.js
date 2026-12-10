// 강의 속 애니메이션.
// 마크다운의 ```anim {"k":"종류", ...} 블록이 <figure class="dg anim" data-k data-o>가 되고,
// initAnims(root)가 각 figure에 캔버스 그림과 재생 · 탐색 · 값 조절 컨트롤을 붙인다.
// 모든 애니메이션은 '시각 t의 순수 함수'로 그려서, 재생뿐 아니라 슬라이더로 앞뒤 어디든 볼 수 있다.
(function () {
  'use strict';
  const DEFS = {};
  const live = new Set();
  const TAU = Math.PI * 2, PAD = 16;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;

  // ---- 색: 사이트의 CSS 변수를 그대로 읽어 라이트/다크 모두 맞춘다 -----------------
  let probe = null;
  function theme(el) {
    if (!probe) {
      probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
      document.body.appendChild(probe);
    }
    const get = v => { probe.style.color = 'var(' + v + ')'; return getComputedStyle(probe).color; };
    const c = { ink: get('--ink'), mute: get('--mute'), line: get('--line'), card: get('--card'), pink: get('--pink'), ice: get('--ice'), bg: get('--bg') };
    const m = /(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(c.bg) || [0, 255, 255, 255];
    c.dark = (+m[1] * 0.3 + +m[2] * 0.59 + +m[3] * 0.11) < 110;
    c.teal = c.dark ? '#4fd1c5' : '#0f8580';
    c.amber = c.dark ? '#f6b84a' : '#d98a0b';
    c.violet = c.dark ? '#a99bf5' : '#6b57d6';
    c.soft = c.dark ? '#1a4656' : c.ice;                    // 옅게 채우는 면 (다크에서는 카드보다 한 단계 밝게)
    c.font = getComputedStyle(el).fontFamily;
    return c;
  }

  // ---- 그리기 도우미 -------------------------------------------------------------
  function G(ctx, W, H, col) { this.c = ctx; this.W = W; this.H = H; this.col = col; }
  G.prototype = {
    text(s, x, y, o) {
      o = o || {}; const c = this.c;
      c.font = (o.w || 500) + ' ' + (o.s || 12) + 'px ' + this.col.font;
      c.fillStyle = o.c || this.col.ink; c.textAlign = o.a || 'left'; c.textBaseline = o.b || 'middle';
      c.fillText(s, x, y);
    },
    width(s, o) { o = o || {}; this.c.font = (o.w || 500) + ' ' + (o.s || 12) + 'px ' + this.col.font; return this.c.measureText(s).width; },
    line(x1, y1, x2, y2, o) {
      o = o || {}; const c = this.c; c.save();
      c.strokeStyle = o.c || this.col.line; c.lineWidth = o.w || 1.5; c.lineCap = 'round';
      if (o.d) c.setLineDash(o.d);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
    },
    poly(pts, o) {
      if (pts.length < 2) return; o = o || {}; const c = this.c; c.save();
      c.strokeStyle = o.c || this.col.line; c.lineWidth = o.w || 1.5; c.lineJoin = 'round'; c.lineCap = 'round';
      if (o.d) c.setLineDash(o.d);
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      if (o.close) c.closePath();
      if (o.fill) { c.fillStyle = o.fill; c.fill(); }
      c.stroke(); c.restore();
    },
    dot(x, y, r, fill, stroke, lw, dash) {
      const c = this.c; c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; if (dash) c.setLineDash(dash); c.stroke(); }
      c.restore();
    },
    rr(x, y, w, h, r, fill, stroke, lw) {
      const c = this.c; c.beginPath();
      if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.5; c.stroke(); }
    },
    alpha(a, fn) { const c = this.c; c.save(); c.globalAlpha *= clamp(a, 0, 1); fn(); c.restore(); },
    // 둥근 배지. a: 'left' | 'center' | 'right'
    badge(s, x, y, o) {
      o = o || {}; const fs = o.s || 12, w = this.width(s, { s: fs, w: 700 }) + 16, h = fs + 10;
      const x0 = o.a === 'center' ? x - w / 2 : o.a === 'right' ? x - w : x;
      this.rr(x0, y - h / 2, w, h, h / 2, o.bg || this.col.ink);
      this.text(s, x0 + 8, y + 0.5, { s: fs, w: 700, c: o.fg || this.col.bg });
      return w;
    },
  };
  // 색 점 + 글자 범례. 폭이 모자라면 다음 줄로 넘기고, 마지막 줄의 y를 돌려준다
  function legend(g, items, y, sq) {
    let x = PAD;
    items.forEach(it => {
      const w = g.width(it[1], { s: 12 }) + 20;
      if (x > PAD && x + w > g.W - PAD) { x = PAD; y += 18; }
      if (sq) g.rr(x, y - 6, 12, 12, 3, it[0] || g.col.card, it[2] || null, it[2] ? 2 : 1); else g.dot(x + 5, y, 5, it[0]);
      g.text(it[1], x + 17, y, { s: 12, c: g.col.mute }); x += w + 14;
    });
    return y;
  }
  const tx = (g, u) => PAD + u * (g.W - PAD * 2);
  function lane(g, y, title, right) {
    g.text(title, PAD, y - 26, { w: 700, s: 13 });
    if (right) g.text(right, g.W - PAD, y - 26, { a: 'right', s: 12, c: g.col.mute });
    g.line(PAD, y, g.W - PAD, y, { c: g.col.line, w: 2 });
  }

  // =============================================================================
  // 1. 엔티티 보간 · 외삽
  // =============================================================================
  DEFS.interp = {
    h: 300, dur: 4, rate: 0.5,
    params: [{ id: 'delay', label: '보간 지연', min: 0, max: 300, step: 25, val: 100, unit: 'ms' },
             { id: 'gap', label: '스냅숏 간격', min: 50, max: 250, step: 50, val: 100, unit: 'ms' }],
    draw(g, s, t) {
      const c = g.col, gap = s.p.gap / 1000, D = s.p.delay / 1000;
      // 서버에서의 실제 위치: 오른쪽으로 가다가 1.6초에 갑자기 방향을 바꾸고 2.8초에 멈춘다
      const pos = u => u < 1.6 ? 0.08 + 0.72 * u / 1.6 : u < 2.8 ? 0.8 - 0.45 * (u - 1.6) / 1.2 : 0.35;
      const k = Math.floor(t / gap + 1e-9), snap = i => pos(Math.max(0, i) * gap);
      const now = pos(t), raw = snap(k);
      const rt = t - D; let itp, wait = false;
      if (rt <= 0) itp = snap(0);
      else {
        const i = Math.floor(rt / gap + 1e-9);
        if (i >= k) { itp = snap(k); wait = rt > k * gap + 1e-9; }
        else itp = lerp(snap(i), snap(i + 1), (rt - i * gap) / gap);
      }
      const vel = k > 0 ? (snap(k) - snap(k - 1)) / gap : 0;
      const ext = clamp(snap(k) + vel * (t - k * gap), 0, 1);

      g.dot(PAD + 7, 16, 6, null, c.mute, 1.5, [3, 3]); g.text('서버의 지금 위치', PAD + 19, 16, { s: 12, c: c.mute });
      const lx = PAD + 28 + g.width('서버의 지금 위치');
      g.dot(lx + 3, 16, 2.5, c.mute); g.text('받은 스냅숏', lx + 11, 16, { s: 12, c: c.mute });

      const rows = [
        ['받은 그대로 그리기', raw, c.ink, '스냅숏이 올 때마다 순간이동'],
        ['보간: ' + s.p.delay + 'ms 전 위치를 그리기', itp, c.teal, wait ? '다음 스냅숏을 기다리며 멈춤' : '부드럽지만 조금 늦게 보임'],
        ['외삽: 마지막 속도로 앞을 추측', ext, c.pink, '방향이 바뀌면 지나쳤다 되돌아옴'],
      ];
      rows.forEach((r, i) => {
        const y = 86 + i * 76;
        lane(g, y, r[0], '실제와 차이 ' + Math.round(Math.abs(r[1] - now) * 100));
        for (let j = Math.max(0, k - 9); j <= k; j++) g.alpha(1 - (k - j) * 0.09, () => g.dot(tx(g, snap(j)), y, 2.5, c.mute));
        g.dot(tx(g, now), y, 10, null, c.mute, 1.5, [3, 3]);
        g.dot(tx(g, r[1]), y, 8, r[2]);
        g.text(r[3], PAD, y + 22, { s: 12, c: i === 1 && wait ? c.pink : c.mute });
      });
    },
  };

  // =============================================================================
  // 2. 클라이언트 예측과 서버 보정
  // =============================================================================
  DEFS.predict = {
    h: 272, dur: 3.2, rate: 0.5,
    params: [{ id: 'rtt', label: '핑 (왕복 지연)', min: 0, max: 400, step: 50, val: 200, unit: 'ms' }],
    modes: [['off', '벽 없음'], ['wall', '서버만 아는 벽']],
    draw(g, s, t) {
      const c = g.col, R = s.p.rtt / 1000, T0 = 0.3, T1 = 1.7, V = 0.36;
      const P = u => 0.08 + V * Math.max(0, Math.min(u, T1) - T0);       // 입력만으로 계산한 위치
      const wall = s.mode === 'wall' ? 0.42 : 9;
      const srv = u => Math.min(P(u - R / 2), wall);                      // 서버의 상태 (입력이 R/2 뒤에 도착)
      const seen = u => srv(u - R / 2);                                   // 클라이언트가 받은 서버 상태 (다시 R/2 뒤)
      const held = t >= T0 && t < T1;
      const a = seen(t), pend = P(t) - P(t - R), b = seen(t) + pend;      // b = 확인된 위치 + 미확인 입력 다시 적용

      g.rr(PAD, 10, 34, 28, 6, held ? c.pink : c.card, held ? c.pink : c.line);
      g.text('→', PAD + 17, 24, { a: 'center', w: 700, s: 15, c: held ? '#fff' : c.mute });
      g.text(held ? '오른쪽 키를 누르는 중' : t < T0 ? '곧 오른쪽 키를 눌러요' : '키에서 손을 뗌', PAD + 44, 24, { s: 13, w: 700 });

      if (wall < 1) {
        const x = tx(g, wall) + 10;
        g.line(x, 70, x, 222, { c: c.ink, w: 3 });
        g.text('벽 (서버만 앎)', x + 7, 62, { s: 11, c: c.mute });
      }
      const y1 = 104, y2 = 196;
      lane(g, y1, '예측 없음');
      g.dot(tx(g, srv(t)), y1, 10, null, c.mute, 1.5, [3, 3]);
      g.dot(tx(g, a), y1, 8, c.ink);
      g.text('키를 누르고 ' + s.p.rtt + 'ms 뒤에야 움직임', PAD, y1 + 22, { s: 12, c: c.mute });

      lane(g, y2, '예측 + 서버 보정');
      g.dot(tx(g, srv(t)), y2, 10, null, c.mute, 1.5, [3, 3]);
      const xs = tx(g, seen(t)), xb = tx(g, b);
      if (xb - xs > 3) {
        g.line(xs, y2 + 15, xb, y2 + 15, { c: c.pink, w: 2 });
        g.line(xs, y2 + 11, xs, y2 + 19, { c: c.pink, w: 2 });
      }
      g.dot(xb, y2, 8, c.pink);
      const n = Math.round(pend / V * 60);
      const over = s.mode === 'wall' && b > wall + 0.004;
      g.text(over ? '서버가 막은 걸 아직 몰라 앞서 나감 → 끌려옴' : n > 0 ? '확인 안 된 입력 ' + n + '개를 다시 적용 중' : '누르는 즉시 움직임', PAD, y2 + 34, { s: 12, c: over ? c.pink : c.mute });
      g.dot(PAD + 7, g.H - 14, 6, null, c.mute, 1.5, [3, 3]);
      g.text('서버에서의 위치', PAD + 19, g.H - 14, { s: 12, c: c.mute });
    },
  };

  // =============================================================================
  // 3. 지연 보상
  // =============================================================================
  DEFS.lagcomp = {
    h: 286, dur: 3.5, rate: 0.5,
    params: [{ id: 'rtt', label: '핑 (왕복 지연)', min: 0, max: 400, step: 50, val: 200, unit: 'ms' }],
    draw(g, s, t) {
      const c = g.col, half = s.p.rtt / 2000, L = half + 0.1;             // 화면은 '편도 지연 + 보간 지연 100ms'만큼 과거
      const V = 0.22, E = u => 0.12 + V * Math.max(0, u);                 // 적의 실제 위치
      const AIM = 0.5, HB = 0.035;
      const tf = (AIM - 0.12) / V + L;                                    // 화면 속 적이 조준선에 온 순간 발사
      const ta = tf + half;                                               // 사격이 서버에 도착
      const hw = HB * (g.W - PAD * 2);
      const enemy = (u, y, col, ghost) => {
        const x = tx(g, u);
        if (ghost) g.rr(x - hw, y - 13, hw * 2, 26, 6, null, col, 2);
        else g.rr(x - hw, y - 13, hw * 2, 26, 6, col);
      };
      const xa = tx(g, AIM), y1 = 96, y2 = 196;

      lane(g, y1, '쏘는 사람의 화면', Math.round(L * 1000) + 'ms 전 모습');
      g.line(xa, y1 - 20, xa, y1 + 20, { c: c.pink, w: 1.5 });
      g.dot(xa, y1, 5, null, c.pink, 1.5);
      enemy(E(t - L), y1, c.teal);
      if (t >= tf) g.badge('발사!', xa, y1 - 34, { a: 'center', bg: c.pink, fg: '#fff' });

      lane(g, y2, '서버', '지금');
      g.line(xa, y2 - 20, xa, y2 + 20, { c: c.pink, w: 1.5, d: [4, 4] });
      enemy(E(t), y2, c.teal);
      if (t >= ta) {
        const miss = Math.abs(E(ta) - AIM) > HB;
        const u = clamp((t - ta) / 0.6, 0, 1), gx = lerp(E(ta), AIM, u * u * (3 - 2 * u));
        g.alpha(0.9, () => enemy(gx, y2, c.violet, true));
        if (u >= 1) g.text('쏜 순간으로 되감은 위치', xa, y2 + 26, { a: 'center', s: 11, c: c.violet });
        const yb = g.H - 18;
        const w = g.badge(miss ? '지금 위치로 판정: 빗나감' : '지금 위치로 판정: 명중', PAD, yb, { bg: miss ? c.pink : c.teal, fg: '#fff' });
        if (u >= 1) g.badge('되감아 판정: 명중', PAD + w + 8, yb, { bg: c.teal, fg: '#fff' });
      } else if (t >= tf) {
        g.text('사격 정보가 서버로 가는 중…', PAD, g.H - 18, { s: 12, c: c.mute });
      }
    },
  };

  // =============================================================================
  // 4. TCP vs UDP: 패킷 하나를 잃었을 때
  // =============================================================================
  DEFS.tcpudp = {
    h: 316, dur: 5.3, rate: 1,
    draw(g, s, t) {
      const c = g.col, ms = t * 40, LAT = 50, RTO = 100, N = 6;
      const xs = PAD + 12, xr = Math.round(g.W * 0.5), sz = g.W < 420 ? 16 : 20;
      const sx0 = xr + 34, sw = (g.W - PAD - sx0) / N;
      const pkt = (x, y, n, o) => {
        o = o || {};
        g.rr(x - sz / 2, y - sz / 2, sz, sz, 4, o.fill || c.ink, o.stroke);
        g.text(String(n), x, y + 0.5, { a: 'center', s: sz < 20 ? 10 : 12, w: 700, c: o.fg || c.bg });
      };
      g.text('t = ' + Math.round(ms) + ' ms', g.W - PAD, 16, { a: 'right', s: 12, c: c.mute });
      g.text('게임에 전달된 순서', sx0 + sw * N / 2, 40, { a: 'center', s: 12, c: c.mute });

      [['UDP: 온 대로 바로 전달', 112, false], ['TCP: 순서를 지켜 전달', 236, true]].forEach(row => {
        const y = row[1], tcp = row[2];
        g.text(row[0], PAD, y - 54, { w: 700, s: 13 });
        g.line(xs, y, xr, y, { c: c.line, w: 2 });
        g.text('보냄', xs, y + 22, { s: 11, c: c.mute }); g.text('받음', xr, y + 22, { a: 'right', s: 11, c: c.mute });
        g.line(xr, y - 16, xr, y + 16, { c: c.line, w: 2 });
        for (let i = 0; i < N; i++) g.rr(sx0 + i * sw + 2, y - sz / 2 - 2, sw - 4, sz + 4, 5, null, c.line, 1);

        const held = [];
        const order = tcp ? [1, 2, 3, 4, 5, 6] : [1, 2, 4, 5, 6];
        const deliverAt = n => tcp ? (n <= 2 ? n * 10 + LAT : 180) : n * 10 + LAT;
        for (let n = 1; n <= N; n++) {
          const sent = n * 10, f = (ms - sent) / LAT;
          if (n === 3) {                                                 // 3번은 가는 길에 사라진다
            if (f >= 0 && f < 0.5) pkt(lerp(xs, xr, f), y, 3);
            else if (f >= 0.5 && f < 1.1) g.alpha(1 - (f - 0.5) / 0.6, () => { pkt(lerp(xs, xr, 0.5), y, 3, { fill: c.pink, fg: '#fff' }); });
            if (f >= 0.5 && ms < (tcp ? 128 : 150)) g.text('✕ 사라짐', lerp(xs, xr, 0.5), y + 22, { a: 'center', s: 11, c: c.pink, w: 700 });
            if (tcp) {
              const f2 = (ms - (30 + RTO)) / LAT;
              if (f2 >= 0 && f2 < 1) { pkt(lerp(xs, xr, f2), y, 3, { fill: c.card, stroke: c.pink, fg: c.pink }); g.text('다시 보냄', lerp(xs, xr, f2), y + sz / 2 + 10, { a: 'center', s: 11, c: c.pink }); }
              else if (ms >= 30 + RTO * 0.35 && f2 < 0) g.text('3번 확인이 안 옴 → ' + Math.max(0, Math.round(130 - ms)) + 'ms 뒤 다시 보냄', PAD, y + 46, { s: 12, c: c.mute });
            }
            continue;
          }
          if (f >= 0 && f < 1) pkt(lerp(xs, xr, f), y, n);
          else if (f >= 1 && ms < deliverAt(n)) held.push(n);
        }
        held.forEach((n, i) => pkt(xr - 8 - (held.length - 1 - i) * (sz + 3) - sz / 2, y - sz - 10, n, { fill: c.amber, fg: '#fff' }));
        if (held.length) g.text('3번을 기다림', xr - 8 - held.length * (sz + 3) - 4, y - sz - 10, { a: 'right', s: 11, c: c.amber, w: 700 });
        order.forEach(n => {                                             // 칸은 패킷 번호 순서: UDP의 3번 칸은 끝까지 빈다
          const at = deliverAt(n);
          if (ms >= at) {
            const x = sx0 + (n - 1) * sw + sw / 2;
            pkt(x, y, n, { fill: tcp && n >= 3 ? c.amber : c.teal, fg: '#fff' });
            g.text(String(at), x, y + sz / 2 + 12, { a: 'center', s: 10, c: c.mute });
          }
        });
        if (!tcp && ms >= 55) g.text('✕', sx0 + 2 * sw + sw / 2, y + 0.5, { a: 'center', s: 13, w: 700, c: c.pink });
        const done = tcp ? ms >= 180 : ms >= 110;
        if (done) g.text(tcp ? '3번을 기다리느라 4 · 5 · 6이 70~90ms 늦음' : '3번은 없지만 나머지는 제때 도착', PAD, y + 46, { s: 12, c: tcp ? c.amber : c.teal, w: 700 });
      });
    },
  };

  // =============================================================================
  // 5. Lerp 후 정규화 vs Slerp
  // =============================================================================
  DEFS.slerp = {
    h: w => w < 520 ? 420 : 232, dur: 4, rate: 1,
    draw(g, s, t) {
      const c = g.col, u = clamp(t / 4, 0, 1), a0 = 15 * Math.PI / 180, a1 = 165 * Math.PI / 180;
      const A = [Math.cos(a0), Math.sin(a0)], B = [Math.cos(a1), Math.sin(a1)];
      const stack = g.W < 520, pw = stack ? g.W : g.W / 2, ph = stack ? g.H / 2 : g.H;
      const nl = v => { const p = [lerp(A[0], B[0], v), lerp(A[1], B[1], v)], l = Math.hypot(p[0], p[1]); return { p, q: [p[0] / l, p[1] / l] }; };
      const sl = v => { const a = lerp(a0, a1, v); return { q: [Math.cos(a), Math.sin(a)] }; };
      const deg = q => Math.atan2(q[1], q[0]) * 180 / Math.PI;
      [['Lerp 후 정규화', nl, c.pink], ['Slerp', sl, c.teal]].forEach((pn, i) => {
        const ox = stack ? 0 : i * pw, oy = stack ? i * ph : 0;
        const R = Math.min(pw * 0.42, ph - 86), cx = ox + pw / 2, cy = oy + ph - 44;
        const P = q => [cx + q[0] * R, cy - q[1] * R];
        g.text(pn[0], ox + PAD, oy + 20, { w: 700, s: 13 });
        g.c.beginPath(); g.c.arc(cx, cy, R, Math.PI, TAU); g.c.strokeStyle = c.line; g.c.lineWidth = 2; g.c.stroke();
        if (i === 0) g.line(P(A)[0], P(A)[1], P(B)[0], P(B)[1], { c: c.line, w: 1.5, d: [4, 4] });
        for (let k = 0; k <= 8; k++) if (k / 8 <= u + 1e-9) { const q = P(pn[1](k / 8).q); g.dot(q[0], q[1], 4, null, pn[2], 2); }
        const cur = pn[1](u), q = P(cur.q);
        g.line(cx, cy, q[0], q[1], { c: pn[2], w: 1.5 });
        if (cur.p) { const p = P(cur.p); g.dot(p[0], p[1], 3.5, c.mute); g.line(p[0], p[1], q[0], q[1], { c: c.mute, w: 1, d: [2, 3] }); }
        g.dot(q[0], q[1], 7, pn[2]);
        const sp = Math.abs(deg(pn[1](Math.min(1, u + 0.01)).q) - deg(pn[1](Math.max(0, u - 0.01)).q)) / (Math.min(1, u + 0.01) - Math.max(0, u - 0.01)) / 8;
        g.text('지금 ' + Math.round(deg(cur.q)) + '°   이 속도면 한 칸에 ' + Math.round(sp) + '°', cx, cy + 22, { a: 'center', s: 12, c: c.mute });
      });
    },
  };

  // =============================================================================
  // 6. 짐벌: 요 · 피치 · 롤을 직접 돌려 보기
  // =============================================================================
  const m3 = {
    x(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; },
    y(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; },
    z(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; },
    mul(A, B) { return A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])); },
    app(M, v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; },
  };
  DEFS.gimbal = {
    h: w => w < 520 ? 330 : 350, dur: 0,
    params: [{ id: 'yaw', label: '요 (분홍 고리)', min: -180, max: 180, step: 5, val: 25, unit: '°' },
             { id: 'pitch', label: '피치 (청록 고리)', min: -90, max: 90, step: 5, val: -10, unit: '°' },
             { id: 'roll', label: '롤 (보라 고리)', min: -180, max: 180, step: 5, val: 15, unit: '°' }],
    presets: [['평소 자세', { yaw: 25, pitch: -10, roll: 15 }], ['피치 90° (짐벌락)', { yaw: 25, pitch: 90, roll: 15 }]],
    draw(g, s) {
      const c = g.col, rad = Math.PI / 180;
      const O = m3.y(s.p.yaw * rad), M = m3.mul(O, m3.x(s.p.pitch * rad)), I = m3.mul(M, m3.z(s.p.roll * rad));
      const view = m3.mul(m3.x(24 * rad), m3.y(-34 * rad));
      const cx = g.W / 2, cy = g.H / 2 + 2, sc = Math.min(g.W / 4.3, (g.H - 48) / 4.0);
      const segs = [];
      const add = (Mx, a, b, col, w) => {
        const p = m3.app(view, m3.app(Mx, a)), q = m3.app(view, m3.app(Mx, b));
        segs.push({ a: [cx + p[0] * sc, cy - p[1] * sc], b: [cx + q[0] * sc, cy - q[1] * sc], z: (p[2] + q[2]) / 2, col, w });
      };
      const ring = (Mx, R, pt, col) => { for (let i = 0; i < 72; i++) add(Mx, pt(i / 72 * TAU, R), pt((i + 1) / 72 * TAU, R), col, 5); };
      ring(O, 1.6, (a, R) => [R * Math.cos(a), R * Math.sin(a), 0], c.pink);             // 바깥: Y축으로 돈다
      ring(M, 1.3, (a, R) => [R * Math.cos(a), 0, R * Math.sin(a)], c.teal);             // 가운데: X축으로 돈다
      ring(I, 1.0, (a, R) => [0, R * Math.cos(a), R * Math.sin(a)], c.violet);           // 안쪽: Z축으로 돈다
      add(O, [0, 1.6, 0], [0, 1.9, 0], c.pink, 5); add(O, [0, -1.6, 0], [0, -1.9, 0], c.pink, 5);
      add(M, [1.3, 0, 0], [1.6, 0, 0], c.teal, 4); add(M, [-1.3, 0, 0], [-1.6, 0, 0], c.teal, 4);
      add(I, [0, 0, 1.0], [0, 0, 1.3], c.violet, 4); add(I, [0, 0, -1.0], [0, 0, -1.3], c.violet, 4);
      add(I, [0, 0, -0.5], [0, 0, 0.62], c.amber, 9);                                    // 비행기 몸통 (앞 = +Z)
      add(I, [-0.55, 0, 0.05], [0.55, 0, 0.05], c.amber, 7);                             // 날개
      add(I, [0, 0, -0.45], [0, 0.3, -0.5], c.amber, 6);                                 // 꼬리 날개
      segs.sort((p, q) => p.z - q.z).forEach(sg => g.alpha(sg.z < 0 ? 0.5 : 1, () => g.line(sg.a[0], sg.a[1], sg.b[0], sg.b[1], { c: sg.col, w: sg.w })));
      const nose = m3.app(view, m3.app(I, [0, 0, 0.62]));
      g.dot(cx + nose[0] * sc, cy - nose[1] * sc, 5, c.ink);

      const rollAxis = m3.app(M, [0, 0, 1]);
      const ang = Math.round(Math.acos(clamp(Math.abs(rollAxis[1]), 0, 1)) * 180 / Math.PI);
      const lock = ang <= 10;
      g.text('요 축과 롤 축 사이', PAD, 20, { s: 12, c: c.mute });
      g.badge(ang + '°', PAD + g.width('요 축과 롤 축 사이') + 8, 20, { bg: lock ? c.pink : c.ink, fg: lock ? '#fff' : c.bg });
      g.text(lock ? '두 축이 겹쳤어요. 이제 요와 롤이 같은 회전이에요' : '세 축이 달라서 어느 방향으로든 돌 수 있어요', PAD, g.H - 14, { s: 12, c: lock ? c.pink : c.mute, w: lock ? 700 : 500 });
    },
  };

  // =============================================================================
  // 7. 터널링과 CCD
  // =============================================================================
  DEFS.tunnel = {
    h: 236, fps: 3, dur: s => (s.data.xs.length - 1) / 3 + 0.8,
    params: [{ id: 'v', label: '한 프레임에 이동하는 거리', min: 10, max: 120, step: 5, val: 70, unit: '' },
             { id: 'th', label: '벽 두께', min: 4, max: 60, step: 2, val: 10, unit: '' }],
    modes: [['disc', '겹침만 검사'], ['ccd', 'CCD (지나온 길 검사)']],
    init(s) {
      const r = 10, wall = 355, half = s.p.th / 2 + r, xs = [40]; let hit = -1;
      for (let k = 1; k < 40; k++) {
        const prev = xs[k - 1]; let x = prev + s.p.v;
        const crossed = prev < wall - half && x > wall - half;
        if (s.mode === 'ccd' ? crossed : Math.abs(x - wall) <= half) { xs.push(wall - half); hit = k; break; }
        xs.push(x);
        if (x > 640) break;
      }
      return { xs, hit, r, wall };
    },
    draw(g, s, t) {
      const c = g.col, d = s.data, k = Math.min(d.xs.length - 1, Math.floor(t * 3 + 1e-6));
      const sc = (g.W - PAD * 2) / 600, X = x => PAD + x * sc, y = 118, r = Math.max(6, d.r * sc);
      g.line(PAD, y + r + 6, g.W - PAD, y + r + 6, { c: c.line, w: 2 });
      const wx = X(d.wall), ww = Math.max(2, s.p.th * sc);
      g.rr(wx - ww / 2, y - 46, ww, r + 52, 2, c.ink);
      g.text('벽', wx, y - 56, { a: 'center', s: 12, c: c.mute });
      for (let i = 0; i < k; i++) {
        g.alpha(0.35, () => g.dot(X(d.xs[i]), y, r, null, c.pink, 1.5));
        if (s.mode === 'ccd' && i === k - 1) g.alpha(0.18, () => g.rr(X(d.xs[i]), y - r, X(d.xs[k]) - X(d.xs[i]), r * 2, r, c.pink));
        g.text(String(i), X(d.xs[i]), y + r + 20, { a: 'center', s: 10, c: c.mute });
      }
      g.dot(X(d.xs[k]), y, r, c.pink);
      g.text(String(k), X(d.xs[k]), y + r + 20, { a: 'center', s: 10, c: c.ink, w: 700 });
      g.text('프레임 ' + k, PAD, 18, { s: 13, w: 700 });
      const need = d.r * 2 + s.p.th;
      g.text('한 프레임 이동 ' + s.p.v + (s.p.v > need ? ' > ' : ' ≤ ') + '공 지름 + 벽 두께 ' + need, g.W - PAD, 18, { a: 'right', s: 12, c: c.mute });
      const passed = d.hit < 0 && d.xs[k] > d.wall + need / 2;
      if (d.hit >= 0 && k >= d.hit) g.badge(s.mode === 'ccd' ? '지나온 길이 벽과 만남 → 충돌 감지' : '이번 프레임에 벽과 겹침 → 충돌 감지', PAD, g.H - 22, { bg: c.teal, fg: '#fff' });
      else if (passed) g.badge('어느 프레임에도 겹치지 않음 → 벽을 뚫고 지나감', PAD, g.H - 22, { bg: c.pink, fg: '#fff' });
      else g.text(s.mode === 'ccd' ? '이전 위치와 이번 위치를 이은 길(연한 띠)이 벽과 만나는지 봐요' : '각 프레임의 위치에서만 벽과 겹치는지 봐요', PAD, g.H - 22, { s: 12, c: c.mute });
    },
  };

  // =============================================================================
  // 8. 물리 적분: 같은 점프, 다른 높이
  // =============================================================================
  DEFS.integrate = {
    h: 300, dur: 0.8, rate: 0.2,
    params: [{ id: 'fps', label: '프레임레이트', list: [10, 15, 20, 30, 60, 144], val: 3, unit: 'fps' }],
    init(s) {
      const dt = 1 / s.p.fps, run = semi => {
        const ys = [0]; let y = 0, v = 10, mx = 0;
        for (let i = 0; i < 400; i++) {
          if (semi) { v -= 30 * dt; y += v * dt; } else { y += v * dt; v -= 30 * dt; }
          ys.push(Math.max(0, y)); mx = Math.max(mx, y);
          if (y < 0) break;
        }
        return { ys, mx };
      };
      return { dt, ex: run(false), se: run(true) };
    },
    draw(g, s, t) {
      const c = g.col, d = s.data, base = g.H - 46, top = 62, sc = (base - top) / 2.15, Y = h => base - h * sc;
      const exact = u => Math.max(0, 10 * u - 15 * u * u);
      g.line(PAD, base, g.W - PAD, base, { c: c.line, w: 2 });
      const yT = Y(10 * 10 / 60);
      g.line(PAD, yT, g.W - PAD, yT, { c: c.teal, w: 1.5, d: [5, 5] });
      g.text('정답 최고 높이 1.67', g.W - PAD, yT - 10, { a: 'right', s: 11, c: c.teal });
      const k = Math.floor(t / d.dt + 1e-9);
      const cols = [
        ['정답 (수학)', c.teal, null],
        ['명시적 오일러', c.pink, d.ex],
        ['반암시적 오일러', c.violet, d.se],
      ];
      cols.forEach((col, i) => {
        const x = g.W * (0.2 + i * 0.3);
        g.text(col[0], x, 20, { a: 'center', w: 700, s: 13 });
        let h, mx;
        if (!col[2]) {
          h = exact(t); mx = t >= 1 / 3 ? 10 * 10 / 60 : exact(t);
          const pts = []; for (let u = 0; u <= Math.min(t, 2 / 3) + 1e-9; u += 0.01) pts.push([x - 26 + u / (2 / 3) * 52, Y(exact(u))]);
          g.alpha(0.5, () => g.poly(pts, { c: col[1], w: 1.5 }));
          g.dot(x - 26 + Math.min(t, 2 / 3) / (2 / 3) * 52, Y(h), 9, col[1]);
        } else {
          const ys = col[2].ys, kk = Math.min(k, ys.length - 1); h = ys[kk]; mx = Math.max.apply(null, ys.slice(0, kk + 1));
          const px = j => x - 26 + Math.min(j * d.dt, 2 / 3) / (2 / 3) * 52;
          const pts = []; for (let j = 0; j <= kk; j++) pts.push([px(j), Y(ys[j])]);
          g.alpha(0.5, () => g.poly(pts, { c: col[1], w: 1.5 }));
          for (let j = 0; j < kk; j++) g.alpha(0.45, () => g.dot(px(j), Y(ys[j]), 3, col[1]));
          g.dot(px(kk), Y(h), 9, col[1]);
          g.text('프레임 ' + kk, x, base + 30, { a: 'center', s: 11, c: c.mute });
        }
        g.line(x - 38, Y(mx), x + 38, Y(mx), { c: col[1], w: 2 });
        g.text('최고 ' + mx.toFixed(2), x, 40, { a: 'center', s: 12, c: col[1], w: 700 });
        if (!col[2]) g.text('연속 시간', x, base + 30, { a: 'center', s: 11, c: c.mute });
      });
      g.text('한 프레임 = ' + (d.dt * 1000).toFixed(1) + 'ms', PAD, base + 14, { s: 11, c: c.mute });
    },
  };

  // =============================================================================
  // 9. 스티어링: Seek · Arrive · Flee
  // =============================================================================
  DEFS.steer = {
    h: w => Math.round((w - PAD * 2) * 260 / 600) + 52, dur: 12, rate: 1,
    params: [{ id: 'force', label: '최대 조향력 (핸들을 꺾는 세기)', min: 2, max: 30, step: 1, val: 8, unit: '' }],
    init(s) {
      const key = [[0, 450, 70], [0.5, 450, 70], [3, 480, 200], [5, 480, 200], [7, 150, 190], [8.5, 150, 190], [10.5, 140, 60], [12, 140, 60]];
      const target = u => {
        for (let i = 1; i < key.length; i++) if (u <= key[i][0]) {
          const a = key[i - 1], b = key[i], f = b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 1, e = f * f * (3 - 2 * f);
          return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
        }
        return [key[key.length - 1][1], key[key.length - 1][2]];
      };
      const MAX = 150, F = s.p.force * 0.5, dt = 1 / 60;
      const ag = [{ k: 'seek', p: [60, 130], v: [0, 0] }, { k: 'arrive', p: [60, 150], v: [0, 0] }, { k: 'flee', p: [330, 120], v: [0, 0] }];
      const tr = ag.map(() => []), tg = [];
      for (let i = 0; i <= 720; i++) {
        const T = target(i * dt); tg.push(T);
        ag.forEach((a, n) => {
          let dx = T[0] - a.p[0], dy = T[1] - a.p[1]; const dist = Math.hypot(dx, dy) || 1e-6;
          let want;
          if (a.k === 'seek') want = [dx / dist * MAX, dy / dist * MAX];
          else if (a.k === 'arrive') { const sp = MAX * Math.min(1, dist / 70); want = [dx / dist * sp, dy / dist * sp]; }
          else want = dist < 120 ? [-dx / dist * MAX, -dy / dist * MAX] : [0, 0];
          let sx = want[0] - a.v[0], sy = want[1] - a.v[1]; const sl = Math.hypot(sx, sy);
          if (sl > F) { sx *= F / sl; sy *= F / sl; }                    // 조향력 = 원하는 속도 − 현재 속도, 최대 힘으로 자름
          a.v[0] += sx; a.v[1] += sy;
          a.p[0] = clamp(a.p[0] + a.v[0] * dt, 8, 592); a.p[1] = clamp(a.p[1] + a.v[1] * dt, 8, 252);
          tr[n].push([a.p[0], a.p[1], a.v[0], a.v[1]]);
        });
      }
      return { tr, tg };
    },
    draw(g, s, t) {
      const c = g.col, d = s.data, i = Math.min(720, Math.round(t * 60)), sc = (g.W - PAD * 2) / 600;
      const X = x => PAD + x * sc, Y = y => 36 + y * sc;
      const cols = [c.pink, c.teal, c.violet], names = g.W < 520 ? ['Seek 돌진', 'Arrive 감속', 'Flee 도망'] : ['Seek: 목표로 돌진', 'Arrive: 가까워지면 감속', 'Flee: 가까우면 도망'];
      legend(g, names.map((n, k) => [cols[k], n]), 16);
      g.rr(X(0), Y(0), 600 * sc, 260 * sc, 10, null, c.line, 1.5);
      const T = d.tg[i];
      g.alpha(0.5, () => g.dot(X(T[0]), Y(T[1]), 70 * sc, null, c.teal, 1, [4, 4]));
      g.alpha(0.5, () => g.dot(X(T[0]), Y(T[1]), 120 * sc, null, c.violet, 1, [2, 5]));
      g.dot(X(T[0]), Y(T[1]), 6, null, c.ink, 2); g.line(X(T[0]) - 10, Y(T[1]), X(T[0]) + 10, Y(T[1]), { c: c.ink, w: 1.5 }); g.line(X(T[0]), Y(T[1]) - 10, X(T[0]), Y(T[1]) + 10, { c: c.ink, w: 1.5 });
      g.text('목표', X(T[0]) + 12, Y(T[1]) - 12, { s: 11, c: c.mute });
      d.tr.forEach((tr, k) => {
        const pts = []; for (let j = Math.max(0, i - 240); j <= i; j += 3) pts.push([X(tr[j][0]), Y(tr[j][1])]);
        g.alpha(0.55, () => g.poly(pts, { c: cols[k], w: 2 }));
        const a = tr[i], ang = Math.hypot(a[2], a[3]) > 2 ? Math.atan2(a[3], a[2]) : 0, x = X(a[0]), y = Y(a[1]), r = 9;
        g.poly([[x + Math.cos(ang) * r * 1.3, y + Math.sin(ang) * r * 1.3], [x + Math.cos(ang + 2.5) * r, y + Math.sin(ang + 2.5) * r], [x + Math.cos(ang - 2.5) * r, y + Math.sin(ang - 2.5) * r]], { c: cols[k], w: 1, close: true, fill: cols[k] });
      });
    },
  };

  // =============================================================================
  // 10. 격자 탐색: BFS · 다익스트라 · A*
  // =============================================================================
  const MAP = ['................', '......#.........', '......#..~~~....', '......#..~~~....', '.S.......~~~..G.', '......#..~~~....', '......#..~~~....', '......#.........', '................'];
  function gridSearch(kind) {
    const H = MAP.length, W = MAP[0].length, id = (x, y) => y * W + x, cost = (x, y) => MAP[y][x] === '~' ? 4 : 1;
    let sx, sy, gx, gy;
    MAP.forEach((r, y) => { for (let x = 0; x < W; x++) { if (r[x] === 'S') { sx = x; sy = y; } if (r[x] === 'G') { gx = x; gy = y; } } });
    const g = new Array(W * H).fill(Infinity), from = new Array(W * H).fill(-1), disc = new Array(W * H).fill(Infinity), pop = new Array(W * H).fill(Infinity);
    const h = (x, y) => kind === 'astar' ? Math.abs(x - gx) + Math.abs(y - gy) : 0;
    const open = [{ x: sx, y: sy, g: 0, f: h(sx, sy), n: 0 }], order = []; let seq = 1;
    g[id(sx, sy)] = 0; disc[id(sx, sy)] = 0;
    while (open.length) {
      let bi = 0;
      if (kind !== 'bfs') for (let i = 1; i < open.length; i++) { const a = open[i], b = open[bi]; if (a.f < b.f || (a.f === b.f && (a.g > b.g || (a.g === b.g && a.n < b.n)))) bi = i; }
      const cur = open.splice(bi, 1)[0], ci = id(cur.x, cur.y);
      if (pop[ci] !== Infinity) continue;                                 // 이미 꺼낸 칸의 낡은 항목
      pop[ci] = order.length; order.push(ci);
      if (cur.x === gx && cur.y === gy) break;
      for (const dir of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = cur.x + dir[0], ny = cur.y + dir[1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || MAP[ny][nx] === '#') continue;
        const ni = id(nx, ny);
        if (kind === 'bfs') { if (disc[ni] !== Infinity) continue; disc[ni] = order.length - 1; from[ni] = ci; g[ni] = g[ci] + 1; open.push({ x: nx, y: ny }); }
        else {
          const ng = g[ci] + cost(nx, ny);
          if (ng < g[ni]) { g[ni] = ng; from[ni] = ci; if (disc[ni] === Infinity) disc[ni] = order.length - 1; open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny), n: seq++ }); }
        }
      }
    }
    const path = []; let pc = 0;
    for (let v = id(gx, gy); v !== -1; v = from[v]) path.unshift(v);
    path.slice(1).forEach(v => { pc += cost(v % W, Math.floor(v / W)); });
    return { W, H, order, disc, pop, g, path, pc, sx, sy, gx, gy };
  }
  DEFS.grid = {
    fps: 14, h: w => Math.floor((w - 2) / 16) * 9 + 74,
    dur: s => (s.data.order.length + 10) / 14,
    modes: [['bfs', 'BFS'], ['dij', '다익스트라'], ['astar', 'A*']],
    init(s) { return gridSearch(s.mode); },
    draw(g, s, t) {
      const c = g.col, d = s.data, f = Math.floor(t * 14 + 1e-6), last = d.order.length - 1, fin = f > last;
      const cs = Math.floor((g.W - 2) / d.W), x0 = Math.round((g.W - cs * d.W) / 2), y0 = 36;
      for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) {
        const i = y * d.W + x, ch = MAP[y][x], px = x0 + x * cs, py = y0 + y * cs;
        const vis = d.pop[i] <= f, fr = !vis && d.disc[i] <= f, cur = d.pop[i] === Math.min(f, last);
        let fill = c.card;
        if (ch === '#') fill = c.ink; else if (cur && !fin) fill = c.pink; else if (vis) fill = c.soft;
        g.rr(px + 1, py + 1, cs - 2, cs - 2, 4, fill, ch === '#' ? null : fr ? c.pink : c.line, fr ? 2 : 1);
        if (ch === '~') g.alpha(vis ? 0.45 : 0.3, () => g.rr(px + 1, py + 1, cs - 2, cs - 2, 4, c.amber));
        if (vis && ch !== '#' && cs >= 24 && ch !== 'S' && ch !== 'G') g.text(String(d.g[i]), px + cs / 2, py + cs / 2 + 0.5, { a: 'center', s: 10, c: cur && !fin ? '#fff' : c.mute });
      }
      if (fin) {
        const pts = d.path.map(v => [x0 + (v % d.W) * cs + cs / 2, y0 + Math.floor(v / d.W) * cs + cs / 2]);
        g.poly(pts, { c: c.teal, w: Math.max(3, cs * 0.18) });
      }
      [[d.sx, d.sy, '출발'], [d.gx, d.gy, '도착']].forEach(p => {
        const px = x0 + p[0] * cs + cs / 2, py = y0 + p[1] * cs + cs / 2;
        g.dot(px, py, Math.max(6, cs * 0.3), p[2] === '출발' ? c.ink : c.teal);
        g.text(p[2], px, py - cs * 0.5 - 7, { a: 'center', s: 10, w: 700 });
      });
      const n = Math.min(f, last) + 1;
      g.text('꺼낸 칸 ' + n + '개', PAD, 18, { s: 13, w: 700 });
      if (fin) g.text('경로 ' + (d.path.length - 1) + '칸, 비용 ' + d.pc, g.W - PAD, 18, { a: 'right', s: 13, w: 700, c: c.teal });
      legend(g, [[c.ink, '벽'], [c.amber, '진흙 (비용 4)'], [c.soft, '꺼낸 칸'], [null, '다음 후보', c.pink]], y0 + d.H * cs + 20, true);
    },
  };

  // =============================================================================
  // 11. 정렬: 퀵 · 병합 · 버블
  // =============================================================================
  function sortFrames(kind) {
    const a = [7, 3, 10, 1, 12, 5, 9, 2, 11, 6, 4, 8], n = a.length, F = []; let cmp = 0, wr = 0; const done = new Set();
    const push = o => F.push(Object.assign({ a: a.slice(), cmp, wr, done: new Set(done) }, o));
    push({ note: '정렬 전' });
    if (kind === 'quick') {
      (function qs(lo, hi) {
        if (lo > hi) return;
        if (lo === hi) { done.add(lo); push({ range: [lo, hi], note: '한 칸짜리 구간은 이미 정렬됨' }); return; }
        const p = a[hi]; let i = lo;
        push({ range: [lo, hi], pivot: hi, note: '맨 오른쪽 ' + p + '을 피벗으로' });
        for (let j = lo; j < hi; j++) {
          cmp++; push({ range: [lo, hi], pivot: hi, cmpAt: [j], small: [lo, i - 1], note: a[j] + '이 피벗 ' + p + '보다 작은가?' });
          if (a[j] < p) {
            if (i !== j) { const tmp = a[i]; a[i] = a[j]; a[j] = tmp; wr++; push({ range: [lo, hi], pivot: hi, sw: [i, j], small: [lo, i], note: '작으니 왼쪽 구역으로 교환' }); }
            i++;
          }
        }
        if (i !== hi) { const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp; wr++; }
        done.add(i); push({ range: [lo, hi], sw: [i], note: '피벗 ' + p + '이 제자리를 찾음 (왼쪽은 작고 오른쪽은 큼)' });
        qs(lo, i - 1); qs(i + 1, hi);
      })(0, n - 1);
    } else if (kind === 'merge') {
      (function ms(lo, hi) {
        if (lo >= hi) return;
        const mid = (lo + hi) >> 1; ms(lo, mid); ms(mid + 1, hi);
        const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1); let i = 0, j = 0, k = lo;
        push({ range: [lo, hi], split: mid, note: '[' + L.join(' ') + '] 와 [' + R.join(' ') + '] 를 합치기' });
        while (i < L.length || j < R.length) {
          let v;
          if (j >= R.length) v = L[i++]; else if (i >= L.length) v = R[j++];
          else { cmp++; v = L[i] <= R[j] ? L[i++] : R[j++]; }
          a[k] = v; wr++; push({ range: [lo, hi], split: mid, sw: [k], note: '두 조각의 맨 앞 중 작은 ' + v + '을 채움' }); k++;
        }
      })(0, n - 1);
    } else {
      for (let e = n - 1; e > 0; e--) {
        let any = false;
        for (let j = 0; j < e; j++) {
          cmp++; push({ range: [0, e], cmpAt: [j, j + 1], note: a[j] + '이 ' + a[j + 1] + '보다 큰가?' });
          if (a[j] > a[j + 1]) { const tmp = a[j]; a[j] = a[j + 1]; a[j + 1] = tmp; wr++; any = true; push({ range: [0, e], sw: [j, j + 1], note: '크니까 서로 교환' }); }
        }
        done.add(e);
        if (!any) break;
      }
    }
    for (let x = 0; x < n; x++) done.add(x);
    push({ note: '정렬 끝' });
    return F;
  }
  DEFS.sort = {
    fps: 5, h: 280, dur: s => (s.data.length - 1) / 5 + 0.2,
    modes: [['quick', '퀵 정렬'], ['merge', '병합 정렬'], ['bubble', '버블 정렬']],
    init(s) { return sortFrames(s.mode); },
    draw(g, s, t) {
      const c = g.col, F = s.data, f = F[Math.min(F.length - 1, Math.floor(t * 5 + 1e-6))], n = f.a.length;
      const bw = (g.W - PAD * 2) / n, base = g.H - 44, maxH = base - 74;
      g.text(f.note, PAD, 18, { s: 13, w: 700 });
      g.text('비교 ' + f.cmp + '회   ' + (s.mode === 'merge' ? '쓰기 ' : '교환 ') + f.wr + '회', PAD, 40, { s: 12, c: c.mute });
      f.a.forEach((v, i) => {
        const x = PAD + i * bw + 3, h = maxH * v / 12, inR = !f.range || (i >= f.range[0] && i <= f.range[1]);
        let fill = c.soft, stroke = c.line, fg = c.ink;
        if (f.done.has(i)) { fill = c.teal; stroke = c.teal; }
        if (f.pivot === i) { fill = c.violet; stroke = c.violet; }
        if (f.cmpAt && f.cmpAt.includes(i)) { fill = c.amber; stroke = c.amber; }
        if (f.sw && f.sw.includes(i)) { fill = c.pink; stroke = c.pink; }
        g.alpha(inR ? 1 : 0.4, () => { g.rr(x, base - h, bw - 6, h, 4, fill, stroke, 1); g.text(String(v), x + (bw - 6) / 2, base - h - 9, { a: 'center', s: 11, w: 700, c: fg }); });
      });
      if (f.range) {
        const xa = PAD + f.range[0] * bw + 3, xb = PAD + (f.range[1] + 1) * bw - 3, y = base + 10;
        if (f.split !== undefined) { const xm = PAD + (f.split + 1) * bw; g.line(xa, y, xm - 5, y, { c: c.ink, w: 2 }); g.line(xm + 2, y, xb, y, { c: c.ink, w: 2 }); }
        else g.line(xa, y, xb, y, { c: c.ink, w: 2 });
        g.text('지금 보는 구간', (xa + xb) / 2, y + 14, { a: 'center', s: 11, c: c.mute });
        if (f.small && f.small[1] >= f.small[0]) g.line(PAD + f.small[0] * bw + 3, y - 5, PAD + (f.small[1] + 1) * bw - 3, y - 5, { c: c.teal, w: 3 });
      }
    },
  };

  // =============================================================================
  // 12. CPU 스케줄링: 같은 작업, 다른 순서
  // =============================================================================
  const TASKS = [{ n: 'A', a: 0, b: 8 }, { n: 'B', a: 1, b: 4 }, { n: 'C', a: 2, b: 1 }];
  function schedule(kind, q) {
    const segs = [], fin = {}; let now = 0;
    if (kind === 'fcfs') TASKS.forEach(k => { const st = Math.max(now, k.a); segs.push({ n: k.n, s: st, e: st + k.b }); now = st + k.b; fin[k.n] = now; });
    else if (kind === 'sjf') {
      const left = TASKS.slice();
      while (left.length) {
        const ready = left.filter(k => k.a <= now);
        if (!ready.length) { now++; continue; }
        const k = ready.reduce((p, x) => x.b < p.b ? x : p);
        segs.push({ n: k.n, s: now, e: now + k.b }); now += k.b; fin[k.n] = now; left.splice(left.indexOf(k), 1);
      }
    } else {
      const rem = TASKS.map(k => k.b), queue = []; let next = 0;
      const admit = () => { while (next < TASKS.length && TASKS[next].a <= now) queue.push(next++); };
      admit();
      while (queue.length) {
        const i = queue.shift(), run = Math.min(q, rem[i]);
        segs.push({ n: TASKS[i].n, s: now, e: now + run }); now += run; rem[i] -= run;
        admit();                                                          // 실행 중 도착한 작업을 먼저 줄 세우고
        if (rem[i] > 0) queue.push(i); else fin[TASKS[i].n] = now;        // 다 못 했으면 맨 뒤로
      }
    }
    const wait = TASKS.reduce((sum, k) => sum + fin[k.n] - k.a - k.b, 0) / TASKS.length;
    return { segs, fin, wait };
  }
  DEFS.sched = {
    h: w => w < 560 ? 348 : 330, dur: 13.4, rate: 1.7,
    params: [{ id: 'q', label: '라운드 로빈의 시간 조각', min: 1, max: 4, step: 1, val: 2, unit: '' }],
    init(s) { return [schedule('fcfs'), schedule('sjf'), schedule('rr', s.p.q)]; },
    draw(g, s, t) {
      const c = g.col, tc = Math.min(t, 13), col = { A: c.pink, B: c.teal, C: c.amber };
      const x0 = PAD, unit = (g.W - PAD * 2) / 13, X = u => x0 + u * unit;
      const top = legend(g, TASKS.map(k => [col[k.n], k.n + ': ' + k.a + '초에 도착, ' + k.b + '초 걸림']), 16, true) + 54;
      const names = ['FCFS: 온 순서대로', 'SJF: 짧은 작업 먼저', '라운드 로빈: ' + s.p.q + '초씩 돌아가며'];
      s.data.forEach((sc, r) => {
        const y = top + r * 80;
        g.text(names[r], PAD, y - 12, { w: 700, s: 13 });
        g.rr(x0, y, unit * 13, 30, 6, null, c.line, 1.5);
        sc.segs.forEach(sg => {
          if (sg.s >= tc) return;
          const e = Math.min(sg.e, tc);
          g.rr(X(sg.s) + 1, y + 1, Math.max(0, (e - sg.s) * unit - 2), 28, 5, col[sg.n]);
          if ((e - sg.s) * unit > 16) g.text(sg.n, X(sg.s) + (e - sg.s) * unit / 2, y + 15.5, { a: 'center', s: 12, w: 700, c: '#fff' });
        });
        const running = sc.segs.find(sg => sg.s <= tc && tc < sg.e);
        const waiting = TASKS.filter(k => k.a <= tc && sc.fin[k.n] > tc && (!running || running.n !== k.n)).map(k => k.n);
        const all = TASKS.every(k => sc.fin[k.n] <= tc);
        if (all) g.text('평균 대기 ' + sc.wait.toFixed(2) + '초', g.W - PAD, y - 12, { a: 'right', s: 12, w: 700, c: c.teal });
        else g.text('기다리는 중: ' + (waiting.length ? waiting.join(' ') : '없음'), g.W - PAD, y - 12, { a: 'right', s: 12, c: c.mute });
        TASKS.forEach(k => { if (sc.fin[k.n] <= tc) g.text(k.n + ' 끝', X(sc.fin[k.n]), y + 42, { a: 'center', s: 10, c: col[k.n], w: 700 }); });
      });
      const ya = top + 3 * 80 - 22;
      for (let u = 0; u <= 13; u++) { g.line(X(u), ya, X(u), ya + 5, { c: c.line, w: 1.5 }); if (u % 2 === 0 || g.W > 520) g.text(String(u), X(u), ya + 15, { a: 'center', s: 10, c: c.mute }); }
      g.line(X(tc), top - 2, X(tc), ya, { c: c.ink, w: 1.5, d: [3, 3] });
      g.badge(tc.toFixed(1) + '초', clamp(X(tc), PAD + 24, g.W - PAD - 24), ya + 34, { a: 'center', s: 11 });
    },
  };

  // =============================================================================
  // 13. 게임 루프: 프레임마다 더하기 vs 속도 × dt
  // =============================================================================
  DEFS.gameloop = {
    h: 296, dur: 2, rate: 0.5,
    modes: [['frame', '프레임마다 +5'], ['dt', '속도 × dt'], ['clamp', 'dt 상한 50ms']],
    params: [{ id: 'hitch', label: '1초 지점에서 끊김', list: [0, 100, 300, 500], val: 0, unit: 'ms' }],
    draw(g, s, t) {
      const c = g.col, H = s.p.hitch / 1000, SPEED = 300, LEN = 720, T0 = 1;
      const X = u => PAD + clamp(u / LEN, 0, 1) * (g.W - PAD * 2);
      // u 시각까지 끝난 프레임 수(n)와 마지막 프레임이 시작된 시각(tf). 1초 지점의 한 프레임만 H초가 걸린다
      const frames = (fps, u) => {
        u = Math.max(0, u);
        if (u < T0 || H === 0) { const n = Math.floor(u * fps + 1e-9); return { n, tf: n / fps, stall: false }; }
        const n0 = Math.round(T0 * fps);
        if (u < T0 + H) return { n: n0, tf: T0, stall: true };
        const m = Math.floor((u - T0 - H) * fps + 1e-9);
        return { n: n0 + 1 + m, tf: T0 + H + m / fps, stall: false };
      };
      const lost = u => s.mode === 'clamp' && u >= T0 + H ? Math.max(0, H - 0.05) : 0;
      const where = (fps, u) => { const f = frames(fps, u); return s.mode === 'frame' ? 5 * f.n : SPEED * (f.tf - lost(u)); };

      g.dot(PAD + 7, 16, 6, null, c.mute, 1.5, [3, 3]);
      g.text('초당 300으로 실제 시간만큼 간 위치', PAD + 19, 16, { s: 12, c: c.mute });
      const gx = X(SPEED * 2);
      g.text('2초 뒤 정답 600 ▾', gx + 5, 40, { a: 'right', s: 11, c: c.teal });

      [30, 60, 144].forEach((fps, i) => {
        const y = 92 + i * 76, f = frames(fps, t), pos = where(fps, t);
        lane(g, y, fps + 'fps PC', '위치 ' + Math.round(pos));
        g.line(gx, y - 13, gx, y + 13, { c: c.teal, w: 1.5, d: [4, 4] });
        for (let j = 1; j <= 8; j++) { const u = f.tf - j / fps; if (u >= 0) g.alpha(0.5 - j * 0.05, () => g.dot(X(where(fps, u)), y, 2.5, c.mute)); }
        g.dot(X(SPEED * t), y, 10, null, c.mute, 1.5, [3, 3]);
        g.dot(X(pos), y, 8, s.mode === 'frame' ? c.pink : c.teal);
        let note, warn = false;
        if (f.stall) { note = '끊김: 이 프레임이 ' + s.p.hitch + 'ms 동안 안 끝남'; warn = true; }
        else if (s.mode === 'frame') { note = pos >= LEN ? '벌써 끝까지 가 버림' : '1초에 ' + fps + '프레임 × 5 = 초당 ' + fps * 5; warn = pos >= LEN; }
        else if (H > 0 && t >= T0 + H && s.mode === 'dt') { note = '끊긴 뒤 dt = ' + s.p.hitch + 'ms → 한 번에 ' + Math.round(H * SPEED) + ' 이동'; warn = true; }
        else if (H > 0.05 && t >= T0 + H) note = s.p.hitch + 'ms 중 50ms만 반영 → ' + Math.round((H - 0.05) * SPEED) + ' 뒤처지지만 순간이동은 없음';
        else note = 'dt = ' + (1000 / fps).toFixed(1) + 'ms → 한 프레임에 ' + (SPEED / fps).toFixed(1) + '씩';
        g.text(note, PAD, y + 22, { s: 12, c: warn ? c.pink : c.mute });
      });
    },
  };

  // =============================================================================
  // 14. 고정 타임스텝: 누적기와 보간
  // =============================================================================
  DEFS.fixedstep = {
    h: 330, dur: 1.2, rate: 0.22,
    params: [{ id: 'fps', label: '화면 프레임레이트', list: [15, 24, 30, 60, 144], val: 3, unit: 'fps' },
             { id: 'hz', label: '시뮬레이션', list: [10, 20, 30, 60], val: 1, unit: 'Hz' }],
    presets: [['144fps 화면 · 60Hz 물리', { fps: 144, hz: 60 }], ['15fps로 끊기는 PC · 60Hz 물리', { fps: 15, hz: 60 }]],
    draw(g, s, t) {
      const c = g.col, fps = s.p.fps, h = 1 / s.p.hz, DUR = 1.2;
      const f = Math.floor(t * fps + 1e-9), tf = f / fps;                 // 화면에 떠 있는 프레임이 시작된 시각
      const K = Math.floor(tf / h + 1e-9), acc = Math.max(0, tf - K * h), a = clamp(acc / h, 0, 1);
      const Kp = f > 0 ? Math.floor((f - 1) / fps / h + 1e-9) : 0, steps = f > 0 ? K - Kp : 0;
      const pos = u => { u = clamp(u, 0, DUR); return 0.06 + 0.88 * (u < 0.6 ? u / 0.6 : (DUR - u) / 0.6); };
      const W = g.W - PAD * 2;

      // 누적기 게이지: 막대 전체가 스텝 하나의 길이
      g.text('누적기에 남은 시간', PAD, 16, { w: 700, s: 13 });
      g.text((acc * 1000).toFixed(1) + 'ms / 스텝 ' + (h * 1000).toFixed(1) + 'ms', g.W - PAD, 16, { a: 'right', s: 12, c: c.mute });
      g.rr(PAD, 28, W, 16, 8, c.soft, c.line, 1.5);
      if (a > 0.001) g.rr(PAD + 1, 29, Math.max(14, (W - 2) * a), 14, 7, c.teal);
      g.text('alpha = ' + a.toFixed(2), PAD, 58, { s: 12, c: c.teal, w: 700 });
      g.text('이번 프레임에 시뮬레이션 ' + steps + '번', g.W - PAD, 58, { a: 'right', s: 12, c: steps > 1 ? c.pink : steps === 0 ? c.mute : c.ink, w: 700 });

      // 시간축: 위 눈금은 화면 프레임, 아래 눈금은 시뮬레이션 스텝
      const ya = 104, TX = u => PAD + u / DUR * W;
      g.text('화면 프레임 (위)', PAD, ya - 22, { s: 11, c: c.mute });
      g.text('시뮬레이션 스텝 (아래)', g.W - PAD, ya - 22, { a: 'right', s: 11, c: c.teal });
      g.line(PAD, ya, g.W - PAD, ya, { c: c.line, w: 2 });
      for (let j = 0; j <= f; j++) g.line(TX(j / fps), ya - 9, TX(j / fps), ya - 1, { c: c.ink, w: fps > 60 ? 1 : 1.5 });
      for (let j = 0; j <= K; j++) g.line(TX(j * h), ya + 1, TX(j * h), ya + 10, { c: c.teal, w: 2 });
      g.line(TX(t), ya - 14, TX(t), ya + 14, { c: c.pink, w: 1.5 });

      const raw = pos(K * h), mix = K > 0 ? lerp(pos((K - 1) * h), pos(K * h), a) : pos(0), now = pos(t);
      const rows = [
        ['마지막 시뮬레이션 결과를 그대로 그리기', raw, c.ink, fps > s.p.hz ? '스텝이 돌 때만 움직여서 뚝뚝 끊김' : '프레임마다 스텝 수가 달라 움직임이 고르지 않음'],
        ['이전 결과와 현재 결과를 alpha로 섞어 그리기', mix, c.teal, '부드럽지만 한 스텝(' + (h * 1000).toFixed(0) + 'ms)만큼 늦게 보임'],
      ];
      rows.forEach((r, i) => {
        const y = 182 + i * 76;
        lane(g, y, r[0], '');
        g.dot(tx(g, now), y, 10, null, c.mute, 1.5, [3, 3]);
        g.dot(tx(g, r[1]), y, 8, r[2]);
        g.text(r[3], PAD, y + 22, { s: 12, c: c.mute });
      });
      g.dot(PAD + 7, 314, 6, null, c.mute, 1.5, [3, 3]); g.text('시간이 연속으로 흘렀다면 있을 위치', PAD + 19, 314, { s: 12, c: c.mute });
    },
  };

  // =============================================================================
  // 15. 오브젝트 풀과 세대 번호
  // =============================================================================
  const POOL_N = 4, POOL_SP = [[0, 7], [2, 3], [4, 9], [6, 3], [8, 5], [10, 3], [12, 7], [14, 3], [16, 5], [18, 3], [20, 3], [22, 2]];
  DEFS.pool = {
    h: (w, s) => s.mode === 'gen' ? (w < 560 ? 384 : 330) : (w < 560 ? 290 : 264), dur: 6, rate: 1, fps: 4,
    modes: [['pool', '풀에서 꺼내 쓰기'], ['gen', '세대 번호로 확인하기']],
    init() {
      const free = []; for (let i = POOL_N - 1; i >= 0; i--) free.push(i);
      const gen = new Array(POOL_N).fill(0), ev = [];
      const bs = POOL_SP.map((b, i) => ({ id: i + 1, t0: b[0], t1: b[0] + b[1], slot: -1, gen: 0 }));
      for (let k = 0; k <= 24; k++) {
        bs.forEach(b => { if (b.t1 === k && b.slot >= 0) { gen[b.slot]++; free.push(b.slot); } });   // 반환하면서 세대 +1
        bs.forEach(b => { if (b.t0 === k) { b.slot = free.pop(); b.gen = gen[b.slot]; } });           // 가장 최근에 반환된 슬롯부터 재사용
        ev.push({ free: free.slice(), gen: gen.slice() });
      }
      return { bs, ev };
    },
    draw(g, s, t) {
      const c = g.col, d = s.data, tk = t * 4, k = Math.min(24, Math.floor(tk + 1e-9)), st = d.ev[k];
      const cols = [c.pink, c.teal, c.amber, c.violet], W = g.W - PAD * 2, narrow = g.W < 560;
      const made = d.bs.filter(b => b.t0 <= k).length, gone = d.bs.filter(b => b.t1 <= k).length;
      const alive = d.bs.filter(b => b.t0 <= k && k < b.t1);

      g.text('지금까지 쓴 객체 ' + made + '개', PAD, 16, { w: 700, s: 13 });
      const a1 = '풀 없이: new ' + made + '번 · delete ' + gone + '번', a2 = '풀: 처음에 ' + POOL_N + '번 만들고 계속 재사용';
      let y = 36;
      if (narrow) { g.text(a1, PAD, y, { s: 12, c: c.pink }); y += 18; g.text(a2, PAD, y, { s: 12, c: c.teal }); }
      else { g.text(a1, PAD, y, { s: 12, c: c.pink }); g.text(a2, g.W - PAD, y, { a: 'right', s: 12, c: c.teal }); }

      // 날아가는 객체
      const yl = y + 58;
      lane(g, yl, '날아가는 객체', '');
      alive.forEach(b => {
        const x = PAD + clamp((tk - b.t0) / 10, 0, 1) * W;
        g.dot(x, yl, 8, cols[b.slot]); g.text('#' + b.id, clamp(x, PAD + 10, g.W - PAD - 10), yl + 20, { a: 'center', s: 11, w: 700, c: cols[b.slot] });
      });

      // 슬롯
      const ys = yl + 38, gap = 8, sw = (W - gap * (POOL_N - 1)) / POOL_N, sh = 62;
      for (let i = 0; i < POOL_N; i++) {
        const x = PAD + i * (sw + gap), b = alive.find(q => q.slot === i);
        g.rr(x, ys, sw, sh, 8, b ? cols[i] : c.card, b ? null : c.line, 1.5);
        g.text('슬롯 ' + i, x + 8, ys + 12, { s: 11, c: b ? '#fff' : c.mute });
        g.text(b ? '#' + b.id : '비어 있음', x + sw / 2, ys + 34, { a: 'center', s: b ? 16 : 12, w: 700, c: b ? '#fff' : c.mute });
        if (s.mode === 'gen') g.text('세대 ' + st.gen[i], x + sw / 2, ys + 52, { a: 'center', s: 11, w: 700, c: b ? '#fff' : c.ink });
      }
      const yf = ys + sh + 20;
      g.text('빈 슬롯 목록(스택)', PAD, yf, { s: 12, c: c.mute });
      g.text(st.free.length ? '[ ' + st.free.join(', ') + ' ]  ← 다음엔 맨 뒤를 꺼냄' : '[ ]  ← 빈 슬롯 없음', PAD + g.width('빈 슬롯 목록(스택)', { s: 12 }) + 10, yf, { s: 12, w: 700 });

      if (s.mode !== 'gen') return;
      // 0.75초에 #2(슬롯 1, 세대 0)를 가리키는 참조를 저장해 둔다
      const yh = yf + 26, tgt = d.bs[1], held = k >= 3, occ = alive.find(q => q.slot === tgt.slot);
      g.line(PAD, yh - 12, g.W - PAD, yh - 12, { c: c.line, w: 1 });
      if (!held) { g.text('0.75초에 #2를 가리키는 참조를 두 가지 방식으로 저장해요', PAD, yh + 4, { s: 12, c: c.mute }); return; }
      const rowsG = [
        ['슬롯 번호만 저장 (슬롯 1)', occ && occ.id === tgt.id ? ['→ #2, 맞는 대상', c.teal] : occ ? ['→ #' + occ.id + ', 엉뚱한 객체를 건드림', c.pink] : ['→ 빈 슬롯, 사라진 객체를 건드림', c.pink]],
        ['핸들로 저장 (슬롯 1, 세대 0)', st.gen[tgt.slot] === tgt.gen ? ['→ #2, 세대 0 = 0이라 유효', c.teal] : ['→ 슬롯의 세대가 ' + st.gen[tgt.slot] + ', 불일치라 무시', c.teal]],
      ];
      rowsG.forEach((r, i) => {
        const yy = yh + 6 + i * (narrow ? 38 : 24);
        g.text(r[0], PAD, yy, { s: 12, w: 700 });
        if (narrow) g.text(r[1][0], PAD, yy + 17, { s: 12, c: r[1][1], w: 700 });
        else g.text(r[1][0], g.W - PAD, yy, { a: 'right', s: 12, c: r[1][1], w: 700 });
      });
    },
  };

  // =============================================================================
  // 16. 메모리 배치: AoS vs SoA
  // =============================================================================
  DEFS.layout = {
    h: w => w < 560 ? 392 : 372, dur: 4, rate: 1, fps: 4,
    params: [{ id: 'size', label: '객체 하나의 크기', list: [16, 32, 64], val: 2, unit: '바이트' }],
    draw(g, s, t) {
      const c = g.col, N = 16, sz = s.p.size;
      const k = Math.min(N, Math.floor(t * 4 + 1e-9));                 // 처리한 객체 수
      const gapX = 14, cw = (g.W - PAD * 2 - gapX) / 2, cell = cw / 8, rh = 13;
      const y0 = legend(g, [[c.teal, '위치'], [c.violet, '속도'], [c.dark ? '#3a4a52' : '#d5dde2', '이 루프에서 안 쓰는 데이터(체력 · 이름 · AI…)']], 16, true) + 26;
      const aLines = k ? Math.ceil(k * sz / 64) : 0, sLines = k ? Math.ceil(k / 8) * 2 : 0;
      const other = c.dark ? '#3a4a52' : '#d5dde2';

      // 한 줄(캐시 라인 64바이트 = 8바이트 칸 8개)을 그린다. cells: [{col, on, cur}]
      const row = (x, y, cells, loaded) => {
        cells.forEach((q, j) => {
          g.alpha(q.on ? 1 : loaded ? 0.75 : 0.3, () => g.rr(x + j * cell + 0.5, y + 0.5, cell - 1, rh - 2, 2, q.col));
          if (q.cur) g.rr(x + j * cell + 0.5, y + 0.5, cell - 1, rh - 2, 2, null, c.pink, 2);
        });
        if (loaded) g.rr(x - 2, y - 1.5, cw + 4, rh + 1, 3, null, c.ink, 1.2);
      };

      // AoS
      const xa = PAD;
      g.text('AoS · 객체별로 묶음', xa, y0, { w: 700, s: 13 });
      g.text('불러온 캐시 라인 ' + aLines, xa, y0 + 18, { s: 12, c: c.pink, w: 700 });
      const rowsA = N * sz / 64;
      for (let r = 0; r < rowsA; r++) {
        const cells = [];
        for (let j = 0; j < 8; j++) {
          const off = r * 64 + j * 8, o = Math.floor(off / sz), fld = (off % sz) / 8;
          cells.push({ col: fld === 0 ? c.teal : fld === 1 ? c.violet : other, on: fld < 2 && o < k, cur: fld < 2 && o === k - 1 });
        }
        row(xa, y0 + 34 + r * rh, cells, r < aLines);
      }
      // SoA
      const xs = PAD + cw + gapX;
      g.text('SoA · 필드별로 모음', xs, y0, { w: 700, s: 13 });
      g.text('불러온 캐시 라인 ' + sLines, xs, y0 + 18, { s: 12, c: c.teal, w: 700 });
      [['위치 배열', c.teal], ['속도 배열', c.violet]].forEach((arr, ai) => {
        const yb = y0 + 34 + ai * (rh * 2 + 30);
        g.text(arr[0], xs, yb + 6, { s: 11, c: c.mute });
        for (let r = 0; r < 2; r++) {
          const cells = [];
          for (let j = 0; j < 8; j++) { const o = r * 8 + j; cells.push({ col: arr[1], on: o < k, cur: o === k - 1 }); }
          row(xs, yb + 16 + r * rh, cells, k > r * 8);
        }
      });
      const yn = y0 + 34 + rh * 4 + 76;
      const pa = aLines ? Math.round(k * 16 / (aLines * 64) * 100) : 0, ps = sLines ? Math.round(k * 16 / (sLines * 64) * 100) : 0;
      g.text('불러온 바이트 중', xs, yn, { s: 12, c: c.mute });
      g.text('실제로 쓴 비율', xs, yn + 16, { s: 12, c: c.mute });
      g.text('AoS ' + pa + '%', xs, yn + 40, { s: 15, w: 700, c: c.pink });
      g.text('SoA ' + ps + '%', xs, yn + 62, { s: 15, w: 700, c: c.teal });
      g.text('한 줄 = 64바이트', xs, yn + 90, { s: 11, c: c.mute });
      g.text('객체 ' + k + ' / ' + N + '개 처리', xs, yn + 106, { s: 11, c: c.mute });
    },
  };

  // =============================================================================
  // 17. 유한 상태 머신
  // =============================================================================
  const FSM_EV = [[1.0, '이동 키', 'idle', 'move'], [2.2, '공격 키', 'move', 'atk'], [3.0, '공격 끝', 'atk', 'idle'], [3.8, '맞음', 'idle', 'hit'],
                  [4.4, '경직 끝', 'hit', 'idle'], [5.0, '공격 키', 'idle', 'atk'], [5.4, '맞음', 'atk', 'hit'], [6.0, '체력 0', 'hit', 'dead'], [7.0, '공격 키', 'dead', null]];
  const FSM_NAME = { idle: '대기', move: '이동', atk: '공격', hit: '피격', dead: '사망' };
  const FSM_EDGE = [['idle', 'move'], ['move', 'idle'], ['idle', 'atk'], ['atk', 'idle'], ['move', 'atk'], ['idle', 'hit'], ['hit', 'idle'], ['move', 'hit'], ['atk', 'hit'], ['hit', 'dead']];
  DEFS.fsm = {
    h: 366, dur: 8, rate: 1,
    draw(g, s, t) {
      const c = g.col, ctx = g.c, W = g.W - PAD * 2;
      const NP = { idle: [0.16, 64], atk: [0.5, 64], dead: [0.84, 64], move: [0.16, 172], hit: [0.5, 172] };
      const P = k => [PAD + NP[k][0] * W, NP[k][1]], hw = g.W < 420 ? 30 : 38, hh = 17, ah = g.W < 420 ? 7 : 9;
      const past = FSM_EV.filter(e => e[0] <= t), last = past[past.length - 1];
      const moved = past.filter(e => e[3]), cur = moved.length ? moved[moved.length - 1][3] : 'idle';
      const since = moved.length ? moved[moved.length - 1][0] : 0;
      const flash = last && t - last[0] < 0.7 ? last : null;
      const scol = { idle: c.mute, move: c.teal, atk: c.amber, hit: c.pink, dead: c.ink };

      // 화살표: 노드 테두리에서 테두리까지, 양방향이면 살짝 비켜 그린다
      FSM_EDGE.forEach(e => {
        const A = P(e[0]), B = P(e[1]); let dx = B[0] - A[0], dy = B[1] - A[1]; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
        const both = FSM_EDGE.some(q => q[0] === e[1] && q[1] === e[0]), ox = both ? -dy * 6 : 0, oy = both ? dx * 6 : 0;
        const cut = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9)) + 3;
        const x1 = A[0] + dx * cut + ox, y1 = A[1] + dy * cut + oy, x2 = B[0] - dx * cut + ox, y2 = B[1] - dy * cut + oy;
        const on = flash && flash[2] === e[0] && flash[3] === e[1], col = on ? c.pink : c.line;
        g.line(x1, y1, x2, y2, { c: col, w: on ? 3 : 1.5 });
        ctx.save(); ctx.fillStyle = on ? c.pink : c.mute; ctx.beginPath();
        ctx.moveTo(x2, y2); ctx.lineTo(x2 - dx * ah - dy * ah / 2, y2 - dy * ah + dx * ah / 2); ctx.lineTo(x2 - dx * ah + dy * ah / 2, y2 - dy * ah - dx * ah / 2); ctx.closePath(); ctx.fill(); ctx.restore();
      });
      Object.keys(NP).forEach(k => {
        const p = P(k), on = k === cur, deny = flash && !flash[3] && k === cur;
        g.rr(p[0] - hw, p[1] - hh, hw * 2, hh * 2, 9, on ? c.pink : c.card, deny ? c.ink : on ? c.pink : c.line, deny ? 3 : 1.5);
        g.text(FSM_NAME[k], p[0], p[1] + 0.5, { a: 'center', s: 13, w: 700, c: on ? '#fff' : c.ink });
      });
      const pd = P('dead');
      g.text('나가는 화살표 없음', Math.min(pd[0], g.W - PAD - g.width('나가는 화살표 없음', { s: 11 }) / 2), pd[1] - 30, { a: 'center', s: 11, c: c.mute });

      // 지금 상태
      const ys = 214;
      g.text('지금 상태', PAD, ys, { s: 12, c: c.mute });
      g.badge(FSM_NAME[cur], PAD + g.width('지금 상태', { s: 12 }) + 8, ys, { bg: c.pink, fg: '#fff' });
      g.text((t - since).toFixed(1) + '초째', g.W - PAD, ys, { a: 'right', s: 12, c: c.mute });

      // 시간 띠
      const yb = 238, TX = u => PAD + u / 8 * W;
      let prevT = 0, prevS = 'idle';
      moved.concat([[t, '', '', null]]).forEach(e => {
        g.alpha(prevS === 'idle' ? 0.35 : 1, () => g.rr(TX(prevT), yb, Math.max(0, TX(e[0]) - TX(prevT)), 14, 0, scol[prevS]));
        prevT = e[0]; if (e[3]) prevS = e[3];
      });
      g.rr(PAD, yb, W, 14, 3, null, c.line, 1.5);
      FSM_EV.forEach(e => g.line(TX(e[0]), yb - 5, TX(e[0]), yb, { c: e[0] <= t ? c.ink : c.line, w: 1.5 }));
      g.line(TX(t), yb - 7, TX(t), yb + 20, { c: c.ink, w: 1.5, d: [3, 3] });

      // 최근 이벤트 기록
      const yl = 274;
      g.text('이벤트 기록', PAD, yl, { s: 12, c: c.mute });
      if (!past.length) g.text('아직 아무 일도 없어요. 대기 상태에서 시작해요', PAD, yl + 22, { s: 12, c: c.mute });
      past.slice(-3).forEach((e, i, arr) => {
        const newest = i === arr.length - 1, yy = yl + 22 + i * 22;
        const msg = e[3] ? 'Exit(' + FSM_NAME[e[2]] + ') → Enter(' + FSM_NAME[e[3]] + ')' : '전환 규칙이 없어 무시';
        g.text(e[0].toFixed(1) + '초  ' + e[1], PAD, yy, { s: 12, w: newest ? 700 : 500, c: newest ? c.ink : c.mute });
        g.text(msg, g.W - PAD, yy, { a: 'right', s: 12, w: newest ? 700 : 500, c: !e[3] ? c.pink : newest ? c.ink : c.mute });
      });
    },
  };

  // =============================================================================
  // 엔진: 캔버스 크기 맞추기, 재생 루프, 컨트롤
  // =============================================================================
  function mount(fig) {
    if (fig._an) return fig._an;
    const def = DEFS[fig.dataset.k];
    if (!def) return null;
    let opt = {};
    try { opt = JSON.parse(fig.dataset.o || '{}'); } catch (e) { /* 옵션 없이 진행 */ }
    const cv = fig.querySelector('canvas'), ctx = cv.getContext('2d'), bar = fig.querySelector('.an-bar');
    const s = { t: 0, p: {}, mode: null, opt, data: null, W: 0, H: 0, d: 1, col: null, playing: false, rate: 1 };
    const P = def.params || [];
    P.forEach(q => { s.p[q.id] = opt[q.id] !== undefined ? opt[q.id] : q.list ? q.list[q.val] : q.val; });
    if (def.modes) s.mode = def.modes.some(m => m[0] === opt.mode) ? opt.mode : def.modes[0][0];
    const dur = () => typeof def.dur === 'function' ? def.dur(s) : (def.dur || 0);
    const prep = () => { s.data = def.init ? def.init(s) : null; if (s.t > dur()) s.t = dur(); };

    // --- 컨트롤 만들기 ---
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
    let bPlay, bSeek, bRate;
    const hasTime = () => dur() > 0;
    prep();
    if (hasTime()) {
      const row = el('div', 'an-row');
      bPlay = el('button', 'an-play', '▶ 재생');
      const bReset = el('button', 'an-reset', '처음으로'); bReset.setAttribute('aria-label', '처음으로 되감기');
      row.append(bPlay, bReset);
      if (def.fps) {
        const bp = el('button', 'an-step', '◀ 한 칸'), bn = el('button', 'an-step', '한 칸 ▶');
        bp.setAttribute('aria-label', '한 칸 뒤로'); bn.setAttribute('aria-label', '한 칸 앞으로');
        const stepTo = dir => { pause(); s.t = clamp((Math.floor(s.t * def.fps + 1e-6) + dir) / def.fps, 0, dur()); draw(true); };
        bp.addEventListener('click', () => stepTo(-1)); bn.addEventListener('click', () => stepTo(1));
        row.append(bp, bn);
      }
      bSeek = el('input', 'an-seek'); bSeek.type = 'range'; bSeek.min = 0; bSeek.max = 1000; bSeek.value = 0; bSeek.setAttribute('aria-label', '시간 이동');
      bRate = el('button', 'an-rate', '1×'); bRate.setAttribute('aria-label', '재생 속도 바꾸기');
      row.append(bSeek, bRate);
      bar.append(row);
      bPlay.addEventListener('click', () => s.playing ? pause() : play());
      bReset.addEventListener('click', () => { pause(); s.t = 0; draw(true); });
      bSeek.addEventListener('input', () => { pause(); s.t = bSeek.value / 1000 * dur(); draw(true); });
      bRate.addEventListener('click', () => { s.rate = s.rate === 1 ? 2 : s.rate === 2 ? 0.5 : 1; bRate.textContent = (s.rate === 0.5 ? '0.5' : s.rate) + '×'; });
    }
    const sliders = {};
    if (P.length || def.modes || def.presets) {
      const row = el('div', 'an-row an-params');
      P.forEach(q => {
        const lab = el('label', 'an-p'), cap = el('span'), val = el('b'), inp = el('input');
        cap.append(q.label + ' ', val); inp.type = 'range';
        if (q.list) { inp.min = 0; inp.max = q.list.length - 1; inp.step = 1; inp.value = Math.max(0, q.list.indexOf(s.p[q.id])); }
        else { inp.min = q.min; inp.max = q.max; inp.step = q.step; inp.value = s.p[q.id]; }
        const show = () => { val.textContent = s.p[q.id] + (q.unit || ''); };
        inp.addEventListener('input', () => { s.p[q.id] = q.list ? q.list[+inp.value] : +inp.value; show(); prep(); draw(true); });
        sliders[q.id] = { inp, show, q }; show();
        lab.append(cap, inp); row.append(lab);
      });
      const row2 = (def.modes || def.presets) && P.length ? el('div', 'an-row') : row;
      if (def.modes) {
        const seg = el('div', 'an-seg'); seg.setAttribute('role', 'group');
        def.modes.forEach(m => {
          const b = el('button', '', m[1]); b.setAttribute('aria-pressed', String(m[0] === s.mode));
          b.addEventListener('click', () => { s.mode = m[0]; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); pause(); s.t = 0; prep(); draw(true); });
          seg.append(b);
        });
        row2.append(seg);
      }
      (def.presets || []).forEach(pr => {
        const b = el('button', 'an-preset', pr[0]);
        b.addEventListener('click', () => { Object.keys(pr[1]).forEach(id => { s.p[id] = pr[1][id]; if (sliders[id]) { const q = sliders[id].q; sliders[id].inp.value = q.list ? q.list.indexOf(pr[1][id]) : pr[1][id]; sliders[id].show(); } }); prep(); draw(true); });
        row2.append(b);
      });
      bar.append(row);
      if (row2 !== row) bar.append(row2);
    }

    // --- 그리기 ---
    function size() {
      const w = Math.max(280, Math.floor(cv.parentElement.clientWidth || 600));
      const h = typeof def.h === 'function' ? def.h(w, s) : def.h, d = window.devicePixelRatio || 1;
      if (s.W !== w || s.H !== h || s.d !== d) { s.W = w; s.H = h; s.d = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.height = h + 'px'; }
    }
    function draw(fresh) {
      size();
      if (fresh || !s.col) s.col = theme(fig);
      ctx.setTransform(s.d, 0, 0, s.d, 0, 0); ctx.clearRect(0, 0, s.W, s.H);
      def.draw(new G(ctx, s.W, s.H, s.col), s, s.t);
      if (bPlay) {
        const end = s.t >= dur() - 1e-6;
        bPlay.textContent = s.playing ? '❚❚ 멈춤' : end ? '↻ 다시 보기' : '▶ 재생';
        bSeek.value = Math.round(s.t / dur() * 1000);
      }
    }
    let raf = 0, last = 0, tick = 0;
    function frame(now) {
      if (!s.playing) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      s.t += dt * s.rate * (def.rate || 1);
      if (s.t >= dur()) { s.t = dur(); s.playing = false; }
      draw(++tick % 60 === 0);
      if (s.playing) raf = requestAnimationFrame(frame);
    }
    function play() { if (!hasTime()) return; if (s.t >= dur() - 1e-6) s.t = 0; s.playing = true; last = performance.now(); raf = requestAnimationFrame(frame); draw(true); }
    function pause() { if (!s.playing) return; s.playing = false; cancelAnimationFrame(raf); draw(true); }

    const ro = window.ResizeObserver ? new ResizeObserver(() => draw(true)) : null;
    if (ro) ro.observe(cv.parentElement);
    const io = window.IntersectionObserver ? new IntersectionObserver(es => { if (!es[0].isIntersecting) pause(); }) : null;   // 화면 밖이면 멈춘다
    if (io) io.observe(fig);
    const an = { def, state: s, dur, play, pause, seek(t) { s.t = clamp(t, 0, dur()); draw(true); }, redraw() { draw(true); },
      destroy() { pause(); if (ro) ro.disconnect(); if (io) io.disconnect(); live.delete(an); fig._an = null; } };
    fig._an = an; live.add(an);
    draw(true);
    return an;
  }

  window.ANIM_KINDS = Object.keys(DEFS);
  window.initAnims = root => { (root || document).querySelectorAll('figure.anim').forEach(mount); };
  window.stopAnims = () => { Array.from(live).forEach(a => a.destroy()); };
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const re = () => live.forEach(a => a.redraw());
    if (mq.addEventListener) mq.addEventListener('change', re);
  }
})();
