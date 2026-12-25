"""Headless Blender 5.2.3 LTS builder for Sickle-Mut 3D Paket B (pathology & optical assets).

Scientifically grounded geometry:
- fibrin_clot_web.glb: Dense anastomosing fibrin protofibril meshwork anchored inside the
  stenotic arteriole lumen (R_min = 3.15 * (1 - 0.34) = 2.079 at STENOSIS_CENTER_X = 1.6),
  crossing the rear cutaway arc & lumen throat to visualize VOC thromboinflammation.
- reticle_ring_hd.glb: Precision beveled optical microscope reticle ring (XY plane, r=0.76..0.84)
  with 4 inward calibration ticks & 4 outer corner notches replacing flat RingGeometry.
- hbs_polymer_bundle.glb: Schematic 14-strand deoxy-HbS fiber (Dykes, Crepeau & Edelstein 1978;
  Wishner et al. 1975): 4 inner core strands + 10 outer shell strands organized as 7 half-staggered
  double-strand pairs, elliptical ~20 nm outer diameter, left-handed helical pitch ~270 nm.
  Exported as 2 submeshes (`hbs_core_4strands`, `hbs_outer_10strands`) for crisp material separation.
  Must be labeled honestly in UI as schematic (NOT a cryo-EM density map).

Run via:
    blender --background --python scripts/blender/build_pathology_assets.py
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

VESSEL_BASE_RADIUS = 3.15
STENOSIS_WIDTH = 3.6
STENOSIS_DEPTH = 0.34


def local_stenosis_radius(dx):
    u = dx / STENOSIS_WIDTH
    return VESSEL_BASE_RADIUS * (1.0 - STENOSIS_DEPTH * math.exp(-u * u))


def add_curved_strand(bm, pts_three, radii, segs=6):
    """Sweeps a smooth organic tubular strand along a polyline of Three.js points."""
    uv_layer = ensure_uv_layer(bm)
    from mathutils import Quaternion, Vector

    n = len(pts_three)
    if n < 2:
        return
    pts = [three_to_blender(p) for p in pts_three]
    rings = []
    for i, p in enumerate(pts):
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((1.0, 0.0, 0.0))
        q = Vector((0.0, 0.0, 1.0)).rotation_difference(tangent)
        if abs(tangent.z + 1.0) < 1e-5:
            q = Quaternion(Vector((1.0, 0.0, 0.0)), math.pi)
        rot_m = q.to_matrix()
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        lv = []
        for si in range(segs):
            ang = (si / segs) * 2.0 * math.pi
            lv.append(bm.verts.new(p + rot_m @ Vector((math.cos(ang) * r, math.sin(ang) * r, 0.0))))
        rings.append(lv)

    for ri in range(n - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / segs, ri / (n - 1))
            f.loops[1][uv_layer].uv = ((si + 1) / segs, ri / (n - 1))
            f.loops[2][uv_layer].uv = ((si + 1) / segs, (ri + 1) / (n - 1))
            f.loops[3][uv_layer].uv = (si / segs, (ri + 1) / (n - 1))

    # Cap ends cleanly
    f0 = bm.faces.new(list(reversed(rings[0])))
    f1 = bm.faces.new(rings[-1])
    for f in (f0, f1):
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)


def wall_anchor(dx, theta, r_inset=0.05):
    """Returns a local Three.js coordinate anchored on the inner stenotic wall."""
    r = local_stenosis_radius(dx) - r_inset
    return (dx, math.sin(theta) * r, math.cos(theta) * r)


def organic_strand_samples(p0, ctrl, p2, steps=12, wave_amp=0.14, seed=0):
    """Samples a flowing S-curved fibrin filament between two wall anchors with organic bow & wave."""
    out = []
    # Compute gentle perpendicular sway vector
    dx, dy, dz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
    ax_len = max(1e-5, math.sqrt(dx * dx + dy * dy + dz * dz))
    # Cross with arbitrary reference to get smooth lateral normal
    ref = (0.0, 1.0, 0.0) if abs(dy / ax_len) < 0.85 else (0.0, 0.0, 1.0)
    px = dy * ref[2] - dz * ref[1]
    py = dz * ref[0] - dx * ref[2]
    pz = dx * ref[1] - dy * ref[0]
    p_len = max(1e-5, math.sqrt(px * px + py * py + pz * pz))
    px, py, pz = px / p_len, py / p_len, pz / p_len

    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        env = math.sin(t * math.pi)
        w1 = math.sin(t * math.pi * 2.0 + seed * 1.7) * wave_amp * env
        w2 = math.cos(t * math.pi * 3.0 + seed * 2.3) * wave_amp * 0.42 * env
        out.append((
            mt * mt * p0[0] + 2 * mt * t * ctrl[0] + t * t * p2[0] + px * w1 + ref[0] * w2,
            mt * mt * p0[1] + 2 * mt * t * ctrl[1] + t * t * p2[1] + py * w1 + ref[1] * w2,
            mt * mt * p0[2] + 2 * mt * t * ctrl[2] + t * t * p2[2] + pz * w1 + ref[2] * w2,
        ))
    return out


def build_fibrin_clot_web():
    """Organic curved anastomosing fibrin meshwork anchored across the stenotic lumen (cutStart=0.42pi..1.82pi)."""
    reset_scene()
    bm = bmesh.new()

    # Main wall-to-wall bridging fibers curving naturally around trapped sickled RBCs
    strand_specs = [
        # (p0, ctrl, p2, radius_mid, radius_end, wave_amp)
        (wall_anchor(-1.55, 0.56 * math.pi), (-0.75, 0.92, -0.78), wall_anchor(0.85, 1.38 * math.pi), 0.019, 0.036, 0.22),
        (wall_anchor(-1.12, 1.54 * math.pi), (0.35, -0.95, -0.35), wall_anchor(1.30, 0.70 * math.pi), 0.017, 0.034, 0.24),
        (wall_anchor(-0.78, 0.74 * math.pi), (-0.28, 0.72, -1.25), wall_anchor(0.95, 1.62 * math.pi), 0.020, 0.035, 0.20),
        (wall_anchor(-0.42, 1.30 * math.pi), (0.68, -1.18, -1.05), wall_anchor(1.50, 0.86 * math.pi), 0.017, 0.032, 0.19),
        (wall_anchor(-1.42, 0.96 * math.pi), (-0.05, 0.48, -1.55), wall_anchor(1.18, 1.18 * math.pi), 0.018, 0.033, 0.25),
        (wall_anchor(-0.92, 1.68 * math.pi), (0.28, -0.68, 0.62), wall_anchor(0.76, 0.54 * math.pi), 0.016, 0.030, 0.22),
        (wall_anchor(-0.22, 0.62 * math.pi), (0.72, 1.08, -0.58), wall_anchor(1.64, 1.44 * math.pi), 0.017, 0.031, 0.21),
        (wall_anchor(-1.26, 1.14 * math.pi), (-0.42, -1.35, -0.65), wall_anchor(0.58, 1.72 * math.pi), 0.015, 0.029, 0.23),
        # Fine curving cobweb arcs hugging the stenosis throat
        (wall_anchor(-0.58, 0.86 * math.pi), (-0.08, 0.95, 0.48), wall_anchor(0.56, 1.56 * math.pi), 0.015, 0.028, 0.18),
        (wall_anchor(-0.12, 1.60 * math.pi), (0.68, -0.92, 0.14), wall_anchor(1.12, 0.64 * math.pi), 0.016, 0.029, 0.20),
        (wall_anchor(-0.88, 0.90 * math.pi), (-0.05, 0.52, -2.02), wall_anchor(0.66, 1.06 * math.pi), 0.015, 0.028, 0.17),
        (wall_anchor(-0.52, 1.34 * math.pi), (0.42, -1.68, -1.38), wall_anchor(1.36, 1.24 * math.pi), 0.014, 0.026, 0.18),
    ]

    junction_pts = []
    for idx, (p0, ctrl, p2, r_mid, r_end, wave_amp) in enumerate(strand_specs):
        pts = organic_strand_samples(p0, ctrl, p2, steps=11, wave_amp=wave_amp, seed=idx)
        radii = []
        for i in range(len(pts)):
            t = i / (len(pts) - 1)
            edge = abs(2.0 * t - 1.0)
            wob = 1.0 + 0.14 * math.sin(t * math.pi * 4.0 + idx)
            radii.append((r_mid + (r_end - r_mid) * (edge ** 2.0)) * wob)
        add_curved_strand(bm, pts, radii, segs=5)
        junction_pts.append(pts[3])
        junction_pts.append(pts[8])

    # Curved FXIIIa cross-link arches sagging gently like a real fibrin web + junction knots
    cross_pairs = [(0, 3), (2, 7), (4, 9), (5, 12), (8, 15), (10, 17), (14, 19), (1, 11), (6, 18)]
    for c_idx, (ia, ib) in enumerate(cross_pairs):
        pa = junction_pts[ia]
        pb = junction_pts[ib]
        mid = (
            (pa[0] + pb[0]) * 0.5 + 0.12 * math.sin(c_idx * 1.9),
            (pa[1] + pb[1]) * 0.5 - 0.14,
            (pa[2] + pb[2]) * 0.5 + 0.12 * math.cos(c_idx * 1.3),
        )
        c_pts = organic_strand_samples(pa, mid, pb, steps=5, wave_amp=0.05, seed=c_idx + 20)
        add_curved_strand(bm, c_pts, [0.014, 0.010, 0.009, 0.009, 0.010, 0.014], segs=5)
        add_uv_sphere(bm, pa, 0.024, 6, 4)

    obj = bm_to_object("fibrin_clot_web", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.55, min_ao=0.68)
    out_path = os.path.join(OUT_DIR, "fibrin_clot_web.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_reticle_ring_hd():
    """Beveled optical microscope selection reticle in XY plane (r=0.76..0.84) with 4 inward
    calibration ticks & 4 outer quadrant brackets, facing +Z for `lookAt(camera.position)`."""
    reset_scene()
    bm = bmesh.new()
    uv_layer = ensure_uv_layer(bm)

    segs = 48
    # Octagonal-like beveled chamfer profile in (r, z)
    profile = [
        (0.760, -0.008),
        (0.774, -0.022),
        (0.826, -0.022),
        (0.840, -0.008),
        (0.840,  0.008),
        (0.826,  0.022),
        (0.774,  0.022),
        (0.760,  0.008),
    ]
    n_p = len(profile)
    rings = []
    for si in range(segs):
        ang = (si / segs) * 2.0 * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        lv = []
        for r, z in profile:
            lv.append(bm.verts.new(three_to_blender((ca * r, sa * r, z))))
        rings.append(lv)

    for si in range(segs):
        sn = (si + 1) % segs
        for pi in range(n_p):
            pn = (pi + 1) % n_p
            f = bm.faces.new((rings[si][pi], rings[sn][pi], rings[sn][pn], rings[si][pn]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (si / segs, pi / n_p)
            f.loops[1][uv_layer].uv = ((si + 1) / segs, pi / n_p)
            f.loops[2][uv_layer].uv = ((si + 1) / segs, (pi + 1) / n_p)
            f.loops[3][uv_layer].uv = (si / segs, (pi + 1) / n_p)

    # 4 crisp inward optical calibration ticks (0, 90, 180, 270 deg)
    for k in range(4):
        ang = k * (math.pi * 0.5)
        ca, sa = math.cos(ang), math.sin(ang)
        p_in = (ca * 0.675, sa * 0.675, 0.0)
        p_out = (ca * 0.775, sa * 0.775, 0.0)
        add_filleted_bond(bm, p_in, p_out, radius=0.014, flare=1.25, rings=2, segs=6)

    # 4 outer subtle grip tabs at diagonals (45, 135, 225, 315 deg)
    for k in range(4):
        ang = (k + 0.5) * (math.pi * 0.5)
        ca, sa = math.cos(ang), math.sin(ang)
        p_in = (ca * 0.830, sa * 0.830, 0.0)
        p_out = (ca * 0.905, sa * 0.905, 0.0)
        add_filleted_bond(bm, p_in, p_out, radius=0.016, flare=1.20, rings=2, segs=6)

    obj = bm_to_object("reticle_ring_hd", bm)
    ao = bake_bvhtree_ao([obj], samples=12, max_dist=0.25, min_ao=0.72)
    out_path = os.path.join(OUT_DIR, "reticle_ring_hd.glb")
    export_glb([obj], out_path)
    meta = summarize_glb([obj], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    return meta


def build_hbs_polymer_bundle():
    """Schematic 14-strand deoxy-HbS fiber (Dykes et al. 1978 / Wishner et al. 1975):
    - 4 inner core strands (2 half-staggered pairs)
    - 10 outer shell strands (5 half-staggered pairs)
    - Slight elliptical cross-section (1.0 x 0.88), nominal outer diameter ~0.96 (~20 nm)
    - Left-handed helical twist proportional to pitch ~270 nm over a ~46 nm cutaway segment
    - Exported as 2 submeshes (`hbs_core_4strands`, `hbs_outer_10strands`) for crisp contrast.
    """
    reset_scene()
    bm_core = bmesh.new()
    bm_outer = bmesh.new()

    n_tetramers = 6        # beads along each protofilament segment
    bead_spacing = 0.34    # axial spacing (~7 nm tetramer repeat -> 6 * 0.34 = 2.04 units)
    total_len = (n_tetramers - 1) * bead_spacing
    # Scale: diameter ~0.96 units == 20 nm -> 1 unit == 20.8 nm -> length 2.04 == 42.5 nm
    # Left-handed helical repeat pitch ~270 nm -> twist = -2pi * (42.5 / 270) = -0.99 rad
    # Use -1.22 rad (left-handed, ~52 nm segment view) so helical wrap reads clearly in small card
    twist_total = -1.22
    ellip_z = 0.88
    bead_r = 0.118

    # 4 inner core strands arranged as 2 half-staggered doublets
    inner_r = 0.195
    inner_angles = []
    for pair in range(2):
        base_a = pair * math.pi + 0.18
        inner_angles.append((base_a - 0.36, 0.0))
        inner_angles.append((base_a + 0.36, 0.5))  # half-staggered partner

    # 10 outer shell strands arranged as 5 half-staggered doublets
    outer_r = 0.415
    outer_angles = []
    for pair in range(5):
        base_a = pair * (2.0 * math.pi / 5.0)
        outer_angles.append((base_a - 0.20, 0.0))
        outer_angles.append((base_a + 0.20, 0.5))  # half-staggered partner

    def populate_ring(bm_target, r_ring, strand_defs):
        for ang0, stagger in strand_defs:
            prev_pt = None
            for k in range(n_tetramers):
                # Shift bead axially within half-staggered doublet and clamp softly
                y_raw = (k + stagger * 0.85 - (n_tetramers - 1) * 0.5 - 0.2) * bead_spacing
                t = (y_raw + total_len * 0.5) / max(1e-5, total_len)
                ang = ang0 + (t - 0.5) * twist_total  # left-handed helical wrap
                x = math.cos(ang) * r_ring
                z = math.sin(ang) * r_ring * ellip_z
                pt = (x, y_raw, z)
                add_uv_sphere(bm_target, pt, bead_r, segments=7, ring_count=5, scale_xyz=(1.04, 0.94, 0.96))
                if prev_pt is not None:
                    add_filleted_bond(bm_target, prev_pt, pt, radius=0.042, flare=1.2, rings=1, segs=5)
                prev_pt = pt

    populate_ring(bm_core, inner_r, inner_angles)
    populate_ring(bm_outer, outer_r, outer_angles)

    obj_core = bm_to_object("hbs_core_4strands", bm_core)
    obj_outer = bm_to_object("hbs_outer_10strands", bm_outer)
    # Bake AO mutually across all 14 strands so inner core crevices look realistically deep
    ao = bake_bvhtree_ao([obj_core, obj_outer], [obj_core, obj_outer], samples=10, max_dist=0.45, min_ao=0.62)
    out_path = os.path.join(OUT_DIR, "hbs_polymer_bundle.glb")
    export_glb([obj_core, obj_outer], out_path)
    meta = summarize_glb([obj_core, obj_outer], out_path)
    meta["aoRange"] = [round(ao["min"], 3), round(ao["max"], 3)]
    meta["strands"] = {"innerCore": 4, "outerShell": 10, "total": 14, "schematic": True}
    return meta


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    paket_b = [
        build_fibrin_clot_web(),
        build_reticle_ring_hd(),
        build_hbs_polymer_bundle(),
    ]

    for a in paket_b:
        with open(os.path.join(OUT_DIR, a["file"]), "rb") as f:
            a["gzipBytes"] = len(gzip.compress(f.read(), compresslevel=6))

    # Merge into unified manifest.json preserving Paket A entries
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    existing = []
    if os.path.exists(manifest_path):
        prev = json.load(open(manifest_path, encoding="utf-8"))
        b_names = {x["file"] for x in paket_b}
        existing = [x for x in prev.get("assets", []) if x["file"] not in b_names]

    all_assets = existing + paket_b
    total_raw = sum(a["bytes"] for a in all_assets)
    total_gz = sum(a.get("gzipBytes", 0) for a in all_assets)

    manifest = {
        "schema": "sickle-mut-blender-assets/v1",
        "blenderVersion": "5.2.3 LTS",
        "packages": ["A-lumen-agents", "B-pathology-optical"],
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "assets": all_assets,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    b_raw = sum(a["bytes"] for a in paket_b)
    b_gz = sum(a["gzipBytes"] for a in paket_b)
    print(f"GENERATED {len(paket_b)} Paket B GLB assets -> {OUT_DIR}")
    print(f"PAKET B: {b_raw/1024:.1f} KB raw | {b_gz/1024:.1f} KB gz")
    print(f"ALL MODELS (A+B): {total_raw/1024:.1f} KB raw | {total_gz/1024:.1f} KB gz")
    for a in paket_b:
        print(f"  {a['file']:30s} {a['tris']:5d} tris  {a['bytes']/1024:6.1f} KB raw  {a['gzipBytes']/1024:5.1f} KB gz  AO={a['aoRange']}")


if __name__ == "__main__":
    main()
