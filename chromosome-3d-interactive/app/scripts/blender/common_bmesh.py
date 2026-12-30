"""Shared Blender 5.2.3 LTS headless bmesh utilities for KROMO-LAB 3D (chromosome-3d-interactive).

Design guarantees:
- Exact Three.js Y-up <-> Blender Z-up round-trip coordinate conversion.
- Cycles-free deterministic hemisphere cavity AO via BVHTree.ray_cast() into `Col` (glTF COLOR_0).
- Zero hardcoded colors baked into GLB so SEM / Fluorescent / Hierarchical / Okabe-Ito remain 100% dynamic.
- Draco-free glTF 2.0 binary exports for fast offline PWA loading.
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


def ensure_uv_layer(bm, name="UVMap"):
    layer = bm.loops.layers.uv.get(name)
    if layer is None:
        layer = bm.loops.layers.uv.new(name)
    return layer


def assign_spherical_uv(bm, center_b, uv_layer, faces=None):
    target_faces = bm.faces if faces is None else faces
    for f in target_faces:
        for loop in f.loops:
            d = loop.vert.co - center_b
            if d.length < 1e-6:
                loop[uv_layer].uv = (0.5, 0.5)
            else:
                dn = d.normalized()
                u = 0.5 + math.atan2(dn.y, dn.x) / (2.0 * math.pi)
                v = 0.5 + math.asin(max(-1.0, min(1.0, dn.z))) / math.pi
                loop[uv_layer].uv = (u, v)


def add_uv_sphere_three(bm, center_three, radius, scale_three=(1.0, 1.0, 1.0), segs=18, rings=12):
    """Adds a smooth ellipsoid in Three.js coordinates with spherical UVs."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    sx, sy, sz = scale_three
    # Three (sx, sy, sz) -> Blender (sx, sz, sy)
    xform = Matrix.Translation(c_b) @ Matrix.Diagonal((sx, sz, sy, 1.0))
    res = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius, matrix=xform)
    vert_set = set(res["verts"])
    faces = [f for f in bm.faces if all(v in vert_set for v in f.verts)]
    for f in faces:
        f.smooth = True
    assign_spherical_uv(bm, c_b, uv_layer, faces)
    return faces


def add_swept_tube_three(bm, points_three, radii, segs=12, closed=False, cap_ends=False, twist_turns=0.0):
    """Sweeps a smooth closed or open tube along 3D points given in Three.js Y-up coordinates."""
    uv_layer = ensure_uv_layer(bm)
    pts = [three_to_blender(p) for p in points_three]
    n = len(pts)
    if n < 2:
        return []

    ring_verts = []
    prev_normal = None
    for i in range(n):
        p = pts[i]
        if closed:
            tangent = (pts[(i + 1) % n] - pts[(i - 1) % n]).normalized()
        elif i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()

        if prev_normal is None:
            ref = Vector((0.0, 0.0, 1.0)) if abs(tangent.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            normal = ref.cross(tangent).normalized()
        else:
            normal = (prev_normal - tangent * prev_normal.dot(tangent))
            if normal.length < 1e-5:
                ref = Vector((0.0, 1.0, 0.0)) if abs(tangent.y) < 0.9 else Vector((1.0, 0.0, 0.0))
                normal = ref.cross(tangent).normalized()
            else:
                normal.normalize()
        prev_normal = normal
        binormal = tangent.cross(normal).normalized()

        r = radii[i] if isinstance(radii, (list, tuple)) else float(radii)
        twist_base = (i / max(1, n - (0 if closed else 1))) * twist_turns * 2.0 * math.pi
        ring = []
        for j in range(segs):
            ang = (j / segs) * 2.0 * math.pi + twist_base
            offset = (normal * math.cos(ang) + binormal * math.sin(ang)) * r
            ring.append(bm.verts.new(p + offset))
        ring_verts.append(ring)

    new_faces = []
    limit = n if closed else n - 1
    for i in range(limit):
        r0 = ring_verts[i]
        r1 = ring_verts[(i + 1) % n]
        v0 = i / max(1, limit)
        v1 = (i + 1) / max(1, limit)
        for j in range(segs):
            jn = (j + 1) % segs
            u0 = j / segs
            u1 = (j + 1) / segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)
            new_faces.append(f)

    if cap_ends and not closed:
        f0 = bm.faces.new(list(reversed(ring_verts[0])))
        f1 = bm.faces.new(ring_verts[-1])
        for f in (f0, f1):
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (0.5, 0.5)
            new_faces.append(f)
    return new_faces


def bm_to_object(name, bm, collection=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if collection is None:
        bpy.context.scene.collection.objects.link(obj)
    else:
        collection.objects.link(obj)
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


def bake_bvhtree_ao(target_objs, occluder_objs=None, samples=16, max_dist=1.4, min_ao=0.46):
    """Deterministic Cycles-free hemisphere AO baked into vertex color `Col` (glTF COLOR_0)."""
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
            origin = pos + nrm * 0.008
            occluded = 0.0
            for hd in hemi:
                hit = bvh.ray_cast(origin, q @ hd, max_dist)
                if hit[0] is not None:
                    weight = 1.0 - max(0.0, min(1.0, hit[3] / max_dist))
                    occluded += 0.35 + 0.65 * weight
            ao = min_ao + (1.0 - min_ao) * max(0.0, min(1.0, 1.0 - occluded / samples))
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
