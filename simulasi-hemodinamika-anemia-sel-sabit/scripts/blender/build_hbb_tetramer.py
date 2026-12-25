"""Headless Blender 5.2.3 LTS builder for Sickle-Mut 3D Paket D (`hbb_tetramer_schematic.glb`).

Scientifically grounded schematic quaternary structure of adult human hemoglobin (alpha2 beta2):
- Tetrahedral D2-symmetric arrangement of 2 alpha-globin & 2 beta-globin subunits.
- 4 planar porphyrin heme prosthetic discs nestled in the exterior crevice of each subunit.
- Distinct `hb_beta6_patch` donor sites on beta1 & beta2 (Glu6(-) hydrophilic in HbAA vs Val6
  hydrophobic sticky patch in HbSS — HGVS p.Glu7Val / mature beta6 Glu6Val).
- Distinct `hb_acceptor_pocket` collars marking the EF-helix hydrophobic acceptor pocket
  (Phe85 / Leu88 / Ala70) on beta1 & beta2 (Wishner et al. 1975).
- Exported as 5 named submeshes for crisp runtime coloring (`HbAA` vs `HbSS` & `Okabe-Ito`).
  Must be labeled honestly in UI as schematic (NOT an atomic PDB density model).

Run via:
    blender --background --python scripts/blender/build_hbb_tetramer.py
"""

import gzip
import json
import math
import os
import sys
import bmesh
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common_bmesh import (
    add_uv_sphere,
    bake_bvhtree_ao,
    bm_to_object,
    ensure_uv_layer,
    export_glb,
    reset_scene,
    summarize_glb,
    three_to_blender,
)

APP_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(APP_ROOT, "public", "models", "lab")


def add_globular_subunit(bm, center_three, base_r=0.49, pocket_dir=(0, 0, 1), helix_seed=0):
    """Builds an organic multi-lobe globin fold silhouette (not a plain ball) with a heme crevice."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    p_dir = Vector(three_to_blender(pocket_dir)).normalized()

    res = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=base_r)
    verts = res["verts"]
    for v in verts:
        n = v.co.normalized()
        # Gentle alpha-helix bundle lobes (myoglobin-like fold ridges)
        tx, ty, tz = n.x, n.z, -n.y
        lobe = (
            0.095 * math.sin(tx * 4.2 + helix_seed) * math.cos(ty * 3.6 - helix_seed * 0.5)
            + 0.065 * math.cos(tz * 5.0 + tx * 2.5 + helix_seed * 1.1)
        )
        # Carve shallow heme-binding hydrophobic cleft toward pocket_dir
        align = n.dot(p_dir)
        crevice = -0.14 * max(0.0, (align - 0.55) / 0.45) ** 1.6
        v.co = c_b + n * (base_r * (1.0 + lobe + crevice))

    vert_set = set(verts)
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.smooth = True
            for lp in f.loops:
                d = (lp.vert.co - c_b).normalized()
                lp[uv_layer].uv = (
                    0.5 + math.atan2(d.y, d.x) / (2.0 * math.pi),
                    0.5 + math.asin(max(-1.0, min(1.0, d.z))) / math.pi,
                )


def add_disc_at(bm, center_three, normal_three, radius=0.17, thickness=0.038, segs=14):
    """Adds a beveled planar porphyrin heme disc oriented along `normal_three`."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    n_b = three_to_blender(normal_three).normalized()
    q = Vector((0.0, 0.0, 1.0)).rotation_difference(n_b)
    if abs(n_b.z + 1.0) < 1e-5:
        from mathutils import Quaternion
        q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
    rot_m = q.to_matrix()

    profile = [
        (radius * 0.15, -thickness * 0.5),
        (radius * 0.88, -thickness * 0.5),
        (radius, -thickness * 0.18),
        (radius, thickness * 0.18),
        (radius * 0.88, thickness * 0.5),
        (radius * 0.15, thickness * 0.5),
    ]
    rings = []
    for si in range(segs):
        ang = (si / segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        lv = []
        for r, z in profile:
            lv.append(bm.verts.new(c_b + rot_m @ Vector((ca * r, sa * r, z))))
        rings.append(lv)

    np_len = len(profile)
    for si in range(segs):
        sn = (si + 1) % segs
        for pi in range(np_len - 1):
            f = bm.faces.new((rings[si][pi], rings[sn][pi], rings[sn][pi + 1], rings[si][pi + 1]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (si / segs, pi / (np_len - 1))

    # Cap both faces cleanly
    f_bot = bm.faces.new(list(reversed([r[0] for r in rings])))
    f_top = bm.faces.new([r[-1] for r in rings])
    for f in (f_bot, f_top):
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)


def add_torus_collar(bm, center_three, normal_three, major_r=0.17, minor_r=0.040, segs=16, p_segs=7):
    """Adds a smooth toroidal collar highlighting the EF-helix Phe85/Leu88 hydrophobic acceptor pocket."""
    uv_layer = ensure_uv_layer(bm)
    c_b = three_to_blender(center_three)
    n_b = three_to_blender(normal_three).normalized()
    q = Vector((0.0, 0.0, 1.0)).rotation_difference(n_b)
    if abs(n_b.z + 1.0) < 1e-5:
        from mathutils import Quaternion
        q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
    rot_m = q.to_matrix()

    rings = []
    for si in range(segs):
        u = (si / segs) * 2.0 * math.pi
        cu, su = math.cos(u), math.sin(u)
        lv = []
        for pi in range(p_segs):
            v = (pi / p_segs) * 2.0 * math.pi
            rc = major_r + minor_r * math.cos(v)
            zc = minor_r * math.sin(v)
            lv.append(bm.verts.new(c_b + rot_m @ Vector((cu * rc, su * rc, zc))))
        rings.append(lv)

    for si in range(segs):
        sn = (si + 1) % segs
        for pi in range(p_segs):
            pn = (pi + 1) % p_segs
            f = bm.faces.new((rings[si][pi], rings[sn][pi], rings[sn][pn], rings[si][pn]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (si / segs, pi / p_segs)


def build_hbb_tetramer():
    reset_scene()
    bm_alpha = bmesh.new()
    bm_beta = bmesh.new()
    bm_heme = bmesh.new()
    bm_patch = bmesh.new()
    bm_pocket = bmesh.new()

    # Pseudo-D2 tetrahedral packing (slightly wider horizontally for clear viewing)
    alpha1 = (-0.50,  0.40,  0.34)
    beta1  = ( 0.50,  0.40, -0.32)
    alpha2 = ( 0.50, -0.40,  0.34)
    beta2  = (-0.50, -0.40, -0.32)

    # Subunit outer heme pocket orientations
    def norm3(v):
        l = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
        return (v[0] / l, v[1] / l, v[2] / l)

    a1_hdir = norm3((-0.65,  0.50, 0.58))
    a2_hdir = norm3(( 0.65, -0.50, 0.58))
    b1_hdir = norm3(( 0.55,  0.55, -0.62))
    b2_hdir = norm3((-0.55, -0.55, -0.62))

    # Build 4 organic globular chains
    add_globular_subunit(bm_alpha, alpha1, base_r=0.49, pocket_dir=a1_hdir, helix_seed=0.4)
    add_globular_subunit(bm_alpha, alpha2, base_r=0.49, pocket_dir=a2_hdir, helix_seed=2.1)
    add_globular_subunit(bm_beta,  beta1,  base_r=0.50, pocket_dir=b1_hdir, helix_seed=1.3)
    add_globular_subunit(bm_beta,  beta2,  base_r=0.50, pocket_dir=b2_hdir, helix_seed=3.2)

    # 4 planar heme groups tucked neatly inside each subunit cleft
    for center, hdir in ((alpha1, a1_hdir), (alpha2, a2_hdir), (beta1, b1_hdir), (beta2, b2_hdir)):
        hc = (center[0] + hdir[0] * 0.41, center[1] + hdir[1] * 0.41, center[2] + hdir[2] * 0.41)
        add_disc_at(bm_heme, hc, hdir, radius=0.165, thickness=0.042, segs=14)

    # Beta-6 donor sticky patches (exposed on lateral outward flanks of beta1 & beta2)
    b1_donor_dir = norm3(( 0.92,  0.22,  0.30))
    b2_donor_dir = norm3((-0.92, -0.22,  0.30))
    for center, ddir in ((beta1, b1_donor_dir), (beta2, b2_donor_dir)):
        pc = (center[0] + ddir[0] * 0.48, center[1] + ddir[1] * 0.48, center[2] + ddir[2] * 0.48)
        add_uv_sphere(bm_patch, pc, 0.145, segments=10, ring_count=7, scale_xyz=(1.12, 0.95, 1.05))

    # EF-helix hydrophobic acceptor pockets (Phe85 / Leu88 / Ala70) on opposite outer flanks
    b1_acc_dir = norm3(( 0.15,  0.90,  0.42))
    b2_acc_dir = norm3((-0.15, -0.90,  0.42))
    for center, adir in ((beta1, b1_acc_dir), (beta2, b2_acc_dir)):
        ac = (center[0] + adir[0] * 0.45, center[1] + adir[1] * 0.45, center[2] + adir[2] * 0.45)
        add_torus_collar(bm_pocket, ac, adir, major_r=0.165, minor_r=0.036, segs=16, p_segs=7)

    obj_alpha = bm_to_object("hb_alpha_subunits", bm_alpha)
    obj_beta = bm_to_object("hb_beta_subunits", bm_beta)
    obj_heme = bm_to_object("hb_heme_groups", bm_heme)
    obj_patch = bm_to_object("hb_beta6_patch", bm_patch)
    obj_pocket = bm_to_object("hb_acceptor_pocket", bm_pocket)

    objs = [obj_alpha, obj_beta, obj_heme, obj_patch, obj_pocket]
    ao = bake_bvhtree_ao(objs, objs, samples=12, max_dist=0.75, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "hbb_tetramer_schematic.glb")
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    meta["schematic"] = True
    meta["subunits"] = "alpha2_beta2"
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    tet = build_hbb_tetramer()
    with open(os.path.join(OUT_DIR, tet["file"]), "rb") as f:
        tet["gzipBytes"] = len(gzip.compress(f.read(), compresslevel=6))

    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    existing = []
    if os.path.exists(manifest_path):
        prev = json.load(open(manifest_path, encoding="utf-8"))
        existing = [x for x in prev.get("assets", []) if x["file"] != tet["file"]]

    all_assets = existing + [tet]
    total_raw = sum(a["bytes"] for a in all_assets)
    total_gz = sum(a.get("gzipBytes", 0) for a in all_assets)

    manifest = {
        "schema": "sickle-mut-blender-assets/v1",
        "blenderVersion": "5.2.3 LTS",
        "packages": ["A-lumen-agents", "B-pathology-optical", "D-hbb-tetramer"],
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": all_assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED Paket D GLB -> {OUT_DIR}")
    print(f"  {tet['file']:30s} {tet['tris']:5d} tris  {tet['bytes']/1024:6.1f} KB raw  {tet['gzipBytes']/1024:5.1f} KB gz  AO={tet['aoRange']}")
    print(f"ALL MODELS (A+B+D): {total_raw/1024:.1f} KB raw | {total_gz/1024:.1f} KB gz")


if __name__ == "__main__":
    main()
