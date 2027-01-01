"""Generates KROMO-LAB 3D Paket B Blender 5.2.3 LTS HD GLB assets + manifest_mitosis.json.

Assets (all zero hardcoded color, BVHTree cavity AO in COLOR_0, Draco-free):
1. centrosome_centriole_pair_hd.glb  — orthogonal 9-triplet mother/daughter centrioles + PCM collar
2. kfiber_microtubule_bundle_hd.glb  — unit X in [0, 1] flared K-fiber microtubule bundle for anaphase scaling
3. condensin_loop_scaffold_hd.glb    — nested SMC2/SMC4 condensin loop collar (Gibcus et al. 2018)

Run headless:
    blender --background --python scripts/blender/build_mitosis_scaffold_assets.py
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

from common_bmesh import (
    add_swept_tube_three,
    add_uv_sphere_three,
    bake_bvhtree_ao,
    bm_to_object,
    export_glb,
    reset_scene,
    summarize_glb,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models", "lab"))


def _add_centriole_barrel(bm, axis="Y", offset=(0.0, 0.0, 0.0), length=1.18, radius=0.33, appendages=False):
    """Adds a 9-triplet pinwheel microtubule centriole barrel oriented along Y or Z."""
    ox, oy, oz = offset
    half_l = length * 0.5
    tilt = math.radians(36.0)

    def xform(lx, ly, lz):
        if axis == "Y":
            return (ox + lx, oy + ly, oz + lz)
        # Rotate Y -> Z so daughter centriole sits orthogonal
        return (ox + lx, oy - lz, oz + ly)

    # 9 radial triplet blades (3 fused slender protofilament rods per blade)
    for k in range(9):
        base_ang = (k / 9.0) * 2.0 * math.pi
        cx = math.cos(base_ang) * radius
        cz = math.sin(base_ang) * radius
        tx = math.cos(base_ang + tilt)
        tz = math.sin(base_ang + tilt)
        for sub in (-1, 0, 1):
            off_r = sub * 0.048
            px = cx + tx * off_r
            pz = cz + tz * off_r
            pts = [
                xform(px, -half_l, pz),
                xform(px * 1.03, 0.0, pz * 1.03),
                xform(px, half_l, pz),
            ]
            add_swept_tube_three(bm, pts, 0.026, segs=6, cap_ends=True)

        # Mother-centriole distal/subdistal appendage pegs anchoring gamma-TuRC rings
        if appendages:
            app_pts = [
                xform(cx * 1.02, half_l * 0.62, cz * 1.02),
                xform(cx * 1.62, half_l * 0.72, cz * 1.62),
            ]
            add_swept_tube_three(bm, app_pts, [0.036, 0.052], segs=6, cap_ends=True)

    # Inner cartwheel central hub + slim proximal ring
    hub_pts = [xform(0.0, -half_l * 0.82, 0.0), xform(0.0, half_l * 0.12, 0.0)]
    add_swept_tube_three(bm, hub_pts, 0.068, segs=8, cap_ends=True)
    ring_pts = [
        xform(math.cos(i / 18 * 2 * math.pi) * (radius * 0.94), -half_l * 0.68, math.sin(i / 18 * 2 * math.pi) * (radius * 0.94))
        for i in range(18)
    ]
    add_swept_tube_three(bm, ring_pts, 0.036, segs=6, closed=True)


def build_centrosome_centriole_pair():
    reset_scene()
    bm = bmesh.new()

    # Mother centriole along Y (with distal appendages) + orthogonal daughter centriole along Z
    _add_centriole_barrel(bm, axis="Y", offset=(0.0, -0.04, -0.08), length=1.22, radius=0.33, appendages=True)
    _add_centriole_barrel(bm, axis="Z", offset=(0.0, 0.24, 0.46), length=1.02, radius=0.31, appendages=False)

    # Subtle pericentriolar scaffold torus linking both centrioles
    pcm_ring = []
    for i in range(28):
        ang = (i / 28.0) * 2.0 * math.pi
        pcm_ring.append((math.sin(ang * 2.0) * 0.14, math.cos(ang) * 0.78 + 0.08, math.sin(ang) * 0.78 + 0.18))
    add_swept_tube_three(bm, pcm_ring, 0.048, segs=7, closed=True)

    obj = bm_to_object("centrosome_centriole_pair", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.85, min_ao=0.44)
    out = os.path.join(OUT_DIR, "centrosome_centriole_pair_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_kfiber_microtubule_bundle():
    """Unit K-fiber bundle along +X: x=0.0 anchors kinetochore outer plate, x=1.0 anchors centrosome pole.
    Rotating Y by PI (positive scale only!) mirrors cleanly for left vs right spindle poles.
    """
    reset_scene()
    bm = bmesh.new()

    strands = 10
    steps = 16
    for s in range(strands):
        base_ang = (s / strands) * 2.0 * math.pi
        pts = []
        rads = []
        # Stagger radial layer slightly for lush protofilament bundle silhouette
        layer = 0.80 if s % 2 == 0 else 1.04
        for i in range(steps + 1):
            t = i / steps
            # Broad grip at kinetochore (t=0), gentle outward bow mid-spindle, tight focus at pole (t=1)
            envelope = (
                0.56 * (1.0 - t)
                + 0.14 * t
                + 0.42 * math.sin(t * math.pi) ** 1.15
            ) * layer
            twist = base_ang + t * 0.55
            py = math.sin(twist) * envelope
            pz = math.cos(twist) * envelope
            pts.append((t, py, pz))
            # Subtle periodic protofilament bead pinch along microtubule length
            pinch = 1.0 + 0.10 * math.sin(t * 22.0 + s)
            rads.append(0.044 * pinch)
        add_swept_tube_three(bm, pts, rads, segs=6, cap_ends=True)

    # Central core microtubule stabilizing the bundle
    core_pts = [(i / 10.0, math.sin(i * 0.6) * 0.04, math.cos(i * 0.6) * 0.04) for i in range(11)]
    add_swept_tube_three(bm, core_pts, 0.052, segs=6, cap_ends=True)

    # Plus-end Ndc80/Dam1 coupler collar near kinetochore attachment (x ≈ 0.025)
    coupler = [
        (0.028, math.sin(i / 20 * 2 * math.pi) * 0.48, math.cos(i / 20 * 2 * math.pi) * 0.48)
        for i in range(20)
    ]
    add_swept_tube_three(bm, coupler, 0.045, segs=6, closed=True)

    obj = bm_to_object("kfiber_microtubule_bundle", bm)
    ao = bake_bvhtree_ao([obj], samples=10, max_dist=0.55, min_ao=0.48)
    out = os.path.join(OUT_DIR, "kfiber_microtubule_bundle_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def build_condensin_loop_scaffold():
    """Nested condensin II/I helical collar with SMC2/SMC4 ATPase lobes + 3 extruded chromatin loop arcs."""
    reset_scene()
    bm = bmesh.new()

    # Inner SMC2/SMC4 condensin anchor ring encircling the helical axis (XZ plane)
    inner_pts = []
    inner_rads = []
    steps = 28
    for i in range(steps):
        ang = (i / steps) * 2.0 * math.pi
        r = 0.36 + 0.03 * math.sin(ang * 3.0)
        inner_pts.append((math.cos(ang) * r, math.sin(ang * 3.0) * 0.055, math.sin(ang) * r))
        head = 0.042 * math.exp(-((math.sin(ang * 1.5)) ** 2) * 10.0)
        inner_rads.append(0.062 + head)
    add_swept_tube_three(bm, inner_pts, inner_rads, segs=8, closed=True)

    # 3 radial chromatin loop petals fanning outward (Gibcus et al. 2018 bottle-brush loops)
    for k in range(3):
        base_ang = (k / 3.0) * 2.0 * math.pi
        loop_pts = []
        loop_rads = []
        for i in range(18):
            u = i / 17.0
            phi = u * math.pi
            radial = 0.34 + 0.56 * math.sin(phi) ** 0.85
            spread = 0.44 * math.sin(u * 2.0 * math.pi)
            ang = base_ang + spread
            vy = math.sin(u * 2.0 * math.pi) * 0.16 * (1.0 if k % 2 == 0 else -1.0)
            loop_pts.append((math.cos(ang) * radial, vy, math.sin(ang) * radial))
            loop_rads.append(0.050 + 0.014 * math.sin(phi))
        add_swept_tube_three(bm, loop_pts, loop_rads, segs=7, cap_ends=False)

        # Pair of ~11 nm nucleosome beads along each loop crown
        for sub in (0.34, 0.66):
            phi = sub * math.pi
            radial = 0.34 + 0.56 * math.sin(phi) ** 0.85
            spread = 0.44 * math.sin(sub * 2.0 * math.pi)
            ang = base_ang + spread
            vy = math.sin(sub * 2.0 * math.pi) * 0.16 * (1.0 if k % 2 == 0 else -1.0)
            add_uv_sphere_three(bm, (math.cos(ang) * radial, vy, math.sin(ang) * radial), 0.105, segs=10, rings=7)

    obj = bm_to_object("condensin_loop_scaffold", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.72, min_ao=0.46)
    out = os.path.join(OUT_DIR, "condensin_loop_scaffold_hd.glb")
    export_glb([obj], out)
    info = summarize_glb([obj], out)
    info["ao"] = ao
    return info


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    builders = [
        ("centrosome_centriole_pair_hd", build_centrosome_centriole_pair),
        ("kfiber_microtubule_bundle_hd", build_kfiber_microtubule_bundle),
        ("condensin_loop_scaffold_hd", build_condensin_loop_scaffold),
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
        "version": "3.0.0-alpha.7",
        "blender": "5.2.3 LTS",
        "suite": "Paket B — Mitosis Apparatus & Condensin Scaffold HD",
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": assets,
    }
    mpath = os.path.join(OUT_DIR, "manifest_mitosis.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"[MANIFEST] {mpath} | total={total_raw} B raw ({total_gz/1024:.1f} KB gz)")


if __name__ == "__main__":
    main()
