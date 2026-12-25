"""Headless Blender 5.2.3 LTS builder for GEN-OS 3D Bio-Core Paket C
(schematic enzyme shells: Helicase hexamer ring, DNA Polymerase sliding clamp, RNA Pol claw shell).

IMPORTANT: These are stylized *schematic* structural silhouettes for educational visualization,
NOT experimental cryo-EM density maps. Labeled transparently inside the UI.

Run via:
    blender --background --python scripts/blender/build_enzyme_assets.py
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


def add_arc_lobe(bm, center_angle, arc_span, r_mid, tube_rx, tube_ry, height_offset=0.0, twist=0.0, u_steps=10, v_steps=10):
    """Builds one sculpted organic protein subunit curved around the Three.js Y-axis."""
    uv_layer = ensure_uv_layer(bm)
    rings = []
    for ui in range(u_steps + 1):
        u = ui / u_steps  # 0..1 along subunit arc
        ang = center_angle + (u - 0.5) * arc_span
        # Taper softly at both subunit ends to form clear inter-subunit clefts!
        taper = math.sin(u * math.pi) ** 0.42
        rx = tube_rx * (0.40 + 0.60 * taper)
        ry = tube_ry * (0.45 + 0.55 * taper)
        # Subtle helical stagger
        cy = height_offset + math.sin((u - 0.5) * math.pi) * twist

        radial = Vector((math.cos(ang), 0.0, math.sin(ang)))
        up = Vector((0.0, 1.0, 0.0))
        c_pt = Vector((math.cos(ang) * r_mid, cy, math.sin(ang) * r_mid))

        ring = []
        for vi in range(v_steps):
            v = vi / v_steps
            phi = v * 2.0 * math.pi
            off = radial * (math.cos(phi) * rx) + up * (math.sin(phi) * ry)
            ring.append(bm.verts.new(three_to_blender(c_pt + off)))
        rings.append(ring)

    for ui in range(u_steps):
        a, b = rings[ui], rings[ui + 1]
        for vi in range(v_steps):
            vn = (vi + 1) % v_steps
            f = bm.faces.new((a[vi], a[vn], b[vn], b[vi]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (ui / u_steps, vi / v_steps)
            f.loops[1][uv_layer].uv = (ui / u_steps, (vi + 1) / v_steps)
            f.loops[2][uv_layer].uv = ((ui + 1) / u_steps, (vi + 1) / v_steps)
            f.loops[3][uv_layer].uv = ((ui + 1) / u_steps, vi / v_steps)

    # Cap subunit ends cleanly
    f0 = bm.faces.new(list(reversed(rings[0])))
    f1 = bm.faces.new(rings[-1])
    for f in (f0, f1):
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)


def build_helicase_hexamer():
    """6-subunit DnaB-like hexameric helicase ring wrapping the replication/unzip fork (Y-axis)."""
    reset_scene()
    bm = bmesh.new()
    for k in range(6):
        ang = (k / 6.0) * 2.0 * math.pi
        add_arc_lobe(
            bm,
            center_angle=ang,
            arc_span=math.radians(52.0),
            r_mid=5.4,
            tube_rx=1.22,
            tube_ry=1.35,
            height_offset=math.sin(ang * 3.0) * 0.25,
            twist=0.35,
            u_steps=12,
            v_steps=10,
        )

    obj = bm_to_object("enzyme_helicase", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=5.0, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "enzyme_helicase_ring.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_dnapol_clamp():
    """Toroidal 3-subunit sliding clamp (beta-clamp/PCNA) + compact polymerase palm lobe."""
    reset_scene()
    bm = bmesh.new()
    for k in range(3):
        ang = (k / 3.0) * 2.0 * math.pi
        add_arc_lobe(
            bm,
            center_angle=ang,
            arc_span=math.radians(108.0),
            r_mid=2.7,
            tube_rx=0.72,
            tube_ry=0.82,
            height_offset=0.0,
            twist=0.08,
            u_steps=14,
            v_steps=10,
        )

    # Compact palm/thumb catalytic domain flanking outer side (+X)
    add_uv_sphere(bm, (3.65, -0.55, 0.35), 1.45, 16, 10)
    add_uv_sphere(bm, (3.20, 0.80, -0.35), 1.05, 14, 9)

    obj = bm_to_object("enzyme_dnapol", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=4.0, min_ao=0.58)
    out_path = os.path.join(OUT_DIR, "enzyme_dnapol_clamp.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_rnap_shell():
    """Bi-lobed crab-claw RNA Polymerase shell wrapping the transcription bubble."""
    reset_scene()
    bm = bmesh.new()
    # Two opposing curved jaws leaving an open cleft for the DNA bubble & exiting mRNA (-X side)
    add_arc_lobe(
        bm,
        center_angle=math.radians(25.0),
        arc_span=math.radians(145.0),
        r_mid=6.6,
        tube_rx=2.15,
        tube_ry=3.20,
        height_offset=0.5,
        twist=0.45,
        u_steps=18,
        v_steps=14,
    )
    add_arc_lobe(
        bm,
        center_angle=math.radians(205.0),
        arc_span=math.radians(125.0),
        r_mid=6.8,
        tube_rx=1.95,
        tube_ry=2.75,
        height_offset=-0.4,
        twist=-0.35,
        u_steps=16,
        v_steps=14,
    )
    # Rear bridge / RNA exit collar
    add_uv_sphere(bm, (-5.6, -1.2, 1.8), 1.85, 18, 12)

    obj = bm_to_object("enzyme_rnap", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=7.0, min_ao=0.60)
    out_path = os.path.join(OUT_DIR, "enzyme_rnap_shell.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    assets = [
        build_helicase_hexamer(),
        build_dnapol_clamp(),
        build_rnap_shell(),
    ]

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
        "packages": ["A-core", "B-conditions", "C-enzymes-schematic"],
        "totalRawBytes": sum(x["bytes"] for x in all_assets),
        "totalGzipBytes": sum(x["gzipBytes"] for x in all_assets),
        "assets": all_assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(assets)} Paket C GLBs -> {OUT_DIR}")
    for a in assets:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz")
    print(f"COMBINED A+B+C: {manifest['totalRawBytes']/1024:.1f} KB raw | {manifest['totalGzipBytes']/1024:.1f} KB gz")


if __name__ == "__main__":
    main()
