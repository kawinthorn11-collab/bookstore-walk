"""Run with Blender --background --factory-startup --python build_lighting56.py.
Floor irradiance in metre-space. RGB = proximity, direct daylight, broad ceiling light.
Row 0 maps to the smallest plan Y. Stored as data, not sRGB."""
import bpy, math, struct, zlib
import numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
atlas = np.zeros((1088,1536,3), np.uint8)

def geometry(prefix, repeat=False):
    verts, faces = [], []
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH' or not ob.name.startswith(prefix): continue
        if any(n in ob.name.lower() for n in ('glazing','clerestory','diffuser','books','grout','lettering')): continue
        points = [tuple(v.co) for v in ob.data.vertices]
        polys = [tuple(p.vertices) for p in ob.data.polygons]
        for offset in ([-25,0,25] if repeat else [0]):
            i = len(verts)
            verts.extend((x+offset,y,z) for x,y,z in points)
            faces.extend(tuple(i+k for k in face) for face in polys if any(.045<points[k][2]<(10.99 if not prefix else 6.532 if prefix=="L0 " else 12.) for k in face))
    print(prefix, len(faces), 'blocking faces',flush=True)
    assert faces
    return BVHTree.FromPolygons(verts,faces)

def bake(bvh, idx, xmin,ymin,w,h):
    size = 256 if idx<6 else 512
    sx,sy=(1536,320) if idx==9 else (size,size)
    sky = idx>=6
    library = idx>6
    cast = bvh.ray_cast
    samples = 24
    hemi, sun, broad = [], [], []
    for j in range(samples):
        theta = j*2.399963
        r = math.sqrt((j+.5)/samples)
        a,b = math.cos(theta)*r,math.sin(theta)*r
        hemi.append((a,b,math.sqrt(1-r*r)))
        if j%2==0:
            sun.append((-.336+.011*a,.195+.011*b,1.))
            broad.append((a*.61,b*.61,1.))
    result = np.zeros((sy,sx,3),np.float32)
    for j in range(sy):
        y = ymin+h*(j+.5)/sy
        for i in range(sx):
            x = xmin+w*(i+.5)/sx
            if idx==9 and y< -6 and not -10<x<30: continue
            pos = (x,y,.036)
            ambient = 0
            for ray in hemi:
                dist = cast(pos,ray,3.8)[3]
                if dist is not None: ambient += (1.-dist/3.8)**2
            direct = 0
            if sky:
                visible = (abs(x-xmin-w/2-3.65)<7 and abs(y-ymin-h/2+2.12)<9.9) if library else abs(y+1.48)<3.95
                if idx==9:
                    # The restaurant ceiling has a backing above the luminous panels.
                    visible = (-10<x-2.18<30 and abs(y+13+1.26)<2.87) or abs(y+3+.92)<1.67
                if visible: direct = sum(cast(pos,r,6.95 if idx==9 else 15.)[0] is None for r in sun)
            elif y<8.5:
                # Diffuse light admitted through the shopfront.
                direct = sum(cast(pos,(r[0]*1.2,-1.,.46+.37*r[1]),10.)[0] is None for r in broad)*(1.-y/8.5)
            ceiling = sum(cast(pos,r,8.9 if library else 5.35)[0] is None for r in broad)
            result[j,i] = (1.-ambient/samples,direct/len(sun),ceiling/len(broad))
    # Blur the broad lobes but retain sharp skylight silhouettes.
    for channel,passes in [(0,2),(1,1),(2,7)]:
        for _ in range(passes):
            v=np.pad(result[:,:,channel],1,'edge')
            result[:,:,channel]=(4*v[1:-1,1:-1]+v[2:,1:-1]+v[:-2,1:-1]+v[1:-1,2:]+v[1:-1,:-2])/8
    u,v=(size*idx,0) if idx<6 else (size*(idx-6),256)
    if idx==9: u,v=0,768
    atlas[v:v+sy,u:u+sx]=np.rint(result*255)
    print('Tile',idx,result.mean(axis=(0,1)),flush=True)

bpy.ops.wm.open_mainfile(filepath=str(root/'atelier/avenue55.blend'))
for k in range(6): bake(geometry('Unit%d_'%k),k,-12.5,0,25,21)
bake(geometry('Walk_',True),6,-12.5,-6,25,12)
bpy.ops.wm.open_mainfile(filepath=str(root/'bookstore-extension55.blend'))
library=geometry('')
bake(library,7,-62,21,26,40)
bake(library,8,60,0,36,40)

bpy.ops.wm.open_mainfile(filepath=str(root/'atelier/promenade54.blend'))
bake(geometry('L0 '),9,-36,-20,96,20)

def chunk(kind,data):
    return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
png = b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',1536,1088,8,2,0,0,0))
png += chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in atlas),9))
(root/'atelier/irradiance56.png').write_bytes(png+chunk(b'IEND',b''))
