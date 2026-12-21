"""
build_circle_mall.py — Adapt the ORIGINAL room-entry.glb in Blender 5.3:
  1. KEEP 100% of the original bookstore (x in [-36,60], y in [0,40], z >= -0.2) untouched!
     ZERO books, shelves, or bookstore fixtures moved, deleted, or rebuilt.
  2. MOVE (reuse original meshes, do NOT rebuild!) all 8 real food court stalls (fc0..fc7),
     real BEAN & LEAF cafe counter, and all 47 real FcTable + 182 real FcChair sets into a
     HUGE 360-degree circular food promenade (R_STALL=64m, R_OUTER=67.5m, diameter ~135m)
     centered on the original bookstore (CX=12, CY=20).
  3. DELETE all non-book, non-food shops/floors (fl=1, fl=2 shoes/clothes/sport/fashion/
     blindbox/court, Floor-0 non-food side shops, restroom, old rectangular food-court box,
     and dead Xmas nodes main.js already skipped).
  4. Add circular connecting terrazzo floor + outer ring wall + warm soffit ring reusing
     the EXISTING FloorF/Wall.036/CeilF materials (0 new textures -> 0 extra VRAM).
  5. Export: room-circle.glb, room-circle.blend, circle-food.json, preview_circle_*.png.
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
OUT_JSON = os.path.join(ROOT, "circle-food.json")

# Center of the original bookstore rectangle x=[-36,60], y=[0,40]
CX, CY = 12.0, 20.0
R_INNER_RING = 54.5   # clears all 4 bookstore corners (max dist 54.6m)
R_TABLE_INNER = 57.0
R_TABLE_OUTER = 59.6
R_ISLAND = 60.4
R_STALL = 62.4        # center of moved Stall (depth 2.78m -> front ~61.0, back ~63.8)
R_OUTER = 65.4        # outer perimeter wall inner face
WALL_H = 5.2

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

# 9 real venues arranged evenly around the full 360° circle (40° apart),
# starting due south (270°) right in front of the bookstore entrance!
STALL_SLOTS = [
    ("fc0",  "Stall",           270.0),
    ("fc1",  "Stall.001",       310.0),
    ("fc2",  "Stall.002",       350.0),
    ("fc3",  "Stall.003",        30.0),
    ("fc4",  "Stall.004",        70.0),
    ("fc5",  "Stall.005",       110.0),
    ("fc6",  "Stall.006",       150.0),
    ("fc7",  "Stall.007",       190.0),
    ("cafe", "CafeCounter.001", 230.0),
]

# 11 real food island brands from atelier/islands.js + promenade.js (skipping non-food Apple Central World index 0)
ISLAND_ANGLES = [
    (1, 250.0),   # Starbucks
    (2, 290.0),   # Bonchon
    (3, 330.0),   # Ros Niyom · Snacks
    (4,  10.0),   # S&P Bakery
    (5,  50.0),   # Ginger Farm Kitchen
    (6,  90.0),   # SEE FAH
    (7, 130.0),   # NARA Thai Cuisine
    (8, 170.0),   # Ros Prod
    (9, 210.0),   # Hua Seng Hong
    (10, 260.0),  # Ros Niyom · Noodles (flanking south entrance)
    (11, 280.0),  # Ros Niyom · Thai (flanking south entrance)
]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def world_bbox(obj):
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)

def root_ancestor(obj):
    o = obj
    while o.parent is not None:
        o = o.parent
    return o

def make_ring_mesh(name, r_in, r_out, z0, z1, segs, mat, uv_scale=0.18):
    bm = bmesh.new()
    verts = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        v_ib = bm.verts.new((CX + r_in * ca, CY + r_in * sa, z0))
        v_ob = bm.verts.new((CX + r_out * ca, CY + r_out * sa, z0))
        v_ot = bm.verts.new((CX + r_out * ca, CY + r_out * sa, z1))
        v_it = bm.verts.new((CX + r_in * ca, CY + r_in * sa, z1))
        verts.append((v_ib, v_ob, v_ot, v_it, a))
    for i in range(segs):
        j = (i + 1) % segs
        ib0, ob0, ot0, it0, _ = verts[i]
        ib1, ob1, ot1, it1, _ = verts[j]
        if r_in > 0.01:
            bm.faces.new((ib0, it0, it1, ib1))  # inner face facing CX,CY
        bm.faces.new((ob1, ot1, ot0, ob0))      # outer face
        bm.faces.new((it0, ot0, ot1, it1))      # top
        bm.faces.new((ib1, ob1, ob0, ib0))      # bottom
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        for loop in f.loops:
            co = loop.vert.co
            if abs(n.z) > 0.5:
                loop[uv_layer].uv = (co.x * uv_scale, co.y * uv_scale)
            else:
                ang = math.atan2(co.y - CY, co.x - CX)
                loop[uv_layer].uv = (ang * r_out * uv_scale, co.z * uv_scale)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj

def make_disc_mesh(name, radius, z_top, thickness, segs, mat, uv_scale=0.16):
    bm = bmesh.new()
    v_ct = bm.verts.new((CX, CY, z_top))
    v_cb = bm.verts.new((CX, CY, z_top - thickness))
    ring_t = []
    ring_b = []
    for i in range(segs):
        a = (i / segs) * math.tau
        x = CX + radius * math.cos(a)
        y = CY + radius * math.sin(a)
        ring_t.append(bm.verts.new((x, y, z_top)))
        ring_b.append(bm.verts.new((x, y, z_top - thickness)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((v_ct, ring_t[i], ring_t[j]))
        bm.faces.new((v_cb, ring_b[j], ring_b[i]))
        bm.faces.new((ring_t[i], ring_b[i], ring_b[j], ring_t[j]))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = (co.x * uv_scale, co.y * uv_scale)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj

def pick_material(objs, prefer_prefix):
    for p in prefer_prefix:
        for o in objs:
            if o.type == 'MESH' and (o.name == p or o.name.startswith(p + '.')) and o.data.materials:
                m = o.data.materials[0]
                if m:
                    return m
    for p in prefer_prefix:
        for o in objs:
            if o.type == 'MESH' and o.name.startswith(p) and o.data.materials:
                m = o.data.materials[0]
                if m:
                    return m
    return None

def apply_rigid_transform(obj, src_cx, src_cy, dst_cx, dst_cy, rz):
    """Translate (src_cx, src_cy, 0) to origin, rotate by rz around Z, translate to (dst_cx, dst_cy, 0)."""
    M = Matrix.Translation((dst_cx, dst_cy, 0.0)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Translation((-src_cx, -src_cy, 0.0))
    obj.matrix_world = M @ obj.matrix_world

def main():
    reset()
    print(f"Importing {IN_GLB} ...")
    bpy.ops.import_scene.gltf(filepath=IN_GLB)
    bpy.context.view_layer.update()

    all_objs = list(bpy.data.objects)
    roots = [o for o in all_objs if o.parent is None]
    print(f"Loaded {len(all_objs)} objects ({len(roots)} roots)")

    # Grab existing materials BEFORE deleting old floor/wall box (0 new textures!)
    mat_floor = pick_material(all_objs, ["Floor", "FloorA", "FloorC", "FloorF"])
    mat_wall  = pick_material(all_objs, ["Wall.036", "Wall.006", "Wall"])
    mat_ceil  = pick_material(all_objs, ["CeilF", "CeilA", "Ceil"])
    mat_trim  = pick_material(all_objs, ["Rib", "Header", "Fascia"])
    print("Reused mats:", [m.name if m else None for m in (mat_floor, mat_wall, mat_ceil, mat_trim)])

    # Group child objects under their root so we move/delete cleanly as units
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

    root_info = {}
    for r in roots:
        root_info[r] = tree_bbox(r)

    # Identify exact stall objects & attached props (Cylinder/XOrn/Txt inside stall bbox)
    stall_roots = {}
    for sid, rname, ang_deg in STALL_SLOTS:
        found = next((r for r in roots if r.name == rname), None)
        if not found:
            raise RuntimeError(f"Missing original stall root {rname}")
        stall_roots[sid] = (found, root_info[found], ang_deg)

    moved_roots = set()
    stall_extras = {sid: [] for sid, _, _ in STALL_SLOTS}
    for sid, (sr, b, _) in stall_roots.items():
        moved_roots.add(sr)
        x0, x1, y0, y1, z0, z1 = b
        for r in roots:
            if r in moved_roots:
                continue
            rb = root_info[r]
            if rb[5] < -0.2:
                continue
            rcx = (rb[0] + rb[1]) * 0.5
            rcy = (rb[2] + rb[3]) * 0.5
            # Attach signage/pendants/canopy cylinders directly belonging to this stall
            if (x0 - 0.15 <= rcx <= x1 + 0.15) and (y0 - 0.2 <= rcy <= y1 + 0.35):
                if r.name.startswith(("Cylinder", "Txt", "Hang")):
                    stall_extras[sid].append(r)
                    moved_roots.add(r)

    # Identify ALL Floor-0 FcTables and FcChairs (to reuse around the giant circle!)
    fc_tables = []
    fc_chairs = []
    for r in roots:
        if r in moved_roots:
            continue
        rb = root_info[r]
        if rb[5] < -0.2:
            continue
        if r.name.startswith("FcTable"):
            fc_tables.append((r, rb))
        elif r.name.startswith("FcChair"):
            fc_chairs.append((r, rb))
    print(f"Real food furniture found: {len(fc_tables)} FcTables, {len(fc_chairs)} FcChairs")

    # Group each FcChair with its nearest FcTable (within 1.3m)
    table_groups = {t[0]: {"root": t[0], "bb": t[1], "chairs": []} for t in fc_tables}
    orphan_chairs = []
    for ch_r, ch_b in fc_chairs:
        cx_c, cy_c = (ch_b[0] + ch_b[1]) * 0.5, (ch_b[2] + ch_b[3]) * 0.5
        best_t, best_d = None, 1.35
        for t_r, t_b in fc_tables:
            tx_c, ty_c = (t_b[0] + t_b[1]) * 0.5, (t_b[2] + t_b[3]) * 0.5
            d = math.hypot(cx_c - tx_c, cy_c - ty_c)
            if d < best_d:
                best_d = d; best_t = t_r
        if best_t:
            table_groups[best_t]["chairs"].append((ch_r, ch_b))
            moved_roots.add(ch_r)
        else:
            orphan_chairs.append(ch_r)
    for t_r in table_groups:
        moved_roots.add(t_r)

    # ---------------- Move the 9 real stalls around the giant circle ----------------
    stalls_json = []
    solids_rects = []
    for sid, rname, ang_deg in STALL_SLOTS:
        sr, b, _ = stall_roots[sid]
        scx = (b[0] + b[1]) * 0.5
        scy = (b[2] + b[3]) * 0.5
        w = b[1] - b[0]
        d = b[3] - b[2]
        ang = math.radians(ang_deg)
        dcx = CX + R_STALL * math.cos(ang)
        dcy = CY + R_STALL * math.sin(ang)
        # Local front normal is (0, +1); after rot rz around Z -> (-sin(rz), cos(rz)).
        # To face inward toward (CX,CY) = (-cos(ang), -sin(ang)): rz = ang + pi/2.
        rz = ang + math.pi * 0.5

        apply_rigid_transform(sr, scx, scy, dcx, dcy, rz)
        for ex in stall_extras[sid]:
            apply_rigid_transform(ex, scx, scy, dcx, dcy, rz)

        # Inward unit normal (points from stall toward bookstore center)
        nx, ny = -math.cos(ang), -math.sin(ang)
        # Board sits on the front face of the stall facing inward
        board_off = -0.88 if sid != "cafe" else 0.25
        bx = dcx + nx * board_off
        by = dcy + ny * board_off
        # Player standing counter zone in front of stall
        cnt_dist = d * 0.5 + 1.15
        cnt_x = dcx + nx * cnt_dist
        cnt_y = dcy + ny * cnt_dist
        # Header sits high above front face
        hdr_off = 1.48 if sid != "cafe" else 0.25
        hdr_x = dcx + nx * hdr_off
        hdr_y = dcy + ny * hdr_off

        stalls_json.append({
            "name": sid,
            "label": STALL_LABELS[sid],
            "ang_deg": ang_deg,
            "cx": round(dcx, 3),
            "cy": round(dcy, 3),
            "w": round(w, 3),
            "d": round(d, 3),
            "rot": round(rz, 5),
            "x0": round(cnt_x - 2.3, 3),
            "x1": round(cnt_x + 2.3, 3),
            "y0": round(cnt_y - 2.3, 3),
            "y1": round(cnt_y + 2.3, 3),
            "counter_x": round(cnt_x, 3),
            "counter_y": round(cnt_y, 3),
            "board_x": round(bx, 3),
            "board_y": round(by, 3),
            "board_z": 2.55 if sid != "cafe" else 2.1,
            "hdr_x": round(hdr_x, 3),
            "hdr_y": round(hdr_y, 3),
            "hdr_z": 3.44 if sid != "cafe" else 2.85,
        })
        # Exact oriented collision box for the stall
        solids_rects.append({
            "cx": round(dcx, 3), "cy": round(dcy, 3),
            "w": round(w + 0.15, 3), "d": round(d + 0.15, 3),
            "ang": round(rz, 5),
        })

    # ---------------- Arrange ALL 47 real FcTables + 182 FcChairs in 9 plazas ----------------
    seats_json = []
    tg_list = list(table_groups.values())
    print(f"Arranging {len(tg_list)} dining table sets around the 9 circular food zones...")
    for idx, tg in enumerate(tg_list):
        slot_i = idx % len(STALL_SLOTS)
        local_i = idx // len(STALL_SLOTS)   # 0..5 per stall
        base_ang_deg = STALL_SLOTS[slot_i][2]
        # Fan tables nicely in front of each stall (2 neat rows spanning wider along the circular ring)
        offsets = [
            (-8.5, R_TABLE_INNER), (0.0, R_TABLE_INNER), (8.5, R_TABLE_INNER),
            (-5.0, R_TABLE_OUTER), (5.0, R_TABLE_OUTER), (12.0, R_TABLE_OUTER),
        ]
        da_deg, r_tbl = offsets[local_i % len(offsets)]
        ang = math.radians(base_ang_deg + da_deg)
        dst_x = CX + r_tbl * math.cos(ang)
        dst_y = CY + r_tbl * math.sin(ang)
        rz = ang + math.pi * 0.5

        tb = tg["bb"]
        src_x = (tb[0] + tb[1]) * 0.5
        src_y = (tb[2] + tb[3]) * 0.5
        apply_rigid_transform(tg["root"], src_x, src_y, dst_x, dst_y, rz)
        solids_rects.append({
            "cx": round(dst_x, 3), "cy": round(dst_y, 3),
            "w": 0.92, "d": 0.92, "ang": round(rz, 5),
        })
        for ch_r, ch_b in tg["chairs"]:
            ch_cx = (ch_b[0] + ch_b[1]) * 0.5
            ch_cy = (ch_b[2] + ch_b[3]) * 0.5
            apply_rigid_transform(ch_r, src_x, src_y, dst_x, dst_y, rz)
            # Transformed seat position & yaw facing the table center
            dx, dy = ch_cx - src_x, ch_cy - src_y
            cs, sn = math.cos(rz), math.sin(rz)
            wx = dst_x + dx * cs - dy * sn
            wy = dst_y + dx * sn + dy * cs
            face_yaw = math.atan2(dst_y - wy, dst_x - wx)
            seats_json.append([round(wx, 3), round(wy, 3), round(face_yaw, 4), 0])

    # ---------------- DELETE non-book / non-food / lower floors / dead Xmas ----------------
    to_delete = set()
    kept_bookstore = 0
    for r in roots:
        if r in moved_roots:
            continue
        nm = r.name
        rb = root_info[r]
        rcx = (rb[0] + rb[1]) * 0.5
        rcy = (rb[2] + rb[3]) * 0.5

        # Dead Xmas meshes that main.js already skipped (huge win on GLB size & parse!)
        if re.match(r'^(XmasWall|XSwag|XWreath|XOrn)', nm):
            to_delete.add(r); continue
        # Front bookstore walls main.js already hides so doors stay open wide
        if re.match(r'^Wall\.?(004|005|008|009|013|014|034|035)$', nm):
            to_delete.add(r); continue
        # All lower floors (fl=1, fl=2: shoes, sports, fashion, blindbox, court, gacha, escalators)
        if rb[5] < -0.05 or nm.startswith(("Escalator", "BBRug", "BBBand", "BBWallArt", "Gacha", "Rack", "FoldTable", "LightBox", "Banner", "ShopShell", "XCascade", "XBanner")):
            to_delete.add(r); continue
        # Orphan chairs that had no table
        if r in orphan_chairs:
            to_delete.add(r); continue
        # Old rectangular food court shell, restroom, and Floor-0 non-food side shops (y < -5.8)
        if nm.startswith(("FloorF", "CeilF", "DLF", "XmasWallF", "FloorR", "CeilR", "DLR", "TileWall",
                          "Cubicle", "Door", "Urinal", "Dryer", "Vanity", "ShopFloor", "ShopHeader",
                          "DLS", "Wall.017", "Wall.018", "Wall.019", "Wall.020", "Wall.021", "Wall.022",
                          "Wall.023", "Wall.024", "Wall.025", "Wall.026", "Wall.027", "Wall.028",
                          "Wall.029", "Wall.030", "Wall.036", "Wall.037", "Wall.038", "Wall.039",
                          "Wall.040", "Wall.044", "Glass.006", "Glass.007", "Glass.008", "Glass.009",
                          "Glass.010", "Glass.011", "Glass.012", "Glass.013", "Glass.014", "Glass.015",
                          "Glass.016", "Glass.017", "ShopBench")):
            to_delete.add(r); continue
        # Anything remaining strictly south of the bookstore front corridor (y < -5.9)
        if rb[3] < -5.9:
            to_delete.add(r); continue
        # Non-food shop props sitting in y in [-11.5, -5.9]
        if rcy < -5.8 and nm.startswith(("XTree", "XTreeS", "Armchair", "Table", "GlassCase", "G3_", "G4_", "G5_", "G6_", "Txt", "Hang", "potted_plant", "Cylinder")):
            to_delete.add(r); continue
        # Front glass panels removed/open so player walks cleanly to the giant food circle
        if re.match(r'^Glass(\.002|\.003|\.018|\.019)?$', nm) and abs(rcy) < 0.5:
            to_delete.add(r); continue
        kept_bookstore += 1

    # Actually unlink and delete roots + all their children
    del_objs = []
    for r in to_delete:
        del_objs.extend(r.children_recursive)
        del_objs.append(r)
    for o in set(del_objs):
        bpy.data.objects.remove(o, do_unlink=True)
    # Remove unused orphan meshes
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    print(f"Deleted {len(to_delete)} root groups ({len(del_objs)} objs). Kept {kept_bookstore} ORIGINAL bookstore roots intact!")

    # ---------------- Build continuous circular promenade floor, outer wall & soffit ----------------
    # Floor disc sits at z=-0.05 (5cm below bookstore Floor/FloorA/C/D at z=0 -> ZERO z-fighting!)
    make_disc_mesh("CirclePlazaFloor", R_OUTER + 0.6, -0.05, 0.25, 72, mat_floor, uv_scale=0.14)
    # Giant circular outer perimeter wall
    make_ring_mesh("CircleOuterWall", R_OUTER, R_OUTER + 0.7, -0.1, WALL_H, 72, mat_wall, uv_scale=0.12)
    # Subtle warm baseboard skirt along the outer wall
    make_ring_mesh("CircleSkirt", R_OUTER - 0.12, R_OUTER, 0.0, 0.22, 72, mat_trim, uv_scale=0.2)
    # Overhead circular soffit ring over the food promenade (open sky/roof above the original bookstore!)
    make_ring_mesh("CircleSoffit", R_INNER_RING + 1.5, R_OUTER + 0.7, WALL_H - 0.25, WALL_H + 0.05, 72, mat_ceil, uv_scale=0.12)

    # ---------------- Export room-circle.blend & room-circle.glb ----------------
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"Saved {OUT_BLEND}")

    # Export GLB with embedded textures kept intact (no quality loss!)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        use_selection=False,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )
    print(f"Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)/1048576:.2f} MB)")

    # ---------------- Export circle-food.json ----------------
    islands_json = []
    for src_idx, ang_deg in ISLAND_ANGLES:
        a = math.radians(ang_deg)
        ix = CX + R_ISLAND * math.cos(a)
        iy = CY + R_ISLAND * math.sin(a)
        islands_json.append({
            "srcIndex": src_idx,
            "x": round(ix, 3),
            "y": round(iy, 3),
            "ang_deg": ang_deg,
            "rot": round(a + math.pi * 0.5, 5),
        })

    data = {
        "center": [CX, CY],
        "rInner": R_INNER_RING,
        "rStall": R_STALL,
        "rOuter": R_OUTER,
        "rWalk": R_OUTER - 0.85,
        "bounds": [round(CX - R_OUTER - 1, 2), round(CY - R_OUTER - 1, 2), round(CX + R_OUTER + 1, 2), round(CY + R_OUTER + 1, 2)],
        "stalls": stalls_json,
        "seats": seats_json,
        "solids": solids_rects,
        "islands": islands_json,
        "keptBookstoreRoots": kept_bookstore,
        "deletedRoots": len(to_delete),
        "movedTables": len(tg_list),
        "movedChairs": len(seats_json),
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"Wrote {OUT_JSON} (stalls={len(stalls_json)}, tables={len(tg_list)}, chairs={len(seats_json)}, islands={len(islands_json)})")

    # ---------------- Render 2 quick Blender verification previews ----------------
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 960
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = 'PNG'
    if not scene.world:
        scene.world = bpy.data.worlds.new("W")
    scene.world.use_nodes = True
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.18, 0.21, 0.26, 1.0)
        bg.inputs['Strength'].default_value = 1.4

    sun_d = bpy.data.lights.new("Sun", 'SUN')
    sun_d.energy = 2.6
    sun_o = bpy.data.objects.new("Sun", sun_d)
    sun_o.rotation_euler = (math.radians(38), math.radians(15), math.radians(-30))
    bpy.context.collection.objects.link(sun_o)

    def render_view(fname, loc, tgt, lens=20):
        cam_d = bpy.data.cameras.new("Cam")
        cam_d.lens = lens
        cam_d.clip_end = 400
        cam_o = bpy.data.objects.new("Cam", cam_d)
        cam_o.location = loc
        d = Vector(tgt) - Vector(loc)
        cam_o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(cam_o)
        scene.camera = cam_o
        out_p = os.path.join(ROOT, fname)
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam_o, do_unlink=True)
        bpy.data.cameras.remove(cam_d)
        print("Rendered", out_p)

    render_view("preview_circle_top.png", (CX, CY - 5, 165), (CX, CY, 0), lens=22)
    render_view("preview_circle_south.png", (CX, -22, 6.5), (CX, -50, 2.0), lens=18)

if __name__ == "__main__":
    main()
