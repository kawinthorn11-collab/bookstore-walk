"""
Build the Sky Circle Circular Rotunda Mall in Blender 5.3.
Keeps ONLY Bookstore (north arc) + Food Hall & Cafe (south arc), arranged
compactly around a warm sunlit central circular atrium for maximum performance
and minimal RAM on mobile browsers.

Outputs (inside the project directory):
  - rotunda.blend
  - rotunda.glb
  - rotunda-layout.json  (exact geometry, collision, hotspots, menu anchors, shelf anchors)
  - preview_rotunda_*.png (EEVEE verification renders)
"""

import os
import math
import json
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = r"C:\Users\Macka\Desktop\bookstore-walk-ล่าสุด-20261219T032527Z-1-001\bookstore-walk-ล่าสุด"
TEX_DIR = os.path.join(OUT_DIR, "rotunda-tex")
os.makedirs(TEX_DIR, exist_ok=True)
random.seed(42)

# ---------------- Master Architectural Dimensions (metres, Blender Z-up) ----------------
R_OUTER = 18.0       # outer shell wall radius
R_WALK = 16.95       # max player walk radius inside clear perimeter
R_WALL_FACE = 17.55  # inner face of curved perimeter wall
H_WALL = 7.2         # main perimeter wall height
R_OCULUS = 4.6       # skylight opening radius
H_DOME = 9.4         # dome apex height above floor
SEGS_MAIN = 64       # smooth circle segmentation (still very light)

# Exact 9 food shops (from food.json) arranged across south arc (angle in degrees, CCW from +X)
FOOD_STALLS = [
    ("fc0",  "ข้าวมันไก่",           204, (0.68, 0.36, 0.20)),
    ("fc1",  "ก๋วยเตี๋ยวเรือ",       220, (0.55, 0.22, 0.18)),
    ("fc2",  "ผัดไทย · หอยทอด",      236, (0.72, 0.50, 0.18)),
    ("fc3",  "ข้าวขาหมู",            252, (0.45, 0.26, 0.16)),
    ("fc4",  "ส้มตำ · ไก่ย่าง",      268, (0.28, 0.48, 0.28)),
    ("fc5",  "ราเมงญี่ปุ่น",         284, (0.22, 0.30, 0.42)),
    ("fc6",  "ข้าวแกง",              300, (0.62, 0.44, 0.20)),
    ("fc7",  "เครื่องดื่ม · ขนมหวาน", 316, (0.56, 0.32, 0.38)),
    ("cafe", "BEAN & LEAF คาเฟ่",    332, (0.14, 0.32, 0.26)),
]

# 12 real bookstore zones mapped to info/<zone>.json (north arc)
BOOK_WALL_ZONES = [
    ("thai_fiction",    "นิยายไทย",          154),
    ("english_fiction", "นิยายต่างประเทศ",    134),
    ("manga_th",        "การ์ตูนไทย",         114),
    ("manga_jp",        "การ์ตูนญี่ปุ่น",      90),
    ("light_novel",     "ไลท์โนเวล",          66),
    ("business",        "ธุรกิจ · พัฒนาตน",   42),
]

BOOK_GONDOLA_ZONES = [
    ("thai_nonfiction", "หนังสือไทยทั่วไป",   142),
    ("mystery_fantasy", "สืบสวน · แฟนตาซี",   118),
    ("self_psych",      "จิตวิทยา",            96),
    ("art_design",      "ศิลปะ · ดีไซน์",      76),
    ("food_travel",     "อาหาร · ท่องเที่ยว",  54),
    ("children",        "หนังสือเด็ก",         32),
]

# Cafe dining tables tucked neatly between central plaza and food arc
DINING_ANGLES_DEG = [212, 236, 260, 284, 308, 330]
R_TABLE = 8.4

# Bookstore checkout counter (east side, right beside the plaza & cafe)
BOOK_COUNTER = {"x": 10.6, "y": 2.4, "ang_deg": 18, "len": 3.0, "dep": 0.72}


# ---------------- Clean Scene ----------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------- Lightweight Seamless Procedural PBR Textures (saved as tiny 512px JPGs) ----------------
def make_textures():
    """Generate tiny, crisp 512x512 seamless textures directly in Blender (no PIL needed)."""
    import numpy as np

    def save_rgb(path, arr):
        arr = np.clip(arr, 0.0, 1.0).astype(np.float32)
        h, w = arr.shape[:2]
        img = bpy.data.images.new(os.path.basename(path), width=w, height=h, alpha=False)
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[:, :, :3] = arr
        img.pixels.foreach_set(rgba.ravel())
        img.filepath_raw = path
        img.file_format = 'JPEG'
        img.save()
        return img

    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    tau = 2.0 * np.pi

    def fbm(fx=4, fy=4, octaves=4, seed=1):
        rng = np.random.default_rng(seed)
        acc = np.zeros((S, S), dtype=np.float32)
        amp = 0.5
        for o in range(octaves):
            f = 2 ** o
            p1, p2 = rng.uniform(0, tau, 2)
            p3, p4 = rng.uniform(0, tau, 2)
            acc += amp * (
                np.sin(tau * (fx * f * xx) + p1) * np.cos(tau * (fy * f * yy) + p2)
                + 0.5 * np.sin(tau * (fx * f * yy + fy * f * xx) + p3)
                + 0.5 * np.cos(tau * (fx * f * xx - fy * f * yy) + p4)
            )
            amp *= 0.5
        acc = (acc - acc.min()) / (acc.max() - acc.min() + 1e-6)
        return acc

    # 1. Warm oak wood grain (fine straight seamless planks)
    n1 = fbm(1, 3, 3, seed=7)
    rng_g = np.random.default_rng(77)
    fine = rng_g.normal(0.0, 0.04, (S, 1)).astype(np.float32)
    fine = np.broadcast_to(fine, (S, S))
    rings = 0.5 + 0.5 * np.sin(tau * (yy * 14.0 + n1 * 0.9))
    oak_t = np.clip(0.52 * rings + 0.30 * n1 + fine + 0.18, 0, 1)
    oak_c0 = np.array([0.52, 0.36, 0.21])
    oak_c1 = np.array([0.77, 0.60, 0.39])
    oak = oak_c0 + (oak_c1 - oak_c0) * oak_t[:, :, None]
    seam_y = np.abs((yy * 8.0) % 1.0 - 0.5) > 0.492
    oak[seam_y] *= 0.76
    oak_img = save_rgb(os.path.join(TEX_DIR, "oak_512.jpg"), oak)

    # 2. Dark walnut wood
    n2 = fbm(2, 5, 4, seed=13)
    rw = 0.5 + 0.5 * np.sin(tau * (yy * 22.0 + n2 * 2.4))
    wt = np.clip(0.55 * rw + 0.45 * n2, 0, 1)
    wc0 = np.array([0.15, 0.09, 0.055])
    wc1 = np.array([0.33, 0.21, 0.13])
    wal = wc0 + (wc1 - wc0) * wt[:, :, None]
    wal_img = save_rgb(os.path.join(TEX_DIR, "walnut_512.jpg"), wal)

    # 3. Cream terrazzo floor with subtle aggregate flecks
    rng = np.random.default_rng(21)
    base = np.ones((S, S, 3), dtype=np.float32) * np.array([0.84, 0.80, 0.73])
    n3 = fbm(3, 3, 4, seed=22)
    base *= (0.94 + 0.10 * n3[:, :, None])
    palette = [
        np.array([0.72, 0.67, 0.58]),
        np.array([0.58, 0.52, 0.44]),
        np.array([0.46, 0.42, 0.38]),
        np.array([0.78, 0.68, 0.54]),
        np.array([0.92, 0.89, 0.83]),
    ]
    for _ in range(950):
        cx = int(rng.integers(0, S))
        cy = int(rng.integers(0, S))
        rr = int(rng.integers(2, 7))
        col = palette[int(rng.integers(0, len(palette)))]
        y_idx = (np.arange(cy - rr, cy + rr + 1) % S)[:, None]
        x_idx = (np.arange(cx - rr, cx + rr + 1) % S)[None, :]
        dy = (np.arange(-rr, rr + 1))[:, None]
        dx = (np.arange(-rr, rr + 1))[None, :]
        mask = (dx * dx + dy * dy) <= (rr * rr)
        patch = base[y_idx, x_idx]
        patch[mask] = col
        base[y_idx, x_idx] = patch
    ter_img = save_rgb(os.path.join(TEX_DIR, "terrazzo_512.jpg"), base)

    # 4. Smooth warm Venetian plaster (no diamond grid)
    rng_p = np.random.default_rng(31)
    noise = rng_p.normal(0.0, 1.0, (S, S)).astype(np.float32)
    # cheap seamless box-blur smoothing
    sm = noise
    for _ in range(5):
        sm = 0.25 * (np.roll(sm, 1, 0) + np.roll(sm, -1, 0) + np.roll(sm, 1, 1) + np.roll(sm, -1, 1))
    sm = (sm - sm.min()) / (sm.max() - sm.min() + 1e-6)
    pl_c0 = np.array([0.86, 0.82, 0.75])
    pl_c1 = np.array([0.92, 0.89, 0.83])
    pl = pl_c0 + (pl_c1 - pl_c0) * sm[:, :, None]
    pl_img = save_rgb(os.path.join(TEX_DIR, "plaster_512.jpg"), pl)

    # Pack into blend for GLB export
    for im in (oak_img, wal_img, ter_img, pl_img):
        im.pack()
    return {"oak": oak_img, "walnut": wal_img, "terrazzo": ter_img, "plaster": pl_img}


# ---------------- Material Library ----------------
def make_mat(name, base_color=(0.8, 0.8, 0.8), rough=0.6, metal=0.0, img=None, emit=None, emit_str=0.0, alpha=1.0, dbl=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit is not None and emit_str > 0:
        try:
            bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emit_str
        except Exception:
            pass
    if alpha < 1.0:
        try:
            bsdf.inputs["Alpha"].default_value = alpha
            m.blend_method = 'BLEND'
        except Exception:
            pass
    if dbl:
        m.use_backface_culling = False
    return m


# ---------------- Mesh Builder (one bmesh per material -> ultra-low draw calls!) ----------------
class MatBucket:
    def __init__(self, mat):
        self.mat = mat
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")

    def add_box(self, cx, cy, cz, sx, sy, sz, rot_z=0.0, uv_scale=0.35):
        mat = (
            Matrix.Translation((cx, cy, cz))
            @ Matrix.Rotation(rot_z, 4, 'Z')
            @ Matrix.Diagonal((sx, sy, sz, 1.0))
        )
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat)
        verts = set(res["verts"])
        self._box_uv(verts, uv_scale)

    def add_cyl(self, cx, cy, cz, r1, r2, h, segs=16, rot_z=0.0, cap=True, uv_scale=0.35):
        mat = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z')
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=h, matrix=mat
        )
        self._box_uv(set(res["verts"]), uv_scale)

    def add_arc_ring(self, r_in, r_out, z0, z1, a0_deg, a1_deg, segs=24, uv_scale=0.25, caps=True):
        """Extruded circular arc prism (curved walls, counters, benches, cove bands, rings)."""
        bm = self.bm
        uv = self.uv_layer
        a0, a1 = math.radians(a0_deg), math.radians(a1_deg)
        full = abs(a1_deg - a0_deg) >= 359.9
        n = segs if full else segs
        rings = []
        for i in range(n + (0 if full else 1)):
            t = i / n
            a = a0 + (a1 - a0) * t
            ca, sa = math.cos(a), math.sin(a)
            v_ib = bm.verts.new((r_in * ca, r_in * sa, z0))
            v_ob = bm.verts.new((r_out * ca, r_out * sa, z0))
            v_ot = bm.verts.new((r_out * ca, r_out * sa, z1))
            v_it = bm.verts.new((r_in * ca, r_in * sa, z1))
            rings.append((v_ib, v_ob, v_ot, v_it, a * ((r_in + r_out) * 0.5)))
        count = len(rings) if full else len(rings) - 1
        for i in range(count):
            A = rings[i]
            B = rings[(i + 1) % len(rings)]
            u0, u1 = A[4] * uv_scale, B[4] * uv_scale
            if full and i == count - 1:
                u1 = (a1 * (r_in + r_out) * 0.5) * uv_scale
            # top, bottom, outer, inner
            quads = [
                ((A[3], A[2], B[2], B[3]), [(u0, 0), (u0, (r_out - r_in) * uv_scale), (u1, (r_out - r_in) * uv_scale), (u1, 0)]),
                ((A[0], B[0], B[1], A[1]), [(u0, 0), (u1, 0), (u1, (r_out - r_in) * uv_scale), (u0, (r_out - r_in) * uv_scale)]),
                ((A[1], B[1], B[2], A[2]), [(u0, z0 * uv_scale), (u1, z0 * uv_scale), (u1, z1 * uv_scale), (u0, z1 * uv_scale)]),
                ((A[0], A[3], B[3], B[0]), [(u0, z0 * uv_scale), (u0, z1 * uv_scale), (u1, z1 * uv_scale), (u1, z0 * uv_scale)]),
            ]
            for vs, uvs in quads:
                try:
                    f = bm.faces.new(vs)
                    for l, c in zip(f.loops, uvs):
                        l[uv].uv = c
                except ValueError:
                    pass
        if not full and caps:
            for R, flip in ((rings[0], False), (rings[-1], True)):
                vs = (R[0], R[1], R[2], R[3]) if not flip else (R[3], R[2], R[1], R[0])
                try:
                    f = bm.faces.new(vs)
                    for l in f.loops:
                        l[uv].uv = (l.vert.co.length * uv_scale, l.vert.co.z * uv_scale)
                except ValueError:
                    pass

    def add_icosphere(self, pos, rx, ry, rz, subdiv=2):
        mat = Matrix.Translation(pos) @ Matrix.Diagonal((rx, ry, rz, 1.0))
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=1.0, matrix=mat)
        self._box_uv(set(res["verts"]), 0.6)

    def add_branch(self, p0, p1, r0, r1, segs=7):
        v0, v1 = Vector(p0), Vector(p1)
        d = v1 - v0
        ln = d.length
        if ln < 1e-4:
            return
        mid = (v0 + v1) * 0.5
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        mat = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=segs, radius1=r0, radius2=r1, depth=ln, matrix=mat)
        self._box_uv(set(res["verts"]), 0.6)

    def add_disc(self, r_in, r_out, z, segs=64, uv_scale=0.18, flip=False):
        bm = self.bm
        uv = self.uv_layer
        v_i, v_o = [], []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            v_i.append(bm.verts.new((r_in * ca, r_in * sa, z)) if r_in > 0 else None)
            v_o.append(bm.verts.new((r_out * ca, r_out * sa, z)))
        vc = bm.verts.new((0, 0, z)) if r_in <= 0 else None
        for i in range(segs):
            j = (i + 1) % segs
            if r_in <= 0:
                vs = (vc, v_o[j], v_o[i]) if flip else (vc, v_o[i], v_o[j])
            else:
                vs = (v_i[i], v_i[j], v_o[j], v_o[i]) if flip else (v_i[i], v_o[i], v_o[j], v_i[j])
            try:
                f = bm.faces.new(vs)
                for l in f.loops:
                    l[uv].uv = (l.vert.co.x * uv_scale, l.vert.co.y * uv_scale)
            except ValueError:
                pass

    def _box_uv(self, verts, scale=0.35):
        uv = self.uv_layer
        seen_faces = set()
        for v in verts:
            for f in v.link_faces:
                if f in seen_faces:
                    continue
                seen_faces.add(f)
                n = f.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                for l in f.loops:
                    p = l.vert.co
                    if az >= ax and az >= ay:
                        l[uv].uv = (p.x * scale, p.y * scale)
                    elif ax >= ay:
                        l[uv].uv = (p.y * scale, p.z * scale)
                    else:
                        l[uv].uv = (p.x * scale, p.z * scale)

    def add_dome_shell(self, r_start, r_end, z_start, z_end, steps=10, segs=64, uv_scale=0.18):
        """Smooth curved revolved dome shell facing inward/downward with zero stair-steps."""
        bm = self.bm
        uv = self.uv_layer
        rings = []
        for s in range(steps + 1):
            t = s / steps
            r = r_start + (r_end - r_start) * t
            z = z_start + (z_end - z_start) * math.sin(t * math.pi * 0.5)
            ring = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append((ring, t))
        for s in range(steps):
            A, ta = rings[s]
            B, tb = rings[s + 1]
            for i in range(segs):
                j = (i + 1) % segs
                try:
                    f = bm.faces.new((A[i], B[i], B[j], A[j]))
                    u0, u1 = (i / segs) * 2.0 * math.pi * 8.0 * uv_scale, ((i + 1) / segs) * 2.0 * math.pi * 8.0 * uv_scale
                    for l, c in zip(f.loops, [(u0, ta * 3.0), (u0, tb * 3.0), (u1, tb * 3.0), (u1, ta * 3.0)]):
                        l[uv].uv = c
                except ValueError:
                    pass

    def to_object(self, name, col, smooth=False):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        obj = bpy.data.objects.new(name, me)
        obj.data.materials.append(self.mat)
        col.objects.link(obj)
        return obj


def build():
    reset_scene()
    scene = bpy.context.scene
    col = bpy.data.collections.new("SkyCircle")
    scene.collection.children.link(col)

    tex = make_textures()

    # Materials (only ~14 clean materials -> ~14 draw calls for the ENTIRE mall!)
    M = {
        "terrazzo":   make_mat("FloorTerrazzo", rough=0.38, img=tex["terrazzo"]),
        "oak":        make_mat("WoodOak",       rough=0.52, img=tex["oak"]),
        "walnut":     make_mat("WoodWalnut",    rough=0.56, img=tex["walnut"]),
        "plaster":    make_mat("WallPlaster",   rough=0.82, img=tex["plaster"]),
        "brass":      make_mat("BrushedBrass",  base_color=(0.78, 0.62, 0.34), rough=0.28, metal=0.88),
        "darkmetal":  make_mat("DarkMetal",     base_color=(0.11, 0.12, 0.13), rough=0.40, metal=0.80),
        "marble_top": make_mat("CounterMarble", base_color=(0.93, 0.90, 0.85), rough=0.26),
        "glow_warm":  make_mat("GlowWarm",      base_color=(1.0, 0.90, 0.72), rough=0.2, emit=(1.0, 0.84, 0.56), emit_str=2.6),
        "skylight":   make_mat("SkylightGlass", base_color=(0.76, 0.87, 0.96), rough=0.15, emit=(0.82, 0.91, 1.0), emit_str=1.5),
        "foliage":    make_mat("OliveFoliage",  base_color=(0.24, 0.38, 0.22), rough=0.72),
        "bark":       make_mat("TreeBark",      base_color=(0.30, 0.22, 0.16), rough=0.90),
        "glass":      make_mat("EntryGlass",    base_color=(0.68, 0.80, 0.88), rough=0.10, alpha=0.28, dbl=True),
        "cushion":    make_mat("BenchFabric",   base_color=(0.22, 0.34, 0.30), rough=0.86),
        "soil":       make_mat("PlanterSoil",   base_color=(0.18, 0.14, 0.10), rough=0.96),
    }

    B = {k: MatBucket(v) for k, v in M.items()}
    # Dedicated buckets for stall canopy colors (kept compact: 9 stalls share 5 heritage colors? No, 1 tiny material each is fine, only +9 calls or merge into vertex color! Wait: let's use distinct heritage colors for real visual character!)
    stall_mats = {}
    for sid, _, _, rgb in FOOD_STALLS:
        sm = make_mat(f"Stall_{sid}", base_color=rgb, rough=0.58)
        stall_mats[sid] = MatBucket(sm)

    # ---------------- 1. Floor, Inlaid Brass Rings & Outer Circular Wall ----------------
    B["terrazzo"].add_disc(0.0, R_OUTER + 0.1, 0.0, segs=SEGS_MAIN, uv_scale=0.24)
    # Warm oak inlaid circular plaza ring
    B["oak"].add_arc_ring(2.85, 6.15, 0.004, 0.012, 0, 360, segs=64, uv_scale=0.32, caps=False)
    # Thin brass inlay rings dividing plaza, walkway, and shop ring
    for rr in (2.85, 6.18, 11.4, 16.55):
        B["brass"].add_arc_ring(rr - 0.04, rr + 0.04, 0.005, 0.015, 0, 360, segs=64, caps=False)

    # Curved perimeter wall with two arched glass entry portals at East (0°) and West (180°)
    # Wall segments: North arc (12°..168°), South arc (192°..348°)
    B["plaster"].add_arc_ring(R_WALL_FACE, R_OUTER, 0.0, H_WALL, 12, 168, segs=36, uv_scale=0.22)
    B["plaster"].add_arc_ring(R_WALL_FACE, R_OUTER, 0.0, H_WALL, 192, 348, segs=36, uv_scale=0.22)
    # Lintels above East (-12°..12°) and West (168°..192°) glass portals
    for a0, a1 in ((-12, 12), (168, 192)):
        B["plaster"].add_arc_ring(R_WALL_FACE, R_OUTER, 4.4, H_WALL, a0, a1, segs=8, uv_scale=0.22)
        B["glass"].add_arc_ring(R_WALL_FACE + 0.18, R_WALL_FACE + 0.24, 0.0, 4.4, a0, a1, segs=8, caps=False)
        # Brass portal frame posts & transom
        for ap in (a0, (a0 + a1) * 0.5, a1):
            a = math.radians(ap)
            B["brass"].add_box((R_WALL_FACE + 0.14) * math.cos(a), (R_WALL_FACE + 0.14) * math.sin(a), 2.2, 0.18, 0.22, 4.4, rot_z=a)
        B["brass"].add_arc_ring(R_WALL_FACE + 0.06, R_WALL_FACE + 0.28, 4.32, 4.48, a0, a1, segs=8)

    # Recessed brass skirting & upper warm cove light ring around the entire rotunda
    B["brass"].add_arc_ring(R_WALL_FACE - 0.06, R_WALL_FACE + 0.02, 0.0, 0.16, 12, 168, segs=36)
    B["brass"].add_arc_ring(R_WALL_FACE - 0.06, R_WALL_FACE + 0.02, 0.0, 0.16, 192, 348, segs=36)
    B["walnut"].add_arc_ring(R_WALL_FACE - 0.35, R_WALL_FACE + 0.05, H_WALL - 0.55, H_WALL, 0, 360, segs=64, caps=False)
    B["glow_warm"].add_arc_ring(R_WALL_FACE - 0.30, R_WALL_FACE - 0.12, H_WALL - 0.60, H_WALL - 0.54, 0, 360, segs=64, caps=False)

    # 12 slender architectural fluted pilasters around the circle for rhythm
    for i in range(12):
        ang = 15 + i * 30
        a = math.radians(ang)
        pr = R_WALL_FACE - 0.18
        B["oak"].add_box(pr * math.cos(a), pr * math.sin(a), H_WALL * 0.5, 0.32, 0.42, H_WALL, rot_z=a)
        B["brass"].add_box((pr - 0.17) * math.cos(a), (pr - 0.17) * math.sin(a), H_WALL * 0.5, 0.05, 0.08, H_WALL - 0.4, rot_z=a)

    # ---------------- 2. Sweeping Radial Dome Ceiling + Skylight Oculus + Chandelier ----------------
    # Outer flat soffit ceiling ring (R = 12.2 .. 18.0 at H_WALL)
    B["plaster"].add_disc(12.0, R_OUTER + 0.1, H_WALL, segs=64, uv_scale=0.18, flip=True)
    # Smooth revolved coffered dome shell (R = 12.0 -> R_OCULUS rising H_WALL -> H_DOME)
    steps = 8
    B["plaster"].add_dome_shell(12.05, R_OCULUS, H_WALL, H_DOME, steps=steps, segs=64, uv_scale=0.18)
    # 24 sweeping continuous oak ceiling ribs cleanly nested 0.14 m below the dome curve (no clipping!)
    for i in range(24):
        a = math.radians(i * 15)
        for s in range(steps):
            t0, t1 = s / steps, (s + 1) / steps
            r0 = 12.0 + (R_OCULUS - 12.0) * t0
            r1 = 12.0 + (R_OCULUS - 12.0) * t1
            z0 = H_WALL + (H_DOME - H_WALL) * math.sin(t0 * math.pi * 0.5) - 0.18
            z1 = H_WALL + (H_DOME - H_WALL) * math.sin(t1 * math.pi * 0.5) - 0.18
            p0 = (r0 * math.cos(a), r0 * math.sin(a), z0)
            p1 = (r1 * math.cos(a), r1 * math.sin(a), z1)
            B["oak"].add_branch(p0, p1, 0.095, 0.075, segs=6)
    # Skylight oculus collar + luminous sky glass disc
    B["brass"].add_arc_ring(R_OCULUS - 0.12, R_OCULUS + 0.18, H_DOME - 0.35, H_DOME + 0.15, 0, 360, segs=48, caps=False)
    B["skylight"].add_disc(0.0, R_OCULUS + 0.05, H_DOME + 0.05, segs=48, flip=True)
    # Suspended double brass ring chandelier around central atrium
    for rr, zz, thick in ((5.8, 5.25, 0.07), (3.4, 5.65, 0.06)):
        B["brass"].add_arc_ring(rr - thick, rr + thick, zz, zz + 0.12, 0, 360, segs=48, caps=False)
        B["glow_warm"].add_arc_ring(rr - thick * 0.7, rr + thick * 0.7, zz - 0.04, zz + 0.01, 0, 360, segs=48, caps=False)
    # Suspension rods for chandelier
    for i in range(6):
        a = math.radians(i * 60 + 15)
        B["darkmetal"].add_branch((5.8 * math.cos(a), 5.8 * math.sin(a), 5.37), (5.8 * math.cos(a), 5.8 * math.sin(a), H_DOME - 0.2), 0.018, 0.018, segs=5)
        B["darkmetal"].add_branch((3.4 * math.cos(a), 3.4 * math.sin(a), 5.77), (3.4 * math.cos(a), 3.4 * math.sin(a), H_DOME + 0.02), 0.016, 0.016, segs=5)

    # ---------------- 3. Centerpiece Planter Island + 360° Curved Bench + Olive Tree ----------------
    B["terrazzo"].add_arc_ring(1.95, 2.25, 0.0, 0.62, 0, 360, segs=32, caps=False)
    B["soil"].add_disc(0.0, 1.98, 0.54, segs=24)
    # Curved built-in oak bench wrapping the planter (with sage fabric cushion ring)
    B["oak"].add_arc_ring(2.24, 2.86, 0.36, 0.44, 0, 360, segs=36, caps=False)
    B["cushion"].add_arc_ring(2.28, 2.82, 0.44, 0.50, 0, 360, segs=36, caps=False)
    B["walnut"].add_arc_ring(2.24, 2.66, 0.0, 0.36, 0, 360, segs=36, caps=False)
    B["glow_warm"].add_arc_ring(2.65, 2.71, 0.32, 0.36, 0, 360, segs=36, caps=False)

    # Stylized architectural olive/ficus tree (smooth tapered trunk + branching limbs + foliage puffs)
    B["bark"].add_branch((0, 0, 0.48), (0.08, -0.05, 1.75), 0.24, 0.16, segs=9)
    B["bark"].add_branch((0.08, -0.05, 1.70), (-0.06, 0.06, 2.75), 0.16, 0.10, segs=8)
    branches = [
        ((0.04, 0.0, 2.05), (1.05, 0.65, 3.25), 0.09, 0.045),
        ((0.04, 0.0, 2.15), (-1.10, 0.55, 3.35), 0.09, 0.045),
        ((0.00, 0.02, 2.25), (0.55, -1.15, 3.30), 0.085, 0.045),
        ((-0.02, 0.02, 2.35), (-0.75, -0.95, 3.20), 0.08, 0.04),
        ((-0.05, 0.05, 2.65), (0.25, 0.35, 3.95), 0.075, 0.035),
    ]
    for p0, p1, r0, r1 in branches:
        B["bark"].add_branch(p0, p1, r0, r1, segs=6)
    puffs = [
        ((0.0, 0.0, 3.92), 1.15, 1.08, 0.62),
        ((1.05, 0.65, 3.36), 0.86, 0.78, 0.50),
        ((1.55, 0.92, 3.18), 0.58, 0.55, 0.36),
        ((-1.08, 0.58, 3.42), 0.90, 0.82, 0.52),
        ((-1.58, 0.75, 3.22), 0.60, 0.54, 0.38),
        ((0.58, -1.08, 3.32), 0.86, 0.78, 0.48),
        ((0.88, -1.52, 3.16), 0.55, 0.52, 0.34),
        ((-0.78, -0.92, 3.28), 0.82, 0.76, 0.46),
        ((-1.22, -1.28, 3.15), 0.52, 0.50, 0.34),
        ((0.62, 0.28, 4.22), 0.76, 0.72, 0.44),
        ((-0.58, -0.18, 4.16), 0.72, 0.68, 0.42),
        ((0.05, 0.88, 3.78), 0.68, 0.64, 0.40),
        ((-0.18, -0.78, 3.74), 0.66, 0.62, 0.38),
    ]
    for pos, rx, ry, rz in puffs:
        B["foliage"].add_icosphere(pos, rx, ry, rz, subdiv=2)

    # ---------------- 4. North Half Arc: BOOKSTORE ("SKY BOOKS") ----------------
    shelf_anchors = []   # exported to rotunda-layout.json so Three.js populates real InstancedMesh books!
    sign_anchors = []    # exported for crisp Thai overhead zone signs
    solids_rects = []    # rotated box collision specs {cx, cy, w, d, ang}
    solids_circles = [{"cx": 0.0, "cy": 0.0, "r": 2.92}]  # central planter+bench

    # 4a. Curved Outer Bookcase Wall Bays (6 bays, angle ~28°..164°)
    R_WALL_SHELF = 16.45
    bay_half_deg = 9.0
    for zid, label, adeg in BOOK_WALL_ZONES:
        a0, a1 = adeg - bay_half_deg, adeg + bay_half_deg
        a = math.radians(adeg)
        # Back panel + dark walnut frame + canopy cove light
        B["walnut"].add_arc_ring(R_WALL_SHELF + 0.52, R_WALL_SHELF + 0.70, 0.0, 3.45, a0, a1, segs=8)
        B["walnut"].add_arc_ring(R_WALL_SHELF - 0.12, R_WALL_SHELF + 0.70, 3.30, 3.55, a0, a1, segs=8)
        B["glow_warm"].add_arc_ring(R_WALL_SHELF - 0.02, R_WALL_SHELF + 0.14, 3.24, 3.30, a0 + 0.5, a1 - 0.5, segs=8, caps=False)
        # Base plinth
        B["walnut"].add_arc_ring(R_WALL_SHELF - 0.04, R_WALL_SHELF + 0.55, 0.0, 0.18, a0, a1, segs=8)
        # 5 horizontal oak shelf decks
        for s_z in (0.18, 0.76, 1.34, 1.92, 2.50):
            B["oak"].add_arc_ring(R_WALL_SHELF, R_WALL_SHELF + 0.52, s_z, s_z + 0.045, a0 + 0.3, a1 - 0.3, segs=8, caps=False)
        # Vertical dividers
        for ddeg in (a0, a0 + 6.0, a1 - 6.0, a1):
            da = math.radians(ddeg)
            B["walnut"].add_box((R_WALL_SHELF + 0.28) * math.cos(da), (R_WALL_SHELF + 0.28) * math.sin(da), 1.72, 0.52, 0.06, 3.32, rot_z=da)
        # Sign anchor facing inward
        sr = R_WALL_SHELF - 0.14
        sign_anchors.append({
            "kind": "zone", "id": zid, "label": label,
            "x": round(sr * math.cos(a), 3), "y": round(sr * math.sin(a), 3), "z": 3.48,
            "rot": round(a + math.pi, 4), "w": 3.2, "h": 0.44
        })
        # Book shelf anchor points (straight sub-segments facing center)
        for sub_a in (adeg - 4.5, adeg + 4.5):
            sa = math.radians(sub_a)
            shelf_anchors.append({
                "zone": zid, "label": label, "kind": "wall",
                "x": round((R_WALL_SHELF + 0.18) * math.cos(sa), 3),
                "y": round((R_WALL_SHELF + 0.18) * math.sin(sa), 3),
                "rot": round(sa + math.pi, 4),
                "w": 2.35, "levels": [0.225, 0.805, 1.385, 1.965, 2.545], "double": False
            })

    # 4b. 6 Low Fan-Shaped Gondola Bookcases (R = 11.4 m — easy sightlines across the rotunda!)
    R_GONDOLA = 11.35
    for zid, label, adeg in BOOK_GONDOLA_ZONES:
        a = math.radians(adeg)
        cx, cy = R_GONDOLA * math.cos(a), R_GONDOLA * math.sin(a)
        rot = a + math.pi * 0.5  # tangential arc orientation
        glen, gdep, gh = 2.65, 0.58, 1.56
        # Center spine + plinth + top cap + brass trim
        B["walnut"].add_box(cx, cy, gh * 0.5, glen, 0.06, gh, rot_z=rot)
        B["walnut"].add_box(cx, cy, 0.08, glen + 0.06, gdep + 0.04, 0.16, rot_z=rot)
        B["oak"].add_box(cx, cy, gh + 0.025, glen + 0.08, gdep + 0.06, 0.05, rot_z=rot)
        B["brass"].add_box(cx, cy, gh + 0.055, glen - 0.1, 0.04, 0.02, rot_z=rot)
        # End panels
        dx, dy = math.cos(rot) * (glen * 0.5), math.sin(rot) * (glen * 0.5)
        for sgn in (-1, 1):
            B["walnut"].add_box(cx + sgn * dx, cy + sgn * dy, gh * 0.5, 0.05, gdep + 0.02, gh, rot_z=rot)
        # 3 oak shelves
        for sz in (0.16, 0.60, 1.04):
            B["oak"].add_box(cx, cy, sz, glen - 0.04, gdep, 0.038, rot_z=rot)
        # Overhead small brass badge anchor
        sign_anchors.append({
            "kind": "zone", "id": zid, "label": label,
            "x": round(cx, 3), "y": round(cy, 3), "z": gh + 0.42,
            "rot": round(a + math.pi, 4), "w": 1.65, "h": 0.28
        })
        shelf_anchors.append({
            "zone": zid, "label": label, "kind": "gondola",
            "x": round(cx, 3), "y": round(cy, 3),
            "rot": round(a + math.pi, 4),
            "w": glen - 0.22, "levels": [0.18, 0.62, 1.06], "double": True
        })
        solids_rects.append({"cx": round(cx, 3), "cy": round(cy, 3), "w": glen + 0.25, "d": gdep + 0.25, "ang": round(rot, 4)})

    # 4c. Bookstore Checkout Counter (east side, close to central plaza & cafe)
    bc = BOOK_COUNTER
    ba = math.radians(bc["ang_deg"])
    bc_rot = ba + math.pi * 0.5
    B["walnut"].add_box(bc["x"], bc["y"], 0.47, bc["len"], bc["dep"], 0.94, rot_z=bc_rot)
    B["marble_top"].add_box(bc["x"], bc["y"], 0.97, bc["len"] + 0.14, bc["dep"] + 0.14, 0.06, rot_z=bc_rot)
    # Recessed brass front kick & glow line
    nx, ny = -math.cos(ba), -math.sin(ba)
    B["brass"].add_box(bc["x"] + nx * (bc["dep"] * 0.5 + 0.01), bc["y"] + ny * (bc["dep"] * 0.5 + 0.01), 0.10, bc["len"] - 0.1, 0.03, 0.14, rot_z=bc_rot)
    B["glow_warm"].add_box(bc["x"] + nx * (bc["dep"] * 0.5 + 0.02), bc["y"] + ny * (bc["dep"] * 0.5 + 0.02), 0.92, bc["len"] - 0.12, 0.03, 0.03, rot_z=bc_rot)
    # Simple POS screen
    B["darkmetal"].add_box(bc["x"], bc["y"], 1.18, 0.36, 0.05, 0.24, rot_z=bc_rot)
    solids_rects.append({"cx": bc["x"], "cy": bc["y"], "w": bc["len"] + 0.35, "d": bc["dep"] + 0.35, "ang": round(bc_rot, 4)})
    sign_anchors.append({
        "kind": "counter", "id": "books_pay", "label": "ชำระเงิน · SKY BOOKS",
        "x": bc["x"], "y": bc["y"], "z": 2.45, "rot": round(ba + math.pi, 4), "w": 2.2, "h": 0.36
    })

    # ---------------- 5. South Half Arc: FOOD COURT & CAFE (9 Stalls) ----------------
    R_STALL_FRONT = 13.75
    R_STALL_BACK = 17.25
    stall_meta = []
    menu_anchors = []

    for sid, label, adeg, rgb in FOOD_STALLS:
        a0, a1 = adeg - 7.3, adeg + 7.3
        a = math.radians(adeg)
        # Back kitchen wall panel + side dividers
        B["plaster"].add_arc_ring(R_STALL_BACK - 0.12, R_STALL_BACK + 0.22, 0.0, 3.6, a0, a1, segs=6)
        B["walnut"].add_arc_ring(R_STALL_BACK - 0.55, R_STALL_BACK - 0.12, 0.0, 0.95, a0 + 0.3, a1 - 0.3, segs=6)
        for ddeg in (a0, a1):
            da = math.radians(ddeg)
            B["walnut"].add_box(
                (R_STALL_FRONT + R_STALL_BACK) * 0.5 * math.cos(da),
                (R_STALL_FRONT + R_STALL_BACK) * 0.5 * math.sin(da),
                1.8, (R_STALL_BACK - R_STALL_FRONT), 0.10, 3.6, rot_z=da
            )
        # Curved front oak counter + marble top + brass toe kick
        B["oak"].add_arc_ring(R_STALL_FRONT, R_STALL_FRONT + 0.72, 0.0, 0.96, a0 + 0.2, a1 - 0.2, segs=8)
        B["marble_top"].add_arc_ring(R_STALL_FRONT - 0.08, R_STALL_FRONT + 0.80, 0.96, 1.03, a0 + 0.1, a1 - 0.1, segs=8)
        B["brass"].add_arc_ring(R_STALL_FRONT - 0.02, R_STALL_FRONT + 0.02, 0.0, 0.12, a0 + 0.2, a1 - 0.2, segs=8, caps=False)
        # Distinctive heritage-colored canopy fascia + ceiling soffit
        sm = stall_mats[sid]
        sm.add_arc_ring(R_STALL_FRONT - 0.22, R_STALL_BACK + 0.1, 2.75, 3.65, a0, a1, segs=8)
        B["brass"].add_arc_ring(R_STALL_FRONT - 0.25, R_STALL_FRONT - 0.18, 2.72, 2.78, a0, a1, segs=8, caps=False)
        # Glowing strip under canopy
        B["glow_warm"].add_arc_ring(R_STALL_FRONT - 0.05, R_STALL_FRONT + 0.20, 2.70, 2.75, a0 + 0.4, a1 - 0.4, segs=8, caps=False)
        # Warm brass pendant lamp hanging over the stall counter
        lx, ly = (R_STALL_FRONT + 0.22) * math.cos(a), (R_STALL_FRONT + 0.22) * math.sin(a)
        B["darkmetal"].add_branch((lx, ly, 2.75), (lx, ly, 2.18), 0.012, 0.012, segs=5)
        B["brass"].add_cyl(lx, ly, 2.12, 0.20, 0.06, 0.14, segs=12)
        B["glow_warm"].add_cyl(lx, ly, 2.06, 0.06, 0.06, 0.04, segs=8)

        # Backlit menu lightbox anchor facing inward at eye/overhead height
        mr = R_STALL_FRONT + 0.10
        menu_anchors.append({
            "id": sid, "label": label,
            "x": round((R_STALL_BACK - 0.22) * math.cos(a), 3),
            "y": round((R_STALL_BACK - 0.22) * math.sin(a), 3),
            "z": 2.02, "rot": round(a + math.pi, 4),
            "w": 3.05, "h": 0.72,
            "hdr_x": round((R_STALL_FRONT - 0.24) * math.cos(a), 3),
            "hdr_y": round((R_STALL_FRONT - 0.24) * math.sin(a), 3),
            "hdr_z": 3.20
        })
        stall_meta.append({
            "name": sid, "label": label,
            "ang_deg": adeg,
            "cx": round((R_STALL_FRONT - 1.15) * math.cos(a), 3),
            "cy": round((R_STALL_FRONT - 1.15) * math.sin(a), 3),
            "x0": round(mr * math.cos(a) - 1.5, 2),
            "x1": round(mr * math.cos(a) + 1.5, 2),
            "y0": round(mr * math.sin(a) - 1.0, 2),
            "y1": round(mr * math.sin(a) + 1.0, 2),
            "counter_x": round(mr * math.cos(a), 3),
            "counter_y": round(mr * math.sin(a), 3),
            "rot": round(a + math.pi, 4),
            "rgb": list(rgb),
        })

    # ---------------- 6. Dining Tables & Chairs (Close to Food Stalls & Central Plaza) ----------------
    seats_meta = []
    for adeg in DINING_ANGLES_DEG:
        a = math.radians(adeg)
        tx, ty = R_TABLE * math.cos(a), R_TABLE * math.sin(a)
        # Round terrazzo café table on brass pedestal
        B["brass"].add_cyl(tx, ty, 0.03, 0.30, 0.26, 0.06, segs=16)
        B["brass"].add_cyl(tx, ty, 0.38, 0.045, 0.045, 0.68, segs=10)
        B["marble_top"].add_cyl(tx, ty, 0.74, 0.56, 0.56, 0.04, segs=20)
        solids_circles.append({"cx": round(tx, 3), "cy": round(ty, 3), "r": 0.68})
        # 3 compact modern wooden chairs around each table
        for k in range(3):
            ca = a + k * (2.0 * math.pi / 3.0) + 0.35
            sx, sy = tx + 0.88 * math.cos(ca), ty + 0.88 * math.sin(ca)
            crot = ca + math.pi
            # Seat cushion + oak seat frame + 4 slender darkmetal legs + curved backrest
            B["cushion"].add_cyl(sx, sy, 0.45, 0.22, 0.21, 0.05, segs=12)
            B["oak"].add_cyl(sx, sy, 0.415, 0.23, 0.22, 0.03, segs=12)
            for lx, ly in ((-0.14, -0.14), (0.14, -0.14), (-0.14, 0.14), (0.14, 0.14)):
                wx = sx + lx * math.cos(crot) - ly * math.sin(crot)
                wy = sy + lx * math.sin(crot) + ly * math.cos(crot)
                B["darkmetal"].add_cyl(wx, wy, 0.20, 0.018, 0.014, 0.40, segs=5)
            bx = sx - 0.19 * math.cos(crot)
            by = sy - 0.19 * math.sin(crot)
            B["oak"].add_box(bx, by, 0.74, 0.04, 0.36, 0.20, rot_z=crot)
            for py_off in (-0.13, 0.13):
                px = bx - py_off * math.sin(crot)
                py = by + py_off * math.cos(crot)
                B["darkmetal"].add_cyl(px, py, 0.56, 0.015, 0.015, 0.30, segs=5)
            seats_meta.append([round(sx, 3), round(sy, 3), round(crot, 4), 0])

    # Convert all buckets to Blender objects
    objs = []
    SMOOTH_KEYS = {"foliage", "bark", "cushion", "brass"}
    for k, bkt in B.items():
        if len(bkt.bm.verts) > 0:
            objs.append(bkt.to_object(f"Rotunda_{k}", col, smooth=(k in SMOOTH_KEYS)))
        else:
            bkt.bm.free()
    for sid, bkt in stall_mats.items():
        if len(bkt.bm.verts) > 0:
            objs.append(bkt.to_object(f"Rotunda_Stall_{sid}", col))
        else:
            bkt.bm.free()

    # Stats
    total_tris = sum(sum(max(0, len(p.vertices) - 2) for p in o.data.polygons) for o in objs)
    print(f"ROTUNDA BUILT: {len(objs)} mesh objects, {total_tris:,} triangles")

    # ---------------- Lighting & World (for EEVEE verification renders) ----------------
    world = bpy.data.worlds.new("SkyWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.12, 0.16, 0.22, 1.0)
    bg.inputs["Strength"].default_value = 0.7

    def add_light(name, ltype, loc, power, color=(1, 0.94, 0.85), size=1.0, rot=(0, 0, 0)):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = power
        ld.color = color
        if ltype == 'AREA':
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = rot
        col.objects.link(lo)
        return lo

    add_light("KeySkylight", 'AREA', (0, 0, 8.8), 1800, color=(0.95, 0.97, 1.0), size=6.5)
    add_light("WarmNorth",   'POINT', (0, 10.5, 4.8), 420, color=(1.0, 0.87, 0.68))
    add_light("WarmSouth",   'POINT', (0, -10.5, 4.8), 450, color=(1.0, 0.84, 0.62))
    add_light("WarmEast",    'POINT', (10.5, 0, 4.8), 320, color=(1.0, 0.88, 0.72))
    add_light("WarmWest",    'POINT', (-10.5, 0, 4.8), 320, color=(1.0, 0.88, 0.72))

    # ---------------- Save .blend ----------------
    blend_path = os.path.join(OUT_DIR, "rotunda.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("SAVED", blend_path)

    # ---------------- Export rotunda.glb (ONLY mesh objects, crisp & tiny!) ----------------
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    glb_path = os.path.join(OUT_DIR, "rotunda.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        use_selection=True,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='JPEG',
        export_jpeg_quality=88,
        export_lights=False,
        export_cameras=False,
    )
    print(f"EXPORTED {glb_path} ({os.path.getsize(glb_path)/1024:.0f} KB)")

    # ---------------- Export rotunda-layout.json (exact source of truth for Three.js + bots62) ----------------
    layout_data = {
        "rOuter": R_OUTER,
        "rWalk": R_WALK,
        "rStallFront": R_STALL_FRONT,
        "rWallShelf": R_WALL_SHELF,
        "hWall": H_WALL,
        "hDome": H_DOME,
        "spawn": {"x": -4.6, "y": -0.5, "yaw": -1.52},  # standing in plaza, looking cleanly at books & food!
        "navBounds": {"X0": -17.5, "X1": 17.5, "Y0": -17.5, "Y1": 17.5, "C": 0.50},
        "stalls": stall_meta,
        "menuAnchors": menu_anchors,
        "shelfAnchors": shelf_anchors,
        "signAnchors": sign_anchors,
        "seats": seats_meta,
        "counter": bc,
        "solids": {
            "circles": solids_circles,
            "rects": solids_rects,
            "stallArc": {"rIn": R_STALL_FRONT - 0.35, "a0": 196.7, "a1": 339.3},
            "wallBookArc": {"rIn": R_WALL_SHELF - 0.25, "a0": 33.0, "a1": 163.0},
        },
        "foodZones": [{"id": s[0], "label": s[1], "ang": s[2], "rgb": list(s[3])} for s in FOOD_STALLS],
        "bookZones": [{"id": z[0], "label": z[1]} for z in BOOK_WALL_ZONES + BOOK_GONDOLA_ZONES],
    }
    lj_path = os.path.join(OUT_DIR, "rotunda-layout.json")
    with open(lj_path, "w", encoding="utf-8") as f:
        json.dump(layout_data, f, ensure_ascii=False, indent=2)
    print("EXPORTED", lj_path)

    # ---------------- Render EEVEE Previews ----------------
    eng_items = [e.identifier for e in scene.render.bl_rna.properties['engine'].enum_items]
    scene.render.engine = next((e for e in eng_items if 'EEVEE' in e), 'CYCLES')
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0.2

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 20
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    col.objects.link(cam_obj)
    scene.camera = cam_obj

    def look_at(loc, target, lens=20):
        cam_data.lens = lens
        cam_obj.location = Vector(loc)
        d = Vector(target) - cam_obj.location
        cam_obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

    views = [
        ("preview_rotunda_books.png",  (0.0, -6.5, 2.0),  (0.0, 12.0, 2.2), 18),
        ("preview_rotunda_food.png",   (0.0,  6.5, 2.0),  (0.0, -12.0, 2.0), 18),
        ("preview_rotunda_wide.png",   (-12.5, -2.0, 3.2), (4.5, 2.0, 2.2), 18),
        ("preview_rotunda_top.png",    (0.0, -2.0, 21.0), (0.0, 0.0, 0.0), 20),
    ]
    # For top-down view, temporarily hide ceiling objects so interior layout is visible
    ceil_objs = [o for o in objs if o.name in ("Rotunda_skylight",)]
    for fname, loc, tgt, lens in views:
        if "top" in fname:
            # Slice view from just under dome height inside!
            look_at((0.0, -1.0, 6.9), (0.0, 0.0, 0.0), 13)
        else:
            look_at(loc, tgt, lens)
        out_p = os.path.join(OUT_DIR, fname)
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        print("RENDERED", fname)


if __name__ == "__main__":
    build()
