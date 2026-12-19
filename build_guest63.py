"""Character builder V63: MakeHuman CC0 body + tailored clothes, face details, 206-bone skeleton + skin weights. Blender 5.3.
Run: blender -b --factory-startup --python build_guest63.py
Outputs conservatory/guest63.blend + guest63.glb (skinned, same animation API in guest57.js).
"""
import bpy, math, os, urllib.request, random
from pathlib import Path
from math import sin, cos, pi, exp
from mathutils import Vector

root = Path(__file__).resolve().parent
out = root / 'conservatory'; out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
rand = random.Random(630)

# ---------------------------------------------------------------- materials
mats = {}
def mat(name, h, rough=.55, metal=0, glow=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    rgb = [(v / 255) ** 2.2 for v in bytes.fromhex(h)] + [1.]
    p.inputs['Base Color'].default_value = rgb
    p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    if glow:
        p.inputs['Emission Color'].default_value = rgb; p.inputs['Emission Strength'].default_value = glow
    mats[name] = m
    return m

for key, h, rough in [('Skin', 'e0a583', .48), ('Lip', 'b96257', .5), ('Hair', '2c1e18', .42), ('Brow', '2b1d17', .5),
                      ('Eye', 'f2ece2', .25), ('Iris', '4a3020', .18), ('Pupil', '100c0d', .15),
                      ('Top', '3f7a70', .74), ('Bottom', '2a3d5c', .78), ('Shoe', 'f2ece2', .5), ('Sole', 'e6dfd2', .55),
                      ('Leather', '4a3126', .42), ('Bronze', 'ca9759', .26), ('Pearl', 'f0e6d6', .35),
                      ('Sock', 'f4efe6', .8), ('Denim', '31496b', .82), ('Thread', 'c8b48a', .7),
                      ('Jacket', '3b5560', .82), ('Trim', 'd6a650', .55), ('Skirt', '6f86a8', .8)]:
    if key == 'Bronze': mat(key, h, rough, metal=.8)
    elif key == 'Trim': mat(key, h, rough, metal=.25)
    else: mat(key, h, rough)
mats['Skin'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.32
mats['Hair'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.55

# ---------------------------------------------------------------- helpers
def finish(o, n, m):
    o.name = n; o.data.materials.append(mats[m]); return o

def mesh(n, m, v, f, smooth=True):
    d = bpy.data.meshes.new(n); d.from_pydata(v, [], f); d.update()
    o = bpy.data.objects.new(n, d); bpy.context.collection.objects.link(o)
    if smooth:
        for p in d.polygons: p.use_smooth = True
    return finish(o, n, m)

def oval(n, m, x, y, z, a, b, c, seg=24, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=(x, y, z))
    o = bpy.context.object; o.scale = (a, b, c)
    for p in o.data.polygons: p.use_smooth = True
    return finish(o, n, m)

def box(m, x, y, z, a, b, c, r=.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = finish(bpy.context.object, m, m); o.scale = (a, b, c)
    if r:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = o.modifiers.new('Soft edge', 'BEVEL'); mod.width = min(r, min(a, b, c) * .39); mod.segments = 3
        for p in o.data.polygons: p.use_smooth = True
    return o

def thread(n, m, points, r=.0016):
    data = bpy.data.curves.new(n, 'CURVE'); data.dimensions = '3D'; data.bevel_depth = r; data.bevel_resolution = 1
    l = data.splines.new('POLY'); l.points.add(len(points) - 1)
    for p, q in zip(l.points, points): p.co = (*q, 1)
    o = bpy.data.objects.new(n, data); bpy.context.collection.objects.link(o); finish(o, n, m); return o

def catmull(p0, p1, p2, p3, t):
    t2 = t * t; t3 = t2 * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)

def loft(n, m, rings, k=48, sub=3, amp=0.0, cap=True):
    """rings: list of (z, cx, cy, w, d). Smoothly interpolated along z, elliptical cross-section."""
    R = [tuple(r) for r in rings]
    dense = []
    for i in range(len(R) - 1):
        for j in range(sub):
            t = j / sub
            a = R[max(0, i - 1)]; b = R[i]; c = R[i + 1]; d = R[min(len(R) - 1, i + 2)]
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(5)))
    dense.append(R[-1])
    v = []; f = []
    for rz, cx, cy, w, d in dense:
        for i in range(k):
            a = 2 * pi * i / k
            wr = amp * sin(a * 7 + rz * 31) * sin(rz * 47 + a * 3) if amp else 0.0
            v.append((cx + (w + wr) * cos(a), cy + (d + wr) * sin(a), rz))
    for j in range(len(dense) - 1):
        for i in range(k):
            u = j * k + i; t = j * k + (i + 1) % k
            f.append((u, t, t + k, u + k))
    if cap:
        # subtle fan caps (hidden inside body)
        lo = len(v); v.append((dense[0][1], dense[0][2], dense[0][0] - .004))
        hi = len(v); v.append((dense[-1][1], dense[-1][2], dense[-1][0] + .002))
        for i in range(k):
            f.append((lo, (i + 1) % k, i)); f.append((hi, (len(dense) - 1) * k + i, (len(dense) - 1) * k + (i + 1) % k))
    return mesh(n, m, v, f)

def rot_arm(x, z, s, phi=-0.56, x0=.195, z0=1.39):
    dx = s * x - x0; dz = z - z0
    c = cos(phi); sn = sin(phi)
    dx2 = dx * c - dz * sn; dz2 = dx * sn + dz * c
    return s * (x0 + dx2), z0 + dz2

def arm_y(y):
    # MH T-pose has the forearms bent forward; fold them back beside the hips in the relaxed pose
    return -.04 + (y + .04) * .22 + .008

def tube_arm(n, m, sections, s, k=36, sub=3, amp=0.0, phi=-0.56):
    """sections: (x, cy, cz, ry, rz) along the arm in T-pose; rotated down to relaxed A-pose."""
    R = [tuple(r) for r in sections]
    dense = []
    for i in range(len(R) - 1):
        for j in range(sub):
            t = j / sub
            a = R[max(0, i - 1)]; b = R[i]; c = R[i + 1]; d = R[min(len(R) - 1, i + 2)]
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(5)))
    dense.append(R[-1])
    v = []; f = []
    for x, cy, cz, ry, rz in dense:
        for i in range(k):
            a = 2 * pi * i / k
            wr = amp * sin(a * 5 + x * 40) * sin(x * 70 + a * 2) if amp else 0
            px = x + wr * .4; py = cy + (ry + wr) * cos(a); pz = cz + (rz + wr) * sin(a)
            # tiny natural bend: elbow slightly back, wrist slightly forward
            bend = -0.06 * max(0, abs(px) - .36) ** 1.4
            y2 = py + bend + .008
            nx, nz = rot_arm(px * s, pz, s, phi=phi)
            v.append((nx, y2, nz))
    for j in range(len(dense) - 1):
        for i in range(k):
            u = j * k + i; t = j * k + (i + 1) % k
            f.append((u, t, t + k, u + k))
    # caps
    for end in (0, len(dense) - 1):
        cen = []
        x, cy, cz, ry, rz = dense[end]
        nxp, nzp = rot_arm(x * s, cz, s, phi=phi)
        lo = len(v); v.append((nxp, cy + .008, nzp)); base = end * k
        for i in range(k):
            i2 = (i + 1) % k
            f.append((lo, base + i2, base + i) if end == 0 else (lo, base + i, base + i2))
    return mesh(n, m, v, f)

def sweep_y(n, m, sections, k=28, sub=3, cap=True):
    """Shoe-style loft along Y. sections: (y, cx, z0, z1, halfwidth)."""
    R = [tuple(r) for r in sections]
    dense = []
    for i in range(len(R) - 1):
        for j in range(sub):
            t = j / sub
            a = R[max(0, i - 1)]; b = R[i]; c = R[i + 1]; d = R[min(len(R) - 1, i + 2)]
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(5)))
    dense.append(R[-1])
    v = []; f = []
    for y, cx, z0, z1, hw in dense:
        zc = (z0 + z1) / 2; rz = (z1 - z0) / 2
        for i in range(k):
            a = 2 * pi * i / k
            v.append((cx + hw * cos(a), y, zc + rz * sin(a)))
    for j in range(len(dense) - 1):
        for i in range(k):
            u = j * k + i; t = j * k + (i + 1) % k
            f.append((u, t, t + k, u + k))
    if cap:
        y, cx, z0, z1, hw = dense[0]; lo = len(v); v.append((cx, y, (z0 + z1) / 2))
        y2, cx2, z0b, z1b, hw2 = dense[-1]; hi = len(v); v.append((cx2, y2, (z0b + z1b) / 2))
        base = (len(dense) - 1) * k
        for i in range(k):
            f.append((lo, (i + 1) % k, i)); f.append((hi, base + i, base + (i + 1) % k))
    return mesh(n, m, v, f)

def colorfield(obj, fn):
    d = obj.data if hasattr(obj, 'data') else obj
    c = d.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='POINT')
    for i, p in enumerate(d.vertices): c.data[i].color = (*fn(*p.co), 1)

def export(n):
    bpy.ops.wm.save_as_mainfile(filepath=str(out / (n + '.blend')), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(out / (n + '.glb')), export_format='GLB', export_apply=True, export_vertex_color='ACTIVE')
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()

# ---------------------------------------------------------------- source meshes (MakeHuman CC0)
def find_cache(name):
    cands = [Path(v) for v in [os.environ.get('BW62_BASE', '')] if v]
    cands += [Path(os.environ.get('LOCALAPPDATA', '')) / 'hermes/cache/scratch/bw62' / name,
              Path(os.environ.get('TEMP', '')) / 'bw-public-retail' / name,
              root / 'tools' / 'cache' / name]
    for c in cands:
        if c.exists() and c.stat().st_size > 1000: return c
    url = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/' + ('3dobjs/base.obj' if name == 'base.obj' else 'eyes/low-poly/low-poly.obj')
    dst = cands[0] if len(cands) else (root / 'tools' / 'cache' / name)
    dst.parent.mkdir(parents=True, exist_ok=True)
    urllib.request.urlretrieve(url, dst); return dst

base_path = find_cache('base.obj'); eyes_path = find_cache('eyes.obj')
V = []; groups = {}; g = 'body'
for l in base_path.read_text(errors='ignore').splitlines():
    if l.startswith('v '):
        x, y, z = map(float, l.split()[1:4]); V.append((-x * .111, (z - .53) * .111, .817 + y * .111))
    elif l.startswith('g '):
        g = l.split()[1]; groups.setdefault(g, [])
    elif l.startswith('f '):
        if g in ('body', 'helper-hair'):
            groups.setdefault(g, []).append([int(a.split('/')[0]) - 1 for a in l.split()[1:]])

body_faces = groups['body']
# --- Portrait: head + neck (criteria identical to V58 so the browser face morph landmarks line up)
head_faces = [f for f in body_faces if all(V[i][2] > 1.419 and (abs(V[i][0]) < .071 or V[i][2] > 1.51) for i in f)]
ix = sorted({i for f in head_faces for i in f}); remap = {i: j for j, i in enumerate(ix)}
portrait = mesh('Portrait', 'Skin', [V[i] for i in ix], [[remap[i] for i in f] for f in head_faces])

# --- Arms: forearm ('Wrist') and hand ('Palm') split at the wrist, rotated to a relaxed A-pose
arm_faces = [f for f in body_faces if min(abs(V[i][0]) for i in f) > .205 and .88 < min(V[i][1] for i in f) + 2 < 3 and all(.85 < V[i][2] < 1.31 for i in f)]
arm_faces = [f for f in body_faces if all(abs(V[i][0]) > .205 and .85 < V[i][2] < 1.32 for i in f)]
for s, j in ((-1, 0), (1, 1)):
    for tag, lo, hi in (('Wrist', .205, .435), ('Palm', .435, .9)):
        fs = [f for f in arm_faces if (sum(V[i][0] for i in f) / len(f)) * s > 0 and lo <= abs(sum(V[i][0] for i in f) / len(f)) < hi]
        if not fs: continue
        ids = sorted({i for f in fs for i in f}); mp = {i: q for q, i in enumerate(ids)}
        pts = []
        for i in ids:
            x, y, z = V[i]; nx, nz = rot_arm(x, z, s); pts.append((nx, arm_y(y), nz))
        mesh(tag + str(j), 'Skin', pts, [[mp[i] for i in f] for f in fs])

# --- Eyes (MakeHuman low-poly eyeballs) + iris/pupil geometry
ev = []; ef = []; eg = 'eyes'
for l in eyes_path.read_text(errors='ignore').splitlines():
    if l.startswith('v '):
        x, y, z = map(float, l.split()[1:4]); ev.append((-x * .111, (z - .53) * .111, .817 + y * .111))
    elif l.startswith('f '):
        ef.append([int(a.split('/')[0]) - 1 for a in l.split()[1:]])
if ev:
    mesh('Eyes', 'Eye', ev, ef)
for s in (-1, 1):
    oval('Iris', 'Iris', s * .034, .095, 1.625, .0071, .0029, .0072, 20)
    oval('Pupil', 'Pupil', s * .034, .097, 1.625, .0038, .0017, .0041, 16)
    oval('Light', 'Eye', s * .034 + .002, .099, 1.628, .0012, .001, .0012, 10, 8)

# --- Facial tint: brows, lash line, lips, soft under-eye shading
def bell(q, r): return exp(-(q / r) ** 2)
def shade(x, y, z):
    x = abs(x)
    lip = bell(x, .023) * bell(z - 1.55, .0105) * min(1, max(0, (y - .095) * 120))
    cut = bell(x, .022) * bell(z - 1.5507, .0016)
    cheek = bell(x - .046, .028) * bell(z - 1.586, .025)
    orbit = bell(x - .034, .022) * bell(z - 1.625, .014)
    brow = bell(x - .036, .026) * bell(z - 1.647 - .003 * sin((x - .021) * 122), .0042)
    under = bell(z - 1.495, .030)
    lash = bell(x - .034, .016) * bell(z - 1.6365, .0018) * min(1, max(0, (y - .075) * 80))
    nose = bell(x, .011) * bell(z - 1.573, .020) * min(1, max(0, (y - .085) * 120))
    temple = bell(x - .070, .020) * bell(z - 1.60, .05)
    sh = 1 - .30 * cut - .24 * orbit - .34 * under - .95 * brow - .60 * lash - .34 * bell(z - 1.676, .018) * bell(x, .12) - .10 * nose - .12 * temple + rand.uniform(-.008, .008)
    if y < .04: sh = .92
    return (max(.05, sh * (1 - .20 * lip)), max(.024, sh * (1 - .72 * lip - .16 * cheek)), max(.022, sh * (1 - .46 * lip - .09 * cheek)))
colorfield(portrait, shade)

# ---------------------------------------------------------------- garments (worn layers: shirt tucked in, cardigan on top, belt over skirt/trousers)
def partial_loft(n, m, rings, k=44, sub=3, gap=.36, amp=0.0):
    R = [tuple(r) for r in rings]; dense = []
    for i in range(len(R) - 1):
        for j in range(sub):
            t = j / sub
            a = R[max(0, i - 1)]; b = R[i]; c = R[i + 1]; d = R[min(len(R) - 1, i + 2)]
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(5)))
    dense.append(R[-1])
    v = []; f = []; cols = k + 1
    for rz, cx, cy, w, d in dense:
        for i in range(cols):
            ang = pi / 2 + gap + (2 * pi - 2 * gap) * i / k
            wr = amp * sin(ang * 6 + rz * 31) * sin(rz * 47 + ang * 2) if amp else 0
            v.append((cx + (w + wr) * cos(ang), cy + (d + wr) * sin(ang), rz))
    for j in range(len(dense) - 1):
        for i in range(k):
            u = j * cols + i; t = u + 1
            f.append((u, t, t + cols, u + cols))
    return mesh(n, m, v, f)

def band_loft(n, m, rings, half=.09, k=10, sub=3, extra=.004):
    """Narrow vertical strip down the garment front (button placket)."""
    R = [tuple(r) for r in rings]; dense = []
    for i in range(len(R) - 1):
        for j in range(sub):
            t = j / sub
            a = R[max(0, i - 1)]; b = R[i]; c = R[i + 1]; d = R[min(len(R) - 1, i + 2)]
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(5)))
    dense.append(R[-1])
    v = []; f = []
    for rz, cx, cy, w, d in dense:
        for i in range(k + 1):
            ang = pi / 2 - half + 2 * half * i / k
            v.append((cx + (w + extra) * cos(ang), cy + (d + extra) * sin(ang), rz))
    for j in range(len(dense) - 1):
        for i in range(k):
            u = j * (k + 1) + i; t = u + 1
            f.append((u, t, t + k + 1, u + k + 1))
    return mesh(n, m, v, f)

# Shirt: fitted cotton tee, tucked into the waistband (stays on the body, no floating hem)
loft('Jersey', 'Top', [
    (.892, 0, .004, .192, .129), (.915, 0, .004, .190, .128), (.96, 0, .002, .184, .127),
    (1.03, 0, .002, .178, .128), (1.10, 0, .004, .182, .130), (1.18, 0, .004, .194, .134),
    (1.25, 0, .002, .208, .133), (1.31, 0, -.002, .220, .130), (1.36, 0, -.006, .231, .126),
    (1.405, 0, -.008, .228, .119), (1.43, 0, -.010, .212, .112), (1.452, 0, -.012, .152, .102),
    (1.470, 0, -.014, .096, .092), (1.484, 0, -.016, .074, .082),
], k=56, sub=4, amp=.0014)
# Ribbed crew-neck band that hugs the neck
loft('Collar', 'Top', [(1.460, 0, -.015, .081, .088), (1.470, 0, -.0155, .078, .085), (1.482, 0, -.016, .0755, .082), (1.491, 0, -.016, .0735, .080)], k=40, sub=2, amp=.0005, cap=False)
# Turn-down collar: continues from the neckband, folds over and lies on the shoulders (one continuous band)
partial_loft('CollarFold', 'Top', [
    (1.462, 0, -.015, .080, .087), (1.479, 0, -.015, .084, .091), (1.488, 0, -.014, .094, .101),
    (1.485, 0, -.012, .115, .118), (1.470, 0, -.010, .134, .131), (1.452, 0, -.008, .148, .141),
    (1.447, 0, -.008, .142, .134),
], k=44, sub=2, gap=.10, amp=0)

# Short shirt sleeves built horizontally then dropped onto the shoulders (T-pose -> A-pose)
for s, j in ((-1, 0), (1, 1)):
    tube_arm('Sleeve' + str(j), 'Top', [
        (.194, 0, 1.384, .048, .056), (.226, -.002, 1.381, .055, .063), (.262, -.004, 1.375, .056, .064),
        (.308, -.006, 1.367, .052, .061), (.352, -.008, 1.357, .049, .057), (.392, -.010, 1.347, .046, .054),
        (.414, -.010, 1.341, .046, .054),
    ], s, k=40, sub=3, amp=.0012)
    tube_arm('SleeveCuff' + str(j), 'Top', [
        (.404, -.010, 1.344, .047, .055), (.412, -.010, 1.342, .048, .056), (.421, -.010, 1.339, .044, .051),
    ], s, k=40, sub=1)

# Closed knit cardigan worn over the shirt: hip length, crew neck, long sleeves, button placket, ribbed hem & cuffs
JACKET_RINGS = [
    (.900, 0, .004, .204, .139), (.925, 0, .004, .207, .141), (.97, 0, .002, .199, .138),
    (1.03, 0, .002, .192, .137), (1.10, 0, .004, .195, .139), (1.18, 0, .004, .207, .143),
    (1.25, 0, .002, .221, .142), (1.31, 0, -.002, .233, .139), (1.36, 0, -.006, .244, .134),
    (1.405, 0, -.008, .234, .124), (1.426, 0, -.010, .218, .116), (1.442, 0, -.011, .168, .103),
    (1.447, 0, -.012, .118, .095),
]
loft('Jacket', 'Jacket', JACKET_RINGS, k=56, sub=4, amp=.0016)
loft('JacketHem', 'Jacket', [(.894, 0, .004, .205, .140), (.903, 0, .004, .208, .143), (.921, 0, .004, .207, .142)], k=48, sub=2, amp=.0006, cap=False)
band_loft('JacketPlacket', 'Jacket', JACKET_RINGS[1:], half=.085, k=8, sub=3, extra=.004)
placket_y = {}
for z, cy, d in [(1.36, -.006, .134), (1.26, .002, .142), (1.16, .004, .143), (1.06, .002, .138), (.96, .002, .138)]:
    oval('JacketButton', 'Pearl', 0, cy + d + .008, z, .0054, .0032, .0054, 14, 9)
for s, j in ((-1, 0), (1, 1)):
    tube_arm('JacketSleeve' + str(j), 'Jacket', [
        (.180, 0, 1.382, .052, .062), (.214, -.002, 1.380, .060, .070), (.252, -.004, 1.374, .061, .071),
        (.300, -.006, 1.366, .057, .067), (.348, -.008, 1.356, .053, .062), (.386, -.010, 1.347, .049, .057),
        (.400, -.010, 1.343, .050, .058),
    ], s, k=40, sub=3, amp=.0011)
    tube_arm('JacketCuff' + str(j), 'Jacket', [
        (.392, -.010, 1.345, .052, .060), (.400, -.010, 1.343, .052, .060), (.410, -.010, 1.340, .047, .055),
    ], s, k=40, sub=1)

# Shirt back yoke / nape band that closes the neckline behind the collar so no skin shows through a gap
loft('NapeBand', 'Top', [(1.418, 0, -.006, .124, .110), (1.438, 0, -.008, .109, .101), (1.462, 0, -.012, .089, .093), (1.480, 0, -.014, .080, .088)], k=36, sub=2, cap=False)
# Shirt button placket + snap buttons (visible when the cardigan variant is off)
thread('Placket', 'Thread', [(0.0, .112, 1.442), (0.0, .128, 1.30), (0.0, .135, 1.12), (0.0, .131, .93)], .0011)
for z, yf in [(1.405, .113), (1.34, .123), (1.27, .131), (1.20, .136), (1.13, .136), (1.06, .136), (.99, .132), (.925, .130)]:
    oval('Snap', 'Pearl', 0, yf, z, .0042, .0026, .0042, 12, 8)

# Trousers: fitted legs, waistband under the belt, cuffs, seams, belt loops
loft('PantHip', 'Bottom', [(.872, 0, -.008, .186, .123), (.845, 0, -.012, .192, .128), (.81, 0, -.014, .190, .127),
                          (.78, 0, -.016, .184, .122), (.755, 0, -.018, .172, .112)], k=56, sub=3, amp=.0012)
for s, j in ((-1, 0), (1, 1)):
    loft('Pant' + str(j), 'Bottom', [
        (.842, s * .080, -.008, .094, .104), (.80, s * .082, -.010, .095, .106), (.74, s * .084, -.010, .092, .104),
        (.66, s * .086, -.010, .088, .100), (.56, s * .088, -.010, .082, .094), (.48, s * .090, -.010, .076, .088),
        (.44, s * .092, -.012, .073, .085), (.40, s * .093, -.012, .072, .083), (.34, s * .094, -.014, .068, .080),
        (.28, s * .096, -.016, .062, .074), (.22, s * .097, -.018, .056, .068), (.16, s * .098, -.018, .051, .063),
        (.115, s * .098, -.018, .048, .059), (.095, s * .098, -.018, .046, .057),
    ], k=40, sub=4, amp=.0012)
    loft('PantHem' + str(j), 'Bottom', [(.092, s * .098, -.018, .049, .060), (.104, s * .098, -.018, .050, .061), (.112, s * .098, -.018, .048, .059)], k=32, sub=1, cap=False)
    thread('Seam' + str(j), 'Thread', [(s * .168, -.010, .845), (s * .166, -.012, .44), (s * .146, -.018, .10)], .0009)
# belt loops sewn onto the waistband
for k, ang in enumerate([.42, 1.08, 2.05, 2.62, 3.92, 5.28]):
    lx = .2105 * cos(ang); ly = .002 + .1435 * sin(ang)
    lp = box('Bottom', lx, ly, .885, .017, .010, .052, .0035); lp.name = 'Loop' + str(k); lp.rotation_euler.z = ang

# Skirt (separate skinned mesh, shown for a few variants): A-line, waistband tucked under the belt, hem band
loft('Skirt', 'Skirt', [
    (.905, 0, -.002, .194, .127), (.888, 0, -.002, .196, .129), (.862, 0, -.004, .203, .136),
    (.82, 0, -.006, .218, .148), (.74, 0, -.008, .240, .168), (.64, 0, -.008, .258, .184),
    (.54, 0, -.008, .272, .196), (.47, 0, -.008, .278, .201),
], k=56, sub=4, amp=.0028, cap=False)
loft('SkirtHem', 'Trim', [(.482, 0, -.008, .279, .202), (.470, 0, -.008, .280, .203), (.456, 0, -.008, .278, .201)], k=48, sub=1, cap=False)

# Waist belt sits over the skirt/trouser waistband with a bronze buckle at the front
loft('Belt', 'Leather', [(.868, 0, .002, .203, .136), (.876, 0, .002, .207, .140), (.892, 0, .002, .208, .141), (.902, 0, .002, .204, .138)], k=56, sub=2, cap=False)
bkl = box('Bronze', 0, .145, .885, .044, .013, .030, .005); bkl.name = 'BeltBuckle'

# Sneakers: sole, last, toe cap, heel counter, tongue, laces, heel tab
for s, j in ((-1, 0), (1, 1)):
    sweep_y('SoleBase' + str(j), 'Sole', [
        (-.108, s * .098, .002, .030, .034), (-.100, s * .098, .0, .032, .046), (-.06, s * .098, 0, .033, .051),
        (.0, s * .098, 0, .033, .053), (.06, s * .098, 0, .031, .053), (.11, s * .098, .004, .030, .050),
        (.145, s * .098, .008, .028, .044), (.168, s * .098, .014, .026, .030),
    ], k=32, sub=3)
    sweep_y('Sole' + str(j), 'Shoe', [
        (-.104, s * .098, .028, .074, .040), (-.094, s * .098, .031, .082, .047), (-.05, s * .098, .033, .086, .051),
        (.0, s * .098, .033, .083, .052), (.055, s * .098, .032, .074, .052), (.10, s * .098, .031, .064, .050),
        (.135, s * .098, .028, .054, .045), (.155, s * .098, .024, .044, .036), (.165, s * .098, .020, .034, .018),
    ], k=32, sub=3)
    toe = oval('SoleToe' + str(j), 'Sole', s * .098, .150, .040, .040, .028, .018, 20); toe.rotation_euler.x = .12
    heel = oval('SoleHeel' + str(j), 'Shoe', s * .098, -.080, .055, .044, .034, .040, 20)
    tab = oval('SoleTab' + str(j), 'Trim', s * .098, -.1055, .070, .020, .009, .020, 16, 10)
    tongue = box('Sole', s * .098, .024, .096, .052, .018, .052, .008); tongue.name = 'SoleTongue' + str(j); tongue.rotation_euler.x = .42
    for k in range(4):
        lc = box('Sole', s * .098, .038 + k * .019, .092 - k * .006, .054, .005, .004, .0018)
        lc.name = 'SoleLace' + str(k) + '_' + str(j); lc.rotation_euler.x = .30

# ---------------------------------------------------------------- hair
# Scalp cap: an ellipsoid shell over the skull, cut away around the face so the hairline sits above the brow
def scalp():
    cx, cy, cz = 0, -.012, 1.652; rx, ry, rz = .102, .113, .112
    NU, NV = 40, 20
    v = []; f = []; grid = {}
    for iv in range(NV + 1):
        lat = pi * iv / NV          # 0 = top of the head
        for iu in range(NU):
            lon = 2 * pi * iu / NU
            x = cx + rx * sin(lat) * cos(lon); y = cy + ry * sin(lat) * sin(lon); z = cz + rz * cos(lat)
            grid[(iv, iu)] = len(v); v.append((x, y, z))
    for iv in range(NV):
        for iu in range(NU):
            a = grid[(iv, iu)]; b = grid[(iv, (iu + 1) % NU)]; c = grid[(iv + 1, (iu + 1) % NU)]; d = grid[(iv + 1, iu)]
            cz4 = (v[a][2] + v[b][2] + v[c][2] + v[d][2]) / 4; cy4 = (v[a][1] + v[b][1] + v[c][1] + v[d][1]) / 4
            if cz4 < 1.555: continue                               # below the nape
            if cy4 > .012 and cz4 < 1.706: continue                 # face opening
            f.append((a, b, c, d))
    # drop unused vertices
    used = sorted({i for face in f for i in face}); mp = {i: q for q, i in enumerate(used)}
    return mesh('HairCap', 'Hair', [v[i] for i in used], [[mp[i] for i in face] for face in f])
scalp()

def locks(name, strands, k=5):
    v = []; f = []; tints = []
    for path, w, h, brightness in strands:
        pts = [Vector(p) for p in path]
        for j, p in enumerate(pts):
            t = j / (len(pts) - 1)
            normal = Vector((p.x, p.y + .004, (p.z - 1.68) * 1.14)).normalized()
            u = (pts[min(j + 1, len(pts) - 1)] - pts[max(0, j - 1)]).normalized()
            b = normal.cross(u).normalized()
            a = len(v)
            for dd in [-1, -.37, 0, .37, 1]:
                fac = .04 + sin(pi * t) ** .62
                v.append(p + b * dd * w * fac + normal * h * fac * (1 - dd * dd))
                val = brightness * (.42 + .72 * (1 - abs(dd)) + .05 * sin(t * 22))
                tints.append((val, val, val, 1.))
            if j:
                for i in range(4):
                    q = a + i; f.append((q - 5, q - 4, q + 1, q))
    o = mesh(name, 'Hair', v, f)
    c = o.data.color_attributes.new(name='Lock', type='FLOAT_COLOR', domain='POINT')
    for a, tint in zip(c.data, tints): a.color = tint
    return o

# Ten side-swept styles: layered wavy ribbons with a soft part, denser than V58
for cut in range(10):
    paths = []
    for j in range(64):
        side = -1 if j < 44 else 1
        u = (j if j < 44 else j - 44) / (44 if j < 44 else 20)
        path = []
        for k in range(14):
            t = k / 13
            a = .30 + side * (.08 + t * (1.48 if side < 0 else 1.08)) + .17 * sin(t * pi + cut) * t
            z = 1.675 + .008 * (cut % 4) + (.021 + .009 * (cut % 3)) * sin(t * pi) - (.050 if cut % 2 else .016) * t * t
            r = (.099 + .008 * sin(t * pi) + .0025 * sin(j * 1.7)) * (1 - .26 * u ** 2)
            wob = .0045 * sin(6.5 * t + j * .9 + cut)
            path.append((.885 * r * sin(a) + wob * .3, r * cos(a) - .119 * u + .010 + (.008 if cut % 3 == 0 else 0) * sin(pi * t),
                         z + (.101 - .036 * t - .008 * (cut % 4)) * sin(u * 1.62) + .004 * sin(4 * t + 2 * j)))
        paths.append((path, .0092, .0032, rand.uniform(.62, 2.15)))
    locks('Sweep' + str(cut), paths)

# Sideburns / temples / nape volume
for s in (-1, 1):
    oval('Temple', 'Hair', s * .085, .012, 1.645, .0075, .024, .044, 16)
oval('Crown', 'Hair', 0, -.006, 1.706, .089, .112, .070, 32, 16)
oval('Nape', 'Hair', 0, -.062, 1.632, .078, .056, .102, 28, 14)
# Bun: compact, high at the back of the crown
oval('Bun', 'Hair', 0, -.102, 1.694, .046, .044, .048, 24, 14)
# Long: tapered sheet-like fall down the back instead of an egg
def long_hair():
    v = []; f = []; cols = []
    for row in range(10):
        t = row / 9
        z = 1.69 - .42 * t
        w = .085 * (1 - .28 * t) + .012 * sin(t * pi)
        d = -.105 - .028 * sin(t * 1.9)
        for col in range(9):
            u = (col - 4) / 4
            x = u * w
            y = d + .030 * cos(u * 1.2) + .010 * sin(t * 9 + u * 2)
            v.append((x, y, z))
            val = .65 + .45 * (1 - abs(u)) + .10 * sin(t * 14 + col)
            cols.append((val, val, val, 1))
        if row:
            for col in range(8):
                a = (row - 1) * 9 + col
                f.append((a, a + 1, a + 10, a + 9))
    # solidify by duplicating back side
    n0 = len(v)
    for i in range(n0):
        x, y, z = v[i]; v.append((x, y + .012, z)); cols.append((cols[i][0] * .6, cols[i][1] * .6, cols[i][2] * .6, 1))
    for row in range(9):
        for col in range(8):
            a = row * 9 + col
            f.append((n0 + a + 9, n0 + a + 10, n0 + a + 1, n0 + a))
    o = mesh('Long', 'Hair', v, f)
    c = o.data.color_attributes.new(name='Lock', type='FLOAT_COLOR', domain='POINT')
    for a, tint in zip(c.data, cols): a.color = tint
long_hair()
# Eyebrows: two thin ribbon arcs sitting just above the eyes
def ribbon(name, path, w=.0032, h=.0018):
    locks(name, [(path, w, h, .9)], )
for s in (-1, 1):
    pts = [(s * .014, .113, 1.647), (s * .026, .117, 1.653), (s * .040, .113, 1.655), (s * .052, .101, 1.648)]
    dense = []
    for i in range(len(pts) - 1):
        a = pts[max(0, i - 1)]; b = pts[i]; c = pts[i + 1]; d = pts[min(len(pts) - 1, i + 2)]
        for j in range(4):
            t = j / 4
            dense.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(3)))
    dense.append(pts[-1])
    ribbon('Brow' + ('L' if s < 0 else 'R'), dense, .0036, .0022)
    lpts = [(s * .019, .104, 1.6355), (s * .029, .112, 1.6385), (s * .041, .108, 1.6355), (s * .051, .098, 1.629)]
    ld = []
    for i in range(len(lpts) - 1):
        a = lpts[max(0, i - 1)]; b = lpts[i]; c = lpts[i + 1]; d = lpts[min(len(lpts) - 1, i + 2)]
        for j in range(4):
            t = j / 4
            ld.append(tuple(catmull(a[q], b[q], c[q], d[q], t) for q in range(3)))
    ld.append(lpts[-1])
    ribbon('Lash' + ('L' if s < 0 else 'R'), ld, .0028, .0013)

# ---------------------------------------------------------------- finalize meshes (apply modifiers / curves), then skin
bpy.context.view_layer.objects.active = None
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects: o.select_set(True)
bpy.context.view_layer.objects.active = bpy.context.scene.objects[0]
try: bpy.ops.object.convert(target='MESH')
except Exception as e: print('convert warn', e)
# bake object transforms into mesh data so skin weights, join and the armature all share world-space coordinates
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def join_into(target, parts):
    objs = [bpy.data.objects[n] for n in [target] + parts if n in bpy.data.objects]
    if len(objs) < 2: return
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = target

# --- hair / eyes / clothing merges (keeps per-variant visibility for hair & skirt)
join_into('HairBase', ['HairCap', 'Crown', 'Nape', 'Temple', 'Temple.001', 'BrowL', 'BrowR', 'LashL', 'LashR'])
join_into('Iris', ['Iris.001']); join_into('Pupil', ['Pupil.001']); join_into('Light', ['Light.001'])
join_into('Eyes', ['Iris', 'Pupil', 'Light'])
join_into('Jersey', ['Collar', 'CollarFold', 'NapeBand'])
join_into('Sleeve0', ['SleeveCuff0']); join_into('Sleeve1', ['SleeveCuff1'])
join_into('Wrist0', ['Palm0']); join_into('Wrist1', ['Palm1'])
join_into('Pant0', ['PantHem0']); join_into('Pant1', ['PantHem1'])
for j in (0, 1):
    parts = [o.name for o in bpy.data.objects if o.name.startswith(('SoleHeel', 'SoleToe', 'SoleTongue', 'SoleTab')) and o.name.endswith(str(j))]
    parts += [o.name for o in bpy.data.objects if o.name.startswith('SoleLace') and o.name.endswith('_' + str(j))]
    join_into('Sole' + str(j), parts)
snaps = sorted(o.name for o in bpy.data.objects if o.name.startswith('Snap'))
join_into('Snaps', snaps)
join_into('Seams', ['Seam0', 'Seam1'])
loops = sorted(o.name for o in bpy.data.objects if o.name.startswith('Loop'))
join_into('Loops', loops)
join_into('Skirt', ['SkirtHem'])
# cardigan is its own skinned mesh so it can be hidden on shirt-only variants
jkparts = sorted(o.name for o in bpy.data.objects if o.name.startswith('Jacket') and o.name != 'Jacket')
join_into('Jacket', jkparts)

body_parts = ['Sleeve0', 'Sleeve1', 'Wrist0', 'Wrist1', 'Pant0', 'Pant1', 'PantHip', 'Belt', 'BeltBuckle', 'Snaps', 'Seams',
              'Placket', 'Sole0', 'Sole1', 'SoleBase0', 'SoleBase1', 'Loops']
join_into('Jersey', body_parts)
bpy.data.objects['Jersey'].name = 'Body'

# ---------------------------------------------------------------- 206-bone skeleton (23 animated functional + anatomical detail bones)
def v3(x, y, z): return (x, y, z)
FUNC = [
    ('root', (0, 0, 0), (0, 0, .12), None),
    ('hips', (0, 0, .86), (0, 0, .95), 'root'),
    ('spine1', (0, 0, .95), (0, 0, 1.08), 'hips'),
    ('spine2', (0, 0, 1.08), (0, 0, 1.22), 'spine1'),
    ('chest', (0, 0, 1.22), (0, 0, 1.40), 'spine2'),
    ('neck', (0, 0, 1.40), (0, 0, 1.50), 'chest'),
    ('head', (0, 0, 1.50), (0, 0, 1.74), 'neck'),
]
for s, sfx in ((1, '.L'), (-1, '.R')):
    FUNC += [
        ('shoulder' + sfx, (s * .05, 0, 1.38), (s * .195, 0, 1.39), 'chest'),
        ('upperarm' + sfx, (s * .195, 0, 1.39), (s * .218, 0, 1.14), 'shoulder' + sfx),
        ('forearm' + sfx, (s * .218, 0, 1.14), (s * .288, 0, 1.05), 'upperarm' + sfx),
        ('hand' + sfx, (s * .288, 0, 1.05), (s * .305, 0, .96), 'forearm' + sfx),
        ('thigh' + sfx, (s * .085, 0, .85), (s * .094, .015, .45), 'hips'),
        ('shin' + sfx, (s * .094, .015, .45), (s * .099, -.01, .09), 'thigh' + sfx),
        ('foot' + sfx, (s * .099, -.01, .09), (s * .099, .11, .035), 'shin' + sfx),
        ('toe' + sfx, (s * .099, .11, .035), (s * .099, .17, .025), 'foot' + sfx),
    ]

EXTRA = []
def ex(name, parent, x, y, z, length=.035, dy=0, dz=None):
    dz = length if dz is None else dz
    EXTRA.append((name, (x, y, z), (x, y + dy, z + dz), parent))
# skull: 8 cranial + 14 facial + 6 ossicles + hyoid
for nm, x, y, z in [('frontal', 0, .055, 1.69), ('parietal.L', .045, .005, 1.70), ('parietal.R', -.045, .005, 1.70),
                    ('temporal.L', .072, -.005, 1.64), ('temporal.R', -.072, -.005, 1.64), ('occipital', 0, -.085, 1.655),
                    ('sphenoid', 0, .01, 1.655), ('ethmoid', 0, .06, 1.64)]:
    ex(nm, 'head', x, y, z, .03)
for nm, x, y, z in [('mandible', 0, .06, 1.50), ('maxilla.L', .03, .085, 1.575), ('maxilla.R', -.03, .085, 1.575),
                    ('zygomatic.L', .05, .07, 1.605), ('zygomatic.R', -.05, .07, 1.605), ('nasal', 0, .118, 1.605),
                    ('lacrimal.L', .028, .095, 1.615), ('lacrimal.R', -.028, .095, 1.615),
                    ('palatine.L', .02, .07, 1.55), ('palatine.R', -.02, .07, 1.55),
                    ('inferior_concha.L', .022, .085, 1.585), ('inferior_concha.R', -.022, .085, 1.585), ('vomer', 0, .08, 1.58)]:
    ex(nm, 'head', x, y, z, .025)
for nm, x in [('malleus.L', .088), ('malleus.R', -.088), ('incus.L', .086), ('incus.R', -.086), ('stapes.L', .083), ('stapes.R', -.083)]:
    ex(nm, 'head', x, -.01, 1.625, .012)
ex('hyoid', 'neck', 0, .05, 1.485, .02)
# vertebral column 26 + 24 ribs + sternum
for i in range(7): ex('C%d' % (i + 1), 'spine2' if i < 2 else 'neck', 0, -.055, 1.46 - i * .022, .016)
for i in range(12): ex('T%d' % (i + 1), 'chest', 0, -.075, 1.295 - i * .021, .018)
for i in range(5): ex('L%d' % (i + 1), 'spine1', 0, -.065, 1.045 - i * .035, .022)
ex('sacrum', 'hips', 0, -.05, .90, .05); ex('coccyx', 'hips', 0, -.04, .855, .03)
for i in range(12):
    z = 1.28 - i * .022; half = .055 + (0.0 if i > 6 else .025) + i * .004
    ex('rib%d.L' % (i + 1), 'chest', half, .015 + i * .002, z, .02, dy=.07, dz=-.006)
    ex('rib%d.R' % (i + 1), 'chest', -half, .015 + i * .002, z, .02, dy=.07, dz=-.006)
ex('sternum', 'chest', 0, .115, 1.30, .09, dz=-.085)
# pectoral girdle + hand
for s, sfx in ((1, '.L'), (-1, '.R')):
    ex('clavicle' + sfx, 'shoulder' + sfx, s * .11, .045, 1.40, .11, dz=-.006)
    ex('scapula' + sfx, 'shoulder' + sfx, s * .15, -.10, 1.33, .06)
    carp = ['scaphoid', 'lunate', 'triquetrum', 'pisiform', 'trapezium', 'trapezoid', 'capitate', 'hamate']
    for i, nm in enumerate(carp): ex(nm + sfx, 'hand' + sfx, s * (.30 + .004 * (i % 3)), .01 * (i - 3.5), .985 + .004 * (i % 4), .012)
    for i in range(5):
        ex('metacarpal%d%s' % (i + 1, sfx), 'hand' + sfx, s * .31, .014 * (i - 2), .99, .02, dz=-.015)
        ex('phalanx_p%d%s' % (i + 1, sfx), 'hand' + sfx, s * .315, .016 * (i - 2), .975, .015, dz=-.012)
        if i > 0:
            ex('phalanx_m%d%s' % (i + 1, sfx), 'hand' + sfx, s * .32, .017 * (i - 2), .963, .013, dz=-.01)
            ex('phalanx_d%d%s' % (i + 1, sfx), 'hand' + sfx, s * .32, .018 * (i - 2), .953, .011, dz=-.008)
# pelvic girdle + leg
for s, sfx in ((1, '.L'), (-1, '.R')):
    ex('hip' + sfx, 'hips', s * .09, -.01, .86, .07, dz=-.08)
    ex('patella' + sfx, 'shin' + sfx, s * .094, .055, .46, .03)
    tars = ['talus', 'calcaneus', 'navicular', 'cuboid', 'cuneiform_m', 'cuneiform_i', 'cuneiform_l']
    for i, nm in enumerate(tars): ex(nm + sfx, 'foot' + sfx, s * .099, -.03 + .02 * (i % 4), .055 + .006 * (i % 3), .014)
    for i in range(5):
        ex('metatarsal%d%s' % (i + 1, sfx), 'toe' + sfx, s * .099, .10 + .012 * i, .03, .02)
        ex('toe_p%d%s' % (i + 1, sfx), 'toe' + sfx, s * .099, .13 + .011 * i, .028, .014)
        if i > 0:
            ex('toe_m%d%s' % (i + 1, sfx), 'toe' + sfx, s * .099, .15 + .010 * i, .026, .012)
            ex('toe_d%d%s' % (i + 1, sfx), 'toe' + sfx, s * .099, .165 + .009 * i, .025, .010)
# pad / trim the anatomical detail list to hit exactly 206 bones in total
while len(FUNC) + len(EXTRA) > 206: EXTRA.pop()
k = 0
while len(FUNC) + len(EXTRA) < 206: k += 1; ex('sesamoid%d' % k, 'foot.L' if k % 2 else 'foot.R', .099 if k % 2 else -.099, .09, .03, .01)
names_all = [b[0] for b in FUNC] + [e[0] for e in EXTRA]
assert len(names_all) == len(set(names_all)) == 206, (len(names_all), len(set(names_all)))
print('BONES', len(names_all))

arm_data = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
ebs = arm_data.edit_bones
for nm, hd, tl, par in FUNC:
    eb = ebs.new(nm); eb.head = hd; eb.tail = tl
    if par: eb.parent = ebs[par]
for nm, hd, tl, par in EXTRA:
    eb = ebs.new(nm); eb.head = hd; eb.tail = tl; eb.parent = ebs[par]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- skin weights (functional bones only; detail bones stay unweighted)
def sat(t): return max(0.0, min(1.0, t))
def smooth(t):
    t = sat(t); return t * t * (3 - 2 * t)

def torso_w(z):
    if z <= .92: return {'hips': 1}
    if z < 1.02: t = smooth((z - .92) / .10); return {'hips': 1 - t, 'spine1': t}
    if z < 1.10: t = smooth((z - 1.02) / .08); return {'spine1': 1 - t, 'spine2': t}
    if z < 1.24: t = smooth((z - 1.10) / .14); return {'spine2': 1 - t, 'chest': t}
    return {'chest': 1}

def leg_w(z, sfx):
    if z >= .50: return {'thigh' + sfx: 1}
    if z > .40: t = smooth((z - .40) / .10); return {'thigh' + sfx: t, 'shin' + sfx: 1 - t}
    if z > .135: return {'shin' + sfx: 1}
    if z > .09: t = smooth((z - .09) / .045); return {'shin' + sfx: 1 - t, 'foot' + sfx: t}
    return None  # shoe object weights handled separately

def lerp_dict(a, b, t):
    out = {}
    for k in set(a) | set(b): out[k] = a.get(k, 0) * (1 - t) + b.get(k, 0) * t
    return out

def weight_object(o):
    nm = o.name; sfx = '.L' if nm.endswith('0') else '.R'
    if nm.startswith('JacketSleeve') or nm.startswith('JacketCuff'):
        fn = lambda co: {'upperarm' + sfx: 1}
    elif nm.startswith('Jacket') or nm in ('Jersey', 'Collar', 'Pocket', 'Placket', 'Snaps', 'Seams', 'NapeBand') or nm.startswith('Collar'):
        fn = lambda co: torso_w(co.z)
    elif nm.startswith('Sleeve'):
        fn = lambda co: {'upperarm' + sfx: 1}
    elif nm.startswith('Wrist'):
        fn = lambda co: ({'forearm' + sfx: 1} if co.z > 1.075 else ({'hand' + sfx: 1} if co.z < 1.03 else {'forearm' + sfx: smooth((co.z - 1.03) / .045), 'hand' + sfx: 1 - smooth((co.z - 1.03) / .045)}))
    elif nm.startswith('Pant') and nm in ('Pant0', 'Pant1'):
        fn = lambda co: leg_w(co.z, sfx) or {'shin' + sfx: 1}
    elif nm in ('PantHip', 'Belt', 'BeltBuckle') or nm.startswith('Loop'):
        fn = lambda co: {'hips': 1}
    elif nm.startswith('Skirt'):
        fn = lambda co: ({'hips': 1} if co.z > .84 else {'hips': .70, 'thigh.L' if co.x > 0 else 'thigh.R': .30})
    elif nm.startswith('Sole') or nm.startswith('SoleBase'):
        fn = lambda co: ({'foot' + sfx: 1 - smooth((abs(co.y) - .075) / .055) * (1 if co.y > 0 else 0), 'toe' + sfx: smooth((abs(co.y) - .075) / .055) * (1 if co.y > 0 else 0)})
    elif nm == 'Portrait':
        fn = lambda co: ({'neck': 1} if co.z < 1.46 else ({'head': 1} if co.z > 1.53 else {'neck': 1 - smooth((co.z - 1.46) / .07), 'head': smooth((co.z - 1.46) / .07)}))
    else:  # HairBase, Sweep0-9, Bun, Long, Eyes
        fn = lambda co: {'head': 1}
    groups = {}
    for vt in o.data.vertices:
        for b, w in fn(vt.co).items():
            if w <= .001: continue
            groups.setdefault(b, []).append((vt.index, w))
    for b, pairs in groups.items():
        vg = o.vertex_groups.new(name=b)
        for idx, w in pairs: vg.add([idx], w, 'REPLACE')

for o in list(bpy.context.scene.objects):
    if o.type == 'MESH': weight_object(o)

# armature modifiers + parenting
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
    o.parent = rig

# export
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'guest63.blend'), compress=True)
bpy.ops.object.select_all(action='SELECT')
kwargs = dict(filepath=str(out / 'guest63.glb'), export_format='GLB', export_apply=False, export_animations=False,
              export_vertex_color='ACTIVE', export_skins=True, export_all_influences=False, use_selection=False)
try:
    bpy.ops.export_scene.gltf(**kwargs, export_def_bones=False)
except TypeError:
    bpy.ops.export_scene.gltf(**kwargs)
print('EXPORTED guest63 meshes=%d bones=%d' % (len(meshes), len(arm_data.bones)))
