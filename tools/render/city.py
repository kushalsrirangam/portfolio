"""The view out of the office windows: a city at blue hour, seen from about
the 20th floor. Imported by build_scene.py (shares its helpers via `h`)."""
import math
import random

import bmesh
import bpy

GROUND_Z = -65.0  # the office floor is ~65 m above the street
BLOCK = 95.0  # city block pitch (building block + street), metres
STREET = 18.0


def _sky(h):
    world = bpy.data.worlds.new("dusk")
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.47, (*h.hexc("#1d1a26"), 1)
    els[1].position, els[1].color = 1.0, (*h.hexc("#081129"), 1)
    for pos, c in ((0.5, "#b8735a"), (0.515, "#8a6c7e"), (0.55, "#4b5687"), (0.65, "#1a2753")):
        e = els.new(pos)
        e.color = (*h.hexc(c), 1)
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    mr.inputs["From Max"].default_value = 1
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.0
    bpy.context.scene.world = world


def _layout():
    """Buildings on a block grid: mostly mid-rise, a taller downtown cluster
    in the distance, nothing right outside the window."""
    rnd = random.Random(11)
    out = []
    for gx in range(-16, 17):
        for gy in range(1, 26):
            cx, cy = gx * BLOCK, gy * BLOCK
            low_rise = cy < 350  # right below us: rooftops well under our floor
            downtown = math.hypot(cx - 380, cy - 1250) < 420
            inner = BLOCK - STREET
            # Split the block into 1-4 lots
            lots = rnd.choice([1, 2, 2, 3, 4])
            for _ in range(lots):
                w = rnd.uniform(inner * 0.35, inner * (0.95 if lots == 1 else 0.55))
                d = rnd.uniform(inner * 0.35, inner * (0.95 if lots == 1 else 0.55))
                x = cx + rnd.uniform(-(inner - w) / 2, (inner - w) / 2)
                y = cy + rnd.uniform(-(inner - d) / 2, (inner - d) / 2)
                if low_rise:
                    ht = rnd.uniform(8, 38)
                elif downtown:
                    ht = rnd.uniform(110, 290)
                else:
                    ht = min(rnd.lognormvariate(3.55, 0.45), 120)
                out.append((x, y, w, d, ht, rnd.random()))
    return out


def _towers_material(h):
    m, p, nt = h._bsdf("towers")
    N = nt.nodes
    link = nt.links.new
    geo = N.new("ShaderNodeNewGeometry")
    pos = N.new("ShaderNodeSeparateXYZ")
    link(geo.outputs["Position"], pos.inputs["Vector"])
    nrm = N.new("ShaderNodeSeparateXYZ")
    link(geo.outputs["Normal"], nrm.inputs["Vector"])
    bid = N.new("ShaderNodeAttribute")
    bid.attribute_name = "bid"

    def math_node(op, a=None, b=None, value=None):
        n = N.new("ShaderNodeMath")
        n.operation = op
        if a is not None:
            link(a, n.inputs[0])
        if b is not None:
            link(b, n.inputs[1])
        if value is not None:
            n.inputs[1].default_value = value
        return n.outputs[0]

    def per_building(seed, lo, hi):
        """A value in lo..hi that is fixed for each building."""
        f = math_node("FRACT", math_node("MULTIPLY", bid.outputs["Fac"], value=seed))
        r = N.new("ShaderNodeMapRange")
        r.inputs["To Min"].default_value = lo
        r.inputs["To Max"].default_value = hi
        link(f, r.inputs["Value"])
        return r.outputs["Result"]

    ribbon = math_node("GREATER_THAN", per_building(3.7, 0, 1), value=0.82)
    win_w = per_building(1.0, 1.6, 4.2)
    wide = N.new("ShaderNodeMix")
    wide.data_type = "FLOAT"
    link(ribbon, wide.inputs["Factor"])
    link(win_w, wide.inputs["A"])
    wide.inputs["B"].default_value = 40.0  # ribbon windows run the floor
    row_h = per_building(7.3, 3.1, 4.3)
    bias = per_building(13.1, -0.88, -0.35)
    mortar = per_building(17.9, 0.5, 1.2)

    def bricks(u_socket):
        comb = N.new("ShaderNodeCombineXYZ")
        link(u_socket, comb.inputs["X"])
        link(pos.outputs["Z"], comb.inputs["Y"])
        br = N.new("ShaderNodeTexBrick")
        br.offset = 0.0
        br.inputs["Scale"].default_value = 1.0
        br.inputs["Color1"].default_value = (0, 0, 0, 1)
        br.inputs["Color2"].default_value = (1, 1, 1, 1)
        link(wide.outputs["Result"], br.inputs["Brick Width"])
        link(row_h, br.inputs["Row Height"])
        link(bias, br.inputs["Bias"])
        link(mortar, br.inputs["Mortar Size"])
        link(comb.outputs["Vector"], br.inputs["Vector"])
        return br

    bx, by = bricks(pos.outputs["Y"]), bricks(pos.outputs["X"])
    facing_x = math_node("ABSOLUTE", nrm.outputs["X"])
    lit = N.new("ShaderNodeMix")
    lit.data_type = "FLOAT"
    link(facing_x, lit.inputs["Factor"])
    sepA, sepB = N.new("ShaderNodeSeparateColor"), N.new("ShaderNodeSeparateColor")
    link(by.outputs["Color"], sepA.inputs["Color"])
    link(bx.outputs["Color"], sepB.inputs["Color"])
    link(sepA.outputs["Red"], lit.inputs["A"])
    link(sepB.outputs["Red"], lit.inputs["B"])
    mort = N.new("ShaderNodeMix")
    mort.data_type = "FLOAT"
    link(facing_x, mort.inputs["Factor"])
    link(by.outputs["Fac"], mort.inputs["A"])
    link(bx.outputs["Fac"], mort.inputs["B"])
    glass_pane = N.new("ShaderNodeMath")  # 1 inside a window, 0 on the frame
    glass_pane.operation = "SUBTRACT"
    glass_pane.inputs[0].default_value = 1.0
    link(mort.outputs["Result"], glass_pane.inputs[1])
    window = math_node("MULTIPLY", lit.outputs["Result"], glass_pane.outputs[0])
    walls = math_node("LESS_THAN", math_node("ABSOLUTE", nrm.outputs["Z"]), value=0.5)
    window = math_node("MULTIPLY", window, walls)
    has_windows = math_node("GREATER_THAN", bid.outputs["Fac"], value=-0.5)  # not plant rooms
    window = math_node("MULTIPLY", window, has_windows)

    # Each window a little brighter or dimmer than its neighbours
    snap = N.new("ShaderNodeVectorMath")
    snap.operation = "SNAP"
    snap.inputs[1].default_value = (3.0, 3.0, 3.7)
    link(geo.outputs["Position"], snap.inputs[0])
    wn = N.new("ShaderNodeTexWhiteNoise")
    link(snap.outputs["Vector"], wn.inputs["Vector"])
    vary = N.new("ShaderNodeMapRange")
    vary.inputs["To Min"].default_value = 0.3
    link(wn.outputs["Value"], vary.inputs["Value"])
    window = math_node("MULTIPLY", window, vary.outputs["Result"])

    # Distance haze: far buildings fade into the horizon glow
    cam = N.new("ShaderNodeCameraData")
    haze = N.new("ShaderNodeMapRange")
    haze.inputs["From Min"].default_value = 400
    haze.inputs["From Max"].default_value = 2600
    link(cam.outputs["View Distance"], haze.inputs["Value"])
    near = math_node("SUBTRACT", None, haze.outputs["Result"])
    near.node.inputs[0].default_value = 1.0
    window = math_node("MULTIPLY", window, near)
    strength = math_node("MULTIPLY", window, value=3.2)

    tint = N.new("ShaderNodeValToRGB")
    els = tint.color_ramp.elements
    els[0].position, els[0].color = 0.0, (1.0, 0.6, 0.3, 1)
    els[1].position, els[1].color = 1.0, (0.82, 0.9, 1.0, 1)
    mid = els.new(0.55)
    mid.color = (1.0, 0.86, 0.68, 1)
    link(per_building(5.9, 0, 1), tint.inputs["Fac"])

    # Window light plus a faint haze glow on distant facades
    haze_glow = N.new("ShaderNodeMix")
    haze_glow.data_type = "RGBA"
    haze_glow.blend_type = "MIX"
    link(haze.outputs["Result"], haze_glow.inputs["Factor"])
    link(tint.outputs["Color"], haze_glow.inputs["A"])
    haze_glow.inputs["B"].default_value = (*h.hexc("#5a5a7a"), 1)
    link(haze_glow.outputs["Result"], p.inputs["Emission Color"])
    glow = math_node("ADD", strength, math_node("MULTIPLY", haze.outputs["Result"], value=0.25))
    link(glow, p.inputs["Emission Strength"])

    # Facades: some glass that reflects the sky, some concrete
    glass = math_node("GREATER_THAN", per_building(9.1, 0, 1), value=0.45)
    col = N.new("ShaderNodeMix")
    col.data_type = "RGBA"
    link(glass, col.inputs["Factor"])
    col.inputs["A"].default_value = (*h.hexc("#26272c"), 1)
    col.inputs["B"].default_value = (*h.hexc("#0c1018"), 1)
    link(col.outputs["Result"], p.inputs["Base Color"])
    rough = N.new("ShaderNodeMix")
    rough.data_type = "FLOAT"
    link(glass, rough.inputs["Factor"])
    rough.inputs["A"].default_value = 0.75
    rough.inputs["B"].default_value = 0.08
    link(rough.outputs["Result"], p.inputs["Roughness"])
    link(glass, p.inputs["Metallic"])
    return m


def _streets_material(h):
    m, p, nt = h._bsdf("streets")
    p.inputs["Base Color"].default_value = (0.01, 0.01, 0.012, 1)
    geo = nt.nodes.new("ShaderNodeNewGeometry")  # world position, in metres
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = BLOCK
    br.inputs["Row Height"].default_value = BLOCK
    br.inputs["Mortar Size"].default_value = 2.5  # texture units, not metres
    loc = nt.nodes.new("ShaderNodeMapping")
    loc.inputs["Location"].default_value = (BLOCK / 2, BLOCK / 2, 0)
    nt.links.new(geo.outputs["Position"], loc.inputs["Vector"])
    nt.links.new(loc.outputs["Vector"], br.inputs["Vector"])
    p.inputs["Emission Color"].default_value = (1.0, 0.55, 0.22, 1)
    s = nt.nodes.new("ShaderNodeMath")
    s.operation = "MULTIPLY"
    s.inputs[1].default_value = 0.35
    nt.links.new(br.outputs["Fac"], s.inputs[0])
    # Uneven: some streets brighter (traffic, shopfronts), some dim
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.01
    nt.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    s2 = nt.nodes.new("ShaderNodeMath")
    s2.operation = "MULTIPLY"
    nt.links.new(s.outputs[0], s2.inputs[0])
    nt.links.new(noise.outputs["Fac"], s2.inputs[1])
    nt.links.new(s2.outputs[0], p.inputs["Emission Strength"])
    return m


def build_city(h):
    _sky(h)
    bm = bmesh.new()
    layer = bm.faces.layers.float.new("bid")
    beacons = []
    for x, y, w, d, ht, seed in _layout():
        res = bmesh.ops.create_cube(bm, size=1)
        for v in res["verts"]:
            v.co.x = x + v.co.x * w
            v.co.y = y + v.co.y * d
            v.co.z = GROUND_Z + (v.co.z + 0.5) * ht
        faces = {f for v in res["verts"] for f in v.link_faces}
        for f in faces:
            f[layer] = seed
        # Rooftop plant room on most buildings
        if seed > 0.25:
            rw, rd, rh = w * 0.35, d * 0.3, 4 + seed * 4
            r = bmesh.ops.create_cube(bm, size=1)
            for v in r["verts"]:
                v.co.x = x + (seed - 0.5) * w * 0.3 + v.co.x * rw
                v.co.y = y + v.co.y * rd
                v.co.z = GROUND_Z + ht + (v.co.z + 0.5) * rh
            for f in {f for v in r["verts"] for f in v.link_faces}:
                f[layer] = -1.0  # plant rooms have no windows
        if ht > 140:
            beacons.append((x, y, GROUND_Z + ht + 2))
    me = bpy.data.meshes.new("city")
    bm.to_mesh(me)
    bm.free()
    city = bpy.data.objects.new("city", me)
    bpy.context.scene.collection.objects.link(city)
    me.materials.append(_towers_material(h))

    # Red aircraft-warning lights on the tall towers
    red = h.emit("beacon", (1.0, 0.08, 0.05), 40)
    for x, y, z in beacons:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.9, location=(x, y, z), segments=12, ring_count=8)
        bpy.context.active_object.data.materials.append(red)

    # Streets far below, glowing between the blocks
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1300, GROUND_Z))
    ground = bpy.context.active_object
    ground.scale = (3600, 3000, 1)
    ground.data.materials.append(_streets_material(h))
