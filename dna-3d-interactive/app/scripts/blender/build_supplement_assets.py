"""Headless Blender 5.2.3 LTS builder for GEN-OS 3D Bio-Core supplemental BIO assets (v3.1.0):
- hbond_dash.glb: chamfered hydrogen-bond capsule with recessed waist collar (oriented along +Y)
- ion_mg_hexahydrate.glb: compact octahedral [Mg(H2O)6]2+ coordination shell

Run via:
    blender --background --python scripts/blender/build_supplement_assets.py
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
    add_filleted_bond,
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


def build_hbond_dash():
    """Sculpted pill segment along +Y matching CapsuleGeometry(0.048, 0.10) footprint (~0.196 tall)."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    # Smooth lathe profile along Three.js Y axis with subtle flared end caps & gentle waist groove
    profile = [
        (0.0001, -0.105),
        (0.036, -0.095),
        (0.052, -0.068),
        (0.050, -0.025),
        (0.042, 0.000),  # crisp waist notch catching HDR rim light!
        (0.050, 0.025),
        (0.052, 0.068),
        (0.036, 0.095),
        (0.0001, 0.105),
    ]
    segs = 10
    rings = []
    for ri, (r, y) in enumerate(profile):
        ring = []
        for si in range(segs):
            ang = (si / segs) * 2.0 * math.pi
            ring.append(bm.verts.new(three_to_blender((math.cos(ang) * r, y, math.sin(ang) * r))))
        rings.append(ring)

    for ri in range(len(rings) - 1):
        a, b = rings[ri], rings[ri + 1]
        v0 = ri / (len(rings) - 1)
        v1 = (ri + 1) / (len(rings) - 1)
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((a[si], a[sn], b[sn], b[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / segs, v0)
            f.loops[1][uv_layer].uv = ((si + 1) / segs, v0)
            f.loops[2][uv_layer].uv = ((si + 1) / segs, v1)
            f.loops[3][uv_layer].uv = (si / segs, v1)

    obj = bm_to_object("hbond_dash", bm)
    ao = bake_bvhtree_ao([obj], samples=10, max_dist=0.35, min_ao=0.72)
    out_path = os.path.join(OUT_DIR, "hbond_dash.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_ion_mg_hexahydrate():
    """Compact octahedral [Mg(H2O)6]2+ complex matching mgGeo (r ~ 0.32 core)."""
    reset_scene()
    bm = bmesh.new()

    add_uv_sphere(bm, (0.0, 0.0, 0.0), 0.24, 10, 7)
    # 6 octahedral coordination ligands (+/-X, +/-Y, +/-Z) joined by short filleted bonds
    dist = 0.38
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    for dx, dy, dz in dirs:
        tip = (dx * dist, dy * dist, dz * dist)
        add_filleted_bond(bm, (0.0, 0.0, 0.0), tip, radius=0.042, flare=1.35, rings=2, segs=6)
        add_uv_sphere(bm, tip, 0.095, 7, 5)

    obj = bm_to_object("ion_mg", bm)
    ao = bake_bvhtree_ao([obj], samples=10, max_dist=0.7, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "ion_mg_hexahydrate.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = [build_hbond_dash(), build_ion_mg_hexahydrate()]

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
        "packages": ["A-core", "B-conditions", "C-enzymes-schematic", "D-supplement-bio"],
        "totalRawBytes": sum(x["bytes"] for x in all_assets),
        "totalGzipBytes": sum(x["gzipBytes"] for x in all_assets),
        "assets": all_assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(assets)} Paket D GLBs -> {OUT_DIR}")
    for a in assets:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz")
    print(f"COMBINED A+B+C+D: {manifest['totalRawBytes']/1024:.1f} KB raw | {manifest['totalGzipBytes']/1024:.1f} KB gz")


if __name__ == "__main__":
    main()
