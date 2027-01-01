"""Deterministic cytogenetics darkfield HDR studio & 6 seamless PBR maps generator
for KROMO-LAB 3D Mode Lab (Blender HD pipeline, Fase B2 — Paket C).

Run via:
    blender --background --python scripts/blender/generate_chromosome_textures.py
or:
    python3 scripts/blender/generate_chromosome_textures.py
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
    """Writes an H x W x 3 non-negative linear float32 image as Radiance RGBE (.hdr)."""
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
    theta = uu * (2.0 * math.pi) - math.pi
    phi = vv * math.pi
    sin_p = np.sin(phi)
    return sin_p * np.cos(theta), np.cos(phi), sin_p * np.sin(theta)


def softbox_lobe(dx, dy, dz, center_dir, half_w_deg=24.0, half_h_deg=14.0, roll_deg=0.0, softness=3.2):
    """Smooth super-Gaussian rectangular studio softbox oriented at center_dir."""
    c = np.array(center_dir, dtype=np.float32)
    c /= np.linalg.norm(c)
    up_ref = (
        np.array([0.0, 1.0, 0.0], dtype=np.float32)
        if abs(c[1]) < 0.92
        else np.array([1.0, 0.0, 0.0], dtype=np.float32)
    )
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


def generate_karyo_lab_studio_hdr(w=384, h=192):
    """Indigo-violet-obsidian darkfield cytogenetics studio lighting."""
    dx, dy, dz = direction_grid(w, h)

    zenith = np.array([0.032, 0.036, 0.112], dtype=np.float32)
    horizon = np.array([0.050, 0.060, 0.165], dtype=np.float32)
    nadir = np.array([0.015, 0.016, 0.044], dtype=np.float32)

    img = np.zeros((h, w, 3), dtype=np.float32)
    upper = np.clip(dy, 0.0, 1.0)[..., None]
    lower = np.clip(-dy, 0.0, 1.0)[..., None]
    img += horizon * (1.0 - upper - lower) + zenith * upper + nadir * lower

    # 1. Cool-neutral 5600K key softbox (sculpts chromatin loop relief cleanly)
    key = softbox_lobe(dx, dy, dz, (-0.54, 0.56, 0.62), half_w_deg=26, half_h_deg=16, roll_deg=-15, softness=3.4)
    img += key[..., None] * np.array([2.20, 2.18, 2.28], dtype=np.float32)

    # 2. Cyan rim strip (separates kinetochore fibrils & right chromatid silhouette)
    rim_cyan = softbox_lobe(dx, dy, dz, (0.76, 0.24, -0.60), half_w_deg=14, half_h_deg=42, roll_deg=10, softness=3.5)
    img += rim_cyan[..., None] * np.array([0.62, 1.56, 2.10], dtype=np.float32)

    # 3. Magenta-violet counter-rim (adds warmth/depth to telomeres & underside)
    rim_mag = softbox_lobe(dx, dy, dz, (-0.68, -0.28, -0.68), half_w_deg=26, half_h_deg=18, roll_deg=18, softness=3.0)
    img += rim_mag[..., None] * np.array([1.28, 0.48, 1.62], dtype=np.float32)

    # 4. Soft sapphire fill card (keeps dark G+ heterochromatin bands readable)
    fill = softbox_lobe(dx, dy, dz, (0.64, -0.06, 0.76), half_w_deg=34, half_h_deg=24, softness=2.6)
    img += fill[..., None] * np.array([0.32, 0.44, 0.68], dtype=np.float32)

    # 5. Subtle overhead diffused canopy (never washes out cavity AO)
    overhead = softbox_lobe(dx, dy, dz, (0.04, 0.98, 0.12), half_w_deg=40, half_h_deg=40, softness=2.2)
    img += overhead[..., None] * np.array([0.24, 0.28, 0.44], dtype=np.float32)

    out_path = os.path.join(OUT_DIR, "karyo_lab_studio.hdr")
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


def periodic_nucleosome_beads(size, count=48, seed=101):
    """Seamless wrapped radial lobe heightfield evocative of ~10-11 nm nucleosome clusters."""
    rng = np.random.default_rng(seed)
    coords = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(coords, coords)
    h = np.zeros((size, size), dtype=np.float32)
    for _ in range(count):
        cx = float(rng.random())
        cy = float(rng.random())
        rad = float(0.032 + rng.random() * 0.044)
        amp = float(0.28 + rng.random() * 0.36)
        dx = np.abs(uu - cx)
        dy = np.abs(vv - cy)
        dx = np.minimum(dx, 1.0 - dx)
        dy = np.minimum(dy, 1.0 - dy)
        d2 = (dx * dx + dy * dy) / (rad * rad)
        h += np.exp(-d2 * 1.9) * amp
    mx = float(np.max(h))
    return h / mx if mx > 1e-6 else h


def build_chromatin_loop_height(size, seed_offset=0):
    fbm = (
        periodic_value_noise(size, 6, seed=13 + seed_offset) * 0.38
        + periodic_value_noise(size, 12, seed=29 + seed_offset) * 0.28
        + periodic_value_noise(size, 24, seed=47 + seed_offset) * 0.20
        + periodic_value_noise(size, 48, seed=71 + seed_offset) * 0.14
    )
    beads = periodic_nucleosome_beads(size, count=56, seed=107 + seed_offset)
    return np.clip(fbm * 0.56 + beads * 0.44, 0.0, 1.0)


def build_giemsa_band_height(size, seed_offset=0):
    fbm = (
        periodic_value_noise(size, 8, seed=17 + seed_offset) * 0.42
        + periodic_value_noise(size, 16, seed=31 + seed_offset) * 0.32
        + periodic_value_noise(size, 32, seed=59 + seed_offset) * 0.26
    )
    coords = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(coords, coords)
    # Transverse heterochromatin G+ / euchromatin G- condensation ripples
    band_macro = np.sin(vv * 8.0 * 2.0 * math.pi + fbm * 0.9) * 0.5 + 0.5
    band_micro = np.sin((vv * 24.0 + uu * 2.0) * 2.0 * math.pi + fbm * 1.3) * 0.5 + 0.5
    return np.clip(band_macro * 0.44 + band_micro * 0.24 + fbm * 0.32, 0.0, 1.0)


def build_kinetochore_metal_height(size, seed_offset=0):
    fbm = (
        periodic_value_noise(size, 8, seed=19 + seed_offset) * 0.40
        + periodic_value_noise(size, 18, seed=37 + seed_offset) * 0.35
        + periodic_value_noise(size, 40, seed=67 + seed_offset) * 0.25
    )
    coords = np.linspace(0, 1, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(coords, coords)
    # Layered trilaminar plate weave & fibril striations
    fibrils = np.sin((uu * 20.0 + vv * 4.0) * 2.0 * math.pi + fbm * 1.1) * 0.5 + 0.5
    laminas = np.sin(vv * 12.0 * 2.0 * math.pi) * 0.5 + 0.5
    return np.clip(fibrils * 0.40 + laminas * 0.25 + fbm * 0.35, 0.0, 1.0)


def height_to_normal_png(height, strength, out_path):
    """Computes a tileable tangent-space normal map (+Y up OpenGL convention)."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack([
        nx * inv_len * 0.5 + 0.5,
        ny * inv_len * 0.5 + 0.5,
        nz * inv_len * 0.5 + 0.5,
    ], axis=2)
    Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), mode="RGB").save(out_path, optimize=True)


def save_gray_png(arr_01, out_path):
    Image.fromarray(np.clip(arr_01 * 255.0, 0, 255).astype(np.uint8), mode="L").save(out_path, optimize=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    normal_size = 384
    rough_size = 256

    hdr_path = generate_karyo_lab_studio_hdr(384, 192)

    # Normal maps (384px RGB tangent-space)
    cl_n = os.path.join(OUT_DIR, "chromatin_loop_normal.png")
    gb_n = os.path.join(OUT_DIR, "giemsa_band_normal.png")
    km_n = os.path.join(OUT_DIR, "kinetochore_metal_normal.png")
    height_to_normal_png(build_chromatin_loop_height(normal_size), strength=3.4, out_path=cl_n)
    height_to_normal_png(build_giemsa_band_height(normal_size), strength=3.1, out_path=gb_n)
    height_to_normal_png(build_kinetochore_metal_height(normal_size), strength=2.9, out_path=km_n)

    # Roughness maps (256px linear grayscale — hydrated chromatin vs structural proteins)
    cl_r = os.path.join(OUT_DIR, "chromatin_loop_roughness.png")
    gb_r = os.path.join(OUT_DIR, "giemsa_band_roughness.png")
    km_r = os.path.join(OUT_DIR, "kinetochore_metal_roughness.png")
    save_gray_png(0.42 + (1.0 - build_chromatin_loop_height(rough_size)) * 0.30, cl_r)
    save_gray_png(0.38 + (1.0 - build_giemsa_band_height(rough_size)) * 0.28, gb_r)
    save_gray_png(0.22 + (1.0 - build_kinetochore_metal_height(rough_size)) * 0.22, km_r)

    all_paths = [hdr_path, cl_n, cl_r, gb_n, gb_r, km_n, km_r]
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
        "schema": "kromo-lab-textures/v1",
        "version": "3.0.0-alpha.6",
        "suite": "Paket C — Darkfield HDR Studio & 6 Seamless PBR Maps",
        "hdrResolution": [384, 192],
        "pbrNormalResolution": [normal_size, normal_size],
        "pbrRoughnessResolution": [rough_size, rough_size],
        "totalRawBytes": total_raw,
        "totalGzipBytes": total_gz,
        "files": entries,
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"GENERATED {len(entries)} KROMO-LAB texture files -> {OUT_DIR}")
    print(f"TOTAL RAW: {total_raw/1024:.1f} KB | TOTAL GZIP: {total_gz/1024:.1f} KB")
    for e in entries:
        print(f"  {e['file']:32s} {e['bytes']/1024:6.1f} KB raw  {e['gzipBytes']/1024:5.1f} KB gz")


if __name__ == "__main__":
    main()
