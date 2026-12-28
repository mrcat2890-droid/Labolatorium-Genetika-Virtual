"""Build HEMATO-LAB 3D Paket D schematic molecular hero GLB (Blender 5.2.3 LTS headless).

Outputs to public/models/lab/:
- abo_transferase_schematic.glb
  Schematic alpha-1,3-glycosyltransferase (GT-A fold conceptual reference to PDB:1LZ0,
  Patenaude et al. 2002). Clearly labeled in UI as schematic — NOT an atomic PDB density map.
  Submeshes (4 named parts for dynamic I^A vs I^B allele highlighting):
    1. abo_core_domains        (Catalytic GT-A Rossmann core + C-terminal flanking domain)
    2. abo_donor_pocket        (Substrate donor cleft: UDP-GalNAc / UDP-D-Gal)
    3. abo_specificity_pair    (Key specificity residues Leu266Met / Gly268Ala, rs8176746)
    4. abo_mn_cofactor         (Catalytic Mn2+ divalent ion coordinated by DVD motif)
Updates public/models/lab/manifest.json with combined Paket A + B + D totals.
"""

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
    add_torus_ring,
    add_uv_sphere,
    bake_bvhtree_ao,
    bm_to_object,
    export_glb,
    reset_scene,
    summarize_glb,
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../../public/models/lab"))


def build_abo_transferase():
    reset_scene()

    # 1. Catalytic GT-A Rossmann core + C-terminal flanking lobe forming a central cleft
    bm_core = bmesh.new()
    # Left Rossmann nucleotide-binding domain
    add_uv_sphere(bm_core, (-0.52, -0.05, 0.0), radius=0.46, segments=16, ring_count=12, scale_xyz=(1.05, 0.92, 0.88))
    add_uv_sphere(bm_core, (-0.68, 0.34, -0.10), radius=0.28, segments=12, ring_count=9, scale_xyz=(0.95, 1.02, 0.85))
    add_uv_sphere(bm_core, (-0.30, -0.44, 0.08), radius=0.30, segments=12, ring_count=9, scale_xyz=(1.12, 0.78, 0.85))
    # Right acceptor-binding C-terminal subdomain
    add_uv_sphere(bm_core, (0.52, 0.02, 0.05), radius=0.42, segments=16, ring_count=12, scale_xyz=(0.96, 1.04, 0.86))
    add_uv_sphere(bm_core, (0.58, 0.42, -0.08), radius=0.26, segments=12, ring_count=9, scale_xyz=(1.05, 0.84, 0.82))
    # Dorsal hinge bridge connecting the two domains behind the active-site cleft
    add_filleted_bond(bm_core, (-0.36, -0.22, -0.34), (0.34, -0.16, -0.32), radius=0.22, flare=1.18, rings=4, segs=10, collar_bulge=0.14)
    add_filleted_bond(bm_core, (-0.28, 0.28, -0.30), (0.30, 0.26, -0.28), radius=0.14, flare=1.14, rings=3, segs=8)
    # Subtle outer alpha-helix ribs wrapping the fold
    add_torus_ring(bm_core, (-0.54, 0.0, 0.0), major_r=0.44, minor_r=0.055, major_segs=18, minor_segs=6, normal_three=(0.35, 0.85, 0.35))
    add_torus_ring(bm_core, (0.54, 0.04, 0.05), major_r=0.38, minor_r=0.050, major_segs=18, minor_segs=6, normal_three=(-0.4, 0.75, 0.5))
    core_obj = bm_to_object("abo_core_domains", bm_core)

    # 2. Substrate donor ligand (UDP-GalNAc / UDP-D-Gal schematic seated inside active-site cleft)
    bm_donor = bmesh.new()
    # Uridine base + diphosphate bridge + terminal pyranose sugar ring facing specificity pair
    add_uv_sphere(bm_donor, (-0.18, 0.14, 0.22), radius=0.13, segments=10, ring_count=8, scale_xyz=(1.1, 0.85, 0.75))
    add_filleted_bond(bm_donor, (-0.10, 0.12, 0.22), (0.10, 0.10, 0.18), radius=0.042, flare=1.22, rings=2, segs=7)
    add_uv_sphere(bm_donor, (0.04, 0.09, 0.17), radius=0.075, segments=8, ring_count=6)
    add_uv_sphere(bm_donor, (0.18, 0.16, 0.18), radius=0.14, segments=12, ring_count=8, scale_xyz=(1.05, 0.92, 0.88))
    donor_obj = bm_to_object("abo_donor_pocket", bm_donor)

    # 3. Key specificity-determining residues Leu266Met & Gly268Ala flanking the donor sugar
    bm_spec = bmesh.new()
    add_uv_sphere(bm_spec, (0.28, -0.10, 0.30), radius=0.095, segments=10, ring_count=8, scale_xyz=(1.15, 0.95, 1.15))
    add_filleted_bond(bm_spec, (0.42, -0.06, 0.22), (0.28, -0.10, 0.30), radius=0.036, flare=1.18, rings=2, segs=6)
    add_uv_sphere(bm_spec, (0.30, 0.32, 0.28), radius=0.088, segments=10, ring_count=8, scale_xyz=(1.05, 1.10, 1.0))
    add_filleted_bond(bm_spec, (0.44, 0.30, 0.18), (0.30, 0.32, 0.28), radius=0.034, flare=1.18, rings=2, segs=6)
    spec_obj = bm_to_object("abo_specificity_pair", bm_spec)

    # 4. Catalytic Mn2+ divalent metal ion coordinated by conserved DVD motif (Asp211-Val212-Asp213)
    bm_mn = bmesh.new()
    add_uv_sphere(bm_mn, (-0.02, -0.14, 0.16), radius=0.072, segments=12, ring_count=8)
    mn_obj = bm_to_object("abo_mn_cofactor", bm_mn)

    objs = [core_obj, donor_obj, spec_obj, mn_obj]
    ao = bake_bvhtree_ao(objs, samples=12, max_dist=0.9, min_ao=0.64)
    out_path = os.path.join(OUT_DIR, "abo_transferase_schematic.glb")
    export_glb(objs, out_path)
    info = summarize_glb(objs, out_path)
    info["ao"] = ao
    return info


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    entry = build_abo_transferase()

    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    existing = []
    if os.path.exists(manifest_path):
        old = json.load(open(manifest_path, "r", encoding="utf-8"))
        existing = [e for e in old.get("assets", []) if e["file"] != entry["file"]]

    all_entries = existing + [entry]
    manifest = {
        "pipeline": "blender-5.2.3-lts-headless",
        "packs": ["A", "B", "D"],
        "assets": all_entries,
        "totalBytes": sum(e["bytes"] for e in all_entries),
        "totalGzipBytes": sum(e["gzipBytes"] for e in all_entries),
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("PAKET D NEW:", json.dumps(entry, indent=2))
    print(f"COMBINED A+B+D: {manifest['totalBytes']/1024:.1f} KB raw | {manifest['totalGzipBytes']/1024:.1f} KB gzip")


if __name__ == "__main__":
    main()
