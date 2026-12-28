"""Shared Blender 5.2.3 LTS headless bmesh utilities for HEMATO-LAB 3D (Paket A/B/D).

Guarantees:
- Exact Three.js Y-up <-> Blender Z-up coordinate round-trip (`export_yup=True`).
- Smooth shading, clean UVs, zero hardcoded base albedo baked in (supports Okabe-Ito!).
- Cycles-free deterministic ambient occlusion baking via `BVHTree.ray_cast()`
  into vertex color attribute `Col` (exported as glTF `COLOR_0`), calibrated
  in bright neutral grayscale (`0.62 - 1.0`) so crimson hemoglobin & Okabe-Ito hues stay vivid.
"""

import gzip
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


def ensure_uv_layer(bm, name="UVMap"):
    layer = bm.loops.layers.uv.get(name)
    if layer is None:
        layer = bm.loops.layers.uv.new(name)
    return layer


def add_uv_sphere(bm, center_three, radius, segments=14, ring_count=10, scale_xyz=(1.0, 1.0, 1.0)):
    """Adds a smooth UV sphere optionally stretched anisotropically in Three.js axes."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    sx, sy, sz = scale_xyz
    scale_m = Matrix.Diagonal((sx, sz, sy, 1.0))
    mat = Matrix.Translation(c_b) @ scale_m
    res = bmesh.ops.create_uvsphere(
        bm, u_segments=segments, v_segments=ring_count, radius=radius, matrix=mat
    )
    vert_set = set(res["verts"])
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.smooth = True
            for lp in f.loops:
                d = lp.vert.co - c_b
                if d.length < 1e-6:
                    lp[uv_layer].uv = (0.5, 0.5)
                else:
                    dn = d.normalized()
                    lp[uv_layer].uv = (
                        0.5 + math.atan2(dn.y, dn.x) / (2.0 * math.pi),
                        0.5 + math.asin(max(-1.0, min(1.0, dn.z))) / math.pi,
                    )
    return res["verts"]


def add_filleted_bond(bm, p_a_three, p_b_three, radius=0.02, flare=1.35, rings=4, segs=8, collar_bulge=0.0):
    """Adds a tapered smooth tube connecting two Three.js coordinates."""
    uv_layer = ensure_uv_layer(bm)
    p_a = three_to_blender(p_a_three)
    p_b = three_to_blender(p_b_three)
    diff = p_b - p_a
    if diff.length < 1e-5:
        return []
    axis = diff.normalized()
    quat = Vector((0.0, 0.0, 1.0)).rotation_difference(axis)
    if abs(axis.z) >= 0.9999 and axis.z < 0:
        quat = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
    rot_m = quat.to_matrix()

    ring_verts = []
    for ri in range(rings + 1):
        t = ri / rings
        end_dist = abs(2.0 * t - 1.0)
        r = radius * (1.0 + (flare - 1.0) * (end_dist ** 2.4) + math.sin(t * math.pi) * collar_bulge)
        center = p_a.lerp(p_b, t)
        lv = []
        for si in range(segs):
            ang = (si / segs) * 2.0 * math.pi
            lv.append(bm.verts.new(center + rot_m @ Vector((math.cos(ang) * r, math.sin(ang) * r, 0.0))))
        ring_verts.append(lv)

    for ri in range(rings):
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / segs, ri / rings)
            f.loops[1][uv_layer].uv = ((si + 1) / segs, ri / rings)
            f.loops[2][uv_layer].uv = ((si + 1) / segs, (ri + 1) / rings)
            f.loops[3][uv_layer].uv = (si / segs, (ri + 1) / rings)

    # Cap ends cleanly for watertight AO baking
    c_bot = bm.verts.new(p_a)
    c_top = bm.verts.new(p_b)
    for si in range(segs):
        sn = (si + 1) % segs
        f0 = bm.faces.new((ring_verts[0][sn], ring_verts[0][si], c_bot))
        f1 = bm.faces.new((ring_verts[-1][si], ring_verts[-1][sn], c_top))
        f0.smooth = True
        f1.smooth = True


def add_torus_ring(bm, center_three, major_r, minor_r, major_segs=28, minor_segs=10, normal_three=(0.0, 0.0, 1.0)):
    """Adds a smooth torus ring centered at center_three aligned with normal_three."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    n_b = three_to_blender(normal_three).normalized()
    q = Vector((0.0, 0.0, 1.0)).rotation_difference(n_b)
    if abs(n_b.z + 1.0) < 1e-5:
        q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
    rot_m = q.to_matrix()

    rings = []
    for i in range(major_segs):
        u = (i / major_segs) * 2.0 * math.pi
        cu, su = math.cos(u), math.sin(u)
        lv = []
        for j in range(minor_segs):
            v = (j / minor_segs) * 2.0 * math.pi
            cv, sv = math.cos(v), math.sin(v)
            p_local = Vector(((major_r + minor_r * cv) * cu, (major_r + minor_r * cv) * su, minor_r * sv))
            lv.append(bm.verts.new(c_b + rot_m @ p_local))
        rings.append(lv)

    for i in range(major_segs):
        inext = (i + 1) % major_segs
        for j in range(minor_segs):
            jnext = (j + 1) % minor_segs
            f = bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jnext], rings[i][jnext]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (i / major_segs, j / minor_segs)
            f.loops[1][uv_layer].uv = ((i + 1) / major_segs, j / minor_segs)
            f.loops[2][uv_layer].uv = ((i + 1) / major_segs, (j + 1) / minor_segs)
            f.loops[3][uv_layer].uv = (i / major_segs, (j + 1) / minor_segs)


def bm_to_object(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _fibonacci_hemisphere_dirs(count):
    dirs = []
    golden = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(count):
        z = (i + 0.5) / count
        r = math.sqrt(max(0.0, 1.0 - z * z))
        theta = golden * i
        dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))
    return dirs


def bake_bvhtree_ao(target_objs, occluder_objs=None, samples=14, max_dist=0.8, min_ao=0.62):
    """Deterministic headless hemisphere AO baker into vertex color `Col` (glTF `COLOR_0`)."""
    if occluder_objs is None:
        occluder_objs = target_objs

    comb_bm = bmesh.new()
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
        vert_ao = [1.0] * len(mesh.vertices)

        for vi, v in enumerate(mesh.vertices):
            pos = mat_world @ v.co
            nrm = rot_world @ v.normal
            if nrm.length < 1e-6:
                continue
            nrm.normalize()
            q = z_axis.rotation_difference(nrm)
            if abs(nrm.z + 1.0) < 1e-5:
                q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
            origin = pos + nrm * 0.004
            occluded = 0.0
            for hd in hemi:
                hit = bvh.ray_cast(origin, q @ hd, max_dist)
                if hit[0] is not None:
                    w = 1.0 - max(0.0, min(1.0, hit[3] / max_dist))
                    occluded += 0.35 + 0.65 * w
            raw_ao = 1.0 - (occluded / samples)
            ao = min_ao + (1.0 - min_ao) * max(0.0, min(1.0, raw_ao))
            vert_ao[vi] = ao
            stats["min"] = min(stats["min"], ao)
            stats["max"] = max(stats["max"], ao)

        if "Col" in mesh.color_attributes:
            mesh.color_attributes.remove(mesh.color_attributes["Col"])
        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                ao_val = vert_ao[mesh.loops[li].vertex_index]
                col_attr.data[li].color = (ao_val, ao_val, ao_val, 1.0)
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = list(mesh.color_attributes).index(col_attr)

    return stats


def export_glb(objs, out_path):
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
            tx, ty, tz = v.co.x, v.co.z, -v.co.y
            min_t[0] = min(min_t[0], tx)
            min_t[1] = min(min_t[1], ty)
            min_t[2] = min(min_t[2], tz)
            max_t[0] = max(max_t[0], tx)
            max_t[1] = max(max_t[1], ty)
            max_t[2] = max(max_t[2], tz)
    raw = open(out_path, "rb").read()
    gz = gzip.compress(raw, compresslevel=9)
    return {
        "file": os.path.basename(out_path),
        "bytes": len(raw),
        "gzipBytes": len(gz),
        "tris": tris,
        "submeshes": [o.name for o in objs],
        "bboxThreeMin": [round(x, 4) for x in min_t],
        "bboxThreeMax": [round(x, 4) for x in max_t],
        "sha256": hashlib.sha256(raw).hexdigest()[:12],
    }
