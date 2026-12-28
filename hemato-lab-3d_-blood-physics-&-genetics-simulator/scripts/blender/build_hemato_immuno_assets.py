"""Build HEMATO-LAB 3D Paket B immunology, complement pore & 3-well dish GLB assets
(Blender 5.2.3 LTS headless).

Outputs to public/models/lab/:
- antibody_igg_monomer_hd.glb   (Monomeric IgG Y-antibody: igg_fc_stem + igg_fab_arms)
- antibody_igm_pentamer_hd.glb  (Schematic pentameric IgM, 10 valencies: igm_fc_jchain + igm_fab_arms)
- slide_well_dish_hd.glb        (Beveled anodized optical concavity well rim, r=2.25)
- mac_c5b9_pore_hd.glb          (16-subunit poly-C9 Complement C5b-9 Membrane Attack Complex ring pore)
Updates public/models/lab/manifest.json with combined Paket A + B totals.
"""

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
    add_filleted_bond,
    add_torus_ring,
    add_uv_sphere,
    bake_bvhtree_ao,
    bm_to_object,
    ensure_uv_layer,
    export_glb,
    reset_scene,
    summarize_glb,
    three_to_blender,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../public/models/lab"))


def _append_y_unit(bm_fc, bm_fab, scale=1.0, offset=(0.0, 0.0, 0.0), rot_z=0.0):
    """Appends one Y-shaped antibody monomer into separate Fc and Fab bmeshes (Three.js XY plane)."""
    cz = math.cos(rot_z)
    sz = math.sin(rot_z)
    ox, oy, oz = offset

    def xf(pt):
        px, py, pz = pt[0] * scale, pt[1] * scale, pt[2] * scale
        return (ox + px * cz - py * sz, oy + px * sz + py * cz, oz + pz)

    # Fc stem + CH3/CH2 globular bumps + disulfide hinge
    add_filleted_bond(bm_fc, xf((0.0, -0.28, 0.0)), xf((0.0, 0.0, 0.0)), radius=0.033 * scale, flare=1.22, rings=3, segs=7, collar_bulge=0.14)
    add_uv_sphere(bm_fc, xf((0.0, -0.25, 0.0)), radius=0.044 * scale, segments=7, ring_count=5)
    add_uv_sphere(bm_fab, xf((0.0, 0.015, 0.0)), radius=0.050 * scale, segments=7, ring_count=5)

    # Left & Right Fab arms + paratope variable clamp knuckles
    for side in (-1.0, 1.0):
        ang = side * (math.pi / 4.1)
        ax, ay = math.sin(ang), math.cos(ang)
        tip_arm = (ax * 0.27, ay * 0.27, 0.0)
        add_filleted_bond(bm_fab, xf((0.0, 0.015, 0.0)), xf(tip_arm), radius=0.027 * scale, flare=1.20, rings=3, segs=7, collar_bulge=0.10)
        # Paratope forked tips (V-clamp silhouette)
        for fork in (-1.0, 1.0):
            fang = ang + fork * 0.42
            ftip = (tip_arm[0] + math.sin(fang) * 0.075, tip_arm[1] + math.cos(fang) * 0.075, 0.0)
            add_filleted_bond(bm_fc, xf(tip_arm), xf(ftip), radius=0.016 * scale, flare=1.18, rings=1, segs=5)


def build_igg_monomer():
    reset_scene()
    bm_fc = bmesh.new()
    bm_fab = bmesh.new()
    _append_y_unit(bm_fc, bm_fab, scale=1.15, offset=(0.0, 0.0, 0.0), rot_z=0.0)
    fc_obj = bm_to_object("igg_fc_stem", bm_fc)
    fab_obj = bm_to_object("igg_fab_arms", bm_fab)
    ao = bake_bvhtree_ao([fc_obj, fab_obj], samples=10, max_dist=0.45, min_ao=0.68)
    out_path = os.path.join(OUT_DIR, "antibody_igg_monomer_hd.glb")
    export_glb([fc_obj, fab_obj], out_path)
    info = summarize_glb([fc_obj, fab_obj], out_path)
    info["ao"] = ao
    return info


def build_igm_pentamer():
    reset_scene()
    bm_fc = bmesh.new()
    bm_fab = bmesh.new()
    # Central J-chain ring (schematic PDB:2RCJ core)
    add_torus_ring(bm_fc, (0.0, 0.0, 0.0), major_r=0.14, minor_r=0.025, major_segs=18, minor_segs=6, normal_three=(0.0, 0.0, 1.0))
    for k in range(5):
        ang = (k / 5.0) * 2.0 * math.pi
        ox = math.cos(ang) * 0.25
        oy = math.sin(ang) * 0.25
        _append_y_unit(bm_fc, bm_fab, scale=0.70, offset=(ox, oy, 0.0), rot_z=ang - math.pi / 2.0)
    fc_obj = bm_to_object("igm_fc_jchain", bm_fc)
    fab_obj = bm_to_object("igm_fab_arms", bm_fab)
    ao = bake_bvhtree_ao([fc_obj, fab_obj], samples=10, max_dist=0.45, min_ao=0.68)
    out_path = os.path.join(OUT_DIR, "antibody_igm_pentamer_hd.glb")
    export_glb([fc_obj, fab_obj], out_path)
    info = summarize_glb([fc_obj, fab_obj], out_path)
    info["ao"] = ao
    return info


def build_slide_well_dish():
    """Precision beveled anodized optical well collar centered at origin (r=2.25 in XZ plane)."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    # Profile in (radius, y_height) Three.js coordinates for a crisp double-stepped optical dish collar
    profile = [
        (2.06, -0.06),
        (2.12, 0.01),
        (2.18, 0.085),
        (2.26, 0.115),
        (2.35, 0.095),
        (2.41, 0.02),
        (2.43, -0.06),
        (2.30, -0.085),
        (2.16, -0.085),
    ]
    segs = 48
    rings = []
    for s in range(segs):
        ang = (s / segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        lv = []
        for r, ty in profile:
            lv.append(bm.verts.new(three_to_blender((ca * r, ty, sa * r))))
        rings.append(lv)

    plen = len(profile)
    for s in range(segs):
        sn = (s + 1) % segs
        for pi in range(plen):
            pn = (pi + 1) % plen
            f = bm.faces.new((rings[s][pi], rings[sn][pi], rings[sn][pn], rings[s][pn]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (s / segs, pi / plen)
            f.loops[1][uv_layer].uv = ((s + 1) / segs, pi / plen)
            f.loops[2][uv_layer].uv = ((s + 1) / segs, (pi + 1) / plen)
            f.loops[3][uv_layer].uv = (s / segs, (pi + 1) / plen)

    obj = bm_to_object("slide_well_rim_hd", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.5, min_ao=0.72)
    out_path = os.path.join(OUT_DIR, "slide_well_dish_hd.glb")
    export_glb([obj], out_path)
    info = summarize_glb([obj], out_path)
    info["ao"] = ao
    return info


def build_mac_c5b9_pore():
    """Schematic 16-subunit poly-C9 Complement C5b-9 Membrane Attack Complex ring pore."""
    reset_scene()
    bm = bmesh.new()
    # 16 barrel staves forming the transmembrane cytolytic pore (outer radius ~0.22)
    n_subunits = 16
    for i in range(n_subunits):
        ang = (i / n_subunits) * 2.0 * math.pi
        px = math.cos(ang) * 0.19
        pz = math.sin(ang) * 0.19
        # Slightly flared extracellular crown
        top_x = math.cos(ang) * 0.215
        top_z = math.sin(ang) * 0.215
        add_filleted_bond(bm, (px, -0.055, pz), (top_x, 0.085, top_z), radius=0.025, flare=1.18, rings=2, segs=6)
        add_uv_sphere(bm, (top_x, 0.105, top_z), radius=0.032, segments=6, ring_count=5)
    # Dark connecting basal collar
    add_torus_ring(bm, (0.0, 0.015, 0.0), major_r=0.195, minor_r=0.026, major_segs=20, minor_segs=6, normal_three=(0.0, 1.0, 0.0))

    obj = bm_to_object("mac_c5b9_ring", bm)
    ao = bake_bvhtree_ao([obj], samples=10, max_dist=0.4, min_ao=0.66)
    out_path = os.path.join(OUT_DIR, "mac_c5b9_pore_hd.glb")
    export_glb([obj], out_path)
    info = summarize_glb([obj], out_path)
    info["ao"] = ao
    return info


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    new_entries = [
        build_igg_monomer(),
        build_igm_pentamer(),
        build_slide_well_dish(),
        build_mac_c5b9_pore(),
    ]

    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    existing = []
    if os.path.exists(manifest_path):
        old = json.load(open(manifest_path, "r", encoding="utf-8"))
        new_names = {e["file"] for e in new_entries}
        existing = [e for e in old.get("assets", []) if e["file"] not in new_names]

    all_entries = existing + new_entries
    manifest = {
        "pipeline": "blender-5.2.3-lts-headless",
        "packs": ["A", "B"],
        "assets": all_entries,
        "totalBytes": sum(e["bytes"] for e in all_entries),
        "totalGzipBytes": sum(e["gzipBytes"] for e in all_entries),
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("PAKET B NEW:", json.dumps(new_entries, indent=2))
    print(f"COMBINED A+B: {manifest['totalBytes']/1024:.1f} KB raw | {manifest['totalGzipBytes']/1024:.1f} KB gzip")


if __name__ == "__main__":
    main()
