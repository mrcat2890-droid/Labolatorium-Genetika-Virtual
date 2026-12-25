"""Deterministic endoscopic darkfield HDR studio & seamless PBR texture generator
for Sickle-Mut 3D Mode Lab (Blender HD pipeline, Fase B2).

Run via:
    python3 scripts/blender/generate_blood_textures.py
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
    u = (np.arange(w, dtype=np.float32) + 0.5) / w
    v = (np.arange(h, dtype=np.float32) + 0.5) / h
    uu, vv = np.meshgrid(u, v)
    theta = uu * (2.0 * math.pi) - math.pi
    phi = vv * math.pi
    sin_p = np.sin(phi)
    return sin_p * np.cos(theta), np.cos(phi), sin_p * np.sin(theta)


def softbox_lobe(dx, dy, dz, center_dir, half_w_deg=24.0, half_h_deg=14.0, roll_deg=0.0, softness=3.2):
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
    d_box = (np.abs(ang_r) / math.radians(half_w_deg)) ** softness + (np.abs(ang_u) / math.radians(half_h_deg)) ** softness
    return np.exp(-d_box) * (facing > 0.0).astype(np.float32)


def generate_blood_studio_hdr(w=384, h=192):
    dx, dy, dz = direction_grid(w, h)

    # Rich ruby-obsidian endoscopic darkfield base (matches arterial darkfield blood mood)
    zenith = np.array([0.055, 0.022, 0.032], dtype=np.float32)
    horizon = np.array([0.088, 0.030, 0.044], dtype=np.float32)
    nadir = np.array([0.028, 0.008, 0.015], dtype=np.float32)

    img = np.zeros((h, w, 3), dtype=np.float32)
    upper = np.clip(dy, 0.0, 1.0)[..., None]
    lower = np.clip(-dy, 0.0, 1.0)[..., None]
    img += horizon * (1.0 - upper - lower) + zenith * upper + nadir * lower

    # 1. Warm-neutral key softbox (wet lipid membrane catchlight without plastic glare)
    key = softbox_lobe(dx, dy, dz, (-0.52, 0.68, 0.52), half_w_deg=24, half_h_deg=13, roll_deg=-15, softness=3.4)
    img += key[..., None] * np.array([2.15, 2.02, 1.92], dtype=np.float32)

    # 2. Deep arterial ruby rim strip (illuminates thin biconcave RBC dimple translucency)
    rim_ruby = softbox_lobe(dx, dy, dz, (0.66, -0.22, -0.72), half_w_deg=18, half_h_deg=40, roll_deg=10, softness=3.2)
    img += rim_ruby[..., None] * np.array([1.85, 0.34, 0.42], dtype=np.float32)

    # 3. Cool slate-blue fill card (keeps neutrophils & platelets crisp with clean shadow separation)
    fill_cool = softbox_lobe(dx, dy, dz, (0.72, 0.25, 0.65), half_w_deg=32, half_h_deg=22, softness=2.6)
    img += fill_cool[..., None] * np.array([0.36, 0.46, 0.58], dtype=np.float32)

    # 4. Restrained amber accent (adds depth on stenosis & VCAM-1 complexes)
    amber_rim = softbox_lobe(dx, dy, dz, (-0.70, -0.35, -0.62), half_w_deg=26, half_h_deg=16, softness=3.0)
    img += amber_rim[..., None] * np.array([0.92, 0.52, 0.20], dtype=np.float32)

    # 5. Soft low overhead canopy
    overhead = softbox_lobe(dx, dy, dz, (0.05, 0.96, 0.15), half_w_deg=44, half_h_deg=44, softness=2.2)
    img += overhead[..., None] * np.array([0.32, 0.26, 0.28], dtype=np.float32)

    out_path = os.path.join(OUT_DIR, "blood_lab_studio.hdr")
    write_radiance_hdr(out_path, img)
    return out_path


def periodic_value_noise(size, freq, seed=0):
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


def periodic_voronoi_height(size, n_cells=56, stretch_x=1.5, seed=7):
    """Exact tileable elongated endothelial cobblestone mucosa heightfield (shear-aligned along X)."""
    rng = np.random.default_rng(seed)
    pts_x = rng.random(n_cells, dtype=np.float32)
    pts_y = rng.random(n_cells, dtype=np.float32)

    coords = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(coords, coords)

    d1 = np.full((size, size), 1e9, dtype=np.float32)
    d2 = np.full((size, size), 1e9, dtype=np.float32)

    # Mild organic warp
    warp = (periodic_value_noise(size, 6, seed=seed + 3) - 0.5) * 0.035
    u_w = (uu + warp) % 1.0
    v_w = (vv - warp * 0.7) % 1.0

    for px, py in zip(pts_x, pts_y):
        dx = np.abs(u_w - px)
        dx = np.minimum(dx, 1.0 - dx) / stretch_x
        dy = np.abs(v_w - py)
        dy = np.minimum(dy, 1.0 - dy)
        dist = np.sqrt(dx * dx + dy * dy)
        mask = dist < d1
        d2 = np.where(mask, d1, np.minimum(d2, dist))
        d1 = np.where(mask, dist, d1)

    edge = np.clip((d2 - d1) * 14.0, 0.0, 1.0)
    # Rounded mucosal dome height with crisp recessed intercellular junction crevice
    dome = np.sin(np.clip(edge, 0.0, 1.0) * math.pi * 0.5) ** 0.75
    return dome


def periodic_smooth(arr, passes=2):
    out = arr.astype(np.float32)
    for _ in range(passes):
        out = (
            out * 4.0
            + (np.roll(out, 1, axis=0) + np.roll(out, -1, axis=0) + np.roll(out, 1, axis=1) + np.roll(out, -1, axis=1)) * 2.0
            + np.roll(np.roll(out, 1, axis=0), 1, axis=1)
            + np.roll(np.roll(out, 1, axis=0), -1, axis=1)
            + np.roll(np.roll(out, -1, axis=0), 1, axis=1)
            + np.roll(np.roll(out, -1, axis=0), -1, axis=1)
        ) / 16.0
    return out


def height_to_normal_png(height, strength, out_path):
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack([nx * inv_len * 0.5 + 0.5, ny * inv_len * 0.5 + 0.5, nz * inv_len * 0.5 + 0.5], axis=2)
    Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), mode="RGB").save(out_path, optimize=True)


def save_gray_png(arr_01, out_path):
    Image.fromarray(np.clip(arr_01 * 255.0, 0, 255).astype(np.uint8), mode="L").save(out_path, optimize=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    hdr_path = generate_blood_studio_hdr(384, 192)

    ns = 320
    rs = 192

    # 1. RBC spectrin-cytoskeleton micro-lipid membrane
    def make_rbc_h(sz):
        return np.clip(
            periodic_value_noise(sz, 8, seed=11) * 0.42
            + periodic_value_noise(sz, 16, seed=19) * 0.34
            + periodic_value_noise(sz, 32, seed=29) * 0.24,
            0.0, 1.0,
        )

    rbc_n = os.path.join(OUT_DIR, "rbc_lipid_normal.png")
    rbc_r = os.path.join(OUT_DIR, "rbc_lipid_roughness.png")
    height_to_normal_png(make_rbc_h(ns), strength=2.2, out_path=rbc_n)
    save_gray_png(0.28 + (1.0 - make_rbc_h(rs)) * 0.24, rbc_r)

    # 2. Shear-aligned cobblestone endothelial mucosa (soft organic bevels without faceted glare)
    def make_endo_h(sz):
        vor = periodic_smooth(periodic_voronoi_height(sz, n_cells=52, stretch_x=1.55, seed=7), passes=2)
        fine = periodic_value_noise(sz, 24, seed=41) * 0.12
        return np.clip(vor * 0.88 + fine, 0.0, 1.0)

    endo_n = os.path.join(OUT_DIR, "endothelium_hd_normal.png")
    endo_r = os.path.join(OUT_DIR, "endothelium_hd_roughness.png")
    height_to_normal_png(make_endo_h(ns), strength=2.3, out_path=endo_n)
    save_gray_png(0.28 + (1.0 - make_endo_h(rs)) * 0.30, endo_r)

    # 3. Tunica media circumferential smooth muscle bundles
    def make_media_h(sz):
        coords = np.linspace(0, 1, sz, endpoint=False, dtype=np.float32)
        uu, vv = np.meshgrid(coords, coords)
        fbm = periodic_value_noise(sz, 8, seed=53) * 0.5 + periodic_value_noise(sz, 20, seed=67) * 0.5
        bundles = np.sin(vv * 22.0 * math.pi + fbm * 2.2) * 0.5 + 0.5
        cross_fibers = np.sin((uu * 14.0 + vv * 4.0) * math.pi + fbm * 1.4) * 0.5 + 0.5
        return np.clip(bundles * 0.58 + cross_fibers * 0.18 + fbm * 0.24, 0.0, 1.0)

    media_n = os.path.join(OUT_DIR, "media_hd_normal.png")
    media_r = os.path.join(OUT_DIR, "media_hd_roughness.png")
    height_to_normal_png(make_media_h(ns), strength=3.6, out_path=media_n)
    save_gray_png(0.46 + (1.0 - make_media_h(rs)) * 0.32, media_r)

    all_paths = [hdr_path, rbc_n, rbc_r, endo_n, endo_r, media_n, media_r]
    entries = []
    tot_raw = 0
    tot_gz = 0
    for p in all_paths:
        raw = open(p, "rb").read()
        gz = len(gzip.compress(raw, compresslevel=6))
        tot_raw += len(raw)
        tot_gz += gz
        entries.append({
            "file": os.path.basename(p),
            "bytes": len(raw),
            "gzipBytes": gz,
            "sha256": hashlib.sha256(raw).hexdigest()[:12],
        })

    manifest = {
        "schema": "sickle-mut-lab-textures/v1",
        "hdrResolution": [384, 192],
        "pbrNormalResolution": [ns, ns],
        "pbrRoughnessResolution": [rs, rs],
        "totalRawBytes": tot_raw,
        "totalGzipBytes": tot_gz,
        "files": entries,
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(entries)} blood lab texture files -> {OUT_DIR}")
    print(f"TOTAL RAW: {tot_raw/1024:.1f} KB | TOTAL GZIP: {tot_gz/1024:.1f} KB")
    for e in entries:
        print(f"  {e['file']:30s} {e['bytes']/1024:6.1f} KB raw  {e['gzipBytes']/1024:5.1f} KB gz")


if __name__ == "__main__":
    main()
