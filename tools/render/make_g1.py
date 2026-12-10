"""그래픽스 강의 1차 이미지: 내적, 외적, 투영, 깊이, 블렌딩, 밉맵, 노멀 맵"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from render import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'img')
os.makedirs(OUT, exist_ok=True)
BG = np.array([0.93, 0.94, 0.95])
PANEL = (380, 285)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- 내적 ----------
def dot_panels():
    W, H = PANEL
    ys, xs = np.mgrid[0:H, 0:W] + 0.5
    x = (xs - W / 2) / (H * 0.38); y = -(ys - H / 2) / (H * 0.38)
    r2 = x * x + y * y; m = r2 < 1
    N = np.dstack([x, y, np.sqrt(np.clip(1 - r2, 0, 1))])
    L = norm(np.array([-0.65, 0.6, 0.45]))
    d = N @ L
    # ① 조명
    a = Raster(W, H, BG).color
    alb = np.array([0.90, 0.28, 0.45])
    a[m] = lambert(N[m], L, alb, 0.12)
    im1 = Image.fromarray((a * 255).astype(np.uint8))
    dr = ImageDraw.Draw(im1)
    cx, cy = W / 2, H / 2; R = H * 0.38
    sx, sy = cx + L[0] * R * 1.75, cy - L[1] * R * 1.75
    dr.line((sx, sy, cx + L[0] * R * 1.1, cy - L[1] * R * 1.1), fill=(232, 150, 40), width=3)
    dr.ellipse((sx - 15, sy - 15, sx + 15, sy + 15), fill=(253, 226, 170))
    dr.ellipse((sx - 10, sy - 10, sx + 10, sy + 10), fill=(245, 168, 50))
    im1 = label(im1, '① 밝기 = max(0, N·L)', pos=(10, H - 44))
    # ② 부호
    b = Raster(W, H, BG).color
    pos = np.array([0.97, 0.56, 0.18]); neg = np.array([0.14, 0.42, 0.78])
    dm = d[m]
    col = np.where(dm[:, None] > 0, pos * (0.35 + 0.65 * dm[:, None]), neg * (0.35 + 0.65 * -dm[:, None]))
    col[np.abs(dm) < 0.025] = 1.0
    b[m] = col
    im2 = label(Image.fromarray((b * 255).astype(np.uint8)), '② 주황: N·L > 0 / 파랑: N·L < 0', pos=(10, H - 44))
    # ③ 스포트라이트 (위에서 내려다본 바닥)
    fx = (xs - W / 2) / (W / 2) * 4.0; fz = (ys - H / 2) / (H / 2) * 3.0
    P = np.dstack([fx, np.zeros_like(fx), fz])
    S = np.array([-1.2, 3.0, -0.6]); D = norm(np.array([0.55, -1.0, 0.35]))
    Ld = norm(P - S)
    cosang = Ld @ D
    inner, outer = np.cos(np.radians(22)), np.cos(np.radians(26))
    spot = smooth(outer, inner, cosang)
    ndl = np.clip(-Ld[..., 1], 0, 1)
    chk = ((np.floor(fx) + np.floor(fz)) % 2)[..., None]
    base = np.array([0.86, 0.91, 0.93]) * (0.94 + 0.06 * chk)
    lit = (0.08 + 0.92 * spot * ndl)[..., None]
    c = np.array([0.07, 0.17, 0.22]) * (1 - lit) + base * np.array([1.0, 0.95, 0.84]) * lit
    im3 = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8))
    im3 = label(im3, '③ 스포트라이트: 방향 내적 > cos 26°', pos=(10, H - 44))
    save(row([im1, im2, im3]), os.path.join(OUT, 'dot.webp'))


# ---------- 외적 ----------
def cross_panels():
    W, H = PANEL; SS = 3
    view = look_at((0, 0.6, 3.2), (0, 0, 0)); proj = perspective(45, W / H, 0.1, 50); VP = proj @ view
    L = (-0.7, 0.8, 0.6)
    imgs = []
    for mode in ('arrows', 'flat', 'smooth'):
        sph = uv_sphere(12, 7, 1.0)
        sph.flat = mode != 'smooth'
        r = Raster(W * SS, H * SS, BG)
        r.draw(sph, VP, lambda P, N, UV, t: lambert(N, L, (0.13, 0.55, 0.58), 0.15))
        img = r.image(SS)
        if mode == 'arrows':
            dr = ImageDraw.Draw(img)
            def proj_pt(p):
                c = VP @ np.r_[p, 1]; n = c[:3] / c[3]
                return ((n[0] * 0.5 + 0.5) * W, (1 - (n[1] * 0.5 + 0.5)) * H)
            for (a, b, c) in sph.T:
                pa, pb, pc = sph.P[a], sph.P[b], sph.P[c]
                n = np.cross(pb - pa, pc - pa)
                if np.linalg.norm(n) < 1e-9: continue
                n = norm(n); ctr = (pa + pb + pc) / 3
                if np.dot(n, norm(np.array([0, 0.6, 3.2]) - ctr)) < 0.25: continue
                p0, p1 = proj_pt(ctr), proj_pt(ctr + n * 0.32)
                dr.line((p0, p1), fill=(232, 51, 109), width=2)
                dr.ellipse((p1[0] - 2, p1[1] - 2, p1[0] + 2, p1[1] + 2), fill=(232, 51, 109))
            img = label(img, '① 외적으로 구한 면 법선')
        elif mode == 'flat':
            img = label(img, '② 면 법선으로 조명 (플랫)')
        else:
            img = label(img, '③ 꼭짓점 법선 보간 (스무스)')
        imgs.append(img)
    save(row(imgs), os.path.join(OUT, 'cross.webp'))


# ---------- 투영 ----------
FLOOR = np.array([0.80, 0.86, 0.89])


def floor_shade(L, amb=0.3):
    return lambda P, N, UV, t: lambert(N, L, FLOOR * (0.94 + 0.06 * ((np.floor(UV[:, 0]) + np.floor(UV[:, 1])) % 2))[:, None], amb, spec=0)


def cube_scene(r, VP, L=(-0.5, 0.9, 0.4)):
    cols = [(0.90, 0.28, 0.45), (0.13, 0.55, 0.58), (0.96, 0.66, 0.20)]
    cubes = []
    for i, z in enumerate((-4, -1.5, 1)):
        for j, x in enumerate((-2.2, 0, 2.2)):
            cubes.append((box(1, 1, 1).transformed(translate(x, 0, z) @ rot_y(25)), cols[(i + j) % 3]))
    r.add_casters([m for m, _ in cubes], L)
    r.draw(plane(14, 14, -0.5, 7), VP, floor_shade(L))
    for m, col in cubes:
        r.draw(m, VP, lambda P, N, UV, t, col=col: lambert(N, L, col, 0.25))


def proj_panels():
    W, H = PANEL; SS = 3
    view = look_at((0, 3.2, 6.5), (0, -0.3, -1.2))
    imgs = []
    for name, proj in [('① 원근 투영 (시야각 50°)', perspective(50, W / H, 0.1, 60)),
                       ('② 직교 투영', ortho(4.6 * W / H, 4.6, 0.1, 60)),
                       ('③ 원근 투영 (시야각 100°)', perspective(100, W / H, 0.1, 60))]:
        r = Raster(W * SS, H * SS, BG)
        cube_scene(r, proj @ view)
        imgs.append(label(r.image(SS), name))
    save(row(imgs), os.path.join(OUT, 'proj.webp'))


# ---------- 깊이 ----------
def depth_panels():
    W, H = PANEL; SS = 3
    view = look_at((0, 1.6, 5), (0, 0.2, 0)); proj = perspective(45, W / H, 1.0, 12); VP = proj @ view
    L = (-0.6, 0.9, 0.5)
    sph = uv_sphere(40, 20, 0.85).transformed(translate(-0.45, 0.3, 1.1))
    bx = box(1.7, 1.7, 1.7).transformed(translate(0.55, 0.35, -0.6) @ rot_y(30))
    fl = plane(12, 12, -0.5, 6)
    fshade = lambda P, N, UV, t: lambert(N, L, FLOOR, 0.3, spec=0)
    sshade = lambda P, N, UV, t: lambert(N, L, (0.90, 0.28, 0.45), 0.2)
    bshade = lambda P, N, UV, t: lambert(N, L, (0.13, 0.55, 0.58), 0.25)
    r1 = Raster(W * SS, H * SS, BG); r1.add_casters([sph, bx], L)
    r1.draw(fl, VP, fshade); r1.draw(sph, VP, sshade, depth_test=False); r1.draw(bx, VP, bshade, depth_test=False)
    r2 = Raster(W * SS, H * SS, BG); r2.add_casters([sph, bx], L)
    r2.draw(fl, VP, fshade); r2.draw(sph, VP, sshade); r2.draw(bx, VP, bshade)
    d = r2.depth.copy(); inf = ~np.isfinite(d)
    n, f = 1.0, 12.0
    lin = (2 * n * f) / (f + n - np.where(inf, 1, d) * (f - n))        # NDC z → 눈 공간 거리
    g = 1 - np.clip((lin - 3) / 6, 0, 1); g[inf] = 0
    r3 = Raster(W * SS, H * SS, BG); slate = np.array([0.05, 0.14, 0.18]); r3.color = slate * (1 - g[..., None]) + np.array([0.98, 0.99, 1.0]) * g[..., None]
    save(row([label(r1.image(SS), '① 깊이 테스트 없이 구 → 상자 순서'),
              label(r2.image(SS), '② 깊이 테스트 켬'),
              label(r3.image(SS), '③ 깊이 버퍼 (가까울수록 밝게)')]), os.path.join(OUT, 'depth.webp'))


# ---------- 블렌딩 ----------
def blend_panels():
    W, H = PANEL; SS = 3
    view = look_at((0, 1.2, 5), (0, 0.4, 0)); proj = perspective(45, W / H, 0.5, 30); VP = proj @ view
    L = (-0.5, 0.9, 0.6)
    fl = plane(12, 12, -0.5, 6)
    fshade = floor_shade(L)
    back = box(1.2, 2.2, 0.4).transformed(translate(0.9, 0.6, -2.2))
    near = quad(2.0, 1.6).transformed(translate(-0.35, 0.5, 0.8))
    far = quad(2.0, 1.6).transformed(translate(0.45, 0.75, -0.6))
    red = lambda P, N, UV, t: np.tile([0.92, 0.20, 0.32], (len(P), 1))
    blue = lambda P, N, UV, t: np.tile([0.10, 0.48, 0.80], (len(P), 1))
    def base():
        r = Raster(W * SS, H * SS, BG)
        r.draw(fl, VP, fshade)
        return r
    r1 = base(); r1.draw(near, VP, red, alpha=0.55, cull=False); r1.draw(far, VP, blue, alpha=0.55, cull=False)
    r2 = base(); r2.draw(near, VP, red, alpha=0.55, cull=False, depth_write=False); r2.draw(far, VP, blue, alpha=0.55, cull=False, depth_write=False)
    r3 = base(); r3.draw(far, VP, blue, alpha=0.55, cull=False, depth_write=False); r3.draw(near, VP, red, alpha=0.55, cull=False, depth_write=False)
    save(row([label(r1.image(SS), '① 앞 → 뒤, 깊이 쓰기 켬'),
              label(r2.image(SS), '② 앞 → 뒤, 깊이 쓰기 끔'),
              label(r3.image(SS), '③ 뒤 → 앞 (올바른 순서)')]), os.path.join(OUT, 'blend.webp'))


# ---------- 밉맵 ----------
def make_checker(n=512, checks=16):
    t = (np.arange(n) * checks // n)
    c = ((t[None, :] + t[:, None]) % 2).astype(float)
    return c


def mip_chain(tex):
    ch = [tex]
    while ch[-1].shape[0] > 1:
        a = ch[-1]
        ch.append((a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4)
    return ch


def bilinear(tex, u, v):
    n = tex.shape[0]
    x = u * n - 0.5; y = v * n - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    fx = x - x0; fy = y - y0
    g = lambda yy, xx: tex[yy % n, xx % n]
    return (g(y0, x0) * (1 - fx) * (1 - fy) + g(y0, x0 + 1) * fx * (1 - fy) +
            g(y0 + 1, x0) * (1 - fx) * fy + g(y0 + 1, x0 + 1) * fx * fy)


def mip_panels():
    W, H = 380, 285
    ys, xs = np.mgrid[0:H, 0:W] + 0.5
    eye = np.array([0, 1.4, 0]); f = norm(np.array([0, -0.32, -1])); rgt = np.array([1.0, 0, 0]); up = np.cross(rgt, f)
    t = np.tan(np.radians(30))
    dx = ((xs / W) * 2 - 1) * t * W / H; dy = (1 - (ys / H) * 2) * t
    D = norm(f + dx[..., None] * rgt + dy[..., None] * up)
    hit = D[..., 1] < -1e-4
    s = np.where(hit, -eye[1] / np.where(hit, D[..., 1], -1), 0)
    X = eye[0] + D[..., 0] * s; Z = eye[2] + D[..., 2] * s
    U = X / 8; V = Z / 8
    tex = make_checker(512, 16); ch = mip_chain(tex); n = 512
    # 화면 픽셀당 텍셀 변화량 → 밉 레벨
    dudx = np.gradient(U * n, axis=1); dvdx = np.gradient(V * n, axis=1)
    dudy = np.gradient(U * n, axis=0); dvdy = np.gradient(V * n, axis=0)
    rho = np.maximum(np.hypot(dudx, dvdx), np.hypot(dudy, dvdy))
    lod = np.clip(np.log2(np.maximum(rho, 1e-6)), 0, len(ch) - 1)
    sky = np.array([0.86, 0.9, 0.95])
    # ① 밉맵 없이 최근접 샘플링
    tx = (np.floor(U * n).astype(int)) % n; ty = (np.floor(V * n).astype(int)) % n
    c1 = tex[ty, tx]
    # ② 삼선형(밉맵) 필터링
    l0 = np.floor(lod).astype(int); fr = lod - l0
    c2 = np.zeros_like(U)
    for L in range(len(ch)):
        sel = (l0 == L) & hit
        if not sel.any(): continue
        a = bilinear(ch[L], U[sel], V[sel])
        b = bilinear(ch[min(L + 1, len(ch) - 1)], U[sel], V[sel])
        c2[sel] = a * (1 - fr[sel]) + b * fr[sel]
    dark, light = np.array([0.10, 0.20, 0.25]), np.array([0.94, 0.97, 0.98])
    k = (ys / H)[..., None]
    skyg = np.array([0.97, 0.99, 1.0]) * (1 - k) + np.array([0.86, 0.92, 0.95]) * k
    def compose(c):
        img = skyg.copy()
        img[hit] = dark * (1 - c[hit][:, None]) + light * c[hit][:, None]
        return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    pal = np.array([[0.90, 0.22, 0.32], [0.96, 0.48, 0.30], [0.97, 0.72, 0.28], [0.55, 0.78, 0.52], [0.18, 0.62, 0.62], [0.20, 0.44, 0.72], [0.34, 0.30, 0.62], [0.45, 0.50, 0.55]])
    c3 = skyg.copy()
    li = np.clip(np.floor(lod), 0, len(pal) - 1).astype(int)
    shade = (0.82 + 0.18 * tex[ty, tx])
    c3[hit] = pal[li[hit]] * shade[hit][:, None]
    im3 = Image.fromarray((np.clip(c3, 0, 1) * 255).astype(np.uint8))
    save(row([label(compose(c1), '① 밉맵 없음 (원본에서 한 점)'), label(compose(c2), '② 밉맵 + 삼선형 필터링'),
              label(im3, '③ 사용된 밉 레벨 (빨강 = 0)')]), os.path.join(OUT, 'mip.webp'))


# ---------- 노멀 맵 ----------
def normal_panels():
    W, H = PANEL
    ys, xs = np.mgrid[0:H, 0:W] + 0.5
    u = xs / W * 6; v = ys / H * 4.5                      # 벽돌 좌표
    row_i = np.floor(v); off = (row_i % 2) * 0.5
    bu = (u + off) % 1.0; bv = v % 1.0
    edge = np.minimum(np.minimum(bu, 1 - bu) * 2.0, np.minimum(bv, 1 - bv) * 1.0)
    rng = np.random.default_rng(7)
    noise = rng.normal(0, 1, (H // 3 + 2, W // 3 + 2))
    noise = np.array(Image.fromarray(((noise - noise.min()) / (np.ptp(noise)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)) / 255.0
    height = smooth(0.02, 0.09, edge) * 1.0 + (noise - 0.5) * 0.25
    gy, gx = np.gradient(height)
    k = 9.0
    N = norm(np.dstack([-gx * k, gy * k, np.ones_like(gx)]))
    mortar = edge < 0.05
    albedo = np.where(mortar[..., None], np.array([0.78, 0.76, 0.72]), np.array([0.72, 0.38, 0.30]))
    P = np.dstack([(xs - W / 2) / H * 2, -(ys - H / 2) / H * 2, np.zeros_like(xs)])
    Lp = np.array([-2.4, 0.6, 0.55])
    L = norm(Lp - P)
    def shade(Nm):
        d = np.clip(np.sum(Nm * L, -1), 0, 1)
        return albedo * (0.12 + 0.88 * d[..., None])
    flat = np.dstack([np.zeros_like(xs), np.zeros_like(xs), np.ones_like(xs)])
    i1 = Image.fromarray((np.clip(shade(flat), 0, 1) * 255).astype(np.uint8))
    i2 = Image.fromarray((np.clip(shade(N), 0, 1) * 255).astype(np.uint8))
    i3 = Image.fromarray(((N * 0.5 + 0.5) * 255).astype(np.uint8))
    save(row([label(i1, '① 노멀 맵 없음 (평평한 법선)'), label(i2, '② 노멀 맵 적용'), label(i3, '③ 노멀 맵 텍스처 (xyz → RGB)')]),
         os.path.join(OUT, 'normalmap.webp'))


if __name__ == '__main__':
    which = sys.argv[1:] or ['dot', 'cross', 'proj', 'depth', 'blend', 'mip', 'normal']
    for w in which:
        globals()[w + '_panels']()
        print('ok', w)
