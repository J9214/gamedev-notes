"""그래픽스 강의 이미지: 짐벌(오일러 각) 평소 vs 짐벌락"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from render import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'img')
BG = np.array([0.93, 0.94, 0.95])
PANEL = (380, 300)


def rot_z(deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    M = np.eye(4); M[0, 0], M[0, 1], M[1, 0], M[1, 1] = c, -s, s, c
    return M


def torus(R=1.0, r=0.06, seg=96, side=12):
    """XY 평면에 누운 고리 (회전축 = Z)"""
    P, N = [], []
    for i in range(seg):
        u = 2 * np.pi * i / seg
        cu, su = np.cos(u), np.sin(u)
        for j in range(side):
            v = 2 * np.pi * j / side
            cv, sv = np.cos(v), np.sin(v)
            P.append(((R + r * cv) * cu, (R + r * cv) * su, r * sv))
            N.append((cv * cu, cv * su, sv))
    T = []
    for i in range(seg):
        for j in range(side):
            a = i * side + j; b = ((i + 1) % seg) * side + j
            c = ((i + 1) % seg) * side + (j + 1) % side; d = i * side + (j + 1) % side
            T += [(a, b, c), (a, c, d)]
    return Mesh(P, N, T)


def rod(p0, p1, t=0.05):
    """두 점 사이 얇은 막대(상자)"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0; L = np.linalg.norm(d); z = d / L
    up = np.array([0, 1, 0]) if abs(z[1]) < 0.9 else np.array([1, 0, 0])
    x = norm(np.cross(up, z)); y = np.cross(z, x)
    M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2] = x, y, z; M[:3, 3] = (p0 + p1) / 2
    return box(t, t, L).transformed(M)


PINK, TEAL, VIOLET = (0.91, 0.2, 0.43), (0.06, 0.52, 0.5), (0.49, 0.41, 0.9)
AMBER = (0.97, 0.7, 0.25)


def gimbal(yaw, pitch, roll, title, note):
    W, H = PANEL; SS = 3
    view = look_at((3.5, 3.1, 4.4), (0, -0.05, 0)); proj = perspective(42, W / H, 0.5, 30); VP = proj @ view
    Lt = norm(np.array([0.5, 0.9, 0.7]))
    O = rot_y(yaw); Mi = O @ rot_x(pitch); In = Mi @ rot_z(roll)
    items = [
        (torus(1.6, 0.07), O, PINK),                                   # 바깥 고리: XY 평면, Y축으로 돈다
        (rod((0, 1.67, 0), (0, 1.95, 0), 0.07), O, PINK),               # 위 받침
        (rod((0, -1.67, 0), (0, -1.95, 0), 0.07), O, PINK),
        (torus(1.3, 0.07).transformed(rot_x(90)), Mi, TEAL),           # 가운데 고리: XZ 평면, X축으로 돈다
        (rod((1.3, 0, 0), (1.6, 0, 0), 0.06), Mi, TEAL),                # 바깥 고리와 잇는 핀
        (rod((-1.3, 0, 0), (-1.6, 0, 0), 0.06), Mi, TEAL),
        (torus(1.0, 0.07).transformed(rot_y(90)), In, VIOLET),         # 안쪽 고리: YZ 평면, Z축으로 돈다
        (rod((0, 0, 1.0), (0, 0, 1.3), 0.06), In, VIOLET),
        (rod((0, 0, -1.0), (0, 0, -1.3), 0.06), In, VIOLET),
        (box(0.26, 0.18, 1.25), In, AMBER),                            # 비행기 몸통 (앞 = +Z)
        (box(1.25, 0.05, 0.34).transformed(translate(0, 0, 0.08)), In, AMBER),
        (box(0.05, 0.34, 0.22).transformed(translate(0, 0.22, -0.5)), In, AMBER),
        (box(0.16, 0.1, 0.16).transformed(translate(0, 0.1, 0.5)), In, (0.25, 0.27, 0.32)),
    ]
    r = Raster(W * SS, H * SS, BG)
    for mesh, M, col in items:
        m = mesh.transformed(M)
        r.draw(m, VP, lambda P, N, UV, t, col=col: lambert(N, Lt, col, 0.35), cull=False)
    img = r.image(SS)
    img = label(img, title)
    d = ImageDraw.Draw(img); f = font(14)
    leg = [(PINK, '바깥 고리 = 요 (Y축)'), (TEAL, '가운데 고리 = 피치 (X축)'), (VIOLET, '안쪽 고리 = 롤 (Z축)')]
    for i, (c, t) in enumerate(leg):
        y = H - 62 + i * 19
        d.rounded_rectangle((12, y - 6, 24, y + 6), 3, fill=tuple(int(v * 255) for v in c))
        d.text((30, y), t, font=f, fill=(40, 40, 48), anchor='lm')
    if note:
        d.text((W - 12, H - 24), note, font=font(14), fill=(200, 30, 80), anchor='rm')
    return img


if __name__ == '__main__':
    a = gimbal(25, -10, 15, '① 평소: 세 축이 다 다르다', '')
    b = gimbal(25, 90, 15, '② 피치 90°: 짐벌락', '보라 축 = 분홍 축 (둘 다 세로)')
    save(row([a, b]), os.path.join(OUT, 'gimbal.webp'))
    print('ok gimbal')
