"""강의용 이미지를 만드는 작은 소프트웨어 렌더러 (numpy).
래스터라이저(삼각형 + 깊이 버퍼 + 원근 보정 보간)와 픽셀 단위 해석적 렌더링 도우미를 담는다."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

import os
FONT_FILE = os.environ.get('KR_FONT', '/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc')  # 한글 폰트 경로 (fonts-noto-cjk)
_font_cache = {}


def font(size):
    if size in _font_cache:
        return _font_cache[size]
    for i in range(10):
        try:
            f = ImageFont.truetype(FONT_FILE, size, index=i)
        except OSError:
            break
        if 'KR' in f.getname()[0]:
            _font_cache[size] = f
            return f
    f = ImageFont.truetype(FONT_FILE, size)
    _font_cache[size] = f
    return f


# ---------------- 수학 ----------------
def norm(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-12)


def look_at(eye, target, up=(0, 1, 0)):
    global _VIEW
    _VIEW = norm(np.asarray(eye, float) - np.asarray(target, float))
    eye, target, up = map(lambda a: np.asarray(a, float), (eye, target, up))
    f = norm(target - eye)
    r = norm(np.cross(f, up))
    u = np.cross(r, f)
    M = np.eye(4)
    M[0, :3], M[1, :3], M[2, :3] = r, u, -f
    M[:3, 3] = -M[:3, :3] @ eye
    return M


def look_at_raw(eye, target, up=(0, 1, 0)):
    global _VIEW
    keep = _VIEW
    M = look_at(eye, target, up)
    _VIEW = keep
    return M


def perspective(fovy, aspect, n, f):
    t = 1 / np.tan(np.radians(fovy) / 2)
    M = np.zeros((4, 4))
    M[0, 0] = t / aspect
    M[1, 1] = t
    M[2, 2] = (f + n) / (n - f)
    M[2, 3] = 2 * f * n / (n - f)
    M[3, 2] = -1
    return M


def ortho(half_w, half_h, n, f):
    M = np.eye(4)
    M[0, 0] = 1 / half_w
    M[1, 1] = 1 / half_h
    M[2, 2] = -2 / (f - n)
    M[2, 3] = -(f + n) / (f - n)
    return M


def translate(x, y, z):
    M = np.eye(4); M[:3, 3] = (x, y, z); return M


def scale(x, y=None, z=None):
    y = x if y is None else y; z = x if z is None else z
    return np.diag([x, y, z, 1.0])


def rot_y(deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    M = np.eye(4); M[0, 0], M[0, 2], M[2, 0], M[2, 2] = c, s, -s, c; return M


def rot_x(deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    M = np.eye(4); M[1, 1], M[1, 2], M[2, 1], M[2, 2] = c, -s, s, c; return M


# ---------------- 메시 ----------------
class Mesh:
    def __init__(self, P, N, T, UV=None, flat=False):
        self.P = np.asarray(P, float); self.N = np.asarray(N, float)
        self.T = np.asarray(T, int); self.UV = None if UV is None else np.asarray(UV, float)
        self.flat = flat
        self.fade = False

    def transformed(self, M):
        P = (np.c_[self.P, np.ones(len(self.P))] @ M.T)[:, :3]
        Nm = np.linalg.inv(M[:3, :3]).T
        N = norm(self.N @ Nm.T)
        m = Mesh(P, N, self.T, self.UV, self.flat)
        m.fade = self.fade
        return m


def uv_sphere(seg=48, ring=24, r=1.0):
    P, N, UV = [], [], []
    for j in range(ring + 1):
        v = j / ring; th = v * np.pi
        for i in range(seg + 1):
            u = i / seg; ph = u * 2 * np.pi
            n = (np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph))
            P.append(np.array(n) * r); N.append(n); UV.append((u, v))
    T = []
    for j in range(ring):
        for i in range(seg):
            a = j * (seg + 1) + i; b = a + seg + 1
            T += [(a, a + 1, b), (a + 1, b + 1, b)]
    return Mesh(P, N, T, UV)


def box(sx=1, sy=1, sz=1):
    P, N, T, UV = [], [], [], []
    faces = [((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
             ((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
             ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]
    for n, u, v in faces:
        n, u, v = map(np.array, (n, u, v))
        base = len(P)
        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            p = (n + a * u + b * v) * 0.5
            P.append(p * (sx, sy, sz)); N.append(n); UV.append(((a + 1) / 2, (b + 1) / 2))
        T += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
    return Mesh(P, N, T, UV)


def plane(w=10, d=10, y=0.0, uvscale=1.0, n=24):
    """카메라 뒤로 넘어가는 큰 삼각형이 통째로 버려지지 않도록 격자로 나눈 바닥"""
    P, UV, T = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            P.append((-w / 2 + w * i / n, y, -d / 2 + d * j / n)); UV.append((uvscale * i / n, uvscale * j / n))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; b = a + 1; c = a + n + 1; e = c + 1
            T += [(a, c, b), (b, c, e)]
    m = Mesh(P, [(0, 1, 0)] * len(P), T, UV)
    m.fade = True
    return m


def quad(w=1, h=1):
    P = [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)]
    return Mesh(P, [(0, 0, 1)] * 4, [(0, 1, 2), (0, 2, 3)], [(0, 1), (1, 1), (1, 0), (0, 0)])


# ---------------- 래스터라이저 ----------------
class Raster:
    def __init__(self, W, H, bg=(0.95, 0.96, 0.97)):
        self.W, self.H = W, H
        bg = np.asarray(bg, float)
        if bg.min() > 0.5:                                   # 밝은 배경은 위가 더 밝은 스튜디오 그라데이션
            top = bg + (1 - bg) * 0.75
            k = (np.arange(H)[:, None, None] / max(H - 1, 1)) ** 1.3
            self.color = np.ones((H, W, 3)) * (top * (1 - k) + bg * 0.985 * k)
        else:
            self.color = np.ones((H, W, 3)) * bg
        self.bgimg = self.color.copy()
        self.casters = None
        self.depth = np.full((H, W), np.inf)
        xs = np.arange(W) + 0.5; ys = np.arange(H) + 0.5
        self.gx, self.gy = np.meshgrid(xs, ys)

    def add_casters(self, meshes, L, res=512):
        """바닥에 그림자를 드리울 물체들을 빛 방향에서 깊이 맵으로 찍어 둔다 (작은 섀도 맵)"""
        L = norm(np.asarray(L, float))
        pts = np.vstack([m.P for m in meshes])
        c = pts.mean(0); r = np.linalg.norm(pts - c, axis=1).max() * 2.2
        LV = look_at_raw(c + L * r * 2, c)
        LP = ortho(r, r, 0.01, r * 5)
        self._LVP = LP @ LV
        sr = Raster.__new__(Raster)
        sr.W = sr.H = res; sr.color = np.zeros((res, res, 3)); sr.depth = np.full((res, res), np.inf)
        xs = np.arange(res) + 0.5; sr.gx, sr.gy = np.meshgrid(xs, xs); sr.casters = None; sr.bgimg = sr.color
        for m in meshes:
            sr.draw(m, self._LVP, lambda P, N, UV, t: np.zeros((len(P), 3)), cull=False)
        self._smap = sr.depth; self._sres = res
        self.casters = meshes

    def _shadow(self, P):
        c = np.c_[P, np.ones(len(P))] @ self._LVP.T
        n = c[:, :3] / c[:, 3:4]
        u = (n[:, 0] * 0.5 + 0.5) * self._sres; v = (1 - (n[:, 1] * 0.5 + 0.5)) * self._sres
        z = n[:, 2]; acc = np.zeros(len(P))
        k = 0
        for dy in (-2, 0, 2):
            for dx in (-2, 0, 2):
                ix = np.clip((u + dx).astype(int), 0, self._sres - 1); iy = np.clip((v + dy).astype(int), 0, self._sres - 1)
                acc += (z > self._smap[iy, ix] + 0.004); k += 1
        return acc / k

    def draw(self, mesh, VP, shade, depth_test=True, depth_write=True, alpha=None, cull=True):
        """shade(P_world, N_world, UV, tri_index) -> (k,3) 색. alpha가 있으면 블렌딩."""
        Pw = mesh.P
        clip = np.c_[Pw, np.ones(len(Pw))] @ VP.T
        w = clip[:, 3]
        ndc = clip[:, :3] / w[:, None]
        sx = (ndc[:, 0] * 0.5 + 0.5) * self.W
        sy = (1 - (ndc[:, 1] * 0.5 + 0.5)) * self.H
        sz = ndc[:, 2]
        fade_rng = None
        if mesh.fade:
            wp = w[w > 1e-6]
            if len(wp) and wp.max() / max(wp.min(), 1e-6) > 1.5:
                fade_rng = (wp.max() * 0.55, wp.max() * 0.97)
        for ti, (a, b, c) in enumerate(mesh.T):
            if min(w[a], w[b], w[c]) <= 1e-6:
                continue
            x0, y0, x1, y1, x2, y2 = sx[a], sy[a], sx[b], sy[b], sx[c], sy[c]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-9:
                continue
            if cull and area > 0:          # 화면에서 시계 방향 = 뒷면 (y축이 아래로)
                continue
            minx = max(int(np.floor(min(x0, x1, x2))), 0); maxx = min(int(np.ceil(max(x0, x1, x2))), self.W)
            miny = max(int(np.floor(min(y0, y1, y2))), 0); maxy = min(int(np.ceil(max(y0, y1, y2))), self.H)
            if minx >= maxx or miny >= maxy:
                continue
            px = self.gx[miny:maxy, minx:maxx]; py = self.gy[miny:maxy, minx:maxx]
            w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area
            w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area
            w2 = 1 - w0 - w1
            m = (w0 >= -1e-9) & (w1 >= -1e-9) & (w2 >= -1e-9)
            if not m.any():
                continue
            z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c]
            if depth_test:
                m &= z < self.depth[miny:maxy, minx:maxx]
            if not m.any():
                continue
            # 원근 보정 보간 가중치
            iw = np.array([1 / w[a], 1 / w[b], 1 / w[c]])
            b0, b1, b2 = w0[m] * iw[0], w1[m] * iw[1], w2[m] * iw[2]
            s = b0 + b1 + b2
            b0, b1, b2 = b0 / s, b1 / s, b2 / s
            P = b0[:, None] * Pw[a] + b1[:, None] * Pw[b] + b2[:, None] * Pw[c]
            if mesh.flat:
                fn = norm(np.cross(Pw[b] - Pw[a], Pw[c] - Pw[a]))
                N = np.repeat(fn[None], len(b0), 0)
            else:
                N = norm(b0[:, None] * mesh.N[a] + b1[:, None] * mesh.N[b] + b2[:, None] * mesh.N[c])
            UV = None
            if mesh.UV is not None:
                UV = b0[:, None] * mesh.UV[a] + b1[:, None] * mesh.UV[b] + b2[:, None] * mesh.UV[c]
            col = np.clip(shade(P, N, UV, ti), 0, 1)
            if mesh.fade and self.casters is not None:
                col = col * (1 - 0.42 * self._shadow(P))[:, None]
            if mesh.fade and fade_rng is not None:            # 먼 바닥은 배경색으로 서서히
                dist = 1.0 / s
                f = np.clip((dist - fade_rng[0]) / (fade_rng[1] - fade_rng[0]), 0, 1)
                f = (f * f * (3 - 2 * f))[:, None]
                col = col * (1 - f) + self.bgimg[miny:maxy, minx:maxx][m] * f
            sub = self.color[miny:maxy, minx:maxx]
            if alpha is None:
                sub[m] = col
            else:
                sub[m] = sub[m] * (1 - alpha) + col * alpha
            if depth_write:
                self.depth[miny:maxy, minx:maxx][m] = z[m]

    def image(self, ss=1):
        img = Image.fromarray((np.clip(self.color, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)) if False else \
            Image.fromarray((np.clip(self.color, 0, 1) * 255).astype(np.uint8))
        if ss > 1:
            img = img.resize((self.W // ss, self.H // ss), Image.LANCZOS)
        return img


# ---------------- 색과 조명 ----------------
_VIEW = np.array([0.0, 0.3, 1.0])
SKY = np.array([0.80, 0.90, 1.00])       # 위에서 오는 하늘빛 (선형)
GROUND = np.array([0.42, 0.38, 0.36])    # 아래에서 튀어 오르는 바닥빛 (선형)
KEY = np.array([1.00, 0.95, 0.88])       # 약간 따뜻한 주광


def to_lin(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def filmic(x):
    """ACES 근사 톤 매핑: 밝은 곳을 부드럽게 눌러 하이라이트가 타지 않게"""
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def lambert(N, L, albedo, ambient=0.18, spec=0.22, gloss=48):
    """스튜디오 조명: 따뜻한 주광(감싸는 확산 + 블린-퐁 하이라이트) + 하늘/바닥 반구광, 선형 공간에서 계산 후 톤 매핑"""
    L = norm(np.asarray(L, float))
    alb = to_lin(albedo)
    nl = N @ L
    diff = np.clip(nl, 0, 1) * 0.82 + np.clip((nl + 0.3) / 1.3, 0, 1) * 0.18
    up = np.clip(N[:, 1] * 0.5 + 0.5, 0, 1)[:, None]
    hemi = SKY * up + GROUND * (1 - up)
    Hh = norm(L + _VIEW)
    sp = (np.clip(N @ Hh, 0, 1) ** gloss * (nl > 0))[:, None] * spec
    lin = alb * (hemi * (0.16 + ambient * 0.55) + KEY * 1.45 * diff[:, None]) + sp * KEY
    return to_srgb(filmic(lin * 1.05))


# ---------------- 합치기와 글씨 ----------------
INK = (6, 34, 46)
PINK = (232, 46, 110)
LINE = (201, 226, 234)
CIRCLED = '①②③④⑤⑥⑦⑧⑨'


def label(img, text, pos=(10, 10), size=17, fg=None, bg=None):
    """패널 제목: 흰 바탕 둥근 라벨 + 잉크색 글씨, 번호(①)만 분홍"""
    img = img.convert('RGBA')
    over = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    f = font(size)
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    x, y = pos
    w, h = (r - l) + 20, (b - t) + 14
    d.rounded_rectangle((x + 1, y + 2, x + w + 1, y + h + 2), h // 2, fill=(6, 34, 46, 28))      # 아주 옅은 그림자
    d.rounded_rectangle((x, y, x + w, y + h), h // 2, fill=(255, 255, 255, 238), outline=LINE + (255,), width=1)
    tx, ty = x + 10 - l, y + 7 - t
    if text and text[0] in CIRCLED:
        d.text((tx, ty), text[0], font=f, fill=PINK + (255,))
        tx += d.textlength(text[0] + ' ', font=f)
        text = text[1:].lstrip()
    d.text((tx, ty), text, font=f, fill=INK + (255,))
    return Image.alpha_composite(img, over).convert('RGB')


def rounded(img, r=14):
    img = img.convert('RGBA')
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, img.width - 1, img.height - 1), r, fill=255)
    img.putalpha(m)
    return img


def row(imgs, gap=12, bg=None):
    """패널을 둥근 모서리로 잘라 가로로 잇는다 (틈과 모서리는 투명 → 다크 모드에서도 자연스럽게)"""
    H = max(i.height for i in imgs); W = sum(i.width for i in imgs) + gap * (len(imgs) - 1)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); x = 0
    for i in imgs:
        ri = rounded(i)
        out.alpha_composite(ri, (x, 0)); x += i.width + gap
    return out


def save(img, path, q=90):
    if path.endswith('.webp'):
        img.save(path, 'WEBP', quality=q, method=6, alpha_quality=100)
    else:
        img.save(path, optimize=True)
