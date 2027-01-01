"""Generates KROMO-LAB 3D Paket D Blender 5.2.3 LTS hero schematic GLB:
nucleosome_core_11nm_schematic.glb + manifest_nucleosome.json.

Scientific reference: PDB:1AOI (Luger et al., Nature 1997) — SCHEMATIC 11 nm representation:
- 8 distinct histone octamer subunits (2x H2A, H2B, H3, H4) exported as separate named meshes
  so Three.js colors subunits dynamically (standard & Okabe-Ito palettes).
- ~1.65 left-handed superhelical turns of double-stranded DNA (~147 bp, 14 helical twists,
  major/minor groove offset + paired base-pair rungs).
- Zero hardcoded colors; deterministic BVHTree cavity AO baked across the combined assembly.

Run headless:
    blender --background --python scripts/blender/build_nucleosome_schematic.py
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
    export_glb,
    reset_scene,
    summarize_glb,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models", "lab"))


def _build_histone_subunit(name, center, angle_rad, tail_dir=None):
    """Sculpts a compact folded histone monomer (3 globular alpha-helix lobes + optional N-tail)."""
    bm = bmesh.new()
    cx, cy, cz = center
    ca, sa = math.cos(angle_rad), math.sin(angle_rad)

    # Local -> world rotation around Y so monomers hug the superhelical drum cleanly
    def loc(lx, ly, lz):
        return (cx + lx * ca - lz * sa, cy + ly, cz + lx * sa + lz * ca)

    add_uv_sphere_three(bm, loc(0.0, 0.0, 0.0), 0.34, scale_three=(1.18, 0.88, 0.96), segs=14, rings=10)
    add_uv_sphere_three(bm, loc(0.24, 0.14, 0.16), 0.22, scale_three=(1.05, 0.82, 0.92), segs=10, rings=7)
    add_uv_sphere_three(bm, loc(-0.22, -0.14, -0.10), 0.21, scale_three=(0.98, 0.84, 1.02), segs=10, rings=7)

    # Iconic protruding N-terminal tail (epigenetic acetylation/methylation site motif) on H3 & H4
    if tail_dir is not None:
        tx, ty, tz = tail_dir
        tail_pts = [
            loc(0.18, 0.10, 0.20),
            (cx + tx * 0.55, cy + ty * 0.52, cz + tz * 0.55),
            (cx + tx * 0.92, cy + ty * 0.85 + 0.08, cz + tz * 0.92),
        ]
        add_swept_tube_three(bm, tail_pts, [0.055, 0.042, 0.032], segs=6, cap_ends=True)

    return bm_to_object(name, bm)


def _superhelix_point_frame(t, turns=1.65, radius=1.10, height=0.80):
    """Left-handed superhelical centerline around Three.js Y axis with slight entry/exit tangents."""
    ang = (t - 0.5) * turns * 2.0 * math.pi
    px = math.cos(-ang) * radius
    pz = math.sin(-ang) * radius
    py = (t - 0.5) * height

    # Analytical tangent (d/dt)
    d_ang = turns * 2.0 * math.pi
    tx = math.sin(-ang) * radius * d_ang
    tz = -math.cos(-ang) * radius * d_ang
    ty = height
    T = Vector((tx, ty, tz)).normalized()
    N = Vector((math.cos(-ang), 0.0, math.sin(-ang))).normalized()  # radial outward
    B = T.cross(N).normalized()
    return Vector((px, py, pz)), T, N, B


def build_nucleosome():
    reset_scene()
    objects = []

    # 8 histone octamer subunits packed symmetrically inside the superhelical DNA wrap
    subunits = [
        ("histone_H3_1", (-0.28, 0.22, -0.34), 0.4, (0.0, 0.55, -0.78)),
        ("histone_H3_2", (0.28, -0.22, -0.34), 2.7, (0.0, -0.55, -0.78)),
        ("histone_H4_1", (0.34, 0.24, -0.18), -0.6, (0.68, 0.50, -0.35)),
        ("histone_H4_2", (-0.34, -0.24, -0.18), 3.7, (-0.68, -0.50, -0.35)),
        ("histone_H2A_1", (-0.36, 0.14, 0.34), 1.4, None),
        ("histone_H2A_2", (0.36, -0.14, 0.34), 4.5, None),
        ("histone_H2B_1", (0.22, 0.28, 0.38), -1.2, None),
        ("histone_H2B_2", (-0.22, -0.28, 0.38), 1.9, None),
    ]
    for name, center, ang, tail in subunits:
        objects.append(_build_histone_subunit(name, center, ang, tail))

    # Double-stranded DNA: 1.65 left-handed superhelical turns (~147 bp, 14 helical twists)
    samples = 112
    helix_twists = 14.0
    minor_r = 0.145
    strand1_pts = []
    strand2_pts = []
    groove_offset = math.radians(148.0)  # asymmetric major/minor groove

    for i in range(samples + 1):
        t = i / samples
        center, _T, N, B = _superhelix_point_frame(t)
        phi1 = t * helix_twists * 2.0 * math.pi
        phi2 = phi1 + groove_offset

        p1 = center + N * (math.cos(phi1) * minor_r) + B * (math.sin(phi1) * minor_r)
        p2 = center + N * (math.cos(phi2) * minor_r) + B * (math.sin(phi2) * minor_r)
        strand1_pts.append((p1.x, p1.y, p1.z))
        strand2_pts.append((p2.x, p2.y, p2.z))

    bm_s1 = bmesh.new()
    add_swept_tube_three(bm_s1, strand1_pts, 0.056, segs=6, cap_ends=True)
    objects.append(bm_to_object("dna_strand_1", bm_s1))

    bm_s2 = bmesh.new()
    add_swept_tube_three(bm_s2, strand2_pts, 0.056, segs=6, cap_ends=True)
    objects.append(bm_to_object("dna_strand_2", bm_s2))

    # 44 paired base-pair rungs bridging the two antiparallel backbones
    bm_rungs = bmesh.new()
    rung_count = 44
    for r in range(rung_count):
        idx = int(round((r + 0.5) / rung_count * samples))
        idx = max(0, min(samples, idx))
        add_swept_tube_three(bm_rungs, [strand1_pts[idx], strand2_pts[idx]], 0.024, segs=5, cap_ends=True)
    objects.append(bm_to_object("dna_base_rungs", bm_rungs))

    # Bake hemisphere cavity AO across the complete octamer + DNA complex
    ao = bake_bvhtree_ao(objects, occluder_objs=objects, samples=10, max_dist=0.95, min_ao=0.46)
    out = os.path.join(OUT_DIR, "nucleosome_core_11nm_schematic.glb")
    export_glb(objects, out)
    info = summarize_glb(objects, out)
    info["ao"] = ao
    info["key"] = "nucleosome_core_11nm_schematic"
    info["reference"] = "PDB:1AOI (Luger et al., Nature 1997) — schematic 11 nm core"
    raw_path = out
    gz_bytes = len(gzip.compress(open(raw_path, "rb").read(), compresslevel=9))
    info["gzipBytes"] = gz_bytes

    manifest = {
        "version": "3.0.0-alpha.8",
        "blender": "5.2.3 LTS",
        "suite": "Paket D — Nucleosome Core 11 nm Schematic (ref. PDB:1AOI)",
        "totalRawBytes": info["bytes"],
        "totalGzipBytes": gz_bytes,
        "assets": [info],
    }
    mpath = os.path.join(OUT_DIR, "manifest_nucleosome.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"[OK] {info['file']}: {info['tris']} tris, {len(info['submeshes'])} submeshes, {info['bytes']} B raw, {gz_bytes/1024:.1f} KB gz, AO={ao}")
    print(f"[MANIFEST] {mpath}")


if __name__ == "__main__":
    build_nucleosome()
