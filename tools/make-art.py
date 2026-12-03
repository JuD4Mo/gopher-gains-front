"""Draws every picture of the app: python3 tools/make-art.py

Flash drawings are one colour (used as CSS masks). K is ink, W is paper.
The logo is full colour."""
import math, random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'public' / 'art'
OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob('*.svg'):
    old.unlink()
K, W = '#fff', '#000'  # inside an SVG mask white stays, black is cut out
STICKERS = ('gopher', 'moth', 'bell', 'flower')
R = random.Random(7)
n = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
pts = lambda p: ' '.join(f'{n(x)},{n(y)}' for x, y in p)


def flash(name, body, w=1000, h=1000):
    (OUT / f'{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{w}" height="{h}">'
        f'<g stroke-linejoin="round" stroke-linecap="round">{body}</g></mask><rect width="{w}" height="{h}" mask="url(#m)"/></svg>')
    if name in STICKERS:  # ink on a cut-out piece of paper, for dark grounds
        (OUT / f'{name}-sticker.svg').write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 {w + 40} {h + 40}"><filter id="h" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="11" result="d"/><feFlood flood-color="#F0EFE7"/><feComposite in2="d" operator="in" result="p"/><feMerge><feMergeNode in="p"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            f'<g filter="url(#h)" stroke-linejoin="round" stroke-linecap="round">{body.replace(K + chr(34), "#121512" + chr(34)).replace(W + chr(34), "#F0EFE7" + chr(34))}</g></svg>')


def path(d, fill=K, stroke=None, sw=0):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{s}/>'


def line(d, sw=9, c=K): return path(d, 'none', c, sw)
def circ(x, y, r, fill=K, stroke=None, sw=0):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{fill}"{s}/>'
def poly(p, fill=K, stroke=None, sw=0):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<polygon points="{pts(p)}" fill="{fill}"{s}/>'
def mirror(body): return body + f'<g transform="translate(1000 0) scale(-1 1)">{body}</g>'
def drop(x, y, s=1): return path(f'M{n(x)} {n(y)}q{n(4*s)} {n(34*s)} {n(13*s)} {n(52*s)}a{n(14*s)} {n(14*s)} 0 1 1 {n(-26*s)} 0q{n(9*s)} {n(-18*s)} {n(13*s)} {n(-52*s)}z')


def star(x, y, r, points=5, inner=.45):
    p = [(x + math.sin(i * math.pi / points) * (r if i % 2 == 0 else r * inner), y - math.cos(i * math.pi / points) * (r if i % 2 == 0 else r * inner)) for i in range(points * 2)]
    return poly(p, W, K, 9) + stipple(x, y + r * .25, r * .42, 46, down=True)


def stipple(x, y, r, count, c=K, down=False, size=(2, 4.6)):
    """Tattoo shading: dots that get denser towards the edge (or the bottom)."""
    out = []
    while len(out) < count:
        dx, dy = R.uniform(-1, 1), R.uniform(-1, 1)
        if dx * dx + dy * dy > 1: continue
        keep = (dy + 1) / 2 if down else math.hypot(dx, dy)
        if R.random() > keep ** 2: continue
        out.append(circ(x + dx * r, y + dy * r, R.uniform(*size), c))
    return ''.join(out)


def spikes(cx, cy, rx, ry, count, length, a0=0, a1=math.tau, jitter=.5):
    p = []
    for i in range(count):
        a, b = a0 + (a1 - a0) * i / count, a0 + (a1 - a0) * (i + .5) / count
        p.append((cx + math.cos(a) * rx, cy + math.sin(a) * ry))
        k = length * R.uniform(1 - jitter, 1 + jitter * .6)
        p.append((cx + math.cos(b) * (rx + k), cy + math.sin(b) * (ry + k)))
    return p


# ── gopher: the house animal, biting a bar ──
def gopher():
    g = mirror(circ(268, 232, 92, K) + circ(268, 238, 50, W) + stipple(268, 250, 46, 60))
    g += poly(spikes(500, 460, 292, 312, 58, 46))
    # muzzle, paper
    g += path('M500 470C400 440 300 500 306 600C312 690 400 716 500 700C600 716 688 690 694 600C700 500 600 440 500 470z', W)
    g += mirror(stipple(372, 610, 62, 90))
    # eyes
    g += mirror(path('M292 388C300 300 400 280 446 350C456 420 420 452 372 452C326 452 290 430 292 388z', W)
                + path('M352 340C396 330 418 366 408 404C396 440 346 436 342 396C340 372 342 350 352 340z', K) + circ(370, 362, 13, W)
                + ''.join(line(f'M{300 + i * 30} {322 - i * 13 + (i > 2) * 14}l{-16 + i * 7} -44', 8, W) for i in range(5)))
    # forehead star and cheek marks
    g += poly([(500, 190), (518, 236), (566, 240), (528, 270), (542, 318), (500, 290), (458, 318), (472, 270), (434, 240), (482, 236)], W)
    # nose
    g += path('M440 478C456 440 544 440 560 478C560 520 520 536 500 552C480 536 440 520 440 478z', K) + path('M462 474q14 -18 38 -18', 'none', W, 8)
    g += line('M500 552V596', 10)
    g += line('M372 598C420 640 470 636 500 596C530 636 580 640 628 598', 12)
    # whiskers
    g += mirror(''.join(line(f'M330 {560 + i * 34}C240 {540 + i * 40} 170 {530 + i * 56} 90 {520 + i * 74}', 12, W) + line(f'M330 {560 + i * 34}C240 {540 + i * 40} 170 {530 + i * 56} 90 {520 + i * 74}', 7, K) for i in range(3)))
    # bar and plates
    bar = path('M40 742H960V776H40z', W, K, 9)
    for x, hgt in ((92, 126), (142, 168), (192, 126)):
        bar += f'<rect x="{x}" y="{759 - hgt}" width="44" height="{hgt * 2}" rx="12" fill="{K}"/><rect x="{x + 9}" y="{759 - hgt + 20}" width="7" height="{hgt * 2 - 40}" fill="{W}"/>'
    g += mirror(bar)
    # teeth over the bar
    g += path('M430 652L424 838Q462 856 496 838V652z', W, K, 11) + path('M570 652L576 838Q538 856 504 838V652z', W, K, 11)
    g += line('M448 800V756M552 800V756', 6)
    g += path('M392 650Q500 700 608 650L600 672Q500 716 400 672z', K)
    # paws
    g += mirror(''.join(f'<rect x="{292 + i * 34}" y="716" width="32" height="84" rx="16" fill="{W}" stroke="{K}" stroke-width="9"/>' for i in range(3)))
    g += drop(332, 830, .9) + drop(668, 830, .9) + drop(462, 872, .8) + drop(540, 890, 1) + drop(372, 856, .5) + drop(626, 862, .5)
    flash('gopher', g)


# ── moth with a dumbbell for a body ──
def moth():
    wing = path('M478 420C420 250 230 120 66 168C30 260 70 380 130 460C170 520 300 560 478 520z', W, K, 14)
    wing += path('M452 420C400 290 250 190 110 206C150 250 200 262 214 320C260 300 300 330 306 380C350 366 400 390 452 420z', K)
    wing += circ(214, 256, 34, W) + circ(214, 256, 16, K)
    wing += ''.join(circ(120 + i * 27, 396 + i * 22 - i * i * 1.2, 10, K) for i in range(8))
    wing += ''.join(line(f'M{450 - i * 18} {470 + i * 3}L{210 - i * 8 + i * 22} {390 + i * 26}', 6) for i in range(4))
    wing += path('M480 520C360 530 240 560 190 640C170 740 230 850 330 880C350 830 380 850 400 800C440 760 480 660 486 560z', W, K, 14)
    wing += path('M470 560C380 570 280 600 250 660C300 660 330 690 336 730C380 700 440 640 470 560z', K)
    wing += circ(300, 780, 32, K) + circ(300, 780, 14, W)
    wing += stipple(400, 720, 60, 80) + stipple(330, 350, 90, 70)
    wing += line('M486 330C470 260 420 220 372 214', 9) + circ(366, 214, 12)
    wing += line('M40 620l60 -30M54 668l58 -12', 7)
    g = mirror(wing)
    g += f'<rect x="476" y="330" width="48" height="500" rx="20" fill="{K}"/>'
    for y, w in ((320, 150), (366, 190), (412, 150), (640, 120), (680, 150), (720, 120)):
        g += f'<rect x="{500 - w / 2}" y="{y}" width="{w}" height="38" rx="12" fill="{K}" stroke="{W}" stroke-width="6"/>'
    g += circ(488, 300, 9, W) + path('M462 318Q500 250 538 318z', K) + circ(486, 298, 7, W) + circ(514, 298, 7, W)
    g += drop(500, 846, 1) + drop(462, 850, .5) + drop(538, 850, .5)
    flash('moth', g)


# ── kettlebell with a face ──
def bell():
    g = path('M300 420C220 60 780 60 700 420L612 420C660 190 340 190 388 420z', K) + line('M330 360C300 190 420 140 500 140', 8, W)
    g += path('M500 330C760 330 860 520 840 680C820 840 700 900 500 900C300 900 180 840 160 680C140 520 240 330 500 330z', K)
    g += mirror(path('M232 560C260 470 400 470 440 560C420 640 270 650 232 560z', W) + circ(350, 562, 44, K) + circ(364, 546, 13, W)
                + line('M240 500Q320 430 440 486', 12, W) + drop(300, 640, 1.2).replace(K, W))
    g += path('M500 600l34 60h-68z', W)
    g += path('M300 740Q500 660 700 740Q690 850 500 850Q310 850 300 740z', W)
    teeth = ''.join(poly([(330 + i * 43, 724 - 22 * math.sin((i + .5) / 8 * math.pi)), (372 + i * 43, 724 - 22 * math.sin((i + .5) / 8 * math.pi)), (351 + i * 43, 786)], K) for i in range(8))
    teeth += ''.join(poly([(344 + i * 40, 838), (380 + i * 40, 838), (362 + i * 40, 800)], K) for i in range(8))
    g += teeth
    g += mirror(stipple(206, 760, 50, 60, W)) + star(110, 250, 82) + star(894, 330, 62) + star(160, 100, 40) + path('M846 60a110 110 0 1 0 96 190a128 128 0 1 1 -96 -190z', K)
    g += ''.join(drop(x, y, s) for x, y, s in ((60, 420, 1), (116, 470, .6), (930, 470, 1.1), (880, 520, .6)))
    flash('bell', g)


# ── corner web ──
def web():
    g, rays = '', 8
    ang = [.03 + (math.pi / 2 - .06) * i / (rays - 1) for i in range(rays)]
    for a in ang: g += line(f'M0 0L{n(math.cos(a) * 1000)} {n(math.sin(a) * 1000)}', 8)
    for r in (150, 260, 380, 520, 680, 860):
        for a, b in zip(ang, ang[1:]):
            m, k = (a + b) / 2, r * .86
            g += line(f'M{n(math.cos(a) * r)} {n(math.sin(a) * r)}Q{n(math.cos(m) * k)} {n(math.sin(m) * k)} {n(math.cos(b) * r)} {n(math.sin(b) * r)}', 9)
    for a in ang[1:-1]: g += drop(math.cos(a) * 860, math.sin(a) * 860, .9)
    g += line('M620 620V760', 5) + circ(620, 800, 38) + circ(620, 752, 20) + ''.join(line(f'M{620 + s * 30} {790 + i * 12}q{s * 50} {-40 + i * 18} {s * 62} {14 + i * 22}', 8) for s in (-1, 1) for i in range(4))
    flash('web', g)


# ── flower with leaves ──
def flower():
    g = ''
    for i in range(8):
        a = i * 45
        g += f'<g transform="rotate({a} 500 400)">' + path('M500 360C400 250 420 110 500 70C580 110 600 250 500 360z', W, K, 13) + line('M500 340V190M484 320Q462 250 474 200M516 320Q538 250 526 200', 6) + '</g>'
    g += circ(500, 400, 92, K) + circ(500, 400, 62, W) + stipple(500, 400, 56, 120)
    leaf = path('M480 800C380 800 240 760 150 620C300 600 440 660 486 780z', K) + line('M470 780C380 740 290 690 210 644', 8, W) + ''.join(line(f'M{420 - i * 60} {754 - i * 34}l{-8} {-54 + i * 6}M{420 - i * 60} {754 - i * 34}l{-58} {6 + i * 4}', 6, W) for i in range(3))
    g += line('M500 690V960', 18) + mirror(leaf) + drop(300, 820, .9) + drop(700, 820, .9) + drop(240, 800, .5) + drop(760, 800, .5)
    g += star(110, 160, 58) + star(890, 160, 58)
    flash('flower', g)


# ── geometry: hexagon plates sliding over each other ──
def hexes():
    g = ''
    for i in range(6):
        r, x = 400 - i * 52, 500 + (i - 2.5) * 34
        g += poly([(x + math.cos(math.pi / 3 * j) * r, 500 + math.sin(math.pi / 3 * j) * r) for j in range(6)], 'none', K, 17 - i * 1.6)
    flash('hexes', g)


# ── more geometry: triangles, bars and half discs ──
def peaks():
    g = ''
    for i in range(6):
        w, x = 400 - i * 54, 330 + i * 70
        g += poly([(x - w, 800), (x, 800 - w * 1.5), (x + w, 800)], 'none', K, 17 - i * 1.6)
    flash('peaks', g)


def bars():
    flash('bars', ''.join(poly([(90 + i * 106, 900), (90 + i * 106 + 200, 100), (90 + i * 106 + 208 + 54 - i * 8, 100), (90 + i * 106 + 62 - i * 8, 900)], K) for i in range(6)))


def halves():
    g = ''
    for i in range(6):
        r = 400 - i * 64
        g += line(f'M{480 - r} 480A{r} {r} 0 0 1 {480 + r} 480z', 15 - i) + line(f'M{540 - r + i * 22} 520A{r} {r} 0 0 0 {540 + r + i * 22} 520z', 15 - i)
    flash('halves', g)


# ── block letters, two storeys, extruded towards a point below ──
L = {
    'G': ([(14, 0), (100, 0), (100, 30), (42, 30), (36, 36), (36, 114), (42, 120), (66, 120), (66, 92), (52, 92), (52, 66), (102, 66), (102, 150), (14, 150), (0, 136), (0, 14)], []),
    'O': ([(14, 0), (90, 0), (104, 14), (104, 136), (90, 150), (14, 150), (0, 136), (0, 14)], [[(38, 32), (66, 32), (68, 34), (68, 116), (66, 118), (38, 118), (36, 116), (36, 34)]]),
    'P': ([(0, 0), (88, 0), (102, 14), (102, 84), (88, 98), (36, 98), (36, 150), (0, 150)], [[(36, 30), (66, 30), (66, 68), (36, 68)]]),
    'H': ([(0, 0), (36, 0), (36, 56), (68, 56), (68, 0), (104, 0), (104, 150), (68, 150), (68, 90), (36, 90), (36, 150), (0, 150)], []),
    'E': ([(0, 0), (92, 0), (92, 32), (36, 32), (36, 58), (80, 58), (80, 88), (36, 88), (36, 118), (94, 118), (94, 150), (0, 150)], []),
    'R': ([(0, 0), (88, 0), (102, 14), (102, 76), (88, 90), (108, 150), (70, 150), (52, 94), (36, 94), (36, 150), (0, 150)], [[(36, 30), (66, 30), (66, 64), (36, 64)]]),
    'A': ([(32, 0), (80, 0), (114, 150), (77, 150), (72, 122), (40, 122), (35, 150), (-2, 150)], [[(56, 36), (66, 92), (46, 92)]]),
    'I': ([(0, 0), (38, 0), (38, 150), (0, 150)], []),
    'N': ([(0, 0), (38, 0), (72, 72), (72, 0), (106, 0), (106, 150), (70, 150), (34, 76), (34, 150), (0, 150)], []),
    'S': ([(14, 0), (96, 0), (96, 32), (40, 32), (36, 36), (36, 54), (42, 58), (88, 58), (102, 72), (102, 136), (88, 150), (2, 150), (2, 118), (60, 118), (66, 112), (66, 94), (60, 90), (14, 90), (0, 76), (0, 14)], []),
}


def logo():
    out = {}
    letters = []
    for word, x0, y0, sx, sy in (('GOPHER', 60, 40, 2.16, 2.1), ('GAINS', 98, 452, 2.52, 2.1)):
        x = x0
        for ch in word:
            outer, holes = L[ch]
            wob = lambda p: [(x + px * sx + R.uniform(-2.2, 2.2), y0 + py * sy + R.uniform(-2.2, 2.2)) for px, py in p]
            o, hs = wob(outer), [wob(h) for h in holes]
            letters.append((word, o, hs))
            x = max(px for px, _ in o) + 25
    width = max(px for _, o, _ in letters for px, _ in o)
    vx, vy = width / 2 + 20, 1500
    d = lambda o, hs: ''.join('M' + 'L'.join(f'{n(a)} {n(b)}' for a, b in p) + 'z' for p in [o] + hs)
    side = ''
    for word, o, hs in letters:
        k = .085 if word == 'GOPHER' else .13
        far = lambda p: (p[0] + (vx - p[0]) * k, p[1] + (vy - p[1]) * k * (.72 if word == 'GOPHER' else .95))
        for ring in [o] + hs:
            for a, b in zip(ring, ring[1:] + ring[:1]):
                q = [a, b, far(b), far(a)]
                # same turn for every wall, or the overlaps would cancel out
                if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(q, q[1:] + q[:1])) < 0: q.reverse()
                side += 'M' + 'L'.join(f'{n(px)} {n(py)}' for px, py in q) + 'z'
    top = ''.join(d(o, hs) for w, o, hs in letters if w == 'GOPHER')
    bot = ''.join(d(o, hs) for w, o, hs in letters if w == 'GAINS')
    W_, H_ = int(width + 70), 900
    # night over the hills
    sky = f'<rect width="{W_}" height="420" fill="#12201d"/>'
    for i, c in enumerate(('#16302d', '#1c3b35', '#24483c', '#304B37')):
        y = 150 + i * 62
        p = [(0, 420)] + [(xx, y + 30 * math.sin(xx / (150 + i * 40) + i * 2) + R.uniform(-5, 5)) for xx in range(0, W_ + 60, 60)] + [(W_, 420)]
        sky += poly(p, c)
    sky += ''.join(circ(R.uniform(0, W_), R.uniform(30, 230), R.choice((1.4, 1.8, 2.4, 3.6)), '#F0EFE7') for _ in range(150))
    sky += circ(1130, 110, 44, '#F0EFE7') + circ(1148, 100, 38, '#12201d')
    # grass
    grass = f'<rect y="430" width="{W_}" height="400" fill="#304B37"/>'
    for c, cnt, sw in (('#223a29', 520, 5), ('#42643f', 620, 3.4), ('#5c7d4c', 330, 2.6), ('#899184', 90, 2.2)):
        dd = ''
        for _ in range(cnt):
            gx, gy = R.uniform(60, W_ - 30), R.uniform(470, 800)
            dd += f'M{n(gx)} {n(gy)}q{n(R.uniform(-5, 5))} -16 {n(R.uniform(-9, 9))} {n(-R.uniform(22, 40))}'
        grass += f'<path d="{dd}" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round"/>'

    def small_moth(x, y, s, c, r):
        return (f'<g transform="translate({x} {y}) rotate({r}) scale({s})" stroke="#0d120e" stroke-width="3" stroke-linejoin="round">'
                f'<path d="M0 0C-14 -34 -50 -38 -52 -16C-52 4 -30 8 0 4C30 8 52 4 52 -16C50 -38 14 -34 0 0z" fill="{c}"/><path d="M0 4C-30 6 -38 30 -22 38C-8 40 0 22 0 10C0 22 8 40 22 38C38 30 30 6 0 4z" fill="{c}"/>'
                '<path d="M-44 -16q16 4 22 14M44 -16q-16 4 -22 14" fill="none"/><path d="M0 -10V30" stroke-width="7"/></g>')
    for m in ((160, 560, .74, '#C98A3A', -18), (330, 700, .6, '#F0EFE7', 25), (520, 520, .66, '#B4553B', 12), (735, 720, .78, '#C98A3A', -8), (880, 540, .6, '#F0EFE7', -30), (1060, 690, .7, '#B4553B', 20), (1235, 525, .62, '#C98A3A', 6)):
        grass += small_moth(*m)
    # a gopher looking out of the last letter
    grass += '<g transform="translate(1228 722)"><circle cx="-34" cy="-34" r="15" fill="#0d120e"/><circle cx="34" cy="-34" r="15" fill="#0d120e"/><ellipse rx="52" ry="50" fill="#0d120e"/><circle cx="-19" cy="-9" r="11" fill="#F0EFE7"/><circle cx="19" cy="-9" r="11" fill="#F0EFE7"/><circle cx="-17" cy="-8" r="5"/><circle cx="17" cy="-8" r="5"/><path d="M-9 14h8v17h-8zM1 14h8v17H1z" fill="#F0EFE7"/></g>'
    (OUT / 'logo.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 20 {W_ - 30} {H_ - 20}"><clipPath id="t"><path d="{top}" clip-rule="evenodd"/></clipPath><clipPath id="b"><path d="{bot}" clip-rule="evenodd"/></clipPath>'
        f'<path d="{side}" fill="#0d120e" stroke="#0d120e" stroke-width="7" stroke-linejoin="round"/><g clip-path="url(#t)">{sky}</g><g clip-path="url(#b)">{grass}</g>'
        f'<path d="{top}{bot}" fill="none" stroke="#0d120e" stroke-width="9" stroke-linejoin="round"/></svg>')
    # on black: a paper halo around it
    dark = (OUT / 'logo.svg').read_text().replace(f'<path d="{side}" fill="#0d120e" stroke="#0d120e" stroke-width="7"', f'<path d="{side}{top}{bot}" fill="none" stroke="#F0EFE7" stroke-width="26" stroke-linejoin="round"/><path d="{side}" fill="#0d120e" stroke="#0d120e" stroke-width="7"')
    (OUT / 'logo-dark.svg').write_text(dark)
    # one colour version: paper faces, ink sides
    flash('mark', f'<g transform="translate(-30 -20)">' + path(side, K, K, 10) + f'<path d="{top}{bot}" fill="{W}" fill-rule="evenodd"/>' + f'<path d="{top}{bot}" fill="none" stroke="{K}" stroke-width="11"/></g>', W_ - 30, H_ - 20)


for draw in (gopher, moth, bell, web, flower, hexes, peaks, bars, halves, logo):
    draw()
for f in sorted(OUT.glob('*.svg')):
    print(f.name, f.stat().st_size // 1024, 'KB')
