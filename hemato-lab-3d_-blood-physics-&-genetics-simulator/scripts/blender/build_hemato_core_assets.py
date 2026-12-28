"""Build HEMATO-LAB 3D Paket A core cellular & epitope GLB assets (Blender 5.2.3 LTS headless).

Outputs to public/models/lab/:
- rbc_evans_fung_hd.glb          (Evans & Fung 1972 biconcave discoid, R0=1.0, BVHTree AO)
- antigen_a_galnac_hd.glb        (H-stalk + beveled 5-sided GalNAc crystal pyramid ▲)
- antigen_b_dgal_hd.glb          (H-stalk + beveled D-Galactose pyranose hexagon ⬡)
- antigen_d_rhd_complex_hd.glb   (12-helix RhD rosette + beveled extracellular dome ●)
- manifest.json
"""

import json
import math
import os
import sys
import bmesh
from mathutils import Vector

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

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../public/models/lab"))


def build_rbc_evans_fung(radial_steps=18, segs=36):
    """Exact Evans & Fung (1972) profile matching src/three/proceduralModels.ts (R0 = 1.0)."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    R0 = 1.0
    C0 = 0.1035805
    C2 = 1.0012695
    C4 = -0.561381

    def half_thickness(r_ratio):
        r2 = r_ratio * r_ratio
        r4 = r2 * r2
        env = math.sqrt(max(0.0, 1.0 - r2))
        return R0 * env * (C0 + C2 * r2 + C4 * r4)

    top_pole = bm.verts.new(three_to_blender((0.0, abs(half_thickness(0.0)), 0.0)))
    bot_pole = bm.verts.new(three_to_blender((0.0, -abs(half_thickness(0.0)), 0.0)))

    rings = []
    for i in range(1, radial_steps):
        theta = (i / radial_steps) * math.pi
        r_ratio = math.sin(theta)
        sign_y = 1.0 if math.cos(theta) >= 0.0 else -1.0
        ty = sign_y * abs(half_thickness(r_ratio))
        rad = r_ratio * R0
        lv = []
        for s in range(segs):
            ang = (s / segs) * 2.0 * math.pi
            lv.append(bm.verts.new(three_to_blender((math.cos(ang) * rad, ty, math.sin(ang) * rad))))
        rings.append((lv, i / radial_steps))

    # Top cap fan
    first_ring, v_t1 = rings[0]
    for s in range(segs):
        sn = (s + 1) % segs
        f = bm.faces.new((top_pole, first_ring[sn], first_ring[s]))
        f.smooth = True
        f.loops[0][uv_layer].uv = (0.5, 0.5)
        ang_n = ((s + 1) / segs) * 2.0 * math.pi
        ang_s = (s / segs) * 2.0 * math.pi
        f.loops[1][uv_layer].uv = (0.5 + 0.45 * math.cos(ang_n) * v_t1, 0.5 + 0.45 * math.sin(ang_n) * v_t1)
        f.loops[2][uv_layer].uv = (0.5 + 0.45 * math.cos(ang_s) * v_t1, 0.5 + 0.45 * math.sin(ang_s) * v_t1)

    # Quad strips
    for ri in range(len(rings) - 1):
        r0, vt0 = rings[ri]
        r1, vt1 = rings[ri + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (s / segs, vt0)
            f.loops[1][uv_layer].uv = ((s + 1) / segs, vt0)
            f.loops[2][uv_layer].uv = ((s + 1) / segs, vt1)
            f.loops[3][uv_layer].uv = (s / segs, vt1)

    # Bottom cap fan
    last_ring, _ = rings[-1]
    for s in range(segs):
        sn = (s + 1) % segs
        f = bm.faces.new((bot_pole, last_ring[s], last_ring[sn]))
        f.smooth = True
        f.loops[0][uv_layer].uv = (0.5, 0.5)
        f.loops[1][uv_layer].uv = (s / segs, 1.0)
        f.loops[2][uv_layer].uv = ((s + 1) / segs, 1.0)

    obj = bm_to_object("rbc_evans_fung_hd", bm)
    ao = bake_bvhtree_ao([obj], samples=18, max_dist=1.1, min_ao=0.66)
    out_path = os.path.join(OUT_DIR, "rbc_evans_fung_hd.glb")
    export_glb([obj], out_path)
    info = summarize_glb([obj], out_path)
    info["ao"] = ao
    return info


def _build_sugar_stalk(name):
    bm = bmesh.new()
    # Slightly flared base anchored inside membrane + small H-antigen fucose branch knob
    add_filleted_bond(bm, (0.0, -0.015, 0.0), (0.0, 0.148, 0.0), radius=0.016, flare=1.32, rings=4, segs=8, collar_bulge=0.14)
    add_uv_sphere(bm, (0.022, 0.095, 0.0), radius=0.016, segments=8, ring_count=6)
    return bm_to_object(name, bm)


def build_antigen_a_galnac():
    """H-stalk + beveled 5-sided pyramidal GalNAc terminal sugar (distinct ▲ silhouette)."""
    reset_scene()
    stalk = _build_sugar_stalk("ag_a_stalk")

    bm_cap = bmesh.new()
    uv_layer = ensure_uv_layer(bm_cap)
    sides = 5
    base_y, mid_y, tip_y = 0.138, 0.165, 0.258
    r_bot, r_mid = 0.036, 0.066

    bot_c = bm_cap.verts.new(three_to_blender((0.0, base_y, 0.0)))
    ring_b = []
    ring_m = []
    for i in range(sides):
        ang = (i / sides) * 2.0 * math.pi
        ring_b.append(bm_cap.verts.new(three_to_blender((math.cos(ang) * r_bot, base_y, math.sin(ang) * r_bot))))
        ring_m.append(bm_cap.verts.new(three_to_blender((math.cos(ang) * r_mid, mid_y, math.sin(ang) * r_mid))))
    tip = bm_cap.verts.new(three_to_blender((0.0, tip_y, 0.0)))

    for i in range(sides):
        inext = (i + 1) % sides
        fb = bm_cap.faces.new((bot_c, ring_b[i], ring_b[inext]))
        fm = bm_cap.faces.new((ring_b[i], ring_m[i], ring_m[inext], ring_b[inext]))
        ft = bm_cap.faces.new((ring_m[i], tip, ring_m[inext]))
        for f in (fb, fm, ft):
            f.smooth = False
            for li, lp in enumerate(f.loops):
                lp[uv_layer].uv = (i / sides, (li % 2) * 0.8)

    # Slight bevel on crystal edges for crisp specular highlights
    bmesh.ops.bevel(bm_cap, geom=list(bm_cap.edges), offset=0.008, segments=1, affect="EDGES", clamp_overlap=True)
    for f in bm_cap.faces:
        f.smooth = True

    cap = bm_to_object("ag_a_cap", bm_cap)
    ao = bake_bvhtree_ao([stalk, cap], samples=12, max_dist=0.35, min_ao=0.70)
    out_path = os.path.join(OUT_DIR, "antigen_a_galnac_hd.glb")
    export_glb([stalk, cap], out_path)
    info = summarize_glb([stalk, cap], out_path)
    info["ao"] = ao
    return info


def build_antigen_b_dgal():
    """H-stalk + beveled hexagonal D-Galactose pyranose ring (distinct ⬡ silhouette)."""
    reset_scene()
    stalk = _build_sugar_stalk("ag_b_stalk")

    bm_cap = bmesh.new()
    uv_layer = ensure_uv_layer(bm_cap)
    sides = 6
    # Oriented upright in XY plane so hexagonal ⬡ silhouette reads crisply from cell profile
    cy = 0.192
    r_hex = 0.064
    half_z = 0.025

    front_c = bm_cap.verts.new(three_to_blender((0.0, cy, half_z)))
    back_c = bm_cap.verts.new(three_to_blender((0.0, cy, -half_z)))
    rf, rb = [], []
    for i in range(sides):
        ang = (i / sides) * 2.0 * math.pi + math.pi / 6.0
        px = math.cos(ang) * r_hex
        py = cy + math.sin(ang) * r_hex
        rf.append(bm_cap.verts.new(three_to_blender((px, py, half_z))))
        rb.append(bm_cap.verts.new(three_to_blender((px, py, -half_z))))

    for i in range(sides):
        inext = (i + 1) % sides
        ff = bm_cap.faces.new((front_c, rf[i], rf[inext]))
        fb = bm_cap.faces.new((back_c, rb[inext], rb[i]))
        fs = bm_cap.faces.new((rf[i], rb[i], rb[inext], rf[inext]))
        for f in (ff, fb, fs):
            f.smooth = False
            for li, lp in enumerate(f.loops):
                lp[uv_layer].uv = (i / sides, (li % 2) * 0.9)

    bmesh.ops.bevel(bm_cap, geom=list(bm_cap.edges), offset=0.008, segments=1, affect="EDGES", clamp_overlap=True)
    for f in bm_cap.faces:
        f.smooth = True

    cap = bm_to_object("ag_b_cap", bm_cap)
    ao = bake_bvhtree_ao([stalk, cap], samples=12, max_dist=0.35, min_ao=0.70)
    out_path = os.path.join(OUT_DIR, "antigen_b_dgal_hd.glb")
    export_glb([stalk, cap], out_path)
    info = summarize_glb([stalk, cap], out_path)
    info["ao"] = ao
    return info


def build_antigen_d_rhd_complex():
    """12-pass transmembrane RhD helix rosette + smooth extracellular dome (matches y=±0.315 shoulder)."""
    reset_scene()
    bm_hel = bmesh.new()
    # 12 transmembrane helices arranged as 9 outer ring + 3 inner core (schematic 3HD6 RhCG bundle)
    for i in range(9):
        ang = (i / 9.0) * 2.0 * math.pi
        hx = math.cos(ang) * 0.044
        hz = math.sin(ang) * 0.044
        add_filleted_bond(bm_hel, (hx, -0.055, hz), (hx, 0.042, hz), radius=0.015, flare=1.18, rings=2, segs=6)
    for i in range(3):
        ang = (i / 3.0) * 2.0 * math.pi + 0.4
        hx = math.cos(ang) * 0.019
        hz = math.sin(ang) * 0.019
        add_filleted_bond(bm_hel, (hx, -0.052, hz), (hx, 0.048, hz), radius=0.016, flare=1.15, rings=2, segs=6)
    helices = bm_to_object("ag_d_helices", bm_hel)

    bm_dome = bmesh.new()
    # Rounded extracellular RhD epitope dome clearly protruding above the biconcave shoulder
    add_uv_sphere(bm_dome, (0.0, 0.072, 0.0), radius=0.072, segments=14, ring_count=10, scale_xyz=(1.02, 0.86, 1.02))
    # Subtle 3-lobe trimeric crest reminiscent of RhCG/RhD heterotrimer symmetry
    for i in range(3):
        ang = (i / 3.0) * 2.0 * math.pi
        add_uv_sphere(bm_dome, (math.cos(ang) * 0.032, 0.095, math.sin(ang) * 0.032), radius=0.032, segments=10, ring_count=6)
    dome = bm_to_object("ag_d_dome", bm_dome)

    ao = bake_bvhtree_ao([helices, dome], samples=12, max_dist=0.32, min_ao=0.66)
    out_path = os.path.join(OUT_DIR, "antigen_d_rhd_complex_hd.glb")
    export_glb([helices, dome], out_path)
    info = summarize_glb([helices, dome], out_path)
    info["ao"] = ao
    return info


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    entries = [
        build_rbc_evans_fung(),
        build_antigen_a_galnac(),
        build_antigen_b_dgal(),
        build_antigen_d_rhd_complex(),
    ]
    manifest = {
        "pipeline": "blender-5.2.3-lts-headless",
        "pack": "A",
        "assets": entries,
        "totalBytes": sum(e["bytes"] for e in entries),
        "totalGzipBytes": sum(e["gzipBytes"] for e in entries),
    }
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("PAKET A SUMMARY:", json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
