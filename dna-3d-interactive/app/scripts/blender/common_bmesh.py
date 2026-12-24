"""Shared Blender 5.2.3 LTS headless bmesh utilities for GEN-OS 3D Bio-Core.

Key design guarantees:
- Exact Three.js Y-up <-> Blender Z-up round-trip coordinate conversion.
- Smooth filleted (hyperbolic waist) covalent bonds instead of raw cylinders.
- Planar-UV chamfered medallion badges matching Three.js A/T/G/C micro-labels.
- Cycles-free deterministic ambient occlusion baking via BVHTree ray-casting
  into vertex color attribute `Col` (exported as glTF COLOR_0).
- Zero hardcoded base colors baked in (materials remain 100% dynamic in Three.js).
"""

import hashlib
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree


def three_to_blender(v):
    """Inverse of glTF export_yup=True: (tx, ty, tz) -> (tx, -tz, ty)."""
    return Vector((float(v[0]), -float(v[2]), float(v[1])))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(bm):
    for f in bm.faces:
        f.smooth = True


def ensure_uv_layer(bm, name="UVMap"):
    layer = bm.loops.layers.uv.get(name)
    if layer is None:
        layer = bm.loops.layers.uv.new(name)
    return layer


def assign_spherical_uv(bm, center_b, uv_layer):
    for f in bm.faces:
        for loop in f.loops:
            d = loop.vert.co - center_b
            if d.length < 1e-6:
                loop[uv_layer].uv = (0.5, 0.5)
            else:
                dn = d.normalized()
                u = 0.5 + math.atan2(dn.y, dn.x) / (2.0 * math.pi)
                v = 0.5 + math.asin(max(-1.0, min(1.0, dn.z))) / math.pi
                loop[uv_layer].uv = (u, v)


def add_uv_sphere(bm, center_three, radius, segments=16, ring_count=10):
    """Adds a clean smooth-shaded sphere with spherical UVs."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    res = bmesh.ops.create_uvsphere(
        bm,
        u_segments=segments,
        v_segments=ring_count,
        radius=radius,
        matrix=Matrix.Translation(c_b),
    )
    verts = res["verts"]
    vert_set = set(verts)
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.smooth = True
            for loop in f.loops:
                d = loop.vert.co - c_b
                if d.length < 1e-6:
                    loop[uv_layer].uv = (0.5, 0.5)
                else:
                    dn = d.normalized()
                    loop[uv_layer].uv = (
                        0.5 + math.atan2(dn.y, dn.x) / (2.0 * math.pi),
                        0.5 + math.asin(max(-1.0, min(1.0, dn.z))) / math.pi,
                    )
    return verts


def add_filleted_bond(
    bm,
    p_a_three,
    p_b_three,
    radius=0.068,
    flare=1.42,
    rings=7,
    segs=12,
    collar_bulge=0.0,
    cap_ends=False,
):
    """Adds a sculpted covalent bond tube with flared junctions that blend organically
    into neighboring atomic spheres (eliminating harsh cylinder-sphere intersections)."""
    uv_layer = ensure_uv_layer(bm)
    p_a = three_to_blender(p_a_three)
    p_b = three_to_blender(p_b_three)
    diff = p_b - p_a
    length = diff.length
    if length < 1e-4:
        return []

    axis = diff.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(axis.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    quat = Vector((0.0, 0.0, 1.0)).rotation_difference(axis)
    if abs(axis.z) >= 0.9999 and axis.z < 0:
        quat = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
    rot_m = quat.to_matrix()

    ring_verts = []
    for ri in range(rings + 1):
        t = ri / rings  # 0..1
        # Smooth cos-based hourglass flare at ends (t=0, t=1) + optional subtle center ring bulge
        end_dist = abs(2.0 * t - 1.0)  # 1 at ends, 0 at center
        flare_profile = end_dist ** 2.6
        center_bulge = math.sin(t * math.pi) * collar_bulge
        r = radius * (1.0 + (flare - 1.0) * flare_profile + center_bulge)

        center = p_a.lerp(p_b, t)
        loop_v = []
        for si in range(segs):
            ang = (si / segs) * 2.0 * math.pi
            local = Vector((math.cos(ang) * r, math.sin(ang) * r, 0.0))
            loop_v.append(bm.verts.new(center + rot_m @ local))
        ring_verts.append(loop_v)

    new_faces = []
    for ri in range(rings):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        v0 = ri / rings
        v1 = (ri + 1) / rings
        for si in range(segs):
            sn = (si + 1) % segs
            u0 = si / segs
            u1 = (si + 1) / segs
            f = bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)
            new_faces.append(f)

    if cap_ends:
        f0 = bm.faces.new(list(reversed(ring_verts[0])))
        f0.smooth = False
        f1 = bm.faces.new(ring_verts[-1])
        f1.smooth = False
        for f in (f0, f1):
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.5)
            new_faces.append(f)

    return new_faces


def add_double_bond_hint(bm, p_a_three, p_b_three, radius=0.036, offset=0.056, segs=10):
    """Adds twin subtle filleted rods along aromatic/carbonyl double bonds (C=O, C=C/C=N)."""
    p_a = Vector(p_a_three)
    p_b = Vector(p_b_three)
    diff = p_b - p_a
    if diff.length < 1e-4:
        return
    # Perpendicular in molecular plane (Three.js XZ plane -> normal is +Y)
    perp = Vector((-diff.z, 0.0, diff.x))
    if perp.length < 1e-4:
        perp = Vector((1.0, 0.0, 0.0))
    perp.normalize()
    add_filleted_bond(bm, p_a + perp * offset, p_b + perp * offset, radius=radius, flare=1.35, rings=5, segs=segs)
    add_filleted_bond(bm, p_a - perp * offset, p_b - perp * offset, radius=radius, flare=1.35, rings=5, segs=segs)


def add_beveled_polygon_plate(bm, pts_xz, y_center=0.0, thickness=0.062, bevel=0.015, inset_scale=0.94):
    """Creates a smooth-beveled thin aromatic ring plate lying in the Three.js XZ plane."""
    uv_layer = ensure_uv_layer(bm)
    cx = sum(p[0] for p in pts_xz) / len(pts_xz)
    cz = sum(p[1] for p in pts_xz) / len(pts_xz)

    def scaled_ring(s, y_val):
        ring = []
        for px, pz in pts_xz:
            sx = cx + (px - cx) * s
            sz = cz + (pz - cz) * s
            ring.append(bm.verts.new(three_to_blender((sx, y_val, sz))))
        return ring

    half = thickness * 0.5
    inner_s = inset_scale - bevel * 0.55
    outer_s = inset_scale

    # 4-ring chamfered profile: bottom inner -> bottom outer -> top outer -> top inner
    r_bi = scaled_ring(inner_s, y_center - half)
    r_bo = scaled_ring(outer_s, y_center - half * 0.42)
    r_to = scaled_ring(outer_s, y_center + half * 0.42)
    r_ti = scaled_ring(inner_s, y_center + half)

    # Calculate UV bounds
    min_x = min(p[0] for p in pts_xz)
    max_x = max(p[0] for p in pts_xz)
    min_z = min(p[1] for p in pts_xz)
    max_z = max(p[1] for p in pts_xz)
    span_x = max(max_x - min_x, 0.01)
    span_z = max(max_z - min_z, 0.01)

    def planar_uv(v_b):
        # Convert Blender (bx, by, bz) back to Three (tx, ty, tz) = (bx, bz, -by)
        tx = v_b.co.x
        tz = -v_b.co.y
        return ((tx - min_x) / span_x, (tz - min_z) / span_z)

    n = len(pts_xz)
    rings = [r_bi, r_bo, r_to, r_ti]
    for ri in range(3):
        a = rings[ri]
        b = rings[ri + 1]
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.smooth = True
            for loop in f.loops:
                loop[uv_layer].uv = planar_uv(loop.vert)

    f_top = bm.faces.new(r_ti)
    f_bot = bm.faces.new(list(reversed(r_bi)))
    f_top.smooth = False
    f_bot.smooth = False
    for f in (f_top, f_bot):
        for loop in f.loops:
            loop[uv_layer].uv = planar_uv(loop.vert)


def add_badge_medallion(bm, center_three, radius=0.275, thickness=0.072, bevel=0.012, segs=24):
    """Creates a chamfered cylindrical medallion with exact [0..1] planar UVs on top (+Y)
    and bottom (-Y) caps so Three.js circular letter textures read crisply from both sides."""
    uv_layer = ensure_uv_layer(bm)
    cx, cy, cz = center_three
    half = thickness * 0.5
    r_in = radius - bevel

    def make_ring(r, y_val):
        vs = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            vs.append(
                bm.verts.new(
                    three_to_blender((cx + math.cos(ang) * r, y_val, cz + math.sin(ang) * r))
                )
            )
        return vs

    r_bi = make_ring(r_in, cy - half)
    r_bo = make_ring(radius, cy - half + bevel)
    r_to = make_ring(radius, cy + half - bevel)
    r_ti = make_ring(r_in, cy + half)

    rings = [r_bi, r_bo, r_to, r_ti]
    for ri in range(3):
        a = rings[ri]
        b = rings[ri + 1]
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.smooth = True
            for loop in f.loops:
                # Edge band samples dark outer rim of the circular letter texture (border)
                loop[uv_layer].uv = (0.04, 0.5)

    # Top (+Y) & Bottom (-Y) caps get centered planar UV matching CylinderGeometry cap mapping
    f_top = bm.faces.new(r_ti)
    f_bot = bm.faces.new(list(reversed(r_bi)))
    f_top.smooth = False
    f_bot.smooth = False
    for f, flip_x in ((f_top, False), (f_bot, True)):
        for loop in f.loops:
            # Back to Three XZ relative to badge center.
            # glTF export maps blender_v -> (1 - blender_v), and Three.js CanvasTexture uses flipY=true,
            # so blender_v = 0.5 + dz yields gltf_v = 0.5 - dz (canvas top at -Z, bottom at +Z).
            dx = (loop.vert.co.x - cx) / (2.0 * radius)
            dz = (-loop.vert.co.y - cz) / (2.0 * radius)
            u = 0.5 + (-dx if flip_x else dx)
            v = 0.5 + dz
            loop[uv_layer].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))


def bm_to_object(name, bm, collection=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Keep sharp angle creases crisp on medallions/plates while smooth elsewhere
    obj = bpy.data.objects.new(name, mesh)
    if collection is None:
        bpy.context.scene.collection.objects.link(obj)
    else:
        collection.objects.link(obj)
    return obj


def _fibonacci_hemisphere_dirs(count):
    """Deterministic unit vectors in the upper hemisphere (+Z)."""
    dirs = []
    golden = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(count):
        z = (i + 0.5) / count  # 0..1 (cosine-weightedish coverage)
        r = math.sqrt(max(0.0, 1.0 - z * z))
        theta = golden * i
        dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))
    return dirs


def bake_bvhtree_ao(target_objs, occluder_objs=None, samples=18, max_dist=1.6, min_ao=0.52):
    """Bakes deterministic ray-casted hemisphere ambient occlusion into vertex color `Col`.
    Works 100% headless on Blender builds without Cycles.
    """
    if occluder_objs is None:
        occluder_objs = target_objs

    # Build a single combined BVHTree of all occluders in world space
    comb_bm = bmesh.new()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in occluder_objs:
        temp = obj.data.copy()
        temp.transform(obj.matrix_world)
        comb_bm.from_mesh(temp)
        bpy.data.meshes.remove(temp)
    bmesh.ops.triangulate(comb_bm, faces=comb_bm.faces)
    bvh = BVHTree.FromBMesh(comb_bm, epsilon=1e-5)
    comb_bm.free()

    hemi = _fibonacci_hemisphere_dirs(samples)
    z_axis = Vector((0.0, 0.0, 1.0))

    stats = {"min": 1.0, "max": 0.0}
    for obj in target_objs:
        mesh = obj.data
        mat_world = obj.matrix_world
        rot_world = mat_world.to_3x3().normalized()

        # Per-vertex AO cache so shared vertices are ray-cast once
        vert_ao = [1.0] * len(mesh.vertices)
        for vi, v in enumerate(mesh.vertices):
            pos = mat_world @ v.co
            nrm = (rot_world @ v.normal)
            if nrm.length < 1e-6:
                vert_ao[vi] = 1.0
                continue
            nrm.normalize()
            q = z_axis.rotation_difference(nrm)
            if abs(nrm.z + 1.0) < 1e-5:
                q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
            origin = pos + nrm * 0.008
            occluded = 0.0
            for hd in hemi:
                ray_dir = q @ hd
                hit = bvh.ray_cast(origin, ray_dir, max_dist)
                if hit[0] is not None:
                    dist = hit[3]
                    # Stronger occlusion for close crevices (fillets, ring interiors)
                    weight = 1.0 - max(0.0, min(1.0, dist / max_dist))
                    occluded += 0.35 + 0.65 * weight
            raw_ao = 1.0 - (occluded / samples)
            ao = min_ao + (1.0 - min_ao) * max(0.0, min(1.0, raw_ao))
            vert_ao[vi] = ao
            if ao < stats["min"]:
                stats["min"] = ao
            if ao > stats["max"]:
                stats["max"] = ao

        # Create/replace linear float vertex color attribute `Col`
        if "Col" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Col"])
        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                ao_val = vert_ao[vi]
                col_attr.data[li].color = (ao_val, ao_val, ao_val, 1.0)
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = list(mesh.color_attributes).index(col_attr)

    return stats


def export_glb(objs, out_path):
    """Exports selected objects to glTF 2.0 binary (.glb) in Y-up coordinates."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_attributes=False,
        export_draco_mesh_compression_enable=False,
    )


def summarize_glb(objs, out_path):
    tris = 0
    min_t = [1e9, 1e9, 1e9]
    max_t = [-1e9, -1e9, -1e9]
    for obj in objs:
        mesh = obj.data
        mesh.calc_loop_triangles()
        tris += len(mesh.loop_triangles)
        for v in mesh.vertices:
            # Map Blender -> Three.js Y-up: (bx, bz, -by)
            tx, ty, tz = v.co.x, v.co.z, -v.co.y
            min_t[0] = min(min_t[0], tx)
            min_t[1] = min(min_t[1], ty)
            min_t[2] = min(min_t[2], tz)
            max_t[0] = max(max_t[0], tx)
            max_t[1] = max(max_t[1], ty)
            max_t[2] = max(max_t[2], tz)
    raw_bytes = os.path.getsize(out_path)
    sha = hashlib.sha256(open(out_path, "rb").read()).hexdigest()[:12]
    return {
        "file": os.path.basename(out_path),
        "bytes": raw_bytes,
        "tris": tris,
        "submeshes": [o.name for o in objs],
        "bboxThreeMin": [round(x, 4) for x in min_t],
        "bboxThreeMax": [round(x, 4) for x in max_t],
        "sha256": sha,
    }
