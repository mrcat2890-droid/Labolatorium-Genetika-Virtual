"""Headless Blender 5.2.3 LTS builder for Sickle-Mut 3D Paket A (core lumen agents).

Scientifically verified geometry:
- rbc_evans_fung_hd.glb: Evans & Fung (1972) biconcave profile, R=0.56,
  coefficients (0.207, 2.003, -1.123), smooth ring spacing for GPU sickle morphing `deformRBC`.
- leukocyte_neutrophil_hd.glb: ruffled neutrophil/monocyte (~0.36 radius) with multi-frequency
  organic microvilli & pseudopod membrane folds.
- platelet_discoid_hd.glb: flattened discoid platelet (~0.084 x 0.034 x 0.071) with subtle alpha-granule domes.
- adhesion_vcam1_tuft.glb: endothelial VCAM-1 extracellular 7 Ig-like domain glycoprotein tuft
  (D1 & D4 integrin binding bends), anchored at y=0 extending along +Y.

Run via:
    blender --background --python scripts/blender/build_blood_core_assets.py
or:
    npm run build:blender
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


def build_rbc_evans_fung():
    """Exact Evans & Fung (1972) biconcave discoid RBC (R=0.56, 30x12 rings -> ~1440 tris).
    Topology is smooth & evenly parameterized so `deformRBC` sickle vertex morph bends without pinching."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    radius = 0.56
    radial_segs = 30
    ring_segs = 11  # per hemisphere -> 22 rings total (~1320 tris)

    def evans_y(r_norm):
        r2 = r_norm * r_norm
        root = math.sqrt(max(0.0, 1.0 - r2))
        return 0.5 * radius * root * (0.207 + 2.003 * r2 - 1.123 * r2 * r2)

    rings = []
    total_rings = ring_segs * 2
    for ri in range(total_rings + 1):
        t = ri / total_rings
        if ri <= ring_segs:
            f = ri / ring_segs
            r_norm = math.sin(f * math.pi * 0.5)
            y = evans_y(r_norm)
        else:
            f = (ri - ring_segs) / ring_segs
            r_norm = math.cos(f * math.pi * 0.5)
            y = -evans_y(r_norm)

        # Keep tiny non-zero pole radius so Blender normals stay crisp (no degenerate pole triangles)
        r_safe = max(r_norm, 0.002)
        lv = []
        for si in range(radial_segs):
            theta = (si / radial_segs) * 2.0 * math.pi
            x = math.cos(theta) * r_safe * radius
            z = math.sin(theta) * r_safe * radius
            lv.append((bm.verts.new(three_to_blender((x, y, z))), si / radial_segs, t))
        rings.append(lv)

    for ri in range(total_rings):
        r0 = rings[ri]
        r1 = rings[ri + 1]
        for si in range(radial_segs):
            sn = (si + 1) % radial_segs
            u0 = si / radial_segs
            u1 = (si + 1) / radial_segs
            # Winding matches outward normals after recalc_face_normals
            f = bm.faces.new((r0[si][0], r0[sn][0], r1[sn][0], r1[si][0]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, r0[si][2])
            f.loops[1][uv_layer].uv = (u1, r0[sn][2])
            f.loops[2][uv_layer].uv = (u1, r1[sn][2])
            f.loops[3][uv_layer].uv = (u0, r1[si][2])

    # Cap tiny top & bottom poles cleanly
    f_top = bm.faces.new([v[0] for v in rings[0]])
    f_bot = bm.faces.new(list(reversed([v[0] for v in rings[-1]])))
    for f, tv in ((f_top, 0.0), (f_bot, 1.0)):
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, tv)

    obj = bm_to_object("rbc_hull", bm)
    # Gentle AO in biconcave central dimple (keeps Beer-Lambert color bright & vivid!)
    ao = bake_bvhtree_ao([obj], samples=16, max_dist=0.55, min_ao=0.68)
    out_path = os.path.join(OUT_DIR, "rbc_evans_fung_hd.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_leukocyte_neutrophil():
    """Organically ruffled neutrophil/monocyte (~0.36 radius) with multi-scale microvilli & pseudopod lobes."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    base_r = 0.36
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=base_r)

    for v in bm.verts:
        # Three.js coords from Blender Z-up
        tx, ty, tz = v.co.x, v.co.z, -v.co.y
        nx, ny, nz = tx / base_r, ty / base_r, tz / base_r

        # Broad organic pseudopod asymmetry + medium ruffles + fine microvilli tips
        lobe = 0.055 * math.sin(nx * 3.1 + ny * 2.4) * math.cos(nz * 2.9 - 0.6)
        ruffle = 0.048 * math.sin(nx * 9.5 + nz * 7.2) * math.cos(ny * 8.6 + 1.1)
        micro = (
            0.032 * math.sin(nx * 18.0 + ny * 15.0) * math.cos(nz * 17.0)
            + 0.022 * abs(math.cos(ny * 22.0 - nz * 19.0 + nx * 13.0))
        )
        scale = 1.0 + lobe + ruffle + micro
        v.co *= scale

    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            d = lp.vert.co.normalized()
            lp[uv_layer].uv = (
                0.5 + math.atan2(d.y, d.x) / (2.0 * math.pi),
                0.5 + math.asin(max(-1.0, min(1.0, d.z))) / math.pi,
            )

    obj = bm_to_object("leukocyte_neutrophil", bm)
    ao = bake_bvhtree_ao([obj], samples=16, max_dist=0.35, min_ao=0.60)
    out_path = os.path.join(OUT_DIR, "leukocyte_neutrophil_hd.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_platelet_discoid():
    """Authentic flattened discoid platelet (~0.084 x 0.034 x 0.071) with subtle alpha-granule domes."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    rx, ry, rz = 0.084, 0.033, 0.072
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)
    for v in bm.verts:
        bx, by, bz = v.co.x, v.co.y, v.co.z
        # Slightly pinched equator-dome with natural mild granulomere swelling
        tx, ty, tz = bx, bz, -by
        swell = 1.0 + 0.09 * math.sin(tx * 4.5 + 0.5) * math.cos(tz * 4.1 - 0.3)
        granule = 0.06 * math.exp(-((tx - 0.25) ** 2 + (tz + 0.15) ** 2) * 3.5)
        v.co = three_to_blender((tx * rx * swell, ty * ry * (1.0 + granule), tz * rz * swell))

    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            d = lp.vert.co.normalized()
            lp[uv_layer].uv = (
                0.5 + math.atan2(d.y, d.x) / (2.0 * math.pi),
                0.5 + math.asin(max(-1.0, min(1.0, d.z))) / math.pi,
            )

    obj = bm_to_object("platelet_discoid", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.14, min_ao=0.72)
    out_path = os.path.join(OUT_DIR, "platelet_discoid_hd.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_vcam1_adhesion_tuft():
    """Endothelial VCAM-1 extracellular glycoprotein complex (7 Ig-like domains D7->D1,
    bent conformation exposing VLA-4 integrin sites at D4 & D1) plus basal glycocalyx stalk.
    Anchored at y=0, extending along +Y (~0.22 tall) to replace `ConeGeometry(0.042, 0.17, 6)`."""
    reset_scene()
    bm = bmesh.new()

    # Basal endothelial anchor disc embedded cleanly in tunica intima
    add_uv_sphere(bm, (0.0, 0.0, 0.0), 0.030, 8, 5, scale_xyz=(1.35, 0.55, 1.35))

    # 7 sequential bowed Ig-like domains (D7 basal -> D1 apical integrin-binding tip)
    pts = [
        (0.000, 0.024, 0.000),   # D7
        (0.008, 0.056, 0.004),   # D6
        (0.012, 0.088, 0.008),   # D5
        (0.004, 0.120, 0.002),   # D4 (VLA-4 binding site)
        (-0.010, 0.150, -0.006), # D3
        (-0.022, 0.180, -0.010), # D2
        (-0.032, 0.210, -0.008), # D1 (primary VLA-4 binding domain)
    ]
    for i, p in enumerate(pts):
        # Oval Ig-fold domain bead
        is_binding = i in (3, 6)
        r_dom = 0.022 if is_binding else 0.017
        add_uv_sphere(bm, p, r_dom, 8, 6, scale_xyz=(0.88, 1.28, 0.88))
        if i > 0:
            add_filleted_bond(bm, pts[i - 1], p, radius=0.008, flare=1.35, rings=2, segs=6)

    # Secondary paired glycocalyx branch simulating clustered endothelial adhesion raft
    branch = [
        (0.022, 0.032, -0.014),
        (0.034, 0.072, -0.022),
        (0.042, 0.112, -0.016),
    ]
    add_filleted_bond(bm, (0.0, 0.010, 0.0), branch[0], radius=0.007, flare=1.3, rings=2, segs=6)
    for i, p in enumerate(branch):
        add_uv_sphere(bm, p, 0.014, 7, 5, scale_xyz=(0.9, 1.2, 0.9))
        if i > 0:
            add_filleted_bond(bm, branch[i - 1], p, radius=0.006, flare=1.3, rings=2, segs=6)

    obj = bm_to_object("vcam1_tuft", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.18, min_ao=0.64)
    out_path = os.path.join(OUT_DIR, "adhesion_vcam1_tuft.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = [
        build_rbc_evans_fung(),
        build_leukocyte_neutrophil(),
        build_platelet_discoid(),
        build_vcam1_adhesion_tuft(),
    ]

    total_raw = 0
    total_gz = 0
    for a in assets:
        total_raw += a["bytes"]
        with open(os.path.join(OUT_DIR, a["file"]), "rb") as f:
            a["gzipBytes"] = len(gzip.compress(f.read(), compresslevel=6))
        total_gz += a["gzipBytes"]

    manifest = {
        "schema": "sickle-mut-blender-assets/v1",
        "blenderVersion": "5.2.3 LTS",
        "packages": ["A-lumen-agents"],
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": assets,
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(assets)} Paket A GLB assets -> {OUT_DIR}")
    print(f"TOTAL RAW: {total_raw/1024:.1f} KB | TOTAL GZIP: {total_gz/1024:.1f} KB")
    for a in assets:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz  AO={a['aoRange']}")


if __name__ == "__main__":
    main()
