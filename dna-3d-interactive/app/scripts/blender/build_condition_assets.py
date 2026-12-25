"""Headless Blender 5.2.3 LTS builder for GEN-OS 3D Bio-Core Paket B
(condition & solvation assets: intercalator, CPD thymine dimer, 5-mC methyl, H2O 104.5°).

Run via:
    blender --background --python scripts/blender/build_condition_assets.py
"""

import gzip
import json
import math
import os
import sys
import bmesh

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common_bmesh import (
    add_beveled_polygon_plate,
    add_double_bond_hint,
    add_filleted_bond,
    add_uv_sphere,
    bake_bvhtree_ao,
    bm_to_object,
    export_glb,
    reset_scene,
    summarize_glb,
    three_to_blender,
)

APP_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(APP_ROOT, "public", "models", "lab")


def _build_xy_plate_in_blender(bm, pts_xy, thickness=0.14, bevel=0.025):
    """Builds a smooth beveled aromatic plate lying in the Three.js XY plane (matches intercalatorGeo)."""
    from common_bmesh import ensure_uv_layer
    uv_layer = ensure_uv_layer(bm)
    cx = sum(p[0] for p in pts_xy) / len(pts_xy)
    cy = sum(p[1] for p in pts_xy) / len(pts_xy)

    def scaled_ring(s, z_val):
        return [
            bm.verts.new(three_to_blender((cx + (px - cx) * s, cy + (py - cy) * s, z_val)))
            for px, py in pts_xy
        ]

    half = thickness * 0.5
    r_bi = scaled_ring(1.0 - bevel * 0.55, -half)
    r_bo = scaled_ring(1.0, -half * 0.45)
    r_to = scaled_ring(1.0, half * 0.45)
    r_ti = scaled_ring(1.0 - bevel * 0.55, half)

    min_x = min(p[0] for p in pts_xy)
    max_x = max(p[0] for p in pts_xy)
    min_y = min(p[1] for p in pts_xy)
    max_y = max(p[1] for p in pts_xy)
    span_x = max(max_x - min_x, 0.01)
    span_y = max(max_y - min_y, 0.01)

    def uv_xy(vb):
        tx = vb.co.x
        ty = vb.co.z
        return ((tx - min_x) / span_x, (ty - min_y) / span_y)

    n = len(pts_xy)
    rings = [r_bi, r_bo, r_to, r_ti]
    for ri in range(3):
        a, b = rings[ri], rings[ri + 1]
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = uv_xy(lp.vert)
    ft = bm.faces.new(r_ti)
    fb = bm.faces.new(list(reversed(r_bi)))
    ft.smooth = False
    fb.smooth = False
    for f in (ft, fb):
        for lp in f.loops:
            lp[uv_layer].uv = uv_xy(lp.vert)


def build_intercalator():
    """Planar polycyclic trisyclic aromatic intercalator (ethidium/acridine-inspired)
    lying in Three.js XY plane so dnaBuilder rotation.set(PI/2, 0, theta) docks cleanly."""
    reset_scene()
    bm = bmesh.new()

    def hex_pts(cx, cy, r):
        return [(cx + math.cos(a) * r, cy + math.sin(a) * r) for a in (k * math.pi / 3.0 for k in range(6))]

    r = 0.72
    dx = r * 1.50
    centers = [(-dx, 0.0), (0.0, 0.0), (dx, 0.0)]
    for cx, cy in centers:
        pts = hex_pts(cx, cy, r)
        _build_xy_plate_in_blender(bm, pts, thickness=0.14, bevel=0.05)
        for k in range(6):
            p0 = pts[k]
            p1 = pts[(k + 1) % 6]
            add_filleted_bond(bm, (p0[0], p0[1], 0.0), (p1[0], p1[1], 0.0), radius=0.085, flare=1.32, rings=3, segs=8)
            add_uv_sphere(bm, (p0[0], p0[1], 0.0), 0.13, 10, 7)

    # Compact polar/cationic groove anchors flanking the planar chromophore
    for sx in (-1.0, 1.0):
        base_pt = (sx * (dx + r), 0.0, 0.0)
        tip1 = (sx * (dx + r + 0.50), 0.34, 0.0)
        tip2 = (sx * (dx + r + 0.50), -0.34, 0.0)
        add_filleted_bond(bm, base_pt, tip1, radius=0.068, flare=1.36, rings=3, segs=8)
        add_filleted_bond(bm, base_pt, tip2, radius=0.068, flare=1.36, rings=3, segs=8)
        add_uv_sphere(bm, tip1, 0.16, 10, 8)
        add_uv_sphere(bm, tip2, 0.16, 10, 8)

    obj = bm_to_object("intercalator_ligand", bm)
    ao = bake_bvhtree_ao([obj], samples=14, max_dist=1.5, min_ao=0.56)
    out_path = os.path.join(OUT_DIR, "intercalator_ligand.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_thymine_dimer_cpd():
    """Sculpted cyclobutane pyrimidine dimer (C5-C5 / C6-C6 covalent photolesion cage)
    spanning y in [-0.72, 0.72] at z = +/-0.20 (replaces 2 plain cylinders)."""
    reset_scene()
    bm = bmesh.new()

    # Parallel C5-C5 (z=-0.20) & C6-C6 (z=+0.20) crosslink columns
    for z in (-0.20, 0.20):
        add_filleted_bond(bm, (0.0, -0.72, z), (0.0, 0.72, z), radius=0.095, flare=1.35, rings=6, segs=10, collar_bulge=0.08)
        add_uv_sphere(bm, (0.0, -0.72, z), 0.145, 10, 8)
        add_uv_sphere(bm, (0.0, 0.72, z), 0.145, 10, 8)

    # Cyclobutane horizontal struts clearly distinguishing the 4-membered ring!
    for y in (-0.22, 0.22):
        add_filleted_bond(bm, (0.0, y, -0.20), (0.0, y, 0.20), radius=0.072, flare=1.38, rings=4, segs=8)
        add_uv_sphere(bm, (0.0, y, -0.20), 0.12, 10, 7)
        add_uv_sphere(bm, (0.0, y, 0.20), 0.12, 10, 7)

    # Subtle aromatic-like cyclobutane center slab
    add_beveled_polygon_plate(
        bm,
        [(-0.04, -0.20), (0.04, -0.20), (0.04, 0.20), (-0.04, 0.20)],
        y_center=0.0,
        thickness=0.38,
        bevel=0.03,
        inset_scale=1.0,
    )

    obj = bm_to_object("cpd_cage", bm)
    ao = bake_bvhtree_ao([obj], samples=14, max_dist=1.0, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "thymine_dimer_cpd.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_methyl_5mc():
    """Tetrahedral 5-methylcytosine (-CH3) substituent with filleted C-H bonds at ~109.5 deg."""
    reset_scene()
    bm_c = bmesh.new()
    bm_h = bmesh.new()

    c_pos = (0.0, 0.0, 0.0)
    add_uv_sphere(bm_c, c_pos, 0.25, 14, 10)
    # 3 H atoms arranged in tetrahedral umbrella projecting outward along +Z
    r_ch = 0.34
    cone_ang = math.radians(109.5 - 39.0)  # balanced compact visual spacing
    for k in range(3):
        az = math.radians(k * 120.0 + 30.0)
        hp = (
            math.cos(az) * math.sin(cone_ang) * r_ch,
            math.sin(az) * math.sin(cone_ang) * r_ch,
            math.cos(cone_ang) * r_ch,
        )
        add_filleted_bond(bm_h, c_pos, hp, radius=0.056, flare=1.35, rings=3, segs=8)
        add_uv_sphere(bm_h, hp, 0.135, 10, 7)

    objs = [bm_to_object("methyl_C", bm_c), bm_to_object("methyl_H", bm_h)]
    ao = bake_bvhtree_ao(objs, occluder_objs=objs, samples=14, max_dist=0.9, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "methyl_group_5mc.glb")
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_hydration_water():
    """Cohesive bent H2O oxygen shell (flared O-H necks at exact 104.5 deg) + hydrogen lobe
    for InstancedMesh rendering in dnaBuilder.ts (keeps zero extra draw calls!)."""
    reset_scene()
    bm_o = bmesh.new()
    bm_h = bmesh.new()

    add_uv_sphere(bm_o, (0.0, 0.0, 0.0), 0.20, 12, 8)
    half_ang = math.radians(104.5 * 0.5)  # 52.25 deg -> exact 104.5 deg H-O-H bond angle!
    stub_len = 0.23
    for sx in (-1.0, 1.0):
        tip = (sx * math.sin(half_ang) * stub_len, math.cos(half_ang) * stub_len, 0.0)
        add_filleted_bond(bm_o, (0.0, 0.0, 0.0), tip, radius=0.055, flare=1.42, rings=3, segs=8)

    add_uv_sphere(bm_h, (0.0, 0.0, 0.0), 0.118, 10, 7)

    objs = [bm_to_object("water_O", bm_o), bm_to_object("water_H", bm_h)]
    ao = bake_bvhtree_ao(objs, occluder_objs=[objs[0]], samples=12, max_dist=0.8, min_ao=0.62)
    out_path = os.path.join(OUT_DIR, "hydration_water.glb")
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = [
        build_intercalator(),
        build_thymine_dimer_cpd(),
        build_methyl_5mc(),
        build_hydration_water(),
    ]

    # Merge into existing manifest.json under assets (keeping Paket A untouched!)
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    existing = {}
    if os.path.exists(manifest_path):
        existing = json.load(open(manifest_path, encoding="utf-8"))

    by_file = {a["file"]: a for a in existing.get("assets", [])}
    for a in assets:
        with open(os.path.join(OUT_DIR, a["file"]), "rb") as f:
            a["gzipBytes"] = len(gzip.compress(f.read(), compresslevel=6))
        by_file[a["file"]] = a

    all_assets = list(by_file.values())
    manifest = {
        "schema": "genos-dna-blender-assets/v1",
        "blenderVersion": "5.2.3 LTS",
        "packages": ["A-core", "B-conditions"],
        "totalRawBytes": sum(x["bytes"] for x in all_assets),
        "totalGzipBytes": sum(x["gzipBytes"] for x in all_assets),
        "assets": all_assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(assets)} Paket B GLBs -> {OUT_DIR}")
    for a in assets:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz")
    print(f"COMBINED A+B: {manifest['totalRawBytes']/1024:.1f} KB raw | {manifest['totalGzipBytes']/1024:.1f} KB gz")


if __name__ == "__main__":
    main()
