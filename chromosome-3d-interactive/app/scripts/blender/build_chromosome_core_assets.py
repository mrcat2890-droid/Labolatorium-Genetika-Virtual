"""Generates KROMO-LAB 3D Paket A core Blender 5.2.3 LTS HD GLB assets + manifest.json.

Run headless:
    blender --background --python scripts/blender/build_chromosome_core_assets.py
"""

import gzip
import json
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bmesh
from mathutils import Vector

from common_bmesh import (
    add_swept_tube_three,
    add_uv_sphere_three,
    bake_bvhtree_ao,
    bm_to_object,
    ensure_uv_layer,
    export_glb,
    reset_scene,
    summarize_glb,
    three_to_blender,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models", "lab"))


def build_chromatid_arm_looped():
    """Unit straight chromatin-loop bottle-brush arm (Three.js Y in [0, 1], base R ≈ 1.0).
    UV.y runs 0 (centromere) -> 1 (telomere) so dynamic G-band textures map 1:1.
    Deformed dynamically along p/q CatmullRomCurve3 in Three.js for flexible anaphase & mutations!
    """
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    stacks = 42
    segs = 30
    rings = []

    for i in range(stacks + 1):
        t = i / stacks
        # Smooth organic capsule taper so even ultra-short acrocentric p-arms round gracefully below NOR
        if t < 0.16:
            profile = 0.54 + 0.46 * math.sin((t / 0.16) * (math.pi / 2.0))
        elif t > 0.78:
            u_tip = (t - 0.78) / 0.22
            profile = 0.56 + 0.44 * math.cos(u_tip * (math.pi / 2.0)) ** 0.85
        else:
            profile = 1.0

        loop_verts = []
        for j in range(segs):
            u = j / segs
            theta = u * 2.0 * math.pi
            # Multi-harmonic SEM chromatin loop clusters (helical bottle-brush ridges, Maeshima 2016)
            lobe_a = math.sin(theta * 7.0 + t * 28.0) * 0.44
            lobe_b = math.cos(theta * 11.0 - t * 44.0) * 0.30
            lobe_c = math.sin(theta * 5.0 - t * 18.0 + 0.8) * 0.26
            bead_row = max(0.0, math.sin(theta * 9.0 + math.sin(t * 32.0) * 1.1)) * 0.22
            # Subtle helical constriction bands suggesting nested condensin I/II loops
            tier_pinch = math.sin(t * 10.0 * math.pi) * 0.055

            relief = 0.125 * (lobe_a + lobe_b + lobe_c) + 0.095 * bead_row + tier_pinch
            # Smooth relief attenuation right at t=0 and t=1 seams
            seam_fade = math.sin(min(1.0, max(0.0, t)) * math.pi) ** 0.35
            r = max(0.32, profile * (1.0 + relief * seam_fade))

            tx = math.cos(theta) * r
            ty = t
            tz = math.sin(theta) * r
            loop_verts.append(bm.verts.new(three_to_blender((tx, ty, tz))))
        rings.append(loop_verts)

    for i in range(stacks):
        r0 = rings[i]
        r1 = rings[i + 1]
        v0 = i / stacks
        v1 = (i + 1) / stacks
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

    # Rounded end caps
    for idx, flip in ((0, True), (-1, False)):
        ring = rings[idx]
        center_v = bm.verts.new(three_to_blender((0.0, 0.0 if flip else 1.0, 0.0)))
        for j in range(segs):
            jn = (j + 1) % segs
            verts = (ring[jn], ring[j], center_v) if flip else (ring[j], ring[jn], center_v)
            f = bm.faces.new(verts)
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (j / segs, 0.0 if flip else 1.0)

    obj = bm_to_object("chromatid_arm_looped", bm)
    ao = bake_bvhtree_ao([obj], samples=14, max_dist=0.45, min_ao=0.48)
    out = os.path.join(OUT_DIR, "chromatid_arm_looped_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_centromere_cohesin_ring():
    """Tri-partite cohesin ring (SMC1/SMC3-RAD21) lying in YZ plane (normal along X)."""
    reset_scene()
    bm = bmesh.new()

    ring_pts = []
    ring_radii = []
    steps = 44
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        # Slight organic oval + braided coiled-coil thickness variation
        ry = math.cos(ang) * 1.02
        rz = math.sin(ang) * 0.98
        rx = math.sin(ang * 3.0) * 0.045
        ring_pts.append((rx, ry, rz))
        # Thickened ATPase head domains at +/-Y and kleisin latch clasp bulge at +Z
        head_bulge = 0.08 * (math.exp(-((math.sin(ang)) ** 2) * 14.0))
        coil_ripple = 0.022 * math.sin(ang * 12.0)
        ring_radii.append(0.145 + head_bulge + coil_ripple)

    add_swept_tube_three(bm, ring_pts, ring_radii, segs=12, closed=True, twist_turns=2.0)

    # ATPase head dimers (SMC1/SMC3) + RAD21 kleisin bridge clasps
    for sgn in (-1.0, 1.0):
        add_uv_sphere_three(bm, (0.0, sgn * 1.03, 0.0), 0.23, scale_three=(0.9, 1.05, 1.15), segs=14, rings=10)
    add_uv_sphere_three(bm, (0.0, 0.0, 0.99), 0.19, scale_three=(1.15, 1.25, 0.85), segs=12, rings=8)
    add_uv_sphere_three(bm, (0.0, 0.0, -0.99), 0.18, scale_three=(1.1, 1.15, 0.88), segs=12, rings=8)

    obj = bm_to_object("centromere_cohesin_ring", bm)
    ao = bake_bvhtree_ao([obj], samples=16, max_dist=1.0, min_ao=0.45)
    out = os.path.join(OUT_DIR, "centromere_cohesin_ring_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_kinetochore_trilaminar():
    """Trilaminar kinetochore facing +X (base seated near x=0, outer Ndc80 face at x≈0.62)."""
    reset_scene()
    bm = bmesh.new()

    def add_disc_x(x_center, r_base, thickness, dish_curve=0.0, segs=26):
        pts = [
            (x_center - thickness * 0.5, 0.0, 0.0),
            (x_center - thickness * 0.25, 0.0, 0.0),
            (x_center + thickness * 0.25, 0.0, 0.0),
            (x_center + thickness * 0.5, 0.0, 0.0),
        ]
        rads = [r_base * 0.88, r_base * (1.0 + dish_curve), r_base * (0.98 + dish_curve), r_base * 0.82]
        add_swept_tube_three(bm, pts, rads, segs=segs, closed=False, cap_ends=True)

    # Inner plate (CENP-C/T)
    add_disc_x(0.08, 0.80, 0.18, dish_curve=0.04, segs=26)
    # Recessed interzone connecting pillars (6 radial struts)
    for k in range(6):
        ang = (k / 6.0) * 2.0 * math.pi
        py = math.cos(ang) * 0.44
        pz = math.sin(ang) * 0.44
        add_swept_tube_three(bm, [(0.14, py, pz), (0.36, py * 0.92, pz * 0.92)], [0.08, 0.07], segs=8, cap_ends=False)
    # Outer plate (KMN network)
    add_disc_x(0.40, 0.68, 0.18, dish_curve=0.06, segs=26)
    # Outer corona collar ring
    collar_pts = [(0.45, math.cos(i / 28 * 2 * math.pi) * 0.64, math.sin(i / 28 * 2 * math.pi) * 0.64) for i in range(28)]
    add_swept_tube_three(bm, collar_pts, 0.065, segs=8, closed=True)
    # Radiating Ndc80 fibril nubs (microtubule attachment ports)
    for k in range(8):
        ang = (k / 8.0) * 2.0 * math.pi
        py = math.cos(ang) * 0.36
        pz = math.sin(ang) * 0.36
        add_swept_tube_three(bm, [(0.46, py, pz), (0.64, py * 1.12, pz * 1.12)], [0.065, 0.045], segs=8, cap_ends=True)
    add_uv_sphere_three(bm, (0.56, 0.0, 0.0), 0.14, scale_three=(0.95, 1.0, 1.0), segs=12, rings=8)

    obj = bm_to_object("kinetochore_trilaminar", bm)
    ao = bake_bvhtree_ao([obj], samples=16, max_dist=0.75, min_ao=0.44)
    out = os.path.join(OUT_DIR, "kinetochore_trilaminar_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_telomere_tloop_cap():
    """Shelterin collar (TRF1/TRF2) + folded T-loop arch seated at y=0, capping toward +Y."""
    reset_scene()
    bm = bmesh.new()

    # Rounded protective terminal dome
    add_uv_sphere_three(bm, (0.0, 0.22, 0.0), 0.90, scale_three=(1.02, 0.56, 1.02), segs=22, rings=12)

    # Shelterin ring collar around the chromatid end
    collar_pts = []
    collar_r = []
    steps = 32
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        collar_pts.append((math.cos(ang) * 0.93, 0.05 + math.sin(ang * 4.0) * 0.03, math.sin(ang) * 0.93))
        collar_r.append(0.11 + 0.03 * math.cos(ang * 6.0))
    add_swept_tube_three(bm, collar_pts, collar_r, segs=10, closed=True)

    # Sculpted folded T-loop lasso weaving across the cap crown
    tloop_pts = []
    tloop_r = []
    t_steps = 36
    for i in range(t_steps):
        ang = (i / t_steps) * 2.0 * math.pi
        rx = math.cos(ang) * 0.62
        rz = math.sin(ang) * 0.44
        ry = 0.56 + math.sin(ang * 2.0) * 0.14 + math.cos(ang) * 0.08
        tloop_pts.append((rx, ry, rz))
        tloop_r.append(0.095 + 0.015 * math.sin(ang * 5.0))
    add_swept_tube_three(bm, tloop_pts, tloop_r, segs=10, closed=True)

    # Shelterin TRF2 bead dimers clamping the T-loop invasion junction
    add_uv_sphere_three(bm, (0.58, 0.48, 0.12), 0.17, segs=12, rings=8)
    add_uv_sphere_three(bm, (-0.54, 0.52, -0.14), 0.16, segs=12, rings=8)

    obj = bm_to_object("telomere_tloop_cap", bm)
    ao = bake_bvhtree_ao([obj], samples=16, max_dist=0.9, min_ao=0.46)
    out = os.path.join(OUT_DIR, "telomere_tloop_cap_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_nor_satellite_stalk():
    """Secondary constriction NOR stalk (y: 0 -> 1.35) + organic trabant satellite (y: 1.35 -> 2.45)."""
    reset_scene()
    bm = bmesh.new()

    # Twin braided rDNA stalk filaments climbing from p-arm tip to satellite
    for phase in (0.0, math.pi):
        pts = []
        rads = []
        for i in range(20):
            t = i / 19.0
            ang = t * 2.2 * math.pi + phase
            sway = 0.12 * math.sin(t * math.pi)
            pts.append((math.cos(ang) * sway, t * 1.48, math.sin(ang) * sway))
            rads.append(0.115 + 0.025 * math.sin(t * math.pi))
        add_swept_tube_three(bm, pts, rads, segs=8, cap_ends=True)

    # Base constriction collar anchoring onto p-arm
    base_ring = [(math.cos(i / 20 * 2 * math.pi) * 0.34, 0.06, math.sin(i / 20 * 2 * math.pi) * 0.34) for i in range(20)]
    add_swept_tube_three(bm, base_ring, 0.08, segs=8, closed=True)

    # Organic lobulated trabant satellite body perched cleanly on stalk top
    add_uv_sphere_three(bm, (0.0, 1.88, 0.0), 0.56, scale_three=(1.08, 0.96, 0.95), segs=22, rings=14)
    for k in range(6):
        ang = (k / 6.0) * 2.0 * math.pi
        add_uv_sphere_three(
            bm,
            (math.cos(ang) * 0.34, 1.86 + math.sin(ang * 2.0) * 0.14, math.sin(ang) * 0.32),
            0.27,
            segs=12,
            rings=8,
        )

    obj = bm_to_object("nor_satellite_stalk", bm)
    ao = bake_bvhtree_ao([obj], samples=14, max_dist=0.95, min_ao=0.46)
    out = os.path.join(OUT_DIR, "nor_satellite_stalk_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    builders = [
        ("chromatid_arm_looped_hd", build_chromatid_arm_looped),
        ("centromere_cohesin_ring_hd", build_centromere_cohesin_ring),
        ("kinetochore_trilaminar_hd", build_kinetochore_trilaminar),
        ("telomere_tloop_cap_hd", build_telomere_tloop_cap),
        ("nor_satellite_stalk_hd", build_nor_satellite_stalk),
    ]
    assets = []
    total_raw = 0
    total_gz = 0
    for key, fn in builders:
        info = fn()
        info["key"] = key
        raw_path = os.path.join(OUT_DIR, info["file"])
        gz_bytes = len(gzip.compress(open(raw_path, "rb").read(), compresslevel=9))
        info["gzipBytes"] = gz_bytes
        total_raw += info["bytes"]
        total_gz += gz_bytes
        assets.append(info)
        print(f"[OK] {info['file']}: {info['tris']} tris, {info['bytes']} B raw, {gz_bytes} B gz, AO={info['ao']}")

    manifest = {
        "version": "3.0.0-alpha.1",
        "blender": "5.2.3 LTS",
        "suite": "Paket A — Chromosome Core HD",
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": assets,
    }
    mpath = os.path.join(OUT_DIR, "manifest.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"[MANIFEST] {mpath} | total={total_raw} B raw ({total_gz/1024:.1f} KB gz)")


if __name__ == "__main__":
    main()
