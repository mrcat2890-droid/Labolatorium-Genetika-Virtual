"""Headless Blender 5.2.3 LTS builder for GEN-OS 3D Bio-Core Paket A (core DNA/RNA assets).

Run via:
    blender --background --python scripts/blender/build_dna_core_assets.py
or:
    npm run build:blender

Coordinates are locked 1:1 with `src/three/dnaGeometries.ts` (`buildBaseTemplate` &
`getLocalNucleotideAtoms`) so Watson-Crick H-bond distances, glycosidic anchor C1'->N9/N1,
and MeasurementTool (Å/nm) remain pixel-and-Angstrom accurate.
"""

import gzip
import json
import os
import sys
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common_bmesh import (
    add_badge_medallion,
    add_beveled_polygon_plate,
    add_double_bond_hint,
    add_filleted_bond,
    add_uv_sphere,
    bake_bvhtree_ao,
    bm_to_object,
    export_glb,
    reset_scene,
    summarize_glb,
)

APP_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(APP_ROOT, "public", "models", "lab")

# Balanced mobile-friendly + studio-grade segment counts (~1.4k-2.6k tris/base, ~180 KB gzip total)
SEG_ATOM_U = 12
SEG_ATOM_V = 8
SEG_H_U = 8
SEG_H_V = 6
SEG_BOND = 8
RINGS_BOND = 4

NODE_R = 0.152
SUB_R = 0.172
H_R = 0.110
BOND_R = 0.068
THIN_BOND_R = 0.048


def build_base_asset(base_type):
    """Builds a sculpted nucleotide base (A, T, G, C, or U) with separate material slots:
    - frame_C: carbon atoms, ring/glycosidic filleted bonds (aromatic C=C/C=N sculpted double hints!)
    - atoms_N: nitrogen spheres
    - atoms_O: oxygen spheres + carbonyl C=O twin filleted bond
    - atoms_H: hydrogen spheres + N-H filleted bond
    - ring_fill: chamfered beveled aromatic pi-stacking plate
    - badge_mount: chamfered medallion with [0..1] planar UVs on both faces
    """
    reset_scene()
    is_purine = base_type in ("A", "G")
    z0 = 1.48

    bm_frame = bmesh.new()
    bm_n = bmesh.new()
    bm_o = bmesh.new()
    bm_h = bmesh.new()
    bm_fill = bmesh.new()
    bm_badge = bmesh.new()

    # Glycosidic bond C1' (-0.12, 0, 1.05) -> N9/N1 (0, 0, 1.48)
    add_filleted_bond(
        bm_frame,
        (-0.12, 0.0, 1.05),
        (0.0, 0.0, z0),
        radius=0.076,
        flare=1.38,
        rings=RINGS_BOND,
        segs=SEG_BOND,
        collar_bulge=0.06,
    )

    if is_purine:
        imi = [
            ((0.0, 0.0, z0 + 0.0), "N"),
            ((-0.58, 0.0, z0 + 0.36), "C"),
            ((-0.36, 0.0, z0 + 0.98), "N"),
            ((0.34, 0.0, z0 + 0.98), "C"),
            ((0.54, 0.0, z0 + 0.36), "C"),
        ]
        pyr = [
            ((0.34, 0.0, z0 + 0.98), "C"),
            ((-0.06, 0.0, z0 + 1.62), "C"),
            ((0.42, 0.0, z0 + 2.12), "N"),
            ((1.14, 0.0, z0 + 1.96), "C"),
            ((1.22, 0.0, z0 + 1.28), "N"),
            ((0.54, 0.0, z0 + 0.36), "C"),
        ]

        # Imidazole ring (C8=N7 double bond)
        for k in range(len(imi)):
            p, el = imi[k]
            np_, _ = imi[(k + 1) % len(imi)]
            add_uv_sphere(bm_n if el == "N" else bm_frame, p, NODE_R, SEG_ATOM_U, SEG_ATOM_V)
            if k == 1:
                add_double_bond_hint(bm_frame, p, np_, radius=0.036, offset=0.044, segs=8)
            else:
                add_filleted_bond(bm_frame, p, np_, radius=BOND_R, flare=1.40, rings=RINGS_BOND, segs=SEG_BOND)

        # Pyrimidine ring of purine
        for k in range(len(pyr)):
            p, el = pyr[k]
            np_, _ = pyr[(k + 1) % len(pyr)]
            if 0 < k < 5:
                add_uv_sphere(bm_n if el == "N" else bm_frame, p, NODE_R, SEG_ATOM_U, SEG_ATOM_V)
            if k != 5:
                # Subtle aromatic double bond hints on C6=N1 (A) or N3=C2 (A/G)
                is_dbl = (base_type == "A" and k in (1, 3)) or (base_type == "G" and k == 3)
                if is_dbl:
                    add_double_bond_hint(bm_frame, p, np_, radius=0.036, offset=0.044, segs=8)
                else:
                    add_filleted_bond(bm_frame, p, np_, radius=BOND_R, flare=1.40, rings=RINGS_BOND, segs=SEG_BOND)

        add_beveled_polygon_plate(
            bm_fill,
            [(0.0, z0), (-0.58, z0 + 0.36), (-0.36, z0 + 0.98), (0.34, z0 + 0.98), (0.54, z0 + 0.36)],
            thickness=0.064,
            bevel=0.015,
            inset_scale=0.92,
        )
        add_beveled_polygon_plate(
            bm_fill,
            [(0.34, z0 + 0.98), (-0.06, z0 + 1.62), (0.42, z0 + 2.12), (1.14, z0 + 1.96), (1.22, z0 + 1.28), (0.54, z0 + 0.36)],
            thickness=0.064,
            bevel=0.015,
            inset_scale=0.93,
        )

        c6 = pyr[1][0]
        n1 = pyr[2][0]
        c2 = pyr[3][0]
        if base_type == "A":
            n6 = (-0.46, 0.0, z0 + 2.08)
            h1 = (-0.22, 0.0, z0 + 2.38)
            h2 = (-0.84, 0.0, z0 + 2.04)
            add_filleted_bond(bm_frame, c6, n6, radius=BOND_R, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)
            add_uv_sphere(bm_n, n6, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            add_filleted_bond(bm_h, n6, h1, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_filleted_bond(bm_h, n6, h2, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_uv_sphere(bm_h, h1, H_R, SEG_H_U, SEG_H_V)
            add_uv_sphere(bm_h, h2, H_R, SEG_H_U, SEG_H_V)
        else:
            o6 = (-0.46, 0.0, z0 + 2.08)
            add_double_bond_hint(bm_o, c6, o6, radius=0.036, offset=0.042, segs=8)
            add_uv_sphere(bm_o, o6, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            h1 = (0.32, 0.0, z0 + 2.46)
            add_filleted_bond(bm_h, n1, h1, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_uv_sphere(bm_h, h1, H_R, SEG_H_U, SEG_H_V)
            n2 = (1.52, 0.0, z0 + 2.38)
            h2 = (1.30, 0.0, z0 + 2.66)
            add_filleted_bond(bm_frame, c2, n2, radius=BOND_R, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)
            add_uv_sphere(bm_n, n2, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            add_filleted_bond(bm_h, n2, h2, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_uv_sphere(bm_h, h2, H_R, SEG_H_U, SEG_H_V)
        badge_pos = (0.56, 0.0, z0 + 1.38)
    else:
        hex_ring = [
            ((0.0, 0.0, z0 + 0.0), "N"),
            ((-0.60, 0.0, z0 + 0.36), "C"),
            ((-0.60, 0.0, z0 + 1.08), "C"),
            ((0.0, 0.0, z0 + 1.46), "C"),
            ((0.60, 0.0, z0 + 1.08), "N"),
            ((0.60, 0.0, z0 + 0.36), "C"),
        ]
        for k in range(len(hex_ring)):
            p, el = hex_ring[k]
            np_, _ = hex_ring[(k + 1) % len(hex_ring)]
            add_uv_sphere(bm_n if el == "N" else bm_frame, p, NODE_R, SEG_ATOM_U, SEG_ATOM_V)
            # C5=C6 double bond in all pyrimidines; N3=C4 in Cytosine
            is_dbl = (k == 1) or (base_type == "C" and k == 3)
            if is_dbl:
                add_double_bond_hint(bm_frame, p, np_, radius=0.036, offset=0.044, segs=8)
            else:
                add_filleted_bond(bm_frame, p, np_, radius=BOND_R, flare=1.40, rings=RINGS_BOND, segs=SEG_BOND)

        add_beveled_polygon_plate(
            bm_fill,
            [(0.0, z0), (-0.60, z0 + 0.36), (-0.60, z0 + 1.08), (0.0, z0 + 1.46), (0.60, z0 + 1.08), (0.60, z0 + 0.36)],
            thickness=0.064,
            bevel=0.015,
            inset_scale=0.92,
        )

        c5 = hex_ring[2][0]
        c4 = hex_ring[3][0]
        n3 = hex_ring[4][0]
        c2 = hex_ring[5][0]
        o2 = (1.08, 0.0, z0 + 0.14)
        add_double_bond_hint(bm_o, c2, o2, radius=0.034, offset=0.040, segs=8)
        add_uv_sphere(bm_o, o2, SUB_R, SEG_ATOM_U, SEG_ATOM_V)

        if base_type in ("T", "U"):
            o4 = (-0.08, 0.0, z0 + 1.98)
            add_double_bond_hint(bm_o, c4, o4, radius=0.036, offset=0.042, segs=8)
            add_uv_sphere(bm_o, o4, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            h3 = (0.92, 0.0, z0 + 1.36)
            add_filleted_bond(bm_h, n3, h3, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_uv_sphere(bm_h, h3, H_R, SEG_H_U, SEG_H_V)
            if base_type == "T":
                c5m = (-1.14, 0.0, z0 + 1.38)
                add_filleted_bond(bm_frame, c5, c5m, radius=BOND_R, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)
                add_uv_sphere(bm_frame, c5m, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            else:
                # Uracil lacks C5-methyl; place compact C5-H hydrogen
                h5 = (-0.98, 0.0, z0 + 1.30)
                add_filleted_bond(bm_h, c5, h5, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
                add_uv_sphere(bm_h, h5, H_R, SEG_H_U, SEG_H_V)
        else:
            n4 = (-0.08, 0.0, z0 + 1.98)
            h4 = (0.16, 0.0, z0 + 2.28)
            add_filleted_bond(bm_frame, c4, n4, radius=BOND_R, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)
            add_uv_sphere(bm_n, n4, SUB_R, SEG_ATOM_U, SEG_ATOM_V)
            add_filleted_bond(bm_h, n4, h4, radius=THIN_BOND_R, flare=1.35, rings=4, segs=8)
            add_uv_sphere(bm_h, h4, H_R, SEG_H_U, SEG_H_V)
        badge_pos = (0.0, 0.0, z0 + 0.73)

    add_badge_medallion(bm_badge, badge_pos, radius=0.275, thickness=0.072, bevel=0.012, segs=22)

    objs = [
        bm_to_object("frame_C", bm_frame),
        bm_to_object("atoms_N", bm_n),
        bm_to_object("atoms_O", bm_o),
        bm_to_object("atoms_H", bm_h),
        bm_to_object("ring_fill", bm_fill),
        bm_to_object("badge_mount", bm_badge),
    ]

    # Bake true hemisphere AO using all submeshes of this nucleotide as occluders
    ao_stats = bake_bvhtree_ao(objs, occluder_objs=objs, samples=16, max_dist=1.4, min_ao=0.52)

    out_path = os.path.join(OUT_DIR, f"nucleotide_{base_type}.glb")
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao_stats["min"], 3), round(ao_stats["max"], 3)]
    meta["badgeCenterThree"] = [round(x, 4) for x in badge_pos]
    return meta


def build_sugar_asset(variant):
    """Builds pentose furanose sugar with accurate envelope puckering:
    - c2endo: canonical B-DNA / Z-DNA deoxyribose (C2' puckered toward C5'/+Y)
    - c3endo: canonical A-DNA deoxyribose (C3' puckered toward C5'/-Y flip)
    - ribose_rna: RNA ribose (C3'-endo + 2'-OH oxygen & hydrogen substituent!)
    Anchors C1'=(-0.12,0,1.05), O5'=(0.14,0.10,-0.05), C5'=(0.22,0.04,0.14) stay exact.
    """
    reset_scene()
    bm_frame = bmesh.new()
    bm_o = bmesh.new()
    bm_fill = bmesh.new()

    o5p = (0.14, 0.10, -0.05)
    c5p = (0.22, 0.04, 0.14)

    if variant == "c2endo":
        c1p = (-0.12, 0.0, 1.05)
        c2p = (0.42, 0.18, 0.92)   # C2'-endo raised clearly toward +Y (C5' side)
        c3p = (0.56, -0.09, 0.52)  # C3' slightly down
        c4p = (0.24, -0.04, 0.36)
        o4p = (-0.22, 0.01, 0.62)
        filename = "sugar_deoxyribose_c2endo.glb"
    elif variant == "c3endo":
        c1p = (-0.12, 0.0, 1.05)
        c2p = (0.42, -0.10, 0.92)  # C2' drops down
        c3p = (0.56, 0.19, 0.52)   # C3'-endo raised clearly toward +Y (C5' side)
        c4p = (0.24, -0.02, 0.36)
        o4p = (-0.22, 0.01, 0.62)
        filename = "sugar_deoxyribose_c3endo.glb"
    else:
        # RNA ribose (C3'-endo + 2'-OH group)
        c1p = (-0.12, 0.0, 1.05)
        c2p = (0.42, -0.10, 0.92)
        c3p = (0.56, 0.19, 0.52)
        c4p = (0.24, -0.02, 0.36)
        o4p = (-0.22, 0.01, 0.62)
        filename = "sugar_ribose_rna.glb"

    verts = [c1p, c2p, c3p, c4p, o4p]
    for k in range(5):
        curr = verts[k]
        nxt = verts[(k + 1) % 5]
        add_uv_sphere(bm_o if k == 4 else bm_frame, curr, 0.148, SEG_ATOM_U, SEG_ATOM_V)
        add_filleted_bond(bm_frame, curr, nxt, radius=0.052, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)

    add_uv_sphere(bm_frame, c5p, 0.148, SEG_ATOM_U, SEG_ATOM_V)
    add_filleted_bond(bm_frame, o5p, c5p, radius=0.052, flare=1.40, rings=RINGS_BOND, segs=SEG_BOND)
    add_filleted_bond(bm_frame, c5p, c4p, radius=0.052, flare=1.40, rings=RINGS_BOND, segs=SEG_BOND)

    if variant == "ribose_rna":
        o2p = (0.72, -0.26, 1.12)
        add_filleted_bond(bm_o, c2p, o2p, radius=0.048, flare=1.38, rings=4, segs=8)
        add_uv_sphere(bm_o, o2p, 0.155, SEG_ATOM_U, SEG_ATOM_V)

    avg_y = sum(v[1] for v in verts) / 5.0
    add_beveled_polygon_plate(
        bm_fill,
        [(v[0], v[2]) for v in verts],
        y_center=avg_y,
        thickness=0.048,
        bevel=0.012,
        inset_scale=0.91,
    )

    objs = [
        bm_to_object("sugar_frame", bm_frame),
        bm_to_object("sugar_O", bm_o),
        bm_to_object("sugar_fill", bm_fill),
    ]
    ao_stats = bake_bvhtree_ao(objs, occluder_objs=objs, samples=16, max_dist=1.2, min_ao=0.55)
    out_path = os.path.join(OUT_DIR, filename)
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao_stats["min"], 3), round(ao_stats["max"], 3)]
    return meta


def build_phosphate_asset():
    """Builds sculpted tetrahedral anionic PO4- group anchored identically to dnaGeometries.ts."""
    reset_scene()
    bm_center = bmesh.new()
    bm_o = bmesh.new()

    p_pos = (0.0, 0.36, -0.32)
    o1p = (-0.38, 0.58, -0.58)
    o2p = (0.38, 0.58, -0.58)
    o5p = (0.14, 0.10, -0.05)

    add_uv_sphere(bm_center, p_pos, 0.285, 18, 12)
    add_filleted_bond(
        bm_center, p_pos, o5p, radius=0.058, flare=1.45, rings=RINGS_BOND, segs=SEG_BOND, collar_bulge=0.10
    )
    add_uv_sphere(bm_o, o1p, 0.185, SEG_ATOM_U, SEG_ATOM_V)
    add_uv_sphere(bm_o, o2p, 0.185, SEG_ATOM_U, SEG_ATOM_V)
    add_filleted_bond(bm_o, p_pos, o1p, radius=0.052, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)
    add_filleted_bond(bm_o, p_pos, o2p, radius=0.052, flare=1.42, rings=RINGS_BOND, segs=SEG_BOND)

    objs = [
        bm_to_object("phosphate_center", bm_center),
        bm_to_object("phosphate_O", bm_o),
    ]
    ao_stats = bake_bvhtree_ao(objs, occluder_objs=objs, samples=16, max_dist=1.2, min_ao=0.56)
    out_path = os.path.join(OUT_DIR, "phosphate_group.glb")
    export_glb(objs, out_path)
    meta = summarize_glb(objs, out_path)
    meta["aoRange"] = [round(ao_stats["min"], 3), round(ao_stats["max"], 3)]
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = []
    for b in ("A", "T", "G", "C", "U"):
        assets.append(build_base_asset(b))
    for v in ("c2endo", "c3endo", "ribose_rna"):
        assets.append(build_sugar_asset(v))
    assets.append(build_phosphate_asset())

    total_raw = 0
    total_gz = 0
    for a in assets:
        total_raw += a["bytes"]
        with open(os.path.join(OUT_DIR, a["file"]), "rb") as f:
            a["gzipBytes"] = len(gzip.compress(f.read(), compresslevel=6))
        total_gz += a["gzipBytes"]

    manifest = {
        "schema": "genos-dna-blender-assets/v1",
        "blenderVersion": "5.2.3 LTS",
        "package": "A-core",
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": assets,
    }
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(assets)} GLB assets -> {OUT_DIR}")
    print(f"TOTAL RAW: {total_raw/1024:.1f} KB | TOTAL GZIP: {total_gz/1024:.1f} KB")
    for a in assets:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz  AO={a['aoRange']}")


if __name__ == "__main__":
    main()
