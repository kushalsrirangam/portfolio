"""Builds the photoreal office in Blender and renders the site's camera shots.

Usage:
  blender -b -P tools/render/build_scene.py -- [--shots home,about,...]
      [--size 1920x1080] [--portrait] [--samples 512] [--out tools/render/out]
      [--save-blend]

Positions are written in the site's original three.js coordinates
(metres, Y up, the desk against the back wall at z = -3.3) and converted to
Blender's Z-up with T(). The scene is built from scratch each run, so it is
safe to edit and re-run.
"""
import bpy
import bmesh
import json
import math
import os
import random
import sys
import types
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import city  # noqa: E402  (the view out of the windows)
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(HERE, "assets")
MODELS = os.path.join(ASSETS, "models")
TEXTURES = os.path.join(ASSETS, "textures")
SCREENS_DIR = os.path.join(HERE, "screens")

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True
    return default


L, R, B, F, H = -6.0, 6.0, -4.2, 5.5, 3.2
FEATURE = 1.7  # half-width of the walnut wall behind the desk
random.seed(7)


def T(x, y, z):
    """three.js (x, y, z) -> Blender (x, -z, y)."""
    return Vector((x, -z, y))


def log(*a):
    print("[render]", *a, flush=True)


# ---------------------------------------------------------------- materials
def _bsdf(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes["Principled BSDF"], m.node_tree


def mat(name, color, rough=0.5, metal=0.0, **extra):
    m, p, _ = _bsdf(name)
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    for k, v in extra.items():
        p.inputs[k].default_value = v
    return m


def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def add_bump(nt, p, scale=60.0, strength=0.05, detail=6.0):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])


def wood(name, light, dark, scale=(1.0, 1.0, 9.0), rough=0.42, grain=4.0):
    """Procedural wood: stretched noise for grain plus soft rings."""
    m, p, nt = _bsdf(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain
    noise.inputs["Detail"].default_value = 12
    noise.inputs["Distortion"].default_value = 0.6
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 2.5
    wave.inputs["Distortion"].default_value = 6
    wave.inputs["Detail"].default_value = 4
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.35
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].color = (*light, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["A"])
    nt.links.new(wave.outputs["Fac"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])
    return m


def fabric(name, color, sheen=0.6):
    m, p, nt = _bsdf(name)
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = 0.95
    p.inputs["Sheen Weight"].default_value = sheen
    add_bump(nt, p, scale=900, strength=0.15, detail=2)
    return m


def image_mat(name, path, emission=0.0, rough=0.5, mapping=None, gain=1.0):
    m, p, nt = _bsdf(name)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path, check_existing=True)
    tex.extension = "EXTEND"
    col = tex.outputs["Color"]
    if mapping:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Location"].default_value = (*mapping[0], 0)
        mp.inputs["Scale"].default_value = (*mapping[1], 1)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    if gain != 1.0:
        g = nt.nodes.new("ShaderNodeMixRGB")
        g.blend_type = "MULTIPLY"
        g.inputs["Fac"].default_value = 1
        g.inputs["Color2"].default_value = (gain, gain, gain, 1)
        nt.links.new(col, g.inputs["Color1"])
        col = g.outputs["Color"]
    nt.links.new(col, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    if emission:
        nt.links.new(col, p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = emission
    return m


def screen_mat(name, path, strength=1.4):
    """A lit display: the image glows, under a thin glossy coat."""
    m = image_mat(name, path, emission=strength, rough=0.25)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0, 0, 0, 1)
    for link in list(m.node_tree.links):
        if link.to_socket == p.inputs["Base Color"]:
            m.node_tree.links.remove(link)
    p.inputs["Coat Weight"].default_value = 0.4
    p.inputs["Coat Roughness"].default_value = 0.04
    return m


def emit(name, color, strength):
    m, p, _ = _bsdf(name)
    p.inputs["Base Color"].default_value = (0, 0, 0, 1)
    p.inputs["Emission Color"].default_value = (*color, 1)
    p.inputs["Emission Strength"].default_value = strength
    return m


M = {}


def make_materials():
    M["plaster"] = mat("plaster", hexc("#e9e4dc"), 0.9)
    add_bump(M["plaster"].node_tree, M["plaster"].node_tree.nodes["Principled BSDF"], 25, 0.04)
    M["ceiling"] = mat("ceiling", hexc("#f1eee8"), 0.92)
    M["walnut"] = wood("walnut", hexc("#6b4428"), hexc("#3a2414"), rough=0.5)
    M["oak"] = wood("oak", hexc("#c9a074"), hexc("#946a43"), rough=0.38)
    M["white_oak"] = wood("white_oak", hexc("#e3cfb3"), hexc("#bfa47f"), rough=0.4)
    M["steel_black"] = mat("steel_black", hexc("#1a1a1c"), 0.35, 0.9)
    M["alu"] = mat("alu", hexc("#c4c7cc"), 0.28, 1.0, **{"Anisotropic": 0.6})
    M["alu_dark"] = mat("alu_dark", hexc("#3d3f44"), 0.3, 1.0, **{"Anisotropic": 0.5})
    M["plastic_black"] = mat("plastic_black", hexc("#121214"), 0.45)
    M["plastic_white"] = mat("plastic_white", hexc("#ecebe8"), 0.35)
    M["rubber"] = mat("rubber", hexc("#0c0c0d"), 0.8)
    M["glass"] = mat("glass", (1, 1, 1), 0.0, **{"Transmission Weight": 1.0, "IOR": 1.45})
    M["crystal"] = mat("crystal", hexc("#eef6ff"), 0.0, **{"Transmission Weight": 1.0, "IOR": 1.52})
    M["ceramic"] = mat("ceramic", hexc("#f2efe8"), 0.15)
    M["ceramic_dark"] = mat("ceramic_dark", hexc("#2b2d31"), 0.2)
    M["coffee"] = mat("coffee", hexc("#2a170c"), 0.05)
    M["paper"] = mat("paper", hexc("#f6f3ec"), 0.85)
    M["mesh_fabric"] = fabric("mesh_fabric", hexc("#1f2023"), 0.3)
    M["sofa"] = fabric("sofa", hexc("#7b766f"))
    M["rug"] = fabric("rug", hexc("#8d857a"), 0.3)
    M["felt"] = fabric("felt", hexc("#3b3c40"), 0.2)
    M["steel_letters"] = mat("steel_letters", hexc("#d8dce2"), 0.22, 1.0, **{"Anisotropic": 0.5})
    M["letters_dark"] = mat("letters_dark", hexc("#2e2b27"), 0.6)
    M["strip"] = emit("strip", (1.0, 0.86, 0.7), 10)
    M["lamp_glow"] = emit("lamp_glow", (1.0, 0.8, 0.55), 12)
    M["led_warm"] = emit("led_warm", (1.0, 0.82, 0.6), 6)


# ------------------------------------------------------------------ geometry
def finish(obj, mat_, bevel=0.0, segments=3, subsurf=0):
    if mat_ is not None:
        obj.data.materials.clear()
        obj.data.materials.append(mat_)
    if bevel:
        b = obj.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segments
        b.limit_method = "ANGLE"
        b.harden_normals = True
    if subsurf:
        s = obj.modifiers.new("subsurf", "SUBSURF")
        s.levels = s.render_levels = subsurf
    # Smooth only across gentle angles: flat faces stay flat (a smooth-shaded
    # pane of glass would act like a lens).
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    return obj


def box(name, center3, size3, mat_, rot_y=0.0, bevel=0.003, parent=None, subsurf=0, segments=3):
    """Box centred at a three.js point; size3 = (width x, height y, depth z)."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size3[0], size3[2], size3[1])
    bpy.ops.object.transform_apply(scale=True)
    o.location = T(*center3)
    o.rotation_euler.z = rot_y
    if parent:
        o.parent = parent
    return finish(o, mat_, bevel, segments, subsurf)


def cyl(name, center3, radius, height, mat_, axis="y", verts=48, bevel=0.0, parent=None, rot=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=height, vertices=verts)
    o = bpy.context.active_object
    o.name = name
    o.location = T(*center3)
    if axis == "x":
        o.rotation_euler.y = math.pi / 2
    elif axis == "z":
        o.rotation_euler.x = math.pi / 2
    if rot:
        o.rotation_euler = rot
    if parent:
        o.parent = parent
    return finish(o, mat_, bevel)


def plane(name, center3, w, h, mat_, facing="z+", parent=None):
    """A w x h rectangle facing along a three.js axis (x+, x-, z+, z-, y+, y-)."""
    bpy.ops.mesh.primitive_plane_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True)
    o.location = T(*center3)
    rot = {
        "y+": (0, 0, 0), "y-": (math.pi, 0, 0),
        "z+": (math.pi / 2, 0, 0), "z-": (-math.pi / 2, 0, math.pi),
        "x+": (math.pi / 2, 0, math.pi / 2), "x-": (math.pi / 2, 0, -math.pi / 2),
    }[facing]
    o.rotation_euler = rot
    if parent:
        o.parent = parent
    return finish(o, mat_)


def empty(name, pos3=(0, 0, 0), rot_y=0.0, scale=1.0):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = T(*pos3)
    e.rotation_euler.z = rot_y
    e.scale = (scale, scale, scale)
    return e


def text(name, body, center3, size, mat_, facing="z+", extrude=0.004, spacing=1.0, parent=None):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.space_character = spacing
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat_)
    o.location = T(*center3)
    o.rotation_euler = {
        "z+": (math.pi / 2, 0, 0), "x+": (math.pi / 2, 0, math.pi / 2), "x-": (math.pi / 2, 0, -math.pi / 2),
    }[facing]
    if parent:
        o.parent = parent
    return o


def import_model(name, pos3, rot_y=0.0, scale=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, f"{name}.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = empty(f"{name}_root", pos3, rot_y, scale)
    for o in new:
        if o.parent is None:
            o.parent = root
    return root


def area_light(name, pos3, size, energy, color=(1.0, 0.84, 0.68), size_y=None, rot=(0, 0, 0)):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"
    d.size = size
    d.size_y = size_y or size
    d.energy = energy
    d.color = color
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = T(*pos3)
    o.rotation_euler = rot
    return o


def point_light(name, pos3, energy, color=(1.0, 0.8, 0.6), radius=0.05, spot=None, aim3=None):
    d = bpy.data.lights.new(name, "SPOT" if spot else "POINT")
    d.energy = energy
    d.color = color
    d.shadow_soft_size = radius
    if spot:
        d.spot_size = spot
        d.spot_blend = 0.8
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = T(*pos3)
    if aim3:
        o.rotation_euler = (T(*aim3) - o.location).to_track_quat("-Z", "Y").to_euler()
    return o


# ---------------------------------------------------------------------- room
def build_room():
    W, D = R - L, F - B
    # Floor: herringbone parquet (CC0, Poly Haven)
    m, p, nt = _bsdf("parquet")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (W / 1.6, D / 1.6, 1)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    def tex(file, non_color=False):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEXTURES, file), check_existing=True)
        if non_color:
            t.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    nt.links.new(tex("herringbone_parquet_diff_1k.jpg").outputs["Color"], p.inputs["Base Color"])
    rough = tex("herringbone_parquet_rough_1k.jpg", True)
    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = 0.3
    rmap.inputs["To Max"].default_value = 0.75
    nt.links.new(rough.outputs["Color"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], p.inputs["Roughness"])
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.6
    nt.links.new(tex("herringbone_parquet_nor_1k.jpg", True).outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], p.inputs["Normal"])
    plane("floor", (0, 0, (B + F) / 2), W, D, m, "y+")

    plane("ceiling", (0, H, (B + F) / 2), W, D, M["ceiling"], "y-")
    plane("wall_left", (L, H / 2, (B + F) / 2), D, H, M["plaster"], "x+")
    plane("wall_right", (R, H / 2, (B + F) / 2), D, H, M["plaster"], "x-")
    plane("wall_front", (0, H / 2, F), W, H, M["plaster"], "z-")
    for x in (L + 0.008, R - 0.008):
        box("skirting", (x, 0.05, (B + F) / 2), (0.016, 0.1, D), M["plastic_white"], bevel=0.002)

    # Ceiling: recessed linear lights, plus soft area lights for the light
    # they throw (emissive strips alone are noisy).
    for x in (-3, 0, 3):
        for z in (-1.6, 1.4):
            box(f"strip_{x}_{z}", (x, H - 0.006, z), (1.6, 0.012, 0.07), M["strip"], bevel=0)
            box(f"strip_trim_{x}_{z}", (x, H - 0.004, z), (1.66, 0.008, 0.11), M["plastic_white"], bevel=0.001)
            area_light(f"strip_light_{x}_{z}", (x, H - 0.03, z), 1.5, 38, size_y=0.12)

    build_windows()
    build_feature_wall()


def build_windows():
    # Floor-to-ceiling glazing either side of the walnut wall.
    for a, b in ((L, -FEATURE), (FEATURE, R)):
        w = b - a
        panes = round(w / 1.1)
        for i in range(panes + 1):
            x = a + w * i / panes
            box("mullion", (x, H / 2, B + 0.02), (0.05, H, 0.09), M["steel_black"], bevel=0.003)
        for y, hgt in ((0.04, 0.08), (H - 0.03, 0.06), (1.05, 0.035)):
            box("transom", ((a + b) / 2, y, B + 0.02), (w, hgt, 0.09), M["steel_black"], bevel=0.003)
        box("glass", ((a + b) / 2, H / 2, B), (w, H, 0.012), M["glass"], bevel=0)
    # A deep sill and a slim header so the glass sits in a real wall.
    box("header", (0, H + 0.1, B), (R - L, 0.2, 0.3), M["plaster"], bevel=0)


def build_feature_wall():
    box("feature_back", (0, H / 2, B + 0.05), (FEATURE * 2, H, 0.1), mat("feature_back", hexc("#2a1d14"), 0.8), bevel=0)
    x = -FEATURE + 0.04
    while x < FEATURE:
        box("slat", (x, H / 2, B + 0.115), (0.045, H, 0.03), M["walnut"], bevel=0.003)
        x += 0.08
    text("sign_name", "KUSHAL SRI RANGAM", (0, 2.42, B + 0.145), 0.2, M["steel_letters"], extrude=0.008, spacing=1.15)
    text("sign_sub", "AI  ·  DATA  ·  CLOUD ENGINEERING", (0, 2.17, B + 0.141), 0.062, M["steel_letters"], extrude=0.002, spacing=1.35)
    point_light("sign_wash", (0, 1.75, B + 0.6), 6, radius=0.15, spot=math.radians(70), aim3=(0, 2.35, B))


# --------------------------------------------------------------- workstation
DESK = {"x": 0.0, "z": -3.3, "w": 1.8, "d": 0.8, "h": 0.75}
SCREENS = {}  # id -> (center3, normal3, w, h) of each lit display


def register_screen(sid, obj_center3, rot_y, w, h):
    n = (math.sin(rot_y), 0.0, math.cos(rot_y))
    SCREENS[sid] = (obj_center3, n, w, h)


def monitor(name, pos3, rot_y, w, h, image):
    root = empty(name, pos3, rot_y)
    box(f"{name}_panel", (0, 0, 0), (w + 0.014, h + 0.014, 0.008), M["plastic_black"], bevel=0.0025, parent=root)
    box(f"{name}_back", (0, -0.03, -0.022), (w * 0.62, h * 0.55, 0.035), M["plastic_black"], bevel=0.008, parent=root)
    plane(f"{name}_screen", (0, 0.004, 0.0042), w, h - 0.004, screen_mat(f"{name}_img", image), "z+", parent=root)
    desk_top = DESK["h"] - pos3[1]
    box(f"{name}_neck", (0, (desk_top - h * 0.1) / 2, -0.065), (0.045, -desk_top - h * 0.1 + 0.02, 0.016), M["alu"], bevel=0.004, parent=root)
    box(f"{name}_foot", (0, desk_top + 0.006, -0.06), (0.24, 0.012, 0.18), M["alu"], bevel=0.005, parent=root)
    # Fill in the centre of the screen for hotspots and zoom.
    c = Vector(T(*pos3)) + Matrix.Rotation(rot_y, 3, "Z") @ Vector((0, -0.0042, 0.004))
    register_screen(name, (c.x, c.z, -c.y), rot_y, w, h - 0.004)


def office_chair(pos3, rot_y):
    root = empty("office_chair", pos3, rot_y)
    # Five-star base with casters
    for i in range(5):
        a = i * 2 * math.pi / 5
        arm = box("chair_arm", (math.sin(a) * 0.16, 0.085, math.cos(a) * 0.16), (0.045, 0.03, 0.32), M["alu_dark"], rot_y=a, bevel=0.01, parent=root)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.028, location=(0, 0, 0))
        cst = bpy.context.active_object
        cst.parent = root
        cst.location = T(math.sin(a) * 0.31, 0.03, math.cos(a) * 0.31)
        finish(cst, M["rubber"])
    cyl("chair_gas", (0, 0.27, 0), 0.025, 0.36, M["alu"], parent=root)
    cyl("chair_cover", (0, 0.2, 0), 0.034, 0.16, M["plastic_black"], parent=root)
    box("chair_mech", (0, 0.44, 0), (0.22, 0.04, 0.2), M["plastic_black"], bevel=0.01, parent=root)
    box("chair_seat", (0, 0.5, -0.02), (0.5, 0.075, 0.48), M["mesh_fabric"], bevel=0.03, parent=root, subsurf=2, segments=4)
    # Spine and mesh backrest, leaning back a little (towards +z).
    box("chair_spine", (0, 0.68, 0.26), (0.06, 0.34, 0.03), M["plastic_black"], bevel=0.008, parent=root)
    back = box("chair_back", (0, 0.98, 0.29), (0.47, 0.6, 0.03), M["mesh_fabric"], bevel=0.02, parent=root, subsurf=2, segments=4)
    back.rotation_euler.x = math.radians(-8)
    frame = box("chair_back_frame", (0, 0.98, 0.302), (0.5, 0.63, 0.018), M["plastic_black"], bevel=0.02, parent=root, segments=4)
    frame.rotation_euler.x = math.radians(-8)
    box("chair_headrest", (0, 1.36, 0.33), (0.3, 0.1, 0.05), M["mesh_fabric"], bevel=0.02, parent=root, subsurf=1)
    for s in (-1, 1):
        box("chair_arm_post", (s * 0.27, 0.6, 0.02), (0.03, 0.2, 0.05), M["plastic_black"], bevel=0.008, parent=root)
        box("chair_arm_pad", (s * 0.27, 0.71, -0.02), (0.075, 0.03, 0.26), M["rubber"], bevel=0.012, parent=root)


def laptop(pos3, rot_y, image):
    root = empty("laptop", pos3, rot_y)
    box("laptop_base", (0, 0.007, 0), (0.31, 0.014, 0.215), M["alu"], bevel=0.005, parent=root)
    box("laptop_keys", (0, 0.0145, -0.01), (0.26, 0.001, 0.1), M["plastic_black"], bevel=0, parent=root)
    box("laptop_pad", (0, 0.0145, 0.065), (0.11, 0.001, 0.07), M["alu_dark"], bevel=0.001, parent=root)
    hinge = empty("laptop_hinge", (0, 0.014, -0.105))
    hinge.parent = root
    hinge.location = (0, 0.105, 0.014)
    hinge.rotation_euler.x = math.radians(-18)  # opened to about 108 degrees
    box("laptop_lid", (0, 0.1075, -0.004), (0.31, 0.215, 0.006), M["alu"], bevel=0.003, parent=hinge)
    box("laptop_bezel", (0, 0.1075, 0.0002), (0.305, 0.21, 0.001), M["plastic_black"], bevel=0, parent=hinge)
    scr = plane("laptop_screen", (0, 0.112, 0.0009), 0.28, 0.175, screen_mat("laptop_img", image, 1.2), "z+", parent=hinge)
    bpy.context.view_layer.update()
    c = scr.matrix_world.translation
    n = (scr.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    SCREENS["mail"] = ((c.x, c.z, -c.y), (n.x, n.z, -n.y), 0.28, 0.175)


def mug(pos3, mat_):
    root = empty("mug", pos3)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.041, depth=0.095, vertices=64)
    body = bpy.context.active_object
    body.parent = root
    body.location = (0, 0, 0.0475)
    sol = body.modifiers.new("shell", "SOLIDIFY")
    sol.thickness = 0.004
    bm = bmesh.new()
    bm.from_mesh(body.data)
    top = [f for f in bm.faces if f.normal.z > 0.9]
    bmesh.ops.delete(bm, geom=top, context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    finish(body, mat_, bevel=0.0015)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.0065, major_segments=40, minor_segments=16)
    h = bpy.context.active_object
    h.parent = root
    h.location = (0.045, 0, 0.05)
    h.rotation_euler.x = math.pi / 2
    finish(h, mat_)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.036, depth=0.002, vertices=48)
    c = bpy.context.active_object
    c.parent = root
    c.location = (0, 0, 0.08)
    finish(c, M["coffee"])


def desk_lamp(pos3, rot_y):
    root = empty("desk_lamp", pos3, rot_y)
    cyl("lamp_base", (0, 0.008, 0), 0.075, 0.016, M["steel_black"], parent=root, bevel=0.004)
    cyl("lamp_pole", (0, 0.2, 0), 0.007, 0.38, M["steel_black"], parent=root)
    arm = cyl("lamp_arm", (0, 0, 0), 0.006, 0.34, M["steel_black"], parent=root)
    arm.location = (0, 0.12, 0.39 + 0.1)
    arm.rotation_euler = (math.radians(70), 0, 0)
    head = cyl("lamp_head", (0, 0, 0), 0.035, 0.13, M["steel_black"], parent=root)
    head.location = (0, 0.27, 0.53)
    head.rotation_euler = (math.radians(100), 0, 0)
    bulb = cyl("lamp_bulb", (0, 0, 0), 0.03, 0.004, M["lamp_glow"], parent=root)
    bulb.location = (0, 0.33, 0.52)
    bulb.rotation_euler = (math.radians(100), 0, 0)
    bpy.context.view_layer.update()
    w = bulb.matrix_world.translation
    point_light("desk_lamp_light", (w.x, w.z - 0.02, -w.y), 40, radius=0.03, spot=math.radians(80),
                aim3=(w.x, DESK["h"], -w.y - 0.05))


def books(base3, rot_y, specs, upright=False):
    """A stack (or row) of books: specs = [(width, thickness, depth, colour)]."""
    root = empty("books", base3, rot_y)
    off = 0.0
    for i, (w, t, d, col) in enumerate(specs):
        cover = mat(f"book_{col}", hexc(col), 0.6)
        if upright:
            box("book", (off + t / 2, w / 2, 0), (t, w, d), cover, bevel=0.002, parent=root)
            box("pages", (off + t / 2, w / 2, -0.004), (t - 0.004, w - 0.006, d - 0.006), M["paper"], bevel=0, parent=root)
            off += t + 0.002
        else:
            o = box("book", (random.uniform(-0.01, 0.01), off + t / 2, 0), (w, t, d), cover, bevel=0.002, parent=root)
            o.rotation_euler.z = random.uniform(-0.12, 0.12)
            box("pages", (0.004, off + t / 2, 0), (w - 0.004, t - 0.004, d - 0.006), M["paper"], bevel=0, parent=root)
            off += t


def build_workstation(images):
    d = DESK
    root = empty("desk", (d["x"], 0, d["z"]))
    box("desk_top", (0, d["h"] - 0.015, 0), (d["w"], 0.03, d["d"]), M["oak"], bevel=0.004, parent=root)
    for s in (-1, 1):
        box("desk_leg", (s * (d["w"] / 2 - 0.09), (d["h"] - 0.03) / 2, 0), (0.06, d["h"] - 0.03, 0.06), M["steel_black"], bevel=0.004, parent=root)
        box("desk_foot", (s * (d["w"] / 2 - 0.09), 0.015, 0), (0.07, 0.03, d["d"] - 0.06), M["steel_black"], bevel=0.004, parent=root)
        box("desk_rail", (s * (d["w"] / 2 - 0.09), d["h"] - 0.05, 0), (0.05, 0.03, d["d"] - 0.1), M["steel_black"], bevel=0.003, parent=root)
    box("desk_beam", (0, d["h"] - 0.06, -0.25), (d["w"] - 0.2, 0.04, 0.04), M["steel_black"], bevel=0.003, parent=root)
    box("desk_mat", (0.05, d["h"] + 0.002, 0.16), (0.9, 0.004, 0.38), M["felt"], bevel=0.002, parent=root)

    monitor("projects", (0.12, 1.13, -3.5), 0.0, 0.7, 0.4, images["projects"])
    monitor("terminal", (-0.62, 1.13, -3.42), 0.38, 0.6, 0.34, images["terminal"])
    laptop((0.67, d["h"], -3.28), -0.45, images["mail"])

    # Keyboard: aluminium tray with an array of keys
    kb = empty("keyboard", (0.02, d["h"] + 0.004, -3.08))
    box("kb_tray", (0, 0.004, 0), (0.3, 0.008, 0.11), M["alu"], bevel=0.003, parent=kb)
    key = box("kb_key", (-0.13, 0.011, -0.038), (0.0165, 0.005, 0.0165), M["plastic_black"], bevel=0.0012, parent=kb)
    a1 = key.modifiers.new("cols", "ARRAY")
    a1.count = 15
    a1.relative_offset_displace = (1.12, 0, 0)
    a2 = key.modifiers.new("rows", "ARRAY")
    a2.count = 5
    a2.relative_offset_displace = (0, -1.12, 0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03)
    mouse = bpy.context.active_object
    mouse.name = "mouse"
    mouse.scale = (0.95, 1.8, 0.55)
    mouse.location = T(0.33, d["h"] + 0.012, -3.06)
    finish(mouse, M["plastic_white"])

    mug((-0.46, d["h"], -3.02), M["ceramic_dark"])
    desk_lamp((-0.78, d["h"], -3.55), 0.5)
    books((-0.74, d["h"], -3.12), 0.25, [(0.24, 0.03, 0.17, "#2f4a6b"), (0.22, 0.022, 0.16, "#b5553c"), (0.2, 0.026, 0.15, "#e8e1d4")])
    box("notebook", (0.47, d["h"] + 0.005, -2.98), (0.15, 0.01, 0.21), mat("notebook", hexc("#1f2a36"), 0.7), rot_y=-0.25, bevel=0.003)
    cyl("pen", (0.52, d["h"] + 0.014, -2.97), 0.0045, 0.14, M["steel_black"], axis="x", rot=(0, math.pi / 2, 0.6))
    box("phone", (-0.25, d["h"] + 0.004, -2.97), (0.075, 0.008, 0.155), mat("phone", hexc("#0d0d0f"), 0.1, 0.3), rot_y=0.3, bevel=0.006)
    import_model("potted_plant_04", (-0.12, d["h"], -3.62), 0.0, 1.1)

    office_chair((0.15, 0, -2.42), 0.18)


# ------------------------------------------------------------------- gallery
def build_gallery():
    """Six framed night-city photographs on the left wall."""
    hdri = os.path.join(ASSETS, "hdri", "shanghai_bund_2k.hdr")
    crops = [(0.05, 0.47), (0.18, 0.47), (0.31, 0.48), (0.55, 0.47), (0.7, 0.46), (0.86, 0.47)]
    for i, (u, v) in enumerate(crops):
        zc = -1.0 + ((i % 3) - 1) * 0.98
        yc = 1.6 + (0.36 if i < 3 else -0.36)
        box("frame", (L + 0.018, yc, zc), (0.03, 0.62, 0.84), M["steel_black"], bevel=0.003)
        plane("mat", (L + 0.034, yc, zc), 0.8, 0.58, M["paper"], "x+")
        photo = image_mat(f"photo_{i}", hdri, rough=0.55, mapping=((u, v - 0.06), (0.1, 0.12)), gain=0.55)
        plane("photo", (L + 0.035, yc, zc), 0.6, 0.4, photo, "x+")
    for dz in (-0.98, 0, 0.98):
        cyl("picture_light", (L + 0.09, 2.38, -1.0 + dz), 0.016, 0.32, M["steel_black"], axis="z")
        point_light("picture_lamp", (L + 0.12, 2.36, -1.0 + dz), 9, radius=0.04, spot=math.radians(70),
                    aim3=(L, 1.6, -1.0 + dz))


# ----------------------------------------------------------- meeting + awards
def build_meeting(images):
    x0, z0 = R - 1.55, -2.2
    root = empty("meeting", (x0, 0, z0))
    box("table_top", (0, 0.735, 0), (1.0, 0.03, 2.0), M["white_oak"], bevel=0.006, parent=root)
    for dz in (-0.7, 0.7):
        box("table_leg", (0, 0.36, dz), (0.7, 0.72, 0.04), M["steel_black"], bevel=0.004, parent=root)
    for dz in (-0.5, 0.5):
        import_model("modern_arm_chair_01", (x0 - 0.72, 0, z0 + dz), math.pi / 2)
        import_model("modern_arm_chair_01", (x0 + 0.72, 0, z0 + dz), -math.pi / 2)
        import_model("modern_ceiling_lamp_01", (x0, H - 1.17, z0 + dz))
        point_light("pendant", (x0, H - 0.98, z0 + dz), 45, radius=0.05)
    # 65" TV on the right wall
    tv = empty("tv", (R - 0.04, 1.45, z0), -math.pi / 2)
    box("tv_body", (0, 0, -0.012), (1.46, 0.83, 0.025), M["plastic_black"], bevel=0.003, parent=tv)
    plane("tv_screen", (0, 0, 0.0015), 1.44, 0.81, screen_mat("tv_img", images["presentation"], 2.4), "z+", parent=tv)
    SCREENS["presentation"] = ((R - 0.0385, 1.45, z0), (-1.0, 0.0, 0.0), 1.44, 0.81)
    import_model("wall_clock", (R - 0.01, 2.45, -0.6), -math.pi / 2)


def crystal_award(pos3, shape):
    root = empty("award", pos3)
    box("award_base", (0, 0.018, 0), (0.1, 0.036, 0.065), M["steel_black"], bevel=0.003, parent=root)
    if shape == "prism":
        box("award_glass", (0, 0.036 + 0.11, 0), (0.085, 0.22, 0.035), M["crystal"], bevel=0.012, segments=1, parent=root)
    elif shape == "tower":
        o = box("award_glass", (0, 0.036 + 0.135, 0), (0.06, 0.27, 0.06), M["crystal"], bevel=0.01, segments=1, parent=root)
        tp = o.modifiers.new("taper", "SIMPLE_DEFORM")
        tp.deform_method = "TAPER"
        tp.factor = -0.6
        tp.deform_axis = "Z"
    else:
        o = cyl("award_glass", (0, 0.036 + 0.075, 0), 0.07, 0.03, M["crystal"], axis="z", verts=64, parent=root, bevel=0.006)


def certificate(center3, w, h, image=None):
    box("cert_frame", center3, (0.02, h + 0.04, w + 0.04), M["walnut"], bevel=0.003)
    x, y, z = center3
    plane("cert_paper", (x - 0.011, y, z), w, h, M["paper"] if image is None else image_mat("cert_img", image, rough=0.8), "x-")


def build_awards():
    xw, z0 = R, 1.0
    root = empty("shelf", (xw - 0.17, 0, z0), -math.pi / 2)
    for sx in (-0.68, 0.68):
        box("shelf_side", (sx, 0.95, 0), (0.025, 1.9, 0.3), M["steel_black"], bevel=0.003, parent=root)
    for sy in (0.12, 0.55, 0.98, 1.4, 1.86):
        box("shelf_board", (0, sy - 0.015, 0), (1.36, 0.03, 0.3), M["walnut"], bevel=0.003, parent=root)
    for sy in (0.98, 1.4):
        box("shelf_led", (0, sy + 0.4, 0.1), (1.3, 0.003, 0.008), M["led_warm"], bevel=0, parent=root)
    # Crystal awards on the middle shelf, books and a plant above.
    for i, shape in enumerate(("prism", "tower", "disc")):
        crystal_award((xw - 0.17, 0.98, z0 - 0.42 + i * 0.42), shape)
    books((xw - 0.25, 1.4, z0 + 0.12), -math.pi / 2,
          [(0.23, 0.035, 0.16, "#22313f"), (0.21, 0.03, 0.15, "#7a3b2e"), (0.24, 0.04, 0.17, "#d9d2c3"), (0.2, 0.028, 0.15, "#3d5a4a")],
          upright=True)
    import_model("potted_plant_04", (xw - 0.17, 1.4, z0 - 0.4))
    import_model("ceramic_vase_01", (xw - 0.17, 0.12, z0 + 0.4), scale=0.9)
    books((xw - 0.25, 0.12, z0 - 0.5), -math.pi / 2,
          [(0.3, 0.05, 0.22, "#1b1b1d"), (0.28, 0.045, 0.21, "#e6dfd1"), (0.3, 0.05, 0.22, "#5b6b7a")], upright=True)
    books((xw - 0.25, 0.55, z0 - 0.35), -math.pi / 2,
          [(0.24, 0.03, 0.17, "#a2543b"), (0.23, 0.035, 0.16, "#202a35"), (0.22, 0.028, 0.16, "#d8cfbf"),
           (0.25, 0.04, 0.17, "#3e4b3f"), (0.21, 0.025, 0.15, "#c7a46a")], upright=True)
    for dz, col in ((0.15, "#d9d4ca"), (0.42, "#2c2c2e")):
        box("storage_box", (xw - 0.17, 0.55 + 0.09, z0 + dz), (0.26, 0.18, 0.24), mat(f"box_{col}", hexc(col), 0.8), bevel=0.004)
    import_model("potted_plant_04", (xw - 0.17, 1.86, z0 + 0.3), scale=1.3)
    books((xw - 0.25, 1.86, z0 - 0.45), -math.pi / 2,
          [(0.2, 0.06, 0.15, "#8b8478"), (0.2, 0.05, 0.15, "#3a3a3c")], upright=True)
    # Framed certificates on the wall above the shelf
    for dz, img in ((-0.33, "cert_1"), (0.33, "cert_2")):
        certificate((xw - 0.012, 2.3, z0 + dz), 0.36, 0.255, os.path.join(SCREENS_DIR, f"{img}.png"))
    point_light("awards_wash", (xw - 0.9, 2.3, z0), 18, radius=0.2, spot=math.radians(60), aim3=(xw, 1.3, z0))


# ---------------------------------------------------------------------- lounge
def sofa(pos3, rot_y):
    root = empty("sofa", pos3, rot_y)
    box("sofa_base", (0, 0.2, 0), (2.1, 0.22, 0.86), M["sofa"], bevel=0.04, parent=root, subsurf=2, segments=4)
    for x in (-0.67, 0, 0.67):
        box("seat", (x, 0.38, 0.08), (0.66, 0.14, 0.66), M["sofa"], bevel=0.05, parent=root, subsurf=2, segments=4)
        o = box("back", (x, 0.6, -0.31), (0.66, 0.44, 0.2), M["sofa"], bevel=0.06, parent=root, subsurf=2, segments=4)
        o.rotation_euler.x = math.radians(8)
    for x in (-1.0, 1.0):
        box("arm", (x, 0.36, 0), (0.14, 0.5, 0.86), M["sofa"], bevel=0.05, parent=root, subsurf=2, segments=4)
    for x, z in ((-0.95, -0.36), (0.95, -0.36), (-0.95, 0.36), (0.95, 0.36)):
        cyl("sofa_leg", (x, 0.04, z), 0.016, 0.08, M["steel_black"], parent=root)


def arc_lamp(base3, reach3):
    cyl("arc_base", (base3[0], 0.02, base3[2]), 0.16, 0.04, mat("marble", hexc("#e8e6e1"), 0.2), bevel=0.005)
    cu = bpy.data.curves.new("arc", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.012
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(1)
    p0, p1 = sp.bezier_points
    p0.co = T(base3[0], 0.04, base3[2])
    p0.handle_left = p0.co
    p0.handle_right = T(base3[0], 2.4, base3[2])
    p1.co = T(reach3[0], 1.95, reach3[2])
    p1.handle_left = T(reach3[0] - (reach3[0] - base3[0]) * 0.1, 2.35, reach3[2])
    p1.handle_right = p1.co
    o = bpy.data.objects.new("arc", cu)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(M["alu"])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.18, segments=48, ring_count=24)
    shade = bpy.context.active_object
    shade.location = T(reach3[0], 1.86, reach3[2])
    bm = bmesh.new()
    bm.from_mesh(shade.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context="VERTS")
    bm.to_mesh(shade.data)
    bm.free()
    sol = shade.modifiers.new("shell", "SOLIDIFY")
    sol.thickness = 0.004
    finish(shade, M["steel_black"])
    point_light("arc_light", (reach3[0], 1.8, reach3[2]), 140, radius=0.1, spot=math.radians(95), aim3=(reach3[0], 0, reach3[2]))


def build_lounge():
    sofa((L + 0.5, 0, 2.7), math.pi / 2)
    import_model("modern_coffee_table_01", (L + 1.75, 0, 2.7))
    import_model("mid_century_lounge_chair", (L + 3.0, 0, 3.4), -2.2)
    import_model("side_table_01", (L + 0.45, 0, 4.05))
    import_model("ceramic_vase_01", (L + 1.75, 0.39, 2.45), scale=0.6)
    books((L + 1.6, 0.39, 2.9), 0.4, [(0.3, 0.03, 0.24, "#1d1d1f"), (0.27, 0.025, 0.21, "#c9b89a")])
    box("rug", (L + 1.9, 0.006, 2.9), (2.6, 0.012, 2.0), M["rug"], bevel=0.004)
    arc_lamp((L + 0.4, 0, 1.25), (L + 1.6, 0, 2.6))
    text("wall_words", "LET'S BUILD SOMETHING TOGETHER", (L + 0.006, 2.25, 2.7), 0.15, M["letters_dark"], facing="x+", extrude=0.001, spacing=1.2)


def build_credenza():
    x0, z0 = -3.7, B + 0.32
    root = empty("credenza", (x0, 0, z0))
    box("cred_body", (0, 0.33, 0), (2.4, 0.5, 0.45), M["walnut"], bevel=0.006, parent=root)
    for x in (-0.6, 0.0, 0.6):
        box("cred_seam", (x, 0.33, 0.226), (0.004, 0.46, 0.002), M["steel_black"], bevel=0, parent=root)
    for x in (-1.1, 1.1):
        for z in (-0.18, 0.18):
            box("cred_leg", (x, 0.04, z), (0.03, 0.08, 0.03), M["steel_black"], bevel=0.003, parent=root)
    books((x0 - 0.8, 0.58, z0), 0.2, [(0.26, 0.035, 0.2, "#2f3b47"), (0.24, 0.03, 0.18, "#d6cdbd"), (0.22, 0.025, 0.17, "#8a3f2f")])
    # Table lamp: ceramic base, linen shade, warm light
    cyl("tlamp_base", (x0 + 0.75, 0.58 + 0.13, z0), 0.07, 0.26, M["ceramic"], bevel=0.01)
    shade = cyl("tlamp_shade", (x0 + 0.75, 0.58 + 0.38, z0), 0.16, 0.22, fabric("linen", hexc("#efe6d6"), 0.2))
    shade.modifiers.new("shell", "SOLIDIFY").thickness = 0.003
    point_light("tlamp_light", (x0 + 0.75, 0.58 + 0.36, z0), 30, radius=0.08)
    import_model("ceramic_vase_01", (x0 + 0.15, 0.58, z0 - 0.05), scale=0.8)
    box("desk_rug", (0.1, 0.006, -2.7), (2.6, 0.012, 1.9), fabric("desk_rug", hexc("#3a3836"), 0.2), bevel=0.004)


def build_plants():
    import_model("potted_plant_02", (-FEATURE - 0.45, 0, B + 0.42), 0.0, 1.25)
    import_model("potted_plant_02", (R - 0.5, 0, 2.6), 1.3, 1.2)
    import_model("potted_plant_02", (L + 0.5, 0, B + 0.45), 2.4, 1.1)


# ---------------------------------------------------------------- the shots
# Same shots as the site's camera rig (pos, target, frame: which side the
# subject sits on, so the text panel has room on the other side).
SHOTS = {
    "home": ((3.4, 1.75, 2.6), (-0.4, 1.05, -3.0), 0.5),
    "about": ((0.2, 1.32, -2.2), (-0.62, 1.1, -3.42), -0.9),
    "timeline": ((-2.6, 1.6, -1.0), (-6.0, 1.6, -1.0), -0.85),
    "projects": ((0.5, 1.3, -2.55), (0.12, 1.1, -3.5), 0.9),
    "skills": ((2.3, 1.55, -2.2), (6.0, 1.4, -2.2), 0.9),
    "achievements": ((3.0, 1.5, 1.0), (6.0, 1.3, 1.0), 0.9),
    "contact": ((1.4, 1.75, 5.2), (-4.0, 0.8, 2.4), -0.85),
}
# Phone framings that differ from simply backing the desktop camera away
# (which would put it behind the office chair).
MOBILE_SHOTS = {
    "about": ((-0.22, 1.62, -2.08), (-0.62, 1.1, -3.42), 0.0),
}
# Close-ups for checking the scene while editing it (not used by the site).
DEBUG_SHOTS = {
    "dbg_window": ((-3.5, 1.6, -2.6), (-3.5, 1.5, -10.0), 0.0),
    "dbg_gallery": ((-4.4, 1.6, -1.0), (-6.0, 1.6, -1.0), 0.0),
    "dbg_desk": ((0.9, 1.35, -2.2), (0.0, 0.95, -3.3), 0.0),
    "dbg_awards": ((4.4, 1.6, 1.0), (6.0, 1.5, 1.0), 0.0),
}
SHOTS.update(DEBUG_SHOTS)


def setup_render(width, height, samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                log("GPU:", kind)
                break
        except TypeError:
            continue
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10
    sc.cycles.diffuse_bounces = 5
    sc.cycles.glossy_bounces = 5
    sc.cycles.transmission_bounces = 10
    sc.cycles.sample_clamp_indirect = 8
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            pass
    sc.view_settings.exposure = 0.45


def place_camera(shot, width, height):
    pos, target, frame = SHOTS[shot]
    aspect = width / height
    if aspect < 1 and shot in MOBILE_SHOTS:
        pos, target, frame = MOBILE_SHOTS[shot]
    pos_v, tgt_v = Vector(pos), Vector(target)
    if aspect < 1 and shot not in MOBILE_SHOTS:  # phones: back away from the subject
        pos_v = tgt_v + (pos_v - tgt_v) * (1 + (1 - aspect) * 0.9)
        # ...but never through a wall or the ceiling.
        pos_v.x = min(max(pos_v.x, L + 0.3), R - 0.3)
        pos_v.y = min(pos_v.y, H - 0.25)
        pos_v.z = min(max(pos_v.z, B + 0.4), F - 0.3)
    cam_data = bpy.data.cameras.get("cam") or bpy.data.cameras.new("cam")
    cam = bpy.data.objects.get("cam") or bpy.data.objects.new("cam", cam_data)
    if cam.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(cam)
    cam_data.sensor_fit = "VERTICAL"
    cam_data.angle = math.radians(45)
    cam_data.clip_start = 0.02
    cam_data.clip_end = 5000
    cam_data.shift_x = -frame * 0.22 if aspect > 1.15 else 0.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = (tgt_v - pos_v).length
    cam_data.dof.aperture_fstop = 5.6
    cam.location = T(*pos_v)
    cam.rotation_euler = (T(*tgt_v) - T(*pos_v)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    bpy.context.view_layer.update()
    return cam


def screen_layout(cam):
    """Where each screen appears in the image: centre and bounding box in
    0..1 page coordinates (origin top-left), if it is in view and facing us."""
    sc = bpy.context.scene
    out = {}
    for sid, (c3, n3, w, h) in SCREENS.items():
        c, n = T(*c3), T(*n3)
        to_cam = cam.matrix_world.translation - c
        if to_cam.normalized().dot(n) < 0.25 or to_cam.length > 8:
            continue
        side = n.cross(Vector((0, 0, 1))).normalized()
        corners = [c + side * sx * w / 2 + Vector((0, 0, sy * h / 2)) for sx in (-1, 1) for sy in (-1, 1)]
        pts = [world_to_camera_view(sc, cam, p) for p in corners + [c]]
        if any(p.z <= 0 for p in pts):
            continue
        cx, cy = pts[-1].x, 1 - pts[-1].y
        if not (0.03 < cx < 0.97 and 0.05 < cy < 0.95):
            continue
        xs = [p.x for p in pts[:4]]
        ys = [1 - p.y for p in pts[:4]]
        out[sid] = {"x": round(cx, 4), "y": round(cy, 4),
                    "box": [round(min(xs), 4), round(min(ys), 4), round(max(xs), 4), round(max(ys), 4)]}
    return out


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make_materials()
    images = {k: os.path.join(SCREENS_DIR, f"{k}.png") for k in ("projects", "terminal", "mail", "presentation")}
    build_room()
    city.build_city(types.SimpleNamespace(hexc=hexc, _bsdf=_bsdf, emit=emit))
    build_workstation(images)
    build_gallery()
    build_meeting(images)
    build_awards()
    build_lounge()
    build_credenza()
    build_plants()
    log("scene built:", len(bpy.data.objects), "objects")


def main():
    shots = (arg("--shots") or ",".join(k for k in SHOTS if not k.startswith("dbg_"))).split(",")
    w, h = (int(v) for v in (arg("--size") or "1920x1080").split("x"))
    samples = int(arg("--samples") or 256)
    out = os.path.abspath(arg("--out") or os.path.join(HERE, "out"))
    os.makedirs(out, exist_ok=True)
    build()
    setup_render(w, h, samples)
    if arg("--save-blend"):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "office.blend"))
    layout_file = os.path.join(out, f"layout_{w}x{h}.json")
    layouts = json.load(open(layout_file)) if os.path.exists(layout_file) else {}
    for shot in shots:
        cam = place_camera(shot, w, h)
        layouts[shot] = screen_layout(cam)
        if arg("--layout-only"):
            continue
        bpy.context.scene.render.filepath = os.path.join(out, f"{shot}_{w}x{h}.png")
        bpy.ops.render.render(write_still=True)
        log("rendered", shot)
    json.dump(layouts, open(layout_file, "w"), indent=1)
    log("layout ->", layout_file)


main()
