"""
build_all_circle_mall.py — Adapt the ORIGINAL room-entry.glb in Blender 5.3 into a
GIANT 195-meter single-level circular supermall containing EVERY SINGLE EXISTING SHOP:
  - CENTER: 100% of the ORIGINAL bookstore (books, manga, hallC, asia, ALL 150,638 real books untouched!)
  - RING (R_FRONT = 68m, R_OUTER = 97.5m, diameter 195m), 5 clearly separated color-coded zones:
      Zone 1 (238°-302° South): Food Court (8 real Stalls fc0..fc7 + BEAN & LEAF cafe + 47 FcTables + 182 FcChairs + 12 food islands)
      Zone 2 (313°-348° SE):    Side Shops (TOY PLANET, PAPER & INK, CHARACTER LAND, GIFT GALLERY, HOME & GIFTS)
      Zone 3 (  1°- 43° E-NE):  Sport & Sneakers hall (adidas, Supersports, Nike, HOKA, ASICS, New Balance)
      Zone 4 ( 50°-158° N-NW):  Fashion halls (denim, western, casual, lifestyle — UNIQLO/ZARA/PULL&BEAR/Bershka/Levi's/JASPAL/HOME)
      Zone 5 (169°-203° West):  Blindbox & Figures hall (5 Gacha machines, BBRug, BBBand, BBWallArt, anime/toy displays)
  - ZERO shops rebuilt from scratch: EVERY wall, shell, stall, rack, fold table, gacha, shelf wall,
    glass case, table, chair, and sign is moved directly from room-entry.glb!
  - Exports exact rigid transforms in circle-mall.json so main.js moves ALL LAY.prods to match 1:1.
"""
import bpy
import bmesh
import json
import math
import os
import re
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
IN_GLB = os.path.join(ROOT, "room-entry.glb")
OUT_GLB = os.path.join(ROOT, "room-circle.glb")
OUT_BLEND = os.path.join(ROOT, "room-circle.blend")
OUT_JSON = os.path.join(ROOT, "circle-mall.json")

CX, CY = 12.0, 20.0      # exact center of the original bookstore rectangle [-36..60, 0..40]
R_INNER_RING = 55.0      # clears all 4 bookstore corners (max dist 54.6m)
R_TABLE_INNER = 58.2
R_TABLE_OUTER = 61.2
R_ISLAND = 60.5
R_FRONT = 68.0           # shop front line (circumference 427m!)
R_OUTER = 97.5           # outer perimeter wall (diameter 195m!)
WALL_H = 5.6

STALL_LABELS = {
    "fc0": "ข้าวมันไก่",
    "fc1": "ก๋วยเตี๋ยวเรือ",
    "fc2": "ผัดไทย · หอยทอด",
    "fc3": "ข้าวขาหมู",
    "fc4": "ส้มตำ · ไก่ย่าง",
    "fc5": "ราเมงญี่ปุ่น",
    "fc6": "ข้าวแกง",
    "fc7": "เครื่องดื่ม · ขนมหวาน",
    "cafe": "BEAN & LEAF คาเฟ่",
}

# Zone 1: ALL 9 real food venues fanned nicely across South (242°..298°, 7° apart, centered on 270°)
FOOD_SLOTS = [
    ("cafe", "CafeCounter.001", 238.0),
    ("fc0",  "Stall",           247.0),
    ("fc1",  "Stall.001",       255.0),
    ("fc2",  "Stall.002",       263.0),
    ("fc3",  "Stall.003",       270.0),
    ("fc4",  "Stall.004",       277.0),
    ("fc5",  "Stall.005",       285.0),
    ("fc6",  "Stall.006",       293.0),
    ("fc7",  "Stall.007",       301.0),
]

# ALL 12 real promenade food/brand islands arranged along the south/west/east inner food boulevard
ISLAND_ANGLES = [
    (0,  218.0),  # Apple Central World
    (1,  226.0),  # Starbucks
    (2,  234.0),  # Bonchon
    (3,  248.0),  # Ros Niyom · Snacks
    (4,  256.0),  # S&P Bakery
    (5,  264.0),  # Ginger Farm Kitchen
    (6,  272.0),  # SEE FAH
    (7,  280.0),  # NARA Thai Cuisine
    (8,  288.0),  # Ros Prod
    (9,  296.0),  # Hua Seng Hong
    (10, 305.0),  # Ros Niyom · Noodles
    (11, 312.0),  # Ros Niyom · Thai
]

# ALL real retail & side-shop halls (lifted verbatim from room-entry.glb to z = 0 around R_FRONT = 68m!)
# Tuple: (id, label, color, src_x0, src_x1, src_y0, src_y1, src_z0, src_z1, front_side, dst_ang_deg, front_depth_offset)
# front_side: '-y' means original hall opens toward -Y (south, e.g. lower floors y=0..20); '+y' means opens toward +Y (north, e.g. y=-26..-6)
HALL_SPECS = [
    # Zone 2: Side shops (lifted from Floor 0 y=[-11,-6]!)
    ("side_west", "TOY PLANET · PAPER & INK · CHARACTER LAND · GIFT GALLERY", "#b87a3d",
     -36.2, -9.8, -11.3, -5.85, -0.2, 4.9, "+y", 326.0, 0.0),
    ("side_east", "HOME & GIFTS", "#7b8c63",
     50.8, 60.2, -11.3, -5.85, -0.2, 4.9, "+y", 345.0, 0.0),
    # Zone 3: Sport & Sneakers (lifted from Floor 1 z=-5.6!)
    ("sport", "กีฬา & สนีกเกอร์ · adidas · Nike · HOKA · ASICS · New Balance · Supersports", "#c93b3b",
     -36.2, 12.2, -0.2, 24.2, -5.8, -0.1, "-y", 22.0, 0.0),
    # Zone 4: Fashion · Denim · Western · Casual · Lifestyle (lifted from Floor 1 z=-5.6 & Floor 2 z=-11.2!)
    ("denim", "ยีนส์ & ลำลอง · UNIQLO · DENIM", "#355c8c",
     11.8, 36.2, -0.2, 20.2, -5.8, -0.1, "-y", 60.0, 0.0),
    ("western", "เวสเทิร์น & ยีนส์ · Levi's · WESTERN", "#8c3b3b",
     35.8, 60.2, -0.2, 20.2, -5.8, -0.1, "-y", 86.0, 0.0),
    ("casual", "แฟชั่นลำลอง · ZARA · PULL&BEAR", "#4e5363",
     -36.2, -5.8, -0.2, 20.2, -11.5, -6.0, "-y", 114.0, 0.0),
    ("lifestyle", "ไลฟ์สไตล์ & ของแต่งบ้าน · Bershka · JASPAL · H&M / ZARA HOME", "#7c5878",
     -6.2, 24.2, -0.2, 20.2, -11.5, -6.0, "-y", 145.0, 0.0),
    # Zone 5: Blindbox & Collectibles (lifted from Floor 1 z=-5.6!)
    ("blindbox", "กล่องสุ่ม & ฟิกเกอร์ · Chiikawa · EVA · Pokemon · Sanrio · JUMP", "#2e7f78",
     -10.2, 30.2, -26.2, -5.85, -5.8, -0.1, "+y", 186.0, 0.0),
]

# 5 clear color-coded zone floor bands & overhead zone arch labels
ZONE_ARCS = [
    ("food",      "โซน 1 · ศูนย์อาหาร & คาเฟ่",         232, 308, (0.90, 0.56, 0.24)),
    ("gifts",     "โซน 2 · ของเล่น · เครื่องเขียน · ของขวัญ", 312, 351, (0.85, 0.67, 0.34)),
    ("sport",     "โซน 3 · กีฬา & สนีกเกอร์",             0,  45, (0.82, 0.28, 0.28)),
    ("fashion",   "โซน 4 · แฟชั่น · ยีนส์ · ไลฟ์สไตล์",     49, 160, (0.36, 0.52, 0.80)),
    ("blindbox",  "โซน 5 · กล่องสุ่ม & ฟิกเกอร์",        166, 208, (0.22, 0.66, 0.60)),
]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def world_bbox(obj):
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)

def make_mat_flat(name, rgb, rough=0.45, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = (*rgb, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emit
    return m

def make_arc_band(name, r_in, r_out, z0, z1, a0_deg, a1_deg, segs, mat, uv_scale=0.14):
    bm = bmesh.new()
    a0, a1 = math.radians(a0_deg), math.radians(a1_deg)
    verts = []
    for i in range(segs + 1):
        a = a0 + (a1 - a0) * (i / segs)
        ca, sa = math.cos(a), math.sin(a)
        verts.append((
            bm.verts.new((CX + r_in * ca, CY + r_in * sa, z0)),
            bm.verts.new((CX + r_out * ca, CY + r_out * sa, z0)),
            bm.verts.new((CX + r_out * ca, CY + r_out * sa, z1)),
            bm.verts.new((CX + r_in * ca, CY + r_in * sa, z1)),
        ))
    for i in range(segs):
        ib0, ob0, ot0, it0 = verts[i]
        ib1, ob1, ot1, it1 = verts[i + 1]
        bm.faces.new((it0, ot0, ot1, it1))
        bm.faces.new((ib1, ob1, ob0, ib0))
        bm.faces.new((ib0, it0, it1, ib1))
        bm.faces.new((ob1, ot1, ot0, ob0))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for lp in f.loops:
            lp[uv_layer].uv = (lp.vert.co.x * uv_scale, lp.vert.co.y * uv_scale)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    obj = bpy.data.objects.new(name, me)
    if mat: obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj

def make_ring_mesh(name, r_in, r_out, z0, z1, segs, mat, uv_scale=0.12):
    return make_arc_band(name, r_in, r_out, z0, z1, 0, 360, segs, mat, uv_scale)

def make_disc_mesh(name, radius, z_top, thickness, segs, mat, uv_scale=0.14):
    bm = bmesh.new()
    v_ct = bm.verts.new((CX, CY, z_top))
    v_cb = bm.verts.new((CX, CY, z_top - thickness))
    rt, rb = [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        x, y = CX + radius * math.cos(a), CY + radius * math.sin(a)
        rt.append(bm.verts.new((x, y, z_top)))
        rb.append(bm.verts.new((x, y, z_top - thickness)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((v_ct, rt[i], rt[j]))
        bm.faces.new((v_cb, rb[j], rb[i]))
        bm.faces.new((rt[i], rb[i], rb[j], rt[j]))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for lp in f.loops:
            lp[uv_layer].uv = (lp.vert.co.x * uv_scale, lp.vert.co.y * uv_scale)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    obj = bpy.data.objects.new(name, me)
    if mat: obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj

def pick_material(objs, prefer):
    for p in prefer:
        for o in objs:
            if o.type == 'MESH' and (o.name == p or o.name.startswith(p + '.')) and o.data.materials:
                if o.data.materials[0]: return o.data.materials[0]
    for p in prefer:
        for o in objs:
            if o.type == 'MESH' and o.name.startswith(p) and o.data.materials:
                if o.data.materials[0]: return o.data.materials[0]
    return None

def apply_rigid(obj, src_cx, src_cy, src_z, dst_cx, dst_cy, rz):
    M = (Matrix.Translation((dst_cx, dst_cy, 0.0))
         @ Matrix.Rotation(rz, 4, 'Z')
         @ Matrix.Translation((-src_cx, -src_cy, -src_z)))
    obj.matrix_world = M @ obj.matrix_world

def main():
    reset()
    print(f"Importing {IN_GLB} ...")
    bpy.ops.import_scene.gltf(filepath=IN_GLB)
    bpy.context.view_layer.update()

    all_objs = list(bpy.data.objects)
    roots = [o for o in all_objs if o.parent is None]
    print(f"Loaded {len(all_objs)} objects ({len(roots)} roots)")

    # Reuse original materials (0 extra textures!)
    mat_floor = pick_material(all_objs, ["Floor", "FloorA", "FloorC"])
    mat_wall  = pick_material(all_objs, ["Wall.036", "Wall.006", "Wall"])
    mat_ceil  = pick_material(all_objs, ["CeilF", "CeilA", "Ceil"])
    mat_trim  = pick_material(all_objs, ["Rib", "Header", "Fascia"])

    def tree_bbox(root):
        meshes = [root] if root.type == 'MESH' else []
        meshes += [c for c in root.children_recursive if c.type == 'MESH']
        if not meshes:
            p = root.matrix_world.translation
            return p.x, p.x, p.y, p.y, p.z, p.z
        xs0, xs1, ys0, ys1, zs0, zs1 = [], [], [], [], [], []
        for m in meshes:
            b = world_bbox(m)
            xs0.append(b[0]); xs1.append(b[1]); ys0.append(b[2]); ys1.append(b[3]); zs0.append(b[4]); zs1.append(b[5])
        return min(xs0), max(xs1), min(ys0), max(ys1), min(zs0), max(zs1)

    root_info = {r: tree_bbox(r) for r in roots}
    moved = set()
    to_delete = set()

    # ---------------- 1. Food Stalls (fc0..fc7 + BEAN & LEAF cafe) ----------------
    stalls_json = []
    solids_rects = []
    R_STALL = R_FRONT + 1.6  # stall front aligns right along R_FRONT = 68m!
    for sid, rname, ang_deg in FOOD_SLOTS:
        sr = next((r for r in roots if r.name == rname), None)
        if not sr: raise RuntimeError(f"Missing stall {rname}")
        b = root_info[sr]
        scx, scy = (b[0] + b[1]) * 0.5, (b[2] + b[3]) * 0.5
        w, d = b[1] - b[0], b[3] - b[2]
        ang = math.radians(ang_deg)
        dcx, dcy = CX + R_STALL * math.cos(ang), CY + R_STALL * math.sin(ang)
        rz = ang + math.pi * 0.5  # local +Y front -> inward (-cos, -sin)
        apply_rigid(sr, scx, scy, 0.0, dcx, dcy, rz)
        moved.add(sr)
        # Move attached canopy cylinders / stall signs
        for r in roots:
            if r in moved: continue
            rb = root_info[r]
            if rb[5] < -0.1: continue
            rcx, rcy = (rb[0] + rb[1]) * 0.5, (rb[2] + rb[3]) * 0.5
            if (b[0] - 0.2 <= rcx <= b[1] + 0.2) and (b[2] - 0.25 <= rcy <= b[3] + 0.4):
                if r.name.startswith(("Cylinder", "Txt", "Hang")):
                    apply_rigid(r, scx, scy, 0.0, dcx, dcy, rz)
                    moved.add(r)
        nx, ny = -math.cos(ang), -math.sin(ang)
        board_off = -0.88 if sid != "cafe" else 0.25
        hdr_off = 1.48 if sid != "cafe" else 0.25
        cnt_x, cnt_y = dcx + nx * (d * 0.5 + 1.15), dcy + ny * (d * 0.5 + 1.15)
        stalls_json.append({
            "name": sid, "label": STALL_LABELS[sid], "ang_deg": ang_deg,
            "cx": round(dcx, 3), "cy": round(dcy, 3), "w": round(w, 3), "d": round(d, 3),
            "rot": round(rz, 5),
            "x0": round(cnt_x - 2.3, 3), "x1": round(cnt_x + 2.3, 3),
            "y0": round(cnt_y - 2.3, 3), "y1": round(cnt_y + 2.3, 3),
            "counter_x": round(cnt_x, 3), "counter_y": round(cnt_y, 3),
            "board_x": round(dcx + nx * board_off, 3),
            "board_y": round(dcy + ny * board_off, 3),
            "board_z": 2.55 if sid != "cafe" else 2.1,
            "hdr_x": round(dcx + nx * hdr_off, 3),
            "hdr_y": round(dcy + ny * hdr_off, 3),
            "hdr_z": 3.44 if sid != "cafe" else 2.85,
        })
        solids_rects.append({
            "cx": round(dcx, 3), "cy": round(dcy, 3),
            "w": round(w + 0.15, 3), "d": round(d + 0.15, 3), "ang": round(rz, 5),
        })

    # ---------------- 2. Move ALL 47 real FcTables + 182 FcChairs across the food arc ----------------
    fc_tables = [(r, root_info[r]) for r in roots if r not in moved and r.name.startswith("FcTable") and root_info[r][5] > -0.1]
    fc_chairs = [(r, root_info[r]) for r in roots if r not in moved and r.name.startswith("FcChair") and root_info[r][5] > -0.1]
    tgroups = {t[0]: {"root": t[0], "bb": t[1], "chairs": []} for t in fc_tables}
    for ch_r, ch_b in fc_chairs:
        cx_c, cy_c = (ch_b[0] + ch_b[1]) * 0.5, (ch_b[2] + ch_b[3]) * 0.5
        best_t, best_d = None, 1.35
        for t_r, t_b in fc_tables:
            d = math.hypot(cx_c - (t_b[0] + t_b[1]) * 0.5, cy_c - (t_b[2] + t_b[3]) * 0.5)
            if d < best_d: best_d = d; best_t = t_r
        if best_t:
            tgroups[best_t]["chairs"].append((ch_r, ch_b))
            moved.add(ch_r)
        else:
            to_delete.add(ch_r)
    for t_r in tgroups: moved.add(t_r)

    seats_json = []
    tg_list = list(tgroups.values())
    for idx, tg in enumerate(tg_list):
        slot_i = idx % len(FOOD_SLOTS)
        local_i = idx // len(FOOD_SLOTS)
        base_deg = FOOD_SLOTS[slot_i][2]
        offsets = [(-3.0, R_TABLE_INNER), (0.0, R_TABLE_INNER), (3.0, R_TABLE_INNER),
                   (-1.8, R_TABLE_OUTER), (1.8, R_TABLE_OUTER), (4.5, R_TABLE_OUTER)]
        da_deg, r_tbl = offsets[local_i % len(offsets)]
        ang = math.radians(base_deg + da_deg)
        dst_x, dst_y = CX + r_tbl * math.cos(ang), CY + r_tbl * math.sin(ang)
        rz = ang + math.pi * 0.5
        tb = tg["bb"]
        src_x, src_y = (tb[0] + tb[1]) * 0.5, (tb[2] + tb[3]) * 0.5
        apply_rigid(tg["root"], src_x, src_y, 0.0, dst_x, dst_y, rz)
        solids_rects.append({"cx": round(dst_x, 3), "cy": round(dst_y, 3), "w": 0.92, "d": 0.92, "ang": round(rz, 5)})
        for ch_r, ch_b in tg["chairs"]:
            ch_cx, ch_cy = (ch_b[0] + ch_b[1]) * 0.5, (ch_b[2] + ch_b[3]) * 0.5
            apply_rigid(ch_r, src_x, src_y, 0.0, dst_x, dst_y, rz)
            dx, dy = ch_cx - src_x, ch_cy - src_y
            cs, sn = math.cos(rz), math.sin(rz)
            wx, wy = dst_x + dx * cs - dy * sn, dst_y + dx * sn + dy * cs
            seats_json.append([round(wx, 3), round(wy, 3), round(math.atan2(dst_y - wy, dst_x - wx), 4), 0])

    # ---------------- 3. Lift ALL 8 retail/side-shop halls verbatim to z=0 around the giant circle! ----------------
    halls_json = []
    for hid, label, color, x0, x1, y0, y1, z0, z1, fside, dst_deg, foff in HALL_SPECS:
        w, d = x1 - x0, y1 - y0
        src_cx, src_cy = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        # Floor elevation of this hall (0 for side shops, -5.6 for floor 1, -11.2 for floor 2)
        src_z = 0.0 if z0 > -1.0 else (-5.6 if z0 > -7.0 else -11.2)
        ang = math.radians(dst_deg)
        r_center = R_FRONT + d * 0.5 + foff
        dst_cx, dst_cy = CX + r_center * math.cos(ang), CY + r_center * math.sin(ang)
        # If front opens toward '+y' -> rz = ang + pi/2; if '-y' -> rz = ang - pi/2
        rz = (ang + math.pi * 0.5) if fside == "+y" else (ang - math.pi * 0.5)

        count = 0
        for r in roots:
            if r in moved or r in to_delete: continue
            nm = r.name
            if re.match(r'^(XmasWall|XSwag|XWreath|XOrn)', nm): continue
            rb = root_info[r]
            rcx, rcy, rcz = (rb[0] + rb[1]) * 0.5, (rb[2] + rb[3]) * 0.5, (rb[4] + rb[5]) * 0.5
            # Match by center inside the hall's 3D bounding box (keep bookstore Floor-0 z>=0 safe!)
            if (x0 <= rcx <= x1) and (y0 <= rcy <= y1) and (z0 <= rcz <= z1):
                if nm.startswith(("Escalator", "Rail", "Corridor", "DLM", "MallCeil", "FloorR", "CeilR", "DLR", "TileWall", "Cubicle", "Door", "Urinal", "Dryer", "Vanity")):
                    continue
                if hid == "side_east" and nm == "CafeCounter.001":
                    continue
                apply_rigid(r, src_cx, src_cy, src_z, dst_cx, dst_cy, rz)
                moved.add(r)
                count += 1

        nx, ny = -math.cos(ang), -math.sin(ang)
        fx, fy = CX + (R_FRONT - 1.5) * math.cos(ang), CY + (R_FRONT - 1.5) * math.sin(ang)
        halls_json.append({
            "id": hid, "label": label, "color": color, "ang_deg": dst_deg,
            "src_x0": x0, "src_x1": x1, "src_y0": y0, "src_y1": y1, "src_z0": z0, "src_z1": z1,
            "src_cx": round(src_cx, 3), "src_cy": round(src_cy, 3), "src_z": src_z,
            "dst_cx": round(dst_cx, 3), "dst_cy": round(dst_cy, 3), "rz": round(rz, 5),
            "w": round(w, 2), "d": round(d, 2), "front_x": round(fx, 3), "front_y": round(fy, 3),
            "sign_x": round(CX + (R_FRONT + 0.15) * math.cos(ang), 3),
            "sign_y": round(CY + (R_FRONT + 0.15) * math.sin(ang), 3),
            "sign_z": 4.55,
            "sign_rot": round(ang + math.pi * 0.5, 5),
            "movedCount": count,
        })
        print(f"Lifted hall {hid:10s} ({w:4.1f}x{d:4.1f}m) -> {dst_deg:5.1f}°  objs={count}")

        # Outer perimeter side & back wall collision boxes for each lifted hall (keeps front wide open!)
        t = 0.35
        cs, sn = math.cos(rz), math.sin(rz)
        def add_local_solid(lx, ly, lw, ld):
            wx = dst_cx + lx * cs - ly * sn
            wy = dst_cy + lx * sn + ly * cs
            solids_rects.append({"cx": round(wx, 3), "cy": round(wy, 3), "w": round(lw, 3), "d": round(ld, 3), "ang": round(rz, 5)})
        back_y = -d * 0.5 + 0.15 if fside == "+y" else d * 0.5 - 0.15
        add_local_solid(0, back_y, w, t)
        add_local_solid(-w * 0.5 + 0.15, 0, t, d)
        add_local_solid( w * 0.5 - 0.15, 0, t, d)

    # ---------------- 4. Clean up remaining dead Xmas / restroom / old shells / escalators ----------------
    kept_bookstore = 0
    for r in roots:
        if r in moved or r in to_delete: continue
        nm = r.name
        rb = root_info[r]
        if re.match(r'^(XmasWall|XSwag|XWreath|XOrn|Wall\.?(004|005|008|009|013|014|034|035)$)', nm):
            to_delete.add(r); continue
        if rb[5] < -0.05 or nm.startswith(("Escalator", "FloorF", "CeilF", "DLF", "XmasWallF", "FloorR", "CeilR", "DLR", "TileWall",
                                          "Cubicle", "Door", "Urinal", "Dryer", "Vanity", "XCascade", "XBanner",
                                          "Wall.017", "Wall.018", "Wall.019", "Wall.020", "Wall.021", "Wall.022",
                                          "Wall.036", "Wall.037", "Wall.038", "Wall.039", "Wall.040", "Wall.044",
                                          "Glass.006", "Glass.007", "Glass.008", "Glass.009", "Glass.010", "Glass.011",
                                          "Glass.012", "Glass.013", "Glass.014", "Glass.015", "Glass.016", "Glass.017",
                                          "ShopFloor", "ShopHeader", "DLS", "Wall.023", "Wall.024", "Wall.025", "Wall.026",
                                          "Wall.027", "Wall.028", "Wall.029", "Wall.030", "ShopBench", "ShopShell")):
            to_delete.add(r); continue
        if rb[3] < -5.8:
            to_delete.add(r); continue
        if re.match(r'^Glass(\.002|\.003|\.018|\.019)?$', nm) and abs((rb[2] + rb[3]) * 0.5) < 0.5:
            to_delete.add(r); continue
        kept_bookstore += 1

    del_objs = []
    for r in to_delete:
        del_objs.extend(r.children_recursive); del_objs.append(r)
    for o in set(del_objs):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0: bpy.data.meshes.remove(m)
    print(f"Deleted {len(to_delete)} dead/shell objs. Moved {len(moved)} real shop objs. Kept {kept_bookstore} ORIGINAL bookstore objs!")

    # ---------------- 5. Giant circular plaza floor + 5 color-coded zone bands + outer wall ----------------
    make_disc_mesh("CirclePlazaFloor", R_OUTER + 1.0, -0.05, 0.25, 84, mat_floor, uv_scale=0.14)
    make_ring_mesh("CircleOuterWall", R_OUTER, R_OUTER + 0.8, -0.1, WALL_H, 84, mat_wall, uv_scale=0.10)
    make_ring_mesh("CircleSkirt", R_OUTER - 0.14, R_OUTER, 0.0, 0.24, 84, mat_trim, uv_scale=0.20)
    # Color-coded zone walkway bands along R=66.2..67.6 so every zone is unmistakably separated!
    zones_json = []
    for zid, zlabel, a0, a1, rgb in ZONE_ARCS:
        zm = make_mat_flat(f"ZoneBand_{zid}", rgb, rough=0.35, emit=0.25)
        make_arc_band(f"ZoneFloor_{zid}", 66.0, 67.3, -0.01, 0.015, a0, a1, max(8, int((a1 - a0) / 3)), zm)
        mid = (a0 + a1) * 0.5
        ma = math.radians(mid)
        zones_json.append({
            "id": zid, "label": zlabel, "a0": a0, "a1": a1, "mid": mid,
            "hex": "#{:02x}{:02x}{:02x}".format(int(rgb[0]*255), int(rgb[1]*255), int(rgb[2]*255)),
            "x": round(CX + (R_FRONT - 2.5) * math.cos(ma), 3),
            "y": round(CY + (R_FRONT - 2.5) * math.sin(ma), 3),
            "z": 4.95,
            "rot": round(ma + math.pi * 0.5, 5),
        })

    # ---------------- 6. Export blend, glb, json, previews ----------------
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB, export_format='GLB', use_selection=False,
        export_apply=False, export_yup=True, export_texcoords=True,
        export_normals=True, export_materials='EXPORT',
    )
    print(f"Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)/1048576:.2f} MB)")

    islands_json = []
    for src_idx, ang_deg in ISLAND_ANGLES:
        a = math.radians(ang_deg)
        islands_json.append({
            "srcIndex": src_idx,
            "x": round(CX + R_ISLAND * math.cos(a), 3),
            "y": round(CY + R_ISLAND * math.sin(a), 3),
            "ang_deg": ang_deg,
            "rot": round(a + math.pi * 0.5, 5),
        })

    data = {
        "center": [CX, CY], "rInner": R_INNER_RING, "rFront": R_FRONT,
        "rStall": R_STALL, "rOuter": R_OUTER, "rWalk": R_OUTER - 1.0,
        "bounds": [round(CX - R_OUTER - 1, 2), round(CY - R_OUTER - 1, 2),
                   round(CX + R_OUTER + 1, 2), round(CY + R_OUTER + 1, 2)],
        "stalls": stalls_json, "seats": seats_json, "solids": solids_rects,
        "islands": islands_json, "halls": halls_json, "zones": zones_json,
        "keptBookstoreRoots": kept_bookstore, "movedShopObjs": len(moved),
        "deletedRoots": len(to_delete), "movedTables": len(tg_list), "movedChairs": len(seats_json),
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"Wrote {OUT_JSON}")

    # Top-down overview render
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 1024; scene.render.resolution_y = 1024
    scene.render.image_settings.file_format = 'PNG'
    if not scene.world: scene.world = bpy.data.worlds.new("W")
    scene.world.use_nodes = True
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg: bg.inputs['Color'].default_value = (0.20, 0.23, 0.28, 1.0); bg.inputs['Strength'].default_value = 1.6
    sd = bpy.data.lights.new("Sun", 'SUN'); sd.energy = 2.8
    so = bpy.data.objects.new("Sun", sd); so.rotation_euler = (math.radians(32), 0, math.radians(-25))
    bpy.context.collection.objects.link(so)
    cd = bpy.data.cameras.new("Cam"); cd.lens = 22; cd.clip_end = 500
    co = bpy.data.objects.new("Cam", cd); co.location = (CX, CY, 250)
    co.rotation_euler = (Vector((CX, CY, 0)) - Vector(co.location)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(co); scene.camera = co
    scene.render.filepath = os.path.join(ROOT, "preview_all_circle_top.png")
    bpy.ops.render.render(write_still=True)
    print("Rendered preview_all_circle_top.png")

if __name__ == "__main__":
    main()
