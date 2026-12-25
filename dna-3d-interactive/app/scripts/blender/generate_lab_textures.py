"""Deterministic scientific studio HDR environment & seamless PBR texture generator
for GEN-OS 3D Bio-Core Mode Lab (Blender HD pipeline, Fase B2).

Run via:
    blender --background --python scripts/blender/generate_lab_textures.py
or:
    python3 scripts/blender/generate_lab_textures.py
(uses only numpy + Pillow; zero GPU / Cycles / external CDN dependency).
"""

import gzip
import hashlib
import json
import math
import os
import numpy as np
from PIL import Image

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
APP_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(APP_ROOT, "public", "textures", "lab")


def write_radiance_hdr(path, rgb_float):
    """Writes a H x W x 3 non-negative linear float32 image as Radiance RGBE (.hdr)."""
    rgb = np.maximum(rgb_float.astype(np.float32), 0.0)
    h, w, _ = rgb.shape
    brightest = np.max(rgb, axis=2)

    rgbe = np.zeros((h, w, 4), dtype=np.uint8)
    mask = brightest > 1e-32
    mantissa, exponent = np.frexp(brightest[mask])
    scale = (mantissa * 256.0) / brightest[mask]
    rgbe[mask, 0] = np.clip(rgb[mask, 0] * scale, 0, 255).astype(np.uint8)
    rgbe[mask, 1] = np.clip(rgb[mask, 1] * scale, 0, 255).astype(np.uint8)
    rgbe[mask, 2] = np.clip(rgb[mask, 2] * scale, 0, 255).astype(np.uint8)
    rgbe[mask, 3] = np.clip(exponent + 128, 0, 255).astype(np.uint8)

    with open(path, "wb") as f:
        f.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n")
        f.write(f"-Y {h} +X {w}\n".encode("ascii"))
        f.write(rgbe.tobytes())


def direction_grid(w, h):
    """Equirectangular (u, v) -> unit direction vectors (x, y, z) matching Three.js PMREMGenerator."""
    u = (np.arange(w, dtype=np.float32) + 0.5) / w
    v = (np.arange(h, dtype=np.float32) + 0.5) / h
    uu, vv = np.meshgrid(u, v)
    theta = uu * (2.0 * math.pi) - math.pi  # azimuth
    phi = vv * math.pi                      # 0 = zenith (+Y), pi = nadir (-Y)
    sin_p = np.sin(phi)
    dx = sin_p * np.cos(theta)
    dy = np.cos(phi)
    dz = sin_p * np.sin(theta)
    return dx, dy, dz


def softbox_lobe(dx, dy, dz, center_dir, half_w_deg=24.0, half_h_deg=14.0, roll_deg=0.0, softness=3.2):
    """Smooth super-Gaussian rectangular studio softbox oriented at center_dir."""
    c = np.array(center_dir, dtype=np.float32)
    c /= np.linalg.norm(c)
    up_ref = np.array([0.0, 1.0, 0.0], dtype=np.float32) if abs(c[1]) < 0.92 else np.array([1.0, 0.0, 0.0], dtype=np.float32)
    right = np.cross(up_ref, c)
    right /= np.linalg.norm(right)
    up = np.cross(c, right)

    roll = math.radians(roll_deg)
    r_rot = right * math.cos(roll) + up * math.sin(roll)
    u_rot = -right * math.sin(roll) + up * math.cos(roll)

    facing = dx * c[0] + dy * c[1] + dz * c[2]
    proj_r = dx * r_rot[0] + dy * r_rot[1] + dz * r_rot[2]
    proj_u = dx * u_rot[0] + dy * u_rot[1] + dz * u_rot[2]

    ang_r = np.arctan2(proj_r, np.maximum(facing, 1e-4))
    ang_u = np.arctan2(proj_u, np.maximum(facing, 1e-4))

    hr = math.radians(half_w_deg)
    hu = math.radians(half_h_deg)
    d_box = (np.abs(ang_r) / hr) ** softness + (np.abs(ang_u) / hu) ** softness
    mask = (facing > 0.0).astype(np.float32)
    return np.exp(-d_box) * mask


def generate_lab_studio_hdr(w=512, h=256):
    dx, dy, dz = direction_grid(w, h)

    # Rich darkfield sapphire base gradient (keeps crevices deep & readable under ACESFilmic)
    zenith = np.array([0.025, 0.055, 0.115], dtype=np.float32)
    horizon = np.array([0.045, 0.095, 0.165], dtype=np.float32)
    nadir = np.array([0.012, 0.024, 0.052], dtype=np.float32)

    img = np.zeros((h, w, 3), dtype=np.float32)
    upper = np.clip(dy, 0.0, 1.0)[..., None]
    lower = np.clip(-dy, 0.0, 1.0)[..., None]
    img += horizon * (1.0 - upper - lower) + zenith * upper + nadir * lower

    # 1. Key softbox (cool-neutral 5600K studio panel, upper-left-front)
    key = softbox_lobe(dx, dy, dz, (-0.58, 0.62, 0.52), half_w_deg=26, half_h_deg=14, roll_deg=-18, softness=3.4)
    img += key[..., None] * np.array([2.35, 2.32, 2.28], dtype=np.float32)

    # 2. Cyan scientific rim strip (back-right silhouette separation)
    rim_cyan = softbox_lobe(dx, dy, dz, (0.72, 0.30, -0.62), half_w_deg=13, half_h_deg=44, roll_deg=12, softness=3.6)
    img += rim_cyan[..., None] * np.array([0.78, 1.62, 2.15], dtype=np.float32)

    # 3. Violet-indigo lower counter-rim (depth on sugar-phosphate helix underside)
    rim_violet = softbox_lobe(dx, dy, dz, (-0.64, -0.42, -0.64), half_w_deg=28, half_h_deg=16, roll_deg=20, softness=3.0)
    img += rim_violet[..., None] * np.array([0.62, 0.56, 1.38], dtype=np.float32)

    # 4. Gentle fill card (keeps shadowed atoms crisp without flattening contrast)
    fill = softbox_lobe(dx, dy, dz, (0.68, -0.10, 0.72), half_w_deg=34, half_h_deg=24, softness=2.6)
    img += fill[..., None] * np.array([0.28, 0.42, 0.60], dtype=np.float32)

    # 5. Soft diffused overhead canopy (gentle enough to NEVER wash out aromatic ring_fill!)
    overhead = softbox_lobe(dx, dy, dz, (0.05, 0.98, 0.12), half_w_deg=42, half_h_deg=42, softness=2.2)
    img += overhead[..., None] * np.array([0.28, 0.36, 0.46], dtype=np.float32)

    out_path = os.path.join(OUT_DIR, "lab_studio_env.hdr")
    write_radiance_hdr(out_path, img)
    return out_path


def periodic_value_noise(size, freq, seed=0):
    """Exact tileable smooth periodic noise (zero visible seam at UV 0/1 edges)."""
    rng = np.random.default_rng(seed)
    grid = rng.random((freq, freq), dtype=np.float32)
    coords = np.linspace(0, freq, size, endpoint=False, dtype=np.float32)
    gx, gy = np.meshgrid(coords, coords)
    x0 = np.floor(gx).astype(np.int32) % freq
    y0 = np.floor(gy).astype(np.int32) % freq
    x1 = (x0 + 1) % freq
    y1 = (y0 + 1) % freq
    fx = gx - np.floor(gx)
    fy = gy - np.floor(gy)
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)

    n00 = grid[y0, x0]
    n10 = grid[y0, x1]
    n01 = grid[y1, x0]
    n11 = grid[y1, x1]
    nx0 = n00 + sx * (n10 - n00)
    nx1 = n01 + sx * (n11 - n01)
    return nx0 + sy * (nx1 - nx0)


def height_to_normal_png(height, strength, out_path):
    """Computes a tileable tangent-space normal map (+Y up OpenGL convention) from a [0..1] heightfield."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack([
        (nx * inv_len * 0.5 + 0.5),
        (ny * inv_len * 0.5 + 0.5),
        (nz * inv_len * 0.5 + 0.5),
    ], axis=2)
    img = Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    img.save(out_path, optimize=True)


def save_gray_png(arr_01, out_path):
    img = Image.fromarray(np.clip(arr_01 * 255.0, 0, 255).astype(np.uint8), mode="L")
    img.save(out_path, optimize=True)


def generate_pbr_maps(size=512):
    # Subtle multi-octave tileable organic micro-finish for atomic spheres & aromatic rings
    fbm_atom = (
        periodic_value_noise(size, 6, seed=11) * 0.45
        + periodic_value_noise(size, 14, seed=23) * 0.30
        + periodic_value_noise(size, 28, seed=37) * 0.17
        + periodic_value_noise(size, 56, seed=53) * 0.08
    )
    # Soft satin organic ripple for phosphodiester backbone ribbons
    coords = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(coords, coords)
    helical = (np.sin((vv * 16.0 + uu * 2.0) * 2.0 * math.pi + fbm_atom * 1.4) * 0.5 + 0.5)
    fine_rib = (np.sin(vv * 48.0 * 2.0 * math.pi) * 0.5 + 0.5)
    h_atom = np.clip(fbm_atom * 0.85 + 0.15 * (0.5 + 0.5 * np.sin(uu * 8 * math.pi) * np.cos(vv * 8 * math.pi)), 0.0, 1.0)
    h_bb = np.clip(helical * 0.56 + fine_rib * 0.18 + fbm_atom * 0.26, 0.0, 1.0)

    atom_n_path = os.path.join(OUT_DIR, "dna_atom_normal.png")
    atom_r_path = os.path.join(OUT_DIR, "dna_atom_roughness.png")
    bb_n_path = os.path.join(OUT_DIR, "dna_backbone_normal.png")
    bb_r_path = os.path.join(OUT_DIR, "dna_backbone_roughness.png")

    # Gentle normal strengths (resin/laboratory glass sheen, never gritty stone)
    height_to_normal_png(h_atom, strength=2.6, out_path=atom_n_path)
    height_to_normal_png(h_bb, strength=4.2, out_path=bb_n_path)

    # Calibrated roughness fields (encoded directly as linear scalar values)
    save_gray_png(0.18 + (1.0 - h_atom) * 0.22, atom_r_path)
    save_gray_png(0.20 + (1.0 - h_bb) * 0.26, bb_r_path)

    return [atom_n_path, atom_r_path, bb_n_path, bb_r_path]


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    # Tightly budgeted for <600 KB total gzipped (A+B+C GLBs + HDR + 4 PBR maps)
    # PMREM cubemap smooths equirectangular input cleanly at 384x192.
    hdr_path = generate_lab_studio_hdr(384, 192)
    normal_size = 384
    rough_size = 256
    fbm_n = (
        periodic_value_noise(normal_size, 6, seed=11) * 0.45
        + periodic_value_noise(normal_size, 14, seed=23) * 0.30
        + periodic_value_noise(normal_size, 28, seed=37) * 0.17
        + periodic_value_noise(normal_size, 56, seed=53) * 0.08
    )
    cn = np.linspace(0, 1, normal_size, endpoint=False, dtype=np.float32)
    uun, vvn = np.meshgrid(cn, cn)
    hel_n = np.sin((vvn * 16.0 + uun * 2.0) * 2.0 * math.pi + fbm_n * 1.4) * 0.5 + 0.5
    rib_n = np.sin(vvn * 48.0 * 2.0 * math.pi) * 0.5 + 0.5
    h_atom_n = np.clip(fbm_n * 0.85 + 0.15 * (0.5 + 0.5 * np.sin(uun * 8 * math.pi) * np.cos(vvn * 8 * math.pi)), 0.0, 1.0)
    h_bb_n = np.clip(hel_n * 0.56 + rib_n * 0.18 + fbm_n * 0.26, 0.0, 1.0)
    atom_n_path = os.path.join(OUT_DIR, "dna_atom_normal.png")
    bb_n_path = os.path.join(OUT_DIR, "dna_backbone_normal.png")
    height_to_normal_png(h_atom_n, strength=2.6, out_path=atom_n_path)
    height_to_normal_png(h_bb_n, strength=4.2, out_path=bb_n_path)

    fbm_r = (
        periodic_value_noise(rough_size, 6, seed=11) * 0.45
        + periodic_value_noise(rough_size, 14, seed=23) * 0.30
        + periodic_value_noise(rough_size, 28, seed=37) * 0.17
        + periodic_value_noise(rough_size, 56, seed=53) * 0.08
    )
    cr = np.linspace(0, 1, rough_size, endpoint=False, dtype=np.float32)
    uur, vvr = np.meshgrid(cr, cr)
    hel_r = np.sin((vvr * 16.0 + uur * 2.0) * 2.0 * math.pi + fbm_r * 1.4) * 0.5 + 0.5
    rib_r = np.sin(vvr * 48.0 * 2.0 * math.pi) * 0.5 + 0.5
    h_atom_r = np.clip(fbm_r * 0.85 + 0.15 * (0.5 + 0.5 * np.sin(uur * 8 * math.pi) * np.cos(vvr * 8 * math.pi)), 0.0, 1.0)
    h_bb_r = np.clip(hel_r * 0.56 + rib_r * 0.18 + fbm_r * 0.26, 0.0, 1.0)
    atom_r_path = os.path.join(OUT_DIR, "dna_atom_roughness.png")
    bb_r_path = os.path.join(OUT_DIR, "dna_backbone_roughness.png")
    save_gray_png(0.18 + (1.0 - h_atom_r) * 0.22, atom_r_path)
    save_gray_png(0.20 + (1.0 - h_bb_r) * 0.26, bb_r_path)

    map_paths = [atom_n_path, atom_r_path, bb_n_path, bb_r_path]

    all_paths = [hdr_path] + map_paths
    entries = []
    total_raw = 0
    total_gz = 0
    for p in all_paths:
        raw = open(p, "rb").read()
        gz = len(gzip.compress(raw, compresslevel=6))
        total_raw += len(raw)
        total_gz += gz
        entries.append({
            "file": os.path.basename(p),
            "bytes": len(raw),
            "gzipBytes": gz,
            "sha256": hashlib.sha256(raw).hexdigest()[:12],
        })

    manifest = {
        "schema": "genos-dna-lab-textures/v1",
        "hdrResolution": [384, 192],
        "pbrNormalResolution": [normal_size, normal_size],
        "pbrRoughnessResolution": [rough_size, rough_size],
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "files": entries,
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(entries)} lab texture files -> {OUT_DIR}")
    print(f"TOTAL RAW: {total_raw/1024:.1f} KB | TOTAL GZIP: {total_gz/1024:.1f} KB")
    for e in entries:
        print(f"  {e['file']:28s} {e['bytes']/1024:6.1f} KB raw  {e['gzipBytes']/1024:5.1f} KB gz")


if __name__ == "__main__":
    main()
