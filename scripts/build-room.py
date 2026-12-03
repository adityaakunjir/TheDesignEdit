"""
build-room.py — models The Design Edit's hero interior in Blender and exports it
as a compressed GLB plus a baked poster image for low-end devices.

    blender --background --python scripts/build-room.py

Outputs
    assets/room/the-design-edit-room.glb     the scrollable room
    assets/client/room-poster.webp           still frame: phones, save-data, no WebGL

The room keeps the same world layout the scroll choreography in experience.js
already drives: floor ~9 x 7.5, back wall at y=-3.65, left wall at x=-4.42,
seating around (0.3, -1.8), table at (0.45, 0.25), pendants near z=3.6.
Blender is Z-up; the glTF export converts to Y-up for three.js.
"""

import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "room")
OUT_GLB = os.path.join(OUT_DIR, "the-design-edit-room.glb")
POSTER = os.path.join(ROOT, "assets", "client", "room-poster")
os.makedirs(OUT_DIR, exist_ok=True)

# ---------------------------------------------------------------- scene reset
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
for block in (bpy.data.meshes, bpy.data.materials, bpy.data.lights):
    for item in list(block):
        block.remove(item)


def srgb(hex_str):
    """#rrggbb -> linear RGB, which is what Blender's Base Color wants."""
    h = hex_str.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mat(name, hex_color, roughness=0.7, metallic=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*srgb(hex_color), 1.0)
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Metallic"].default_value = metallic
    # Optional sockets move between Blender versions, so set them defensively.
    for key, val in extra.items():
        socket = b.inputs.get(key)
        if socket is not None:
            try:
                socket.default_value = val
            except Exception:
                pass
    return m


# ------------------------------------------------------------------ materials
M_OAK     = mat("Warm oak",      "#b8926a", 0.42, 0.0, **{"Coat Weight": 0.25, "Coat Roughness": 0.28})
M_MARBLE  = mat("Marble",        "#ece3da", 0.18, 0.0, **{"Coat Weight": 0.55, "Coat Roughness": 0.12})
M_OXBLOOD = mat("Oxblood velvet","#5a0101", 0.78, 0.0, **{"Sheen Weight": 0.85})
M_PLASTER = mat("Warm plaster",  "#e6ded4", 0.90)
M_TIMBER  = mat("Dark timber",   "#3b221b", 0.52)
M_WALNUT  = mat("Walnut",        "#6d4430", 0.48)
M_BRASS   = mat("Brass",         "#c79a5b", 0.26, 1.0)
M_IVORY   = mat("Ivory boucle",  "#e8dfd4", 0.88, 0.0, **{"Sheen Weight": 0.6})
M_RUG     = mat("Oatmeal rug",   "#cfc5b8", 0.98)
M_LEAF    = mat("Foliage",       "#3c5b40", 0.80)
M_SOIL    = mat("Planter",       "#53302a", 0.60)
M_SHADE   = mat("Linen shade",   "#f4ece1", 0.85)
M_GLOW    = mat("Lamp glow",     "#ffd9ad", 0.35)
M_GLOW.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (*srgb("#ffc58a"), 1.0)
M_GLOW.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6.0

# Packed, tileable bitmap materials survive glTF export (procedural Blender
# nodes alone do not). Small shared maps keep the browser payload modest.
def surface(material, kind, strength):
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n
    rng = np.random.default_rng(17)
    noise = rng.random((n, n)) - .5
    if kind == 'wood':
        grain = np.sin(2 * math.pi * (x * 38 + .7 * np.sin(y * math.pi * 4) + .18 * np.sin(y * math.pi * 12)))
        value = .91 + .07 * grain + .035 * noise
    elif kind == 'stone':
        vein = np.abs(np.sin(2 * math.pi * (x * 2 + y + .16 * np.sin(y * math.pi * 6) + .06 * np.sin(x * math.pi * 8))))
        value = .97 - .22 * np.exp(-vein * 42) + .025 * noise
    else:
        value = .97 + .012 * np.sin(x * math.pi * 256) * np.sin(y * math.pi * 256) + .025 * noise
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    linear = bsdf.inputs['Base Color'].default_value[:3]
    base = np.array([12.92*c if c <= .0031308 else 1.055*c**(1/2.4)-.055 for c in linear])
    pixels = np.ones((n, n, 4), dtype=np.float32)
    pixels[:, :, :3] = np.clip(value[:, :, None] * base, 0, 1)
    img = bpy.data.images.new(material.name + ' surface', width=n, height=n)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    tex = material.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = img
    material.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bump = material.node_tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = .018
    material.node_tree.links.new(tex.outputs['Color'], bump.inputs['Height'])
    material.node_tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

for material, kind, strength in [(M_OAK,'wood',.18),(M_WALNUT,'wood',.15),(M_TIMBER,'wood',.1),
                                  (M_MARBLE,'stone',.08),(M_IVORY,'fabric',.3),(M_RUG,'fabric',.4)]:
    surface(material, kind, strength)

PARTS = []


def finish(obj, material, bevel=0.012, segments=2, subsurf=0, smooth=True):
    """Bevelled, optionally subdivided, smooth-shaded — this is what stops it reading as primitives."""
    obj.data.materials.append(material)
    if bevel:
        b = obj.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = segments
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(50)
    if subsurf:
        s = obj.modifiers.new("Subsurf", "SUBSURF")
        s.levels = s.render_levels = subsurf
    if smooth:
        # Blender 4.1+ replaced mesh.use_auto_smooth with a shade-by-angle operator,
        # so sharp box edges stay sharp while curved surfaces round off.
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
        except Exception:
            try:
                bpy.ops.object.shade_smooth()
            except Exception:
                pass
    PARTS.append(obj)
    return obj


def cube(name, size, loc, material, **kw):
    # size=2 spans -1..1, so scaling by size/2 yields the requested dimensions.
    bpy.ops.mesh.primitive_cube_add(size=2, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # A bevel wider than ~a sixth of the thinnest side rounds the box into a
    # capsule and pulls its faces inward, which makes neighbouring parts look
    # detached. Clamp it to the geometry rather than trusting the caller.
    if "bevel" in kw and kw["bevel"]:
        kw["bevel"] = min(kw["bevel"], min(size) / 6.0)
    return finish(o, material, **kw)


def cyl(name, r, depth, loc, material, verts=48, **kw):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, vertices=verts)
    o = bpy.context.object
    o.name = name
    return finish(o, material, **kw)


def sphere(name, r, loc, material, segs=24, rings=14, **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=rings)
    o = bpy.context.object
    o.name = name
    return finish(o, material, **kw)


# ---------------------------------------------------------------- shell
cube("Floor", (9.0, 7.5, 0.18), (0, 0, -0.09), M_OAK, bevel=0.02)
cube("BackWall", (9.0, 0.18, 5.4), (0, -3.65, 2.6), M_PLASTER, bevel=0.02)
cube("LeftWall", (0.18, 7.5, 5.4), (-4.42, 0, 2.6), M_PLASTER, bevel=0.02)
# A right wall and a short return close the room, so the camera is inside an
# interior rather than looking at furniture on a slab in empty space.
cube("RightWall", (0.18, 7.5, 5.4), (4.42, 0, 2.6), M_PLASTER, bevel=0.02)
cube("FrontReturn", (2.6, 0.18, 5.4), (-3.1, 3.65, 2.6), M_PLASTER, bevel=0.02)
cube("Ceiling", (9.0, 7.5, 0.16), (0, 0, 5.3), M_PLASTER, bevel=0.01)
# Shallow cornice where ceiling meets the back wall.
cube("Cornice", (9.0, 0.22, 0.20), (0, -3.44, 5.10), M_PLASTER, bevel=0.02)

# Reeded oak panelling across the back wall — the fluted motif the page uses elsewhere.
for i in range(30):
    x = -4.15 + i * 0.285
    cyl(f"Reed{i}", 0.055, 3.9, (x, -3.535, 2.05), M_BRASS if i % 5 == 0 else M_WALNUT,
        verts=14, bevel=0.003)

# Floor inlay lines
for i in range(9):
    cube(f"Inlay{i}", (0.022, 7.2, 0.012), (-3.6 + i * 0.9, 0, 0.004), M_BRASS, bevel=0)

# ---------------------------------------------------------------- rug
cube("Rug", (4.9, 3.1, 0.045), (0.45, 0.45, 0.022), M_RUG, bevel=0.012)
for i in range(17):
    cube(f"RugLine{i}", (4.72, 0.016, 0.006), (0.45, -0.85 + i * 0.17, 0.049), M_PLASTER, bevel=0)

# ---------------------------------------------------------------- sofa
# The sofa is built from contiguous bounds so the parts read as one piece of
# furniture. Upholstery is rounded with wide multi-segment bevels, NOT subdivision:
# subsurf shrinks a box toward its centroid and pulls the parts apart into blobs.
SOFA_X, SOFA_W = 0.30, 4.90          # centre and width
BACK_Y, FRONT_Y = -2.46, -1.16       # the sofa's footprint in depth
PLINTH_TOP, SEAT_TOP, ARM_TOP, BACK_TOP = 0.42, 0.92, 1.26, 1.92

def slab(name, w, d, z0, z1, cx, cy, material, bevel=0.09, seg=6):
    return cube(name, (w, d, z1 - z0), (cx, cy, (z0 + z1) / 2), material, bevel=bevel, segments=seg)

slab("SofaPlinth", SOFA_W, FRONT_Y - BACK_Y, 0.08, PLINTH_TOP,
     SOFA_X, (BACK_Y + FRONT_Y) / 2, M_TIMBER, bevel=0.03, seg=3)
# Seat starts inside the plinth so there is no seam, and ends under the cushions.
slab("SofaSeat", SOFA_W - 0.18, (FRONT_Y - BACK_Y) - 0.16, PLINTH_TOP - 0.06, SEAT_TOP,
     SOFA_X, (BACK_Y + FRONT_Y) / 2 + 0.06, M_IVORY)
# Back runs all the way down to the plinth, so it is attached, not hovering.
slab("SofaBack", SOFA_W - 0.18, 0.40, PLINTH_TOP - 0.04, BACK_TOP,
     SOFA_X, BACK_Y + 0.22, M_IVORY)
for i, x in enumerate((SOFA_X - SOFA_W / 2 + 0.22, SOFA_X + SOFA_W / 2 - 0.22)):
    slab(f"SofaArm{i}", 0.44, (FRONT_Y - BACK_Y) - 0.10, PLINTH_TOP - 0.04, ARM_TOP,
         x, (BACK_Y + FRONT_Y) / 2 + 0.03, M_IVORY, bevel=0.11)
# Cushions rest on the seat and lean against the back.
for i, x in enumerate((-1.30, -0.32, 0.66, 1.64)):
    c = cube(f"Cushion{i}", (0.92, 0.26, 0.66), (x, BACK_Y + 0.46, SEAT_TOP + 0.31),
             M_OXBLOOD if i == 3 else M_IVORY, bevel=0.08, segments=6)
    c.rotation_euler = (math.radians(12), 0, math.radians((i - 1.5) * 3))
for i, x in enumerate((-1.75, -0.6, 0.9, 2.1)):
    cube(f"SofaLeg{i}", (0.07, 0.07, 0.10), (x, (BACK_Y + FRONT_Y) / 2, 0.05), M_BRASS, bevel=0.008)

# ---------------------------------------------------------------- coffee table
t = cyl("TableTop", 1.10, 0.09, (0.45, 0.10, 0.52), M_MARBLE, verts=64, bevel=0.018)
t.scale.y = 0.62
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
cyl("TableStem", 0.065, 0.44, (0.45, 0.10, 0.29), M_BRASS, verts=24, bevel=0.006)
f = cyl("TableFoot", 0.52, 0.05, (0.45, 0.10, 0.08), M_BRASS, verts=48, bevel=0.008)
f.scale.y = 0.62
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

# ---------------------------------------------------------------- console + art
cube("ConsoleBody", (2.14, 0.36, 1.00), (2.55, -3.42, 0.50), M_TIMBER, bevel=0.012)
cube("ConsoleTop", (2.30, 0.48, 0.10), (2.55, -3.38, 1.05), M_MARBLE, bevel=0.012)
for i in range(3):
    cube(f"Pull{i}", (0.022, 0.03, 0.42), (1.90 + i * 0.66, -3.23, 0.54), M_BRASS, bevel=0.004)
cube("ArtFrame", (2.50, 0.07, 1.66), (2.55, -3.52, 3.10), M_BRASS, bevel=0.012)
cube("ArtCanvas", (2.30, 0.02, 1.46), (2.55, -3.47, 3.10), M_PLASTER, bevel=0)

# ---------------------------------------------------------------- side chair (oxblood accent piece)
cube("ChairSeat", (0.80, 0.78, 0.24), (-2.90, 0.95, 0.52), M_OXBLOOD, bevel=0.07, segments=6)
ch = cube("ChairBack", (0.80, 0.22, 0.86), (-2.90, 0.64, 1.02), M_OXBLOOD, bevel=0.07, segments=6)
ch.rotation_euler = (math.radians(-9), 0, 0)
for i, (dx, dy) in enumerate(((-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3), (0.3, 0.3))):
    cyl(f"ChairLeg{i}", 0.028, 0.42, (-2.90 + dx, 0.95 + dy, 0.21), M_BRASS, verts=12, bevel=0.004)

# ---------------------------------------------------------------- plant
cyl("Planter", 0.40, 0.62, (-3.55, -2.55, 0.31), M_SOIL, verts=32, bevel=0.02)
cyl("Trunk", 0.055, 1.70, (-3.55, -2.55, 1.38), M_WALNUT, verts=12, bevel=0.004)
for i in range(18):
    a = i * 2.39
    lv = sphere(f"Leaf{i}", 0.30, (-3.55 + math.cos(a) * (0.30 + (i % 4) * 0.07),
                                   -2.55 + math.sin(a) * (0.24 + (i % 3) * 0.06),
                                   1.45 + (i % 6) * 0.27), M_LEAF, segs=16, rings=10, bevel=0)
    lv.scale = (1.0, 0.55, 0.26)
    lv.rotation_euler = (0, math.radians(18), a)

# ---------------------------------------------------------------- lighting objects
ring = bpy.ops.mesh.primitive_torus_add(major_radius=1.15, minor_radius=0.045,
                                        location=(0.30, -0.20, 3.70), major_segments=64, minor_segments=12)
r = bpy.context.object
r.name = "Chandelier"
finish(r, M_BRASS, bevel=0)
sphere("Orb", 0.22, (0.30, -0.20, 3.70), M_GLOW, segs=24, rings=14, bevel=0)

for i, x in enumerate((-1.40, 0.30, 2.00)):
    cyl(f"Cord{i}", 0.012, 1.05, (x, -0.05, 4.25), M_TIMBER, verts=8, bevel=0)
    s = cyl(f"Shade{i}", 0.30, 0.36, (x, -0.05, 3.64), M_SHADE, verts=32, bevel=0.01)
    s.scale.z = 1.0
    sphere(f"Bulb{i}", 0.085, (x, -0.05, 3.50), M_GLOW, segs=16, rings=10, bevel=0)

# ---------------------------------------------------------------- crafted details
M_PAPER = mat('Book paper', '#d7c8ae', .95)
M_CERAMIC = mat('Chalk ceramic', '#b6a18c', .65)
M_SEAM = mat('Upholstery piping', '#c8bcac', .9)

def tube(name, points, radius, material):
    bpy.ops.object.select_all(action='DESELECT')
    curve = bpy.data.curves.new(name, 'CURVE'); curve.dimensions = '3D'
    curve.bevel_depth = radius; curve.bevel_resolution = 2
    spline = curve.splines.new('POLY'); spline.points.add(len(points)-1)
    for p, co in zip(spline.points, points): p.co = (*co, 1)
    obj = bpy.data.objects.new(name, curve); bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.object.convert(target='MESH'); obj = bpy.context.object
    finish(obj, material, bevel=0)
    obj.select_set(False)
    return obj

# Shadow gaps, skirting and joinery make the architecture feel assembled.
cube('Back skirting', (8.8,.055,.13), (0,-3.53,.08), M_TIMBER, bevel=.008)
cube('Left skirting', (.055,7.2,.13), (-4.30,0,.08), M_TIMBER, bevel=.008)
for i in range(8):
    for j in range(3):
        cube('Floor end joint', (.88,.008,.003), (-3.15+i*.9,-2.6+j*2.3+(i%2)*.7,.007), M_TIMBER, bevel=0)
for i, x in enumerate((-1.10,.30,1.70)):
    slab('Tailored seat cushion',1.36,1.0,.88,1.04,x,-1.72,M_IVORY,bevel=.07)
    tube('Seat welt',[(x-.62,-1.24,1.0),(x+.62,-1.24,1.0)],.008,M_SEAM)
    c=cube('Soft back cushion', (1.34,.30,.77),(x,-2.02,1.42),M_IVORY,bevel=.09,segments=8)
    c.rotation_euler.x=math.radians(10)
# Remove the old narrow cushions; replace with relaxed contrasting scatter pillows.
for i in range(4):
    obj=bpy.data.objects.get(f'Cushion{i}')
    if obj: PARTS.remove(obj); bpy.data.objects.remove(obj,do_unlink=True)
for x, color, tilt in [(-1.35,M_OXBLOOD,-12),(1.95,M_CERAMIC,14)]:
    pillow=cube('Scatter pillow',(.60,.26,.59),(x,-1.79,1.32),color,bevel=.043,segments=8)
    pillow.rotation_euler=(math.radians(16),math.radians(tilt),0)

# Layered books, ceramic bowl and a cup with a real handle on the table.
for i, (w,d,cover) in enumerate([(.53,.37,M_TIMBER),(.46,.33,M_OXBLOOD)]):
    z=.58+i*.065
    cube('Book cover',(w,d,.012),(.04,.12,z),cover,bevel=.003)
    cube('Book page block',(w-.02,d-.02,.042),(.04,.12,z+.025),M_PAPER,bevel=.002)
    cube('Book top cover',(w,d,.012),(.04,.12,z+.05),cover,bevel=.003)
    for k in range(4):
        cube('Page edge',(w-.025,.002,.001),(.04,.12+d/2-.009,z+.012+k*.008),M_SEAM,bevel=0)
cyl('Cup saucer',.12,.012,(.87,.23,.575),M_CERAMIC,bevel=.004)
cyl('Espresso cup',.065,.10,(.87,.23,.63),M_CERAMIC,bevel=.008)
cyl('Coffee',.052,.003,(.87,.23,.682),M_TIMBER,bevel=0)
tube('Cup handle',[(.93+.045*math.sin(a),.23,.632+.035*math.cos(a)) for a in np.linspace(0,math.pi,16)],.009,M_CERAMIC)

# Turned stoneware with a visible open neck and fine dried stems.
def vessel(name, loc, material):
    profile=[(.10,0),(.16,.04),(.18,.18),(.13,.30),(.065,.36),(.065,.43),(.047,.43),(.047,.37)]
    verts=[]; faces=[]
    for r,z in profile:
        verts += [(loc[0]+r*math.cos(a),loc[1]+r*math.sin(a),loc[2]+z) for a in np.linspace(0,2*math.pi,32,endpoint=False)]
    for j in range(len(profile)-1):
        for k in range(32): faces.append((j*32+k,j*32+(k+1)%32,(j+1)*32+(k+1)%32,(j+1)*32+k))
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj); finish(obj,material,bevel=0)
vessel('Console stoneware',(3.22,-3.30,1.11),M_CERAMIC)
for i in range(7):
    x=3.22+(i-3)*.055
    tube('Dried stem',[(3.22,-3.30,1.44),(x,-3.30,1.85+abs(i-3)*.04)],.004,M_WALNUT)
    for j in range(3):
        leaf=sphere('Dried seed head',.035,(x,-3.30,1.75+j*.055),M_PAPER,segs=10,rings=6,bevel=0); leaf.scale=(.5,.5,1.8)
# Relief composition replaces the conspicuously blank canvas.
for i in range(6):
    obj=cube('Art relief',(.16+.05*(i%2),.025,.55+.12*(i%3)),(1.70+i*.33,-3.445,3.10),[M_CERAMIC,M_OXBLOOD,M_TIMBER][i%3],bevel=.012)
    obj.rotation_euler.y=math.radians((i-2)*9)
# Ground the planter with soil, a rim and branching stems.
cyl('Visible soil',.36,.02,(-3.55,-2.55,.626),M_TIMBER,bevel=0)
for i in range(18):
    a=i*2.39; z=1.45+(i%6)*.27
    tube('Leaf branch',[(-3.55,-2.55,z-.12),(-3.55+math.cos(a)*(.30+(i%4)*.07),-2.55+math.sin(a)*(.24+(i%3)*.06),z)],.008,M_WALNUT)

# Replace rigid scatter blocks with softly inflated, gently creased fabric.
for obj in list(PARTS):
    if not obj.name.startswith('Scatter pillow'): continue
    loc=obj.location.copy(); rot=obj.rotation_euler.copy(); material=obj.data.materials[0]
    PARTS.remove(obj); bpy.data.objects.remove(obj,do_unlink=True)
    verts=[]; faces=[]; rings=24; segs=40
    sp=lambda v,p: math.copysign(abs(v)**p,v)
    for j in range(rings+1):
        lat=-math.pi/2+math.pi*j/rings
        for k in range(segs):
            a=2*math.pi*k/segs
            x=.30*sp(math.cos(lat),.38)*sp(math.cos(a),.38)
            y=.145*sp(math.cos(lat),.6)*sp(math.sin(a),.6)
            z=.295*sp(math.sin(lat),.38)
            y*=1-.045*math.sin(x*75+z*12)*abs(x/.30)**6
            verts.append((x,y,z))
    for j in range(rings):
        for k in range(segs): faces.append((j*segs+k,j*segs+(k+1)%segs,(j+1)*segs+(k+1)%segs,(j+1)*segs+k))
    mesh=bpy.data.meshes.new('Pillow fabric');mesh.from_pydata(verts,[],faces);mesh.update()
    pillow=bpy.data.objects.new('Sculpted scatter pillow',mesh);bpy.context.collection.objects.link(pillow)
    pillow.location=loc;pillow.rotation_euler=rot
    finish(pillow,material,bevel=0)

# Leaves are thin, curved blades rather than thick ellipsoids.
for obj in list(PARTS):
    if not obj.name.startswith('Leaf') or obj.name.startswith('Leaf branch'): continue
    if obj.type != 'MESH': continue
    obj.scale.z *= .18


# ---------------------------------------------------------------- export
bpy.ops.object.select_all(action='DESELECT')
for o in PARTS:
    o.select_set(True)
bpy.context.view_layer.objects.active = PARTS[0]

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    use_selection=True,
    export_apply=True,       # bakes the bevel/subsurf modifiers
    export_yup=True,         # Blender Z-up -> three.js Y-up
    export_materials="EXPORT",
    # Draco is deliberately off: its decoder costs more bytes than it saves on a
    # model this size, and it would add a wasm fetch on the critical path.
    export_draco_mesh_compression_enable=False,
)
print(f"[room] exported {OUT_GLB}")

# ---------------------------------------------------------------- poster render
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in \
    [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"

world = bpy.data.worlds.new("Room world")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#dfd7cc"), 1.0)
# Kept low on purpose: a strong world floods the room from every side and flattens
# out the key light's shadows, which is what makes furniture look like it floats.
world.node_tree.nodes["Background"].inputs[1].default_value = 0.30

key = bpy.data.lights.new("Key", "AREA")
key.energy, key.size = 8200, 7.0
key.color = srgb("#fff0df")
key_obj = bpy.data.objects.new("Key", key)
key_obj.location = (5.0, 5.0, 7.0)
key_obj.rotation_euler = (math.radians(48), 0, math.radians(40))
scene.collection.objects.link(key_obj)

fill = bpy.data.lights.new("Fill", "AREA")
fill.energy, fill.size = 6800, 6.5
fill.color = srgb("#fff4e6")
fill_obj = bpy.data.objects.new("Fill", fill)
fill_obj.location = (-5.5, 4.0, 3.6)
fill_obj.rotation_euler = (math.radians(74), 0, math.radians(-58))
scene.collection.objects.link(fill_obj)

rim = bpy.data.lights.new("Rim", "AREA")
rim.energy, rim.size = 2400, 4.0
rim_obj = bpy.data.objects.new("Rim", rim)
rim_obj.location = (-1.0, -3.0, 4.6)
rim_obj.rotation_euler = (math.radians(118), 0, 0)
scene.collection.objects.link(rim_obj)

cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 22
cam = bpy.data.objects.new("Camera", cam_data)
# Inside the room but well back and above the pendant's drop, so the whole
# seating group reads and nothing crowds the lens in the near foreground.
cam.location = (3.6, 2.9, 2.35)
scene.collection.objects.link(cam)
scene.camera = cam
cam.rotation_euler = (Vector((1.2, -1.7, 1.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()

# Contact shadows are what stop every object reading as if it floats.
try:
    scene.eevee.use_shadows = True
    scene.eevee.use_raytracing = True
    scene.eevee.shadow_ray_count = 2
    scene.eevee.shadow_step_count = 6
    scene.eevee.shadow_resolution_scale = 1.0
    scene.eevee.taa_render_samples = 96
except Exception as exc:
    print(f"[room] eevee tuning partial: {exc}")
for light in (key, fill, rim):
    try:
        light.use_shadow = True
    except Exception:
        pass

# AgX crushes an interior like this; Standard keeps the palette true to the brand.
try:
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.15
except Exception:
    pass

# The front return closes the room for the GLB, but it sits between this
# camera and the seating group, so it only blocks the poster. Export keeps it.
for _hidden in ("FrontReturn",):
    _o = bpy.data.objects.get(_hidden)
    if _o:
        _o.hide_render = True

scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 82
scene.render.filepath = POSTER
try:
    bpy.ops.render.render(write_still=True)
    print(f"[room] poster -> {POSTER}.webp")
except Exception as exc:  # a render is nice to have, the GLB is the deliverable
    print(f"[room] poster render skipped: {exc}")
