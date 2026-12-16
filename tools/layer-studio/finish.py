"""
Layer studio, step 4: Blender finishing. Takes the piece's GLB (to-glb.ts),
gives it studio materials, light and a wall, animates the take-apart journey
(the same one the website plays, components/v2/three/explode.ts), and writes:

  stills/  the key moments as PNG (whole, apart, on the lit wall)
  film.mp4 the whole journey as a film
  web.glb  a compressed copy for any web page or viewer

Run headless, from the repository root:

  blender -b -P tools/layer-studio/finish.py -- --glb piece.glb --out OUT_DIR \
      [--film] [--stills] [--web] [--engine CYCLES|BLENDER_EEVEE_NEXT] \
      [--samples 64] [--res 1920x1080] [--seconds 10] [--fps 30] [--spin 1] [--wall "#1c1712"]
      [--view Standard|AgX] [--open-depth 0.6] [--turn-x 6] [--turn-y 34] [--bevel-mm 0.35]

Everything visual is a setting here; nothing is specific to one piece.
"""
import math
import os
import sys

import bpy
from mathutils import Vector


def parse():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = {'film': False, 'stills': False, 'web': False, 'engine': 'CYCLES', 'samples': 64, 'res': '1920x1080',
         'seconds': 10.0, 'fps': 30, 'spin': 0.0, 'wall': '#1c1712', 'light': '#ffd8a6', 'open_depth': 0.6,
         'turn_x': 8.0, 'turn_y': 18.0, 'bevel_mm': 0.35, 'view': 'Standard'}
    i = 0
    while i < len(argv):
        k = argv[i][2:].replace('-', '_')
        if k in ('film', 'stills', 'web'):
            o[k] = True
            i += 1
            continue
        v = argv[i + 1]
        o[k] = type(o[k])(v) if k in o and not isinstance(o[k], bool) else v
        i += 2
    if not (o['film'] or o['stills'] or o['web']):
        o['stills'] = True
    return o


O = parse()
os.makedirs(O['out'], exist_ok=True)


def hex_rgb(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]


# --- The journey, the same numbers as explode.ts -----------------------------
PH = dict(restEnd=0.08, openEnd=0.34, holdEnd=0.5, closeEnd=0.68, wallEnd=0.84, lightEnd=0.96)


def clamp01(v):
    return max(0.0, min(1.0, v))


def smooth(v):
    x = clamp01(v)
    return x * x * (3 - 2 * x)


def span(v, a, b):
    return clamp01((v - a) / (b - a))


def journey(p):
    opening = smooth(span(p, PH['restEnd'], PH['openEnd']))
    closing = smooth(span(p, PH['holdEnd'], PH['closeEnd']))
    spread = opening * (1 - closing)
    spin = O['spin'] * smooth(span(p, PH['restEnd'], PH['closeEnd']))
    to_wall = smooth(span(p, PH['closeEnd'], PH['wallEnd']))
    c = span(p, PH['wallEnd'] - (PH['wallEnd'] - PH['closeEnd']) * 0.12, PH['wallEnd'] + 0.03)
    click = math.sin(c * math.pi) if 0 < c < 1 else 0.0
    wall_light = smooth(span(p, PH['wallEnd'], PH['lightEnd']))
    return spread, spin, to_wall, click, wall_light


# --- Scene ------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=O['glb'])
sheets = sorted([ob for ob in bpy.data.objects if ob.type == 'MESH'], key=lambda ob: ob.get('order', int(ob.name.split('-')[-1]) if ob.name.split('-')[-1].isdigit() else 0))
root = next((ob for ob in bpy.data.objects if ob.type == 'EMPTY'), None)
if root is None:
    root = bpy.data.objects.new('piece', None)
    bpy.context.scene.collection.objects.link(root)
    for s in sheets:
        s.parent = root
root.rotation_mode = 'XYZ'

# Size of the piece in metres (the GLB is in metres).
xs = [(root.matrix_world @ s.matrix_world @ Vector(c)).x for s in sheets for c in s.bound_box]
zs = [(root.matrix_world @ s.matrix_world @ Vector(c)).z for s in sheets for c in s.bound_box]
width = max(xs) - min(xs)
height = max(zs) - min(zs)

# Materials: the photo skin times the edge shade, satin wood, a hair of bevel so edges catch light.
for s in sheets:
    for slot in s.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf is None:
            continue
        bsdf.inputs['Roughness'].default_value = 0.62
        if 'Coat Weight' in bsdf.inputs:
            bsdf.inputs['Coat Weight'].default_value = 0.08
            bsdf.inputs['Coat Roughness'].default_value = 0.35
        link = bsdf.inputs['Base Color'].links[0] if bsdf.inputs['Base Color'].is_linked else None
        attr = nt.nodes.new('ShaderNodeVertexColor')
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        if link:
            nt.links.new(link.from_socket, mix.inputs['A'])
        else:
            mix.inputs['A'].default_value = bsdf.inputs['Base Color'].default_value
        nt.links.new(attr.outputs['Color'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    if O['bevel_mm'] > 0:
        b = s.modifiers.new('edge', 'BEVEL')
        b.width = O['bevel_mm'] / 1000
        b.segments = 2
        b.limit_method = 'ANGLE'

scene = bpy.context.scene
world = bpy.data.worlds.new('studio')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.004, 0.003, 0.0025, 1)
scene.world = world

# The wall behind, and where the piece hangs on it.
wall_y = width * 0.9
bpy.ops.mesh.primitive_plane_add(size=width * 14, location=(0, wall_y, 0), rotation=(math.pi / 2, 0, 0))
wall = bpy.context.object
wall.name = 'wall'
wm = bpy.data.materials.new('wall')
wm.use_nodes = True
wb = wm.node_tree.nodes['Principled BSDF']
wb.inputs['Base Color'].default_value = (*hex_rgb(O['wall']), 1)
wb.inputs['Roughness'].default_value = 0.95
wall.data.materials.append(wm)

# Light: a soft key from upper left front, a rim from behind, and the wall's own light.
def area(name, loc, energy, size, color=(1, 0.93, 0.85)):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy = energy
    d.size = size
    d.color = color
    ob = bpy.data.objects.new(name, d)
    ob.location = loc
    scene.collection.objects.link(ob)
    look = (Vector((0, 0, 0)) - ob.location).to_track_quat('-Z', 'Y')
    ob.rotation_euler = look.to_euler()
    return d


# Soft, broad light from just above the camera, as in the photograph; a faint rim behind.
area('key', (-width * 0.35, -width * 2.4, height * 0.7), 100 * width * width, width * 2.2)
area('fill', (width * 1.2, -width * 1.6, -height * 0.3), 18 * width * width, width * 2)
area('rim', (width * 0.2, width * 0.5, height * 1.6), 50 * width * width, width * 0.6)
spot_data = bpy.data.lights.new('wall light', 'SPOT')
spot_data.color = hex_rgb(O['light'])
spot_data.spot_size = math.radians(55)
spot_data.spot_blend = 0.9
spot_data.shadow_soft_size = width * 0.3
spot = bpy.data.objects.new('wall light', spot_data)
spot.location = (0, wall_y - width * 2.6, height * 1.3)
spot.rotation_euler = (Vector((0, wall_y, 0)) - spot.location).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(spot)

# Camera: straight on, the piece filling about two thirds of the frame.
rw, rh = (int(v) for v in O['res'].lower().split('x'))
scene.render.resolution_x, scene.render.resolution_y = rw, rh
cam_data = bpy.data.cameras.new('camera')
cam_data.lens = 85
cam = bpy.data.objects.new('camera', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
fov = 2 * math.atan(cam_data.sensor_width / (2 * cam_data.lens))
need = max(width, height * rw / rh) * 1.5
dist = need / 2 / math.tan(fov / 2)
cam.location = (0, -dist, 0)
cam.rotation_euler = (math.pi / 2, 0, 0)

scene.render.engine = O['engine']
if O['engine'] == 'CYCLES':
    scene.cycles.samples = O['samples']
    scene.cycles.use_denoising = True
# Standard keeps the photograph's own colours; AgX is softer and paler (--view AgX).
scene.view_settings.view_transform = O['view']

# Each sheet's resting place, back board first; the front moves furthest toward the camera.
rest = [s.location.copy() for s in sheets]
n = len(sheets)
gap = (width * O['open_depth']) / max(1, n - 1)


def pose(p):
    spread, spin, to_wall, click, wall_light = journey(p)
    for i, s in enumerate(sheets):
        s.location = rest[i].copy()
        # glTF z (toward the viewer) is Blender -y.
        s.location.y -= i * gap * spread
    root.rotation_euler = (math.radians(O['turn_x']) * spread, 0, math.radians(O['turn_y']) * spread + spin * 2 * math.pi)
    root.location = (0, (wall_y - 0.02) * to_wall + click * 0.004, 0)
    root.scale = (1 - click * 0.012,) * 3
    spot_data.energy = wall_light * 900 * width * width
    return spread, wall_light


if O['stills']:
    os.makedirs(os.path.join(O['out'], 'stills'), exist_ok=True)
    for name, p in (('1-whole', 0.0), ('2-coming-apart', 0.22), ('3-apart', 0.42), ('4-together', 0.68), ('5-on-the-wall', 1.0)):
        pose(p)
        scene.render.filepath = os.path.join(O['out'], 'stills', f'{name}.png')
        scene.render.image_settings.file_format = 'PNG'
        bpy.ops.render.render(write_still=True)
        print('still', scene.render.filepath)

if O['film']:
    frames = int(O['seconds'] * O['fps'])
    scene.render.fps = O['fps']
    scene.frame_start, scene.frame_end = 1, frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
        pose((f - 1) / max(1, frames - 1))
        for s in sheets:
            s.keyframe_insert('location', frame=f)
        root.keyframe_insert('location', frame=f)
        root.keyframe_insert('rotation_euler', frame=f)
        root.keyframe_insert('scale', frame=f)
        spot_data.keyframe_insert('energy', frame=f)
    scene.render.image_settings.file_format = 'FFMPEG'
    scene.render.ffmpeg.format = 'MPEG4'
    scene.render.ffmpeg.codec = 'H264'
    scene.render.ffmpeg.constant_rate_factor = 'HIGH'
    scene.render.filepath = os.path.join(O['out'], 'film.mp4')
    bpy.ops.render.render(animation=True)
    print('film', scene.render.filepath)

if O['web']:
    pose(0.0)
    for ob in list(bpy.data.objects):
        ob.select_set(ob in sheets or ob == root)
    bpy.ops.export_scene.gltf(filepath=os.path.join(O['out'], 'web.glb'), use_selection=True, export_draco_mesh_compression_enable=True,
                              export_image_format='WEBP' if 'WEBP' in [i.identifier for i in bpy.ops.export_scene.gltf.get_rna_type().properties['export_image_format'].enum_items] else 'AUTO',
                              export_apply=True, export_animations=False)
    print('web', os.path.join(O['out'], 'web.glb'))
