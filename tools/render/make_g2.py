"""그래픽스 강의 2차 이미지: 섀도 맵, PBR, 디퍼드, 프러스텀/오클루전, Slerp"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from render import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'img')
BG = np.array([0.93, 0.94, 0.95])
PANEL = (380, 285)


def tonemap(c):
    c = np.maximum(c, 0)
    c = c / (1 + c)
    return np.clip(c, 0, 1) ** (1 / 2.2)


# ---------- 섀도 맵 ----------
def shadow_panels():
    W, H = PANEL; SS = 3
    Ld = norm(np.array([-0.55, -1.0, -0.35]))           # 빛이 진행하는 방향
    meshes = [plane(10, 10, -0.5, 5, n=30),
              box(1.2, 1.6, 1.2).transformed(translate(-0.6, 0.3, 0.2) @ rot_y(25)),
              uv_sphere(32, 16, 0.6).transformed(translate(1.2, 0.1, 0.9))]
    cols = [(0.80, 0.86, 0.89), (0.13, 0.55, 0.58), (0.90, 0.28, 0.45)]
    # 1) 빛에서 본 깊이 = 섀도 맵
    LV = look_at(-Ld * 10, (0, 0, 0), (0, 1, 0))
    LP = ortho(4.2, 4.2, 1, 25)
    LVP = LP @ LV
    SM = 96
    sr = Raster(SM, SM, (0, 0, 0))
    for m in meshes:
        sr.draw(m, LVP, lambda P, N, UV, t: np.zeros((len(P), 3)), cull=False)
    smap = sr.depth
    view = look_at((3.2, 3.4, 5.2), (0, 0, 0)); proj = perspective(42, W / H, 0.5, 30); VP = proj @ view

    def render(bias):
        r = Raster(W * SS, H * SS, BG)
        for m, col in zip(meshes, cols):
            def shade(P, N, UV, t, col=col):
                c = np.c_[P, np.ones(len(P))] @ LVP.T
                nd = c[:, :3] / c[:, 3:4]
                tx = np.clip(((nd[:, 0] * 0.5 + 0.5) * SM).astype(int), 0, SM - 1)
                ty = np.clip(((1 - (nd[:, 1] * 0.5 + 0.5)) * SM).astype(int), 0, SM - 1)
                lit = (nd[:, 2] - bias) <= smap[ty, tx] + 1e-12
                return lambert(N, -Ld, col, 0.25, spec=0.15 if col != cols[0] else 0) * (0.45 + 0.55 * lit)[:, None]
            r.draw(m, VP, shade)
        return r.image(SS)
    d = smap.copy(); fin = np.isfinite(d)
    g = np.zeros_like(d); g[fin] = 1 - (d[fin] - d[fin].min()) / (np.ptp(d[fin]) + 1e-9)
    slate = np.array([0.05, 0.14, 0.18]); gm = slate * (1 - g[..., None]) + np.array([0.98, 0.99, 1.0]) * g[..., None]
    im1 = Image.fromarray((gm * 255).astype(np.uint8)).resize((H, H), Image.NEAREST).convert('RGB')
    canvas = Image.new('RGB', (W, H), (13, 36, 46)); canvas.paste(im1, ((W - H) // 2, 0))
    save(row([label(canvas, '① 빛에서 본 깊이 (섀도 맵 96×96)'),
              label(render(0.0), '② 바이어스 없음: 그림자 여드름'),
              label(render(0.012), '③ 바이어스 적용')]), os.path.join(OUT, 'shadow.webp'))


# ---------- PBR ----------
def ggx_sphere(S, albedo, metal, rough, L, env=True):
    ys, xs = np.mgrid[0:S, 0:S] + 0.5
    x = (xs - S / 2) / (S * 0.44); y = -(ys - S / 2) / (S * 0.44)
    r2 = x * x + y * y; m = r2 < 1
    N = np.dstack([x, y, np.sqrt(np.clip(1 - r2, 0, 1))])[m]
    V = np.array([0, 0, 1.0]); L = norm(np.asarray(L, float)); Hh = norm(L + V)
    NL = np.clip(N @ L, 0, 1); NV = np.clip(N @ V, 1e-4, 1); NH = np.clip(N @ Hh, 0, 1); VH = np.clip(V @ Hh, 0, 1)
    a = max(rough, 0.04) ** 2
    D = a * a / (np.pi * (NH ** 2 * (a * a - 1) + 1) ** 2)
    k = (rough + 1) ** 2 / 8
    G = (NL / (NL * (1 - k) + k)) * (NV / (NV * (1 - k) + k))
    albedo = np.asarray(albedo, float)
    F0 = 0.04 * (1 - metal) + albedo * metal
    F = F0 + (1 - F0) * (1 - VH) ** 5
    spec = (D * G / (4 * NL * NV + 1e-4))[:, None] * F
    kd = (1 - F) * (1 - metal)
    diff = kd * albedo / np.pi
    col = (diff + spec) * (NL[:, None] * 3.2)
    if env:
        R = norm(2 * (N @ V)[:, None] * N - V)
        sky = np.array([1.0, 1.0, 1.05]); ground = np.array([0.6, 0.55, 0.48])
        e = np.where(R[:, 1:2] > 0, sky, ground)
        blur = rough
        e = e * (1 - blur) + np.array([0.5, 0.5, 0.52]) * blur
        Fe = F0 + (1 - F0) * (1 - NV[:, None]) ** 5 * (1 - rough)
        col += e * Fe * (1 - rough * 0.7) * 0.9 + albedo * (1 - metal) * 0.06
    out = np.ones((S, S, 3)) * BG
    out[m] = tonemap(col * 1.9)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


def pbr_panel():
    S = 150; roughs = [0.1, 0.3, 0.5, 0.7, 0.9]
    rows_def = [('비금속 (플라스틱)', (0.8, 0.12, 0.14), 0.0), ('금속 (금)', (1.0, 0.77, 0.34), 1.0)]
    lw, th = 160, 36
    W = lw + S * len(roughs); H = th + S * len(rows_def)
    img = Image.new('RGB', (W, H), tuple(int(c * 255) for c in BG))
    dr = ImageDraw.Draw(img)
    f = font(16)
    for i, r in enumerate(roughs):
        dr.text((lw + i * S + S / 2, th / 2), f'거칠기 {r}', font=f, fill=(40, 44, 52), anchor='mm')
    for j, (name, alb, met) in enumerate(rows_def):
        dr.text((10, th + j * S + S / 2), name, font=f, fill=(40, 44, 52), anchor='lm')
        for i, r in enumerate(roughs):
            img.paste(ggx_sphere(S, alb, met, r, (-0.5, 0.6, 0.8)), (lw + i * S, th + j * S))
    save(img, os.path.join(OUT, 'pbr.webp'))


# ---------- 디퍼드: G-버퍼 ----------
def deferred_panels():
    W, H = 300, 225; SS = 3
    view = look_at((0, 4.5, 7), (0, 0, 0)); proj = perspective(45, W / H, 0.5, 30); VP = proj @ view
    rng = np.random.default_rng(3)
    fl = plane(12, 12, -0.5, 6, n=24); fl.fade = False                 # G-버퍼는 데이터라 페이드 없이
    objs = [(fl, (0.78, 0.83, 0.86))]
    for i in range(7):
        x, z = rng.uniform(-3, 3), rng.uniform(-3, 2)
        c = [(0.90, 0.28, 0.45), (0.13, 0.55, 0.58), (0.96, 0.66, 0.20), (0.55, 0.62, 0.68)][i % 4]
        m = box(0.9, rng.uniform(0.8, 2.0), 0.9).transformed(translate(x, 0.3, z) @ rot_y(rng.uniform(0, 90))) if i % 2 else uv_sphere(24, 12, 0.55).transformed(translate(x, 0.05, z))
        objs.append((m, c))
    lo, hi = np.array([-7, -1, -7.0]), np.array([7, 4, 7.0])
    def gpass(kind):
        r = Raster(W * SS, H * SS, (0.05, 0.14, 0.18))
        for m, c in objs:
            if kind == 'albedo': f = lambda P, N, UV, t, c=c: np.tile(c, (len(P), 1))
            elif kind == 'normal': f = lambda P, N, UV, t: N * 0.5 + 0.5
            else: f = lambda P, N, UV, t: (P - lo) / (hi - lo)
            r.draw(m, VP, f)
        return r
    ra, rn, rp = gpass('albedo'), gpass('normal'), gpass('pos')
    valid = np.isfinite(rp.depth)
    A = ra.color; Nn = rn.color * 2 - 1; Pw = rp.color * (hi - lo) + lo
    lights = [(np.array([rng.uniform(-4, 4), rng.uniform(0.2, 1.2), rng.uniform(-4, 3)]), np.array(c))
              for c in [(1, 0.3, 0.3), (0.3, 1, 0.4), (0.3, 0.5, 1), (1, 0.8, 0.3), (0.9, 0.3, 1), (0.3, 1, 1)] * 3]
    acc = np.zeros_like(A)
    for lp, lc in lights:
        Lv = lp - Pw; d2 = np.sum(Lv * Lv, -1, keepdims=True); Ln = Lv / np.sqrt(d2 + 1e-9)
        ndl = np.clip(np.sum(Nn * Ln, -1, keepdims=True), 0, 1)
        acc += A * lc * ndl * (2.2 / (1 + d2 * 0.9))
    acc += A * 0.06
    slate = np.array([0.05, 0.14, 0.18])
    fin = np.where(valid[..., None], tonemap(acc), slate)
    depth = rp.depth.copy(); z = np.zeros_like(depth)
    z[valid] = 1 - (depth[valid] - depth[valid].min()) / (np.ptp(depth[valid]) + 1e-9)
    def im(a): return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    zc = np.where(valid[..., None], slate * (1 - z[..., None]) + 0.98 * z[..., None], slate)
    save(row([label(im(A), '① 알베도', size=15), label(im(rn.color), '② 법선', size=15),
              label(im(zc), '③ 깊이', size=15), label(im(fin), '④ 조명 18개 합성', size=15)], gap=8),
         os.path.join(OUT, 'deferred.webp'))


# ---------- 프러스텀 / 오클루전 ----------
def frustum_panels():
    W, H = PANEL; SS = 3
    objs = [(-2.6, -3.0), (0.2, -3.8), (2.2, -2.2), (-0.6, -1.0), (3.4, -0.6), (-5.6, -1.2), (5.9, -3.2), (-2.9, 1.9), (0.2, -6.8)]
    wall = (0.2, -5.4, 3.2)                              # 오클루전용 벽 (x, z, 폭)
    cam = np.array([0, 1.5, 4.0]); fov = 60
    view = look_at(cam, (0, 0.6, -2)); proj = perspective(fov, W / H, 0.5, 40); VP = proj @ view
    def inside(x, z):
        c = VP @ np.array([x, 0.3, z, 1]); return c[3] > 0 and abs(c[0]) <= c[3] * 1.05 and abs(c[1]) <= c[3] * 1.05
    occluded = lambda x, z: abs(x - wall[0]) < wall[2] / 2 - 0.3 and z < wall[1]
    # ① 위에서 본 그림 (1m = 19px)
    S = 17; ox, oz = W / 2, H - 26
    P = lambda x, z: (ox + x * S, oz + (z - cam[2]) * S)
    img = Image.new('RGB', (W, H), (238, 240, 243)); dr = ImageDraw.Draw(img)
    cx, cy = P(cam[0], cam[2])
    hh = np.arctan(np.tan(np.radians(fov / 2)) * W / H)    # 가로 반각
    far = 15.5
    tip = lambda sg: (cx + np.sin(sg * hh) * far * S, cy - np.cos(hh) * far * S)
    dr.polygon([(cx, cy), tip(-1), tip(1)], fill=(252, 226, 234))
    for sg in (-1, 1): dr.line((cx, cy) + tip(sg), fill=(232, 51, 109), width=2)
    wx, wz = P(wall[0], wall[1])
    dr.rectangle((wx - wall[2] / 2 * S, wz - 4, wx + wall[2] / 2 * S, wz + 4), fill=(60, 62, 70))
    f = font(13)
    for x, z in objs:
        px, pz = P(x, z)
        col = (170, 172, 178) if not inside(x, z) else (124, 104, 230) if occluded(x, z) else (15, 133, 128)
        dr.rounded_rectangle((px - 9, pz - 9, px + 9, pz + 9), 3, fill=col)
    dr.ellipse((cx - 7, cy - 7, cx + 7, cy + 7), fill=(232, 51, 109))
    dr.text((cx + 12, cy), '카메라', font=f, fill=(40, 40, 48), anchor='lm')
    dr.text((wx + wall[2] / 2 * S + 6, wz), '벽', font=f, fill=(40, 40, 48), anchor='lm')
    lg = [((15, 133, 128), '그림'), ((124, 104, 230), '벽에 가려짐'), ((170, 172, 178), '시야 밖')]
    for i, (c, t) in enumerate(lg):
        y = H - 16 - i * 19
        dr.rounded_rectangle((W - 112, y - 6, W - 100, y + 6), 3, fill=c); dr.text((W - 94, y), t, font=f, fill=(40, 40, 48), anchor='lm')
    im1 = label(img, '① 위에서 본 시야(프러스텀)')
    # ② 카메라 화면
    r = Raster(W * SS, H * SS, BG); L = (-0.5, 0.9, 0.5)
    wallm = box(wall[2], 2.4, 0.3).transformed(translate(wall[0], 0.7, wall[1]))
    boxes = [(box(0.9, 1.2, 0.9).transformed(translate(x, 0.1, z)), (0.49, 0.41, 0.9) if occluded(x, z) else (0.06, 0.52, 0.5)) for x, z in objs if inside(x, z)]
    r.add_casters([wallm] + [m for m, _ in boxes], L)
    r.draw(plane(20, 20, -0.5, 10, n=30), VP, lambda P_, N, UV, t: lambert(N, L, (0.80, 0.86, 0.89), 0.3, spec=0))
    r.draw(wallm, VP, lambda P_, N, UV, t: lambert(N, L, (0.20, 0.27, 0.31), 0.3))
    for m, col in boxes:
        r.draw(m, VP, lambda P_, N, UV, t, col=col: lambert(N, L, col, 0.3))
    im2 = label(r.image(SS), '② 카메라 화면')
    save(row([im1, im2]), os.path.join(OUT, 'frustum.webp'))


# ---------- Lerp vs Slerp ----------
def slerp_panels():
    W, H = PANEL
    a0, a1 = np.radians(15), np.radians(165)
    A = np.array([np.cos(a0), np.sin(a0)]); B = np.array([np.cos(a1), np.sin(a1)])
    ts = np.linspace(0, 1, 9)
    imgs = []
    for mode in ('lerp', 'slerp'):
        img = Image.new('RGB', (W, H), (238, 240, 243)); dr = ImageDraw.Draw(img)
        cx, cy, R = W / 2, H * 0.82, H * 0.66
        dr.arc((cx - R, cy - R, cx + R, cy + R), 180, 360, fill=(170, 172, 180), width=2)
        tp = lambda p: (cx + p[0] * R, cy - p[1] * R)
        if mode == 'lerp':
            dr.line((tp(A), tp(B)), fill=(200, 200, 206), width=2)
        pts = []
        for t in ts:
            if mode == 'lerp':
                p = A * (1 - t) + B * t; q = p / np.linalg.norm(p)
                dr.ellipse((tp(p)[0] - 3, tp(p)[1] - 3, tp(p)[0] + 3, tp(p)[1] + 3), fill=(150, 150, 160))
                dr.line((tp(p), tp(q)), fill=(200, 200, 206), width=1)
            else:
                ang = a0 + (a1 - a0) * t; q = np.array([np.cos(ang), np.sin(ang)])
            pts.append(q)
        for i, q in enumerate(pts):
            x, y = tp(q); c = (232, 51, 109) if mode == 'lerp' else (15, 133, 128)
            dr.line((cx, cy, x, y), fill=(225, 226, 230), width=1)
            dr.ellipse((x - 6, y - 6, x + 6, y + 6), fill=c)
        angs = [np.degrees(np.arctan2(q[1], q[0])) for q in pts]
        steps = np.diff(angs)
        f = font(14)
        dr.text((W / 2, H - 14), f'칸 간격: {steps.min():.0f}° ~ {steps.max():.0f}°', font=f, fill=(40, 40, 48), anchor='mm')
        imgs.append(label(img, '① Lerp 후 정규화' if mode == 'lerp' else '② Slerp'))
    save(row(imgs), os.path.join(OUT, 'slerp.webp'))


if __name__ == '__main__':
    which = sys.argv[1:] or ['shadow', 'pbr', 'deferred', 'frustum', 'slerp']
    for w in which:
        (globals().get(w + '_panels') or globals()[w + '_panel'])()
        print('ok', w)
