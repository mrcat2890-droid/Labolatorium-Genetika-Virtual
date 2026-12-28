# Rencana Upgrade Realisme 3D Blender — `HEMATO-LAB 3D` (`v2.0.0 → v3.0.0`)

Dokumen ini merencanakan peningkatan kualitas visual **Mode Lab** pada **`HEMATO-LAB 3D`** ([hemato-lab-3d_-blood-physics-&-genetics-simulator](file:///home/th3cat/Labolatorium-Genetika-Virtual/hemato-lab-3d_-blood-physics-&-genetics-simulator), basis `v2.0.0`) menggunakan **`Blender 5.2.3 LTS`** melalui arsitektur **Dual-Pipeline Bersih (`THREE.JS` vs `BLENDER HD · HDR`)** — konsisten dengan standar **`GEN-OS 3D Bio-Core v3.1.0`** dan **`Sickle-Mut 3D v3.0.0`**.

> **Prinsip utama:** Geometri organik berdetail tinggi, *smooth shading*, bevel presisi, UV bersih, dan *cavity ambient occlusion* (`BVHTree`) diproduksi secara **reproducible** oleh skrip Python Blender *headless* (`scripts/blender/`). Seluruh fisika hemodinamika (`Cannon.js`, `Carreau-Yasuda`, `Casson`, `Poiseuille`), reaksi aglutinasi/hemolisis (`C5b-9`), **`Okabe-Ito`**, **Dual Sample Split View (`1` `WebGLRenderer`)**, *Reverse Typing*, serta Studio Ekspor tetap **100% dinamis di Three.js**.

---

## 1. Hasil Audit Lingkungan & Arsitektur `HEMATO-LAB 3D v2.0.0`

### A. Kemampuan Blender di Sistem (Terverifikasi)
- **Executable:** `/usr/bin/blender` — **`Blender 5.2.3 LTS`** (Python `3.14.10`).
- **Modul tersedia:** `bpy.ops.export_scene.gltf`, `numpy`, `PIL` (Pillow), dan `mathutils.bvhtree.BVHTree`.
- **Catatan OS penting:** Paket Blender di OS ini hanya mengaktifkan `BLENDER_EEVEE` (tanpa Cycles). Karena itu, seluruh *baking* dilakukan secara deterministik tanpa ketergantungan GPU/Cycles:
  1. Pemodelan *headless* Blender (`bmesh`, *bevel*, *curve sweep*, *smooth normals*).
  2. ***Hemisphere Cavity AO* via `BVHTree.ray_cast()`** ke *vertex color* `Col` (glTF `COLOR_0`, rentang aman `0.62 – 1.0`).
  3. Generator tekstur HDR studio & peta PBR *seamless* (`numpy` + `PIL`).

### B. Kondisi Kode `HEMATO-LAB 3D v2.0.0`
- **Stack:** React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Three.js `0.187.0`, `cannon-es` `0.20.0`, `gsap` `3.15.1`, Tailwind CSS v4, **`31/31` test PASS**, `6/6` viewport `0/0/0`.
- **Addons Three.js tersedia:** `GLTFLoader`, `HDRLoader` (pengganti `RGBELoader` bebas warning deprecated), dan `RoomEnvironment`.
- **Aset 3D prosedural saat ini ([proceduralModels.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/hemato-lab-3d_-blood-physics-&-genetics-simulator/src/three/proceduralModels.ts), [BloodSimulationScene.tsx](file:///home/th3cat/Labolatorium-Genetika-Virtual/hemato-lab-3d_-blood-physics-&-genetics-simulator/src/three/BloodSimulationScene.tsx)):**
  - **Eritrosit (`rbcHullGeo`):** `LatheGeometry` *Evans & Fung (1972)* (`R0 = 1.0`, `C0/C2/C4 = 0.1035805 / 1.0012695 / -0.561381`) + cincin spektrin `TorusGeometry`.
  - **Epitop permukaan:** `CylinderGeometry` stalk + `ConeGeometry` (Antigen A `GalNAc`), `CylinderGeometry` 6-sisi (Antigen B `D-Gal`), `CylinderGeometry` + `SphereGeometry` (Antigen D `RhD` di `y = ±0.315`).
  - **Antibodi:** rakitan `CylinderGeometry`/`SphereGeometry`/`TorusGeometry` untuk pentamer **`IgM`** (`Anti-A / Anti-B`, 5 unit + `J-chain`) dan monomer **`IgG`** (`Anti-D`).
  - **Slide 3-Sumur (`wellsEnvGroup`):** `BoxGeometry` kaca + `TorusGeometry` rim + `CylinderGeometry` dasar sumur.
  - **Lingkungan:** `RoomEnvironment` standar, `PCFShadowMap` (sudah diperbarui dari `PCFSoftShadowMap` di Fase 1).
- **Build & PWA:** `base: './'`, `dist/` ter-track di git untuk GitHub Pages, Service Worker `public/sw.js` (`hemato-lab-v2.0.0`).

---

## 2. Pemisahan Tegas Dua Jalur Render (`src/scene/renderTierConfig.ts`)

| Aspek | Jalur **`THREE.JS`** (`three_procedural`) | Jalur **`BLENDER HD · HDR`** (`blender_hd`) |
| :--- | :--- | :--- |
| **Kapan Aktif Otomatis** | **Mode Belajar**, perangkat **`low` / hemat daya**, *software WebGL* (`SwiftShader`), & *fallback* offline | **Mode Lab** pada perangkat **`medium` / `ultra`** (dan `auto` saat GPU *hardware* memadai) |
| **Beban Unduh Awal** | **`+0 KB`** (100% prosedural) | ***Lazy-load* saat masuk Mode Lab** (`sw.js` *runtime cache*) |
| **Geometri Sel, Epitop & Antibodi** | Prosedural `proceduralModels.ts` | **`.glb` Blender `5.2.3 LTS` (`public/models/lab/`)** |
| **Pencahayaan & Permukaan** | `RoomEnvironment` + normal kanvas `shaders.ts` | **`hemato_lab_studio.hdr` (`HDRLoader` → `PMREM`) + peta PBR seamless** |
| **Kedalaman Lekukan** | Standar PBR | ***Baked BVHTree Cavity AO* (`COLOR_0`, rentang `0.62–1.0`)** |
| **Kontrol UI** | Lencana **`THREE.JS`** + pesan ramah di tier `low` | Lencana **`BLENDER HD`** + toggle `Auto / Three.js / Blender HD` |

> **Aturan emas warna & `Okabe-Ito`:** File `.glb` **tidak** mem-*bake* warna mati (`A/B/D`, `Anti-A/B/D`, donor vs pasien, maupun `Okabe-Ito`). Material warna tetap dikendalikan secara dinamis di `HemoAssetLibrary.applyPalette()` agar peralihan **Standar ↔ `Okabe-Ito`** dan tema **Mode Belajar ↔ Mode Lab** bekerja seketika tanpa memuat ulang `.glb`.

---

## 3. Daftar Aset 3D Blender & Landasan Ilmiah

### Paket A — Agen Seluler & Epitop Permukaan (*Prioritas Utama*)
1. **`rbc_evans_fung_hd.glb`**
   - Diskus bikonkaf **Evans & Fung (1972)** presisi (`R0 = 1.0`, skala identik `proceduralModels.ts`) dengan distribusi cincin radial halus + *baked BVHTree cavity AO* pada cekungan pallor tengah & UV polar bersih untuk `rbc_lipid_normal/roughness`.
2. **`antigen_a_galnac_hd.glb`**
   - Tangkai oligosakarida *H-antigen* ramping + kepala **GalNAc** piramida/kristal ber-*bevel* tajam (siluet `▲` tetap tegas di mode **`Okabe-Ito`**, `2` submesh: `stalk` + `cap` agar warna bisa di-override).
3. **`antigen_b_dgal_hd.glb`**
   - Tangkai oligosakarida + cincin **D-Galaktosa** heksagonal *pyranose* ber-*bevel* (siluet `⬡` tegas di mode **`Okabe-Ito`**).
4. **`antigen_d_rhd_complex_hd.glb`**
   - Bundel **12-heliks transmembran `RhD`** terorganisasi melingkar + kubah epitop ekstraseluler halus ber-*cavity AO* (elevasi pas **`y = ±0.315`** di atas bahu bikonkaf Evans & Fung).

### Paket B — Antibodi, Komplemen `C5b-9` & Slide 3-Sumur
5. **`antibody_igm_pentamer_hd.glb`**
   - Rakitan skematis **pentamer IgM** bervalensi `10` (cincin **`J-chain`** tengah ber-*bevel* + `5` unit-Y lengan `Fc/Fab` berengsel disulfida & capit paratope) — terinspirasi `PDB:2RCJ`. *Berlabel skematis.*
6. **`antibody_igg_monomer_hd.glb`**
   - Monomer **IgG Anti-D** berbentuk-Y organik (batang `Fc` berlekuk + daerah *hinge* + `2` lengan `Fab` dengan capit paratope).
7. **`slide_well_dish_hd.glb`**
   - Cekungan sumur kaca optik ber-*bevel* + cincin reagen logam *anodized* halus untuk menggantikan `TorusGeometry` polos pada **`Slide Aglutinasi 3D`**.
8. **`mac_c5b9_pore_hd.glb`**
   - Cincin pori **Membrane Attack Complex (`C5b-9`)** transmembran (~16 subunit *poly-C9*) yang muncul di permukaan eritrosit yang sedang lisis hanya ketika **`triggerHemolysis === true`**.

### Paket C — Studio HDR & Peta PBR Seamless (`public/textures/lab/`)
9. **`hemato_lab_studio.hdr`** (`384×192` Radiance RGBE via `numpy` + `PIL`) — studio *hematology darkfield* berdasar *ruby–obsidian* gelap dengan *key softbox* hangat-netral, *rim strip* biru-sian lembut, dan *backlight* merah-rubi yang menonjolkan ketembusan cahaya cekungan bikonkaf eritrosit.
10. **6 Peta PBR seamless** (`384px` normal / `256px` roughness):
    - `rbc_lipid_normal.png` & `rbc_lipid_roughness.png`
    - `endothelium_hd_normal.png` & `endothelium_hd_roughness.png` (`periodic_smooth` halus agar pantulan dinding vaskular organik tanpa faset)
    - `slide_glass_normal.png` & `slide_glass_roughness.png`

### Paket D — Referensi Molekuler *Hero* (*Opsional*)
11. **`abo_transferase_schematic.glb`**
    - Model skematis kuaterner **glikosiltransferase `ABO`** (`PDB:1LZ0` referensi konseptual: kantong katalitik `UDP-GalNAc` vs `UDP-D-Gal` dan penanda residu kunci `Leu266Met / Gly268Ala`) untuk pratinjau 3D interaktif *drag 360°* di dalam **`BioscienceModal.tsx`** (`1` `WebGLRenderer` via `setScissor`). *Wajib berlabel jujur: "Representasi skematis — bukan model atomik PDB."*

---

## 4. Tahapan Eksekusi (5 Fase Berurutan)

### Fase B1 — Fondasi Pipeline Blender, `renderTierConfig.ts` & Aset Inti (`Paket A`) *(✅ Selesai)*
- [x] Buat `scripts/blender/common_bmesh.py` (konversi Three.js Y-up ↔ Blender Z-up, *bevel*, UV bersih, **`BVHTree` cavity AO → `COLOR_0`**, validasi bbox, ekspor `.glb` tanpa Draco).
- [x] Buat `scripts/blender/build_hemato_core_assets.py` → `public/models/lab/{rbc_evans_fung_hd,antigen_a_galnac_hd,antigen_b_dgal_hd,antigen_d_rhd_complex_hd}.glb` + `manifest.json` (**`98.3 KB` raw / `31.0 KB` gzip**).
- [x] Tambahkan `"build:blender"` di `package.json`.
- [x] Buat `src/three/renderTierConfig.ts` (`resolveHematoRenderPipeline`) + `src/three/blenderAssetLoader.ts` (*lazy-load* + *cache* memori + *fallback* mulus ke `proceduralModels.ts`) + unit test `renderTierConfig.test.ts` (`34/34 PASS`).
- [x] Tambahkan toggle **`Jalur Aset 3D` (`Auto / Three.js / Blender HD`)** dan lencana **`BLENDER HD / THREE.JS`** di `LabPhysicsTab.tsx` / `MobileShell.tsx` (`localStorage`).
- [x] Audit Chrome DevTools `1440×900`: **Mode Belajar `0` GLB (`+0 KB`)**, **Mode Lab `4/4` GLB `200 OK`**, **`57–60 FPS`**, **`0` request ulang saat toggle**, **`Okabe-Ito`** berubah instan di GLB, dan **`0 error / 0 warning / 0 issue`**.

### Fase B2 — Studio HDR, Peta PBR Seamless & Kalibrasi `cavity AO` (`Paket C`) *(✅ Selesai)*
- [x] Buat `scripts/blender/generate_hemato_textures.py` (`numpy` + `PIL`) → `public/textures/lab/hemato_lab_studio.hdr` + 6 PNG PBR seamless + `manifest.json` (**`468.8 KB` raw / `278.5 KB` gzip**; gabungan Paket A + C = **`309.5 KB` gz / `600 KB`**).
- [x] Integrasikan **`HDRLoader`** (`three/addons/loaders/HDRLoader.js`, **`0` warning deprecated**) + `PMREMGenerator` dan *swap* mulus `RoomEnvironment ↔ hemato_lab_studio.hdr`.
- [x] Kalibrasi `normalScale` (`0.24`), `roughnessMap`, `uHasEndoMaps` (`periodic_smooth=2`), `slide_glass_normal/roughness`, dan *multiplier* **`BVHTree` cavity AO** (`USE_COLOR` `0.85`) agar warna *crimson* hemoglobin, epitop `Okabe-Ito`, serta pantulan endotel jernih & bebas faset.
- [x] Audit Chrome DevTools `1440×900`: **Mode Belajar `0` GLB / `0` tekstur**, **Mode Lab `4/4` GLB + `7/7` tekstur `200 OK`**, **`57 FPS`** di pembuluh (`35–42 FPS` di 3-sumur), **`0` request ulang saat toggle**, dan **`0 error / 0 warning / 0 issue`**.

### Fase B3 — Antibodi `IgM/IgG`, Slide 3-Sumur & Pori `C5b-9` (`Paket B`) *(✅ Selesai)*
- [x] Buat `scripts/blender/build_hemato_immuno_assets.py` → `antibody_igm_pentamer_hd.glb` (`2.016` tris, `23.4 KB` gz), `antibody_igg_monomer_hd.glb` (`360` tris, `5.3 KB` gz), `slide_well_dish_hd.glb` (`864` tris, `9.1 KB` gz), dan `mac_c5b9_pore_hd.glb` (`1.584` tris, `16.4 KB` gz). Total **A + B + C = `361.8 KB` gz / `600 KB`** (sisa `238.2 KB` gz).
- [x] Hubungkan `slide_well_dish_hd.glb` di **`Slide Aglutinasi 3D`** (+ perbaikan batas ketinggian sel `-0.58 → -0.42` agar bebas *clipping*), serta `mac_c5b9_pore_hd.glb` khusus pada sel lisis (`triggerHemolysis === true` / `Split View` panel kanan `Lisis`).
- [x] Audit Chrome DevTools `1440×900`: **Mode Belajar `0` GLB / `0` tekstur**, **Mode Lab `8/8` GLB + `7/7` tekstur `200 OK`**, **`58–60 FPS`** (pembuluh & inspektor), **`0` request ulang saat toggle**, **`Split View` `<canvas> === 1`**, dan **`0 error / 0 warning / 0 issue`**.

### Fase B4 — Referensi Kuaterner `ABO` Transferase Skematis (`Paket D`, *✅ Selesai*)
- [x] Buat `scripts/blender/build_abo_transferase.py` → `abo_transferase_schematic.glb` (`2.826` tris, `84.3 KB` raw / **`38.4 KB` gz**, `4` submesh: `abo_core_domains`, `abo_donor_pocket`, `abo_specificity_pair` **Leu266Met/Gly268Ala**, `abo_mn_cofactor` **Mn²⁺ motif DVD Asp211–Val212–Asp213**). Total **A+B+C+D = `818.2 KB` raw / `399.3 KB` gzip / `600 KB`** (sisa `200.7 KB` gz).
- [x] Integrasikan pratinjau interaktif *drag 360°* (`Iᴬ` ↔ `Iᴮ`, *lazy on-demand* di **`BioscienceModal.tsx`**, **1 konteks WebGL** via *scissor + 2D blit*, *fallback* bersih tanpa `<canvas>` di jalur `THREE.JS` / Mode Belajar, berlabel *"skematis — bukan peta atomik PDB"*).
- [x] Audit Chrome DevTools `1440×900`: **Mode Belajar `0` GLB / `0` tekstur**, **Mode Lab `8/8` → `9/9` GLB `200 OK`**, **`is2d: true` (`1` WebGL context)**, **`57 FPS`**, **`0` duplikat**, dan **`0 error / 0 warning / 0 issue`**.

### Fase B5 — Audit Budget, `sw.js v3.0.0`, 6 Viewport & Rilis `v3.0.0` *(✅ Selesai)*
- [x] Audit ukuran total `public/models/lab/` (`9` GLB: `349.4 KB` raw / **`120.9 KB` gz**) + `public/textures/lab/` (`7` file: `468.8 KB` raw / **`278.5 KB` gz**) = **`818.2 KB` raw / `399.4 KB` gzip** (**≤ `600 KB` gzip**, sisa `200.6 KB` gz, tanpa Draco WASM).
- [x] Naikkan versi cache `public/sw.js` ke **`hemato-lab-v3.0.0`** (aset `models/lab/` & `textures/lab/` terverifikasi **tidak** masuk `CORE_ASSETS`, murni *runtime cache*).
- [x] Uji penuh `npm run lint`, **`34/34` test PASS**, `npm run build`, **`Okabe-Ito`**, **`Split View`**, **`Reverse Typing`**, **`Kurva μ(γ̇)`**, **Ekspor `PNG 1×/2×`**, dan **audit Chrome DevTools `0/0/0` di 6 viewport** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`, **`59 FPS`**).
- [x] Perbarui `package.json`, `labExport.ts`, `README.md`, `CHANGELOG.md`, dan `pwaAndRelease.test.ts` ke **`v3.0.0`**.

---

## 5. Anggaran Teknis & Target Performa

| Parameter | Target Maksimal | Catatan |
| :--- | :--- | :--- |
| `rbc_evans_fung_hd.glb` | `800 – 1.400 tris` | Dipakai ulang di ~36 sel & `Split View` |
| `antigen_{a,b,d}_*_hd.glb` | `150 – 400 tris / aset` | Di-*share* lewat `HemoAssetLibrary` |
| `antibody_igm_pentamer_hd.glb` | `1.000 – 1.800 tris` | Skematis 5 unit-Y + `J-chain` |
| `antibody_igg_monomer_hd.glb` | `250 – 500 tris` | Monomer `Anti-D` |
| `slide_well_dish_hd.glb` | `500 – 900 tris` | `3` sumur di mode `Slide Aglutinasi 3D` |
| `mac_c5b9_pore_hd.glb` | `600 – 1.100 tris` | Hanya muncul saat lisis `C5b-9` aktif |
| Total `models/lab/*.glb` (A+B+D) | `≤ 850 KB` raw (`≤ 310 KB` gz) | Tanpa WASM Draco |
| Total `textures/lab/*` (HDR + 6 PBR) | `≤ 550 KB` raw (`≤ 290 KB` gz) | `384×192` HDR + `384/256px` PBR |
| **Grand Total Lazy-Load Mode Lab** | **`≤ 600 KB` gzip** | **`+0 KB` di Mode Belajar & device `low`** |
| FPS Desktop (`1440×900`, `BLENDER HD`) | `≥ 50–60 FPS` | Fisika `Cannon.js` & shader tidak berubah |
| FPS HP / `Ringan` (`THREE.JS`) | `≥ 45–60 FPS` | Nol preload GLB/HDR |

---

## 6. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Blender OS tanpa Cycles | `bake` Cycles gagal | Gunakan `BVHTree.ray_cast()` hemisphere AO → `COLOR_0` + tekstur `numpy`/`PIL` |
| `COLOR_0` menimpa warna `Okabe-Ito` | Epitop kusam / berubah rona | Kalibrasi `COLOR_0` murni abu-terang **`0.62 – 1.0`** |
| Kubah `RhD` tenggelam lagi di permukaan bikonkaf | Epitop `●` tak terlihat di `Split View` | Kunci offset `y = ±0.315` dan validasi otomatis bbox di skrip Blender |
| `dist/` membengkak di repo portal | Git clone melambat | Budget ketat `≤ 600 KB` gzip + *lazy-load* |
| `sw.js` men-cache aset `BLENDER HD` di awal | Mode Belajar lambat terpasang | Pisahkan `models/lab/` & `textures/lab/` dari `CORE_ASSETS` |

---

## 7. Keputusan Singkat Sebelum Mulai Fase B1

1. **Cakupan aset:** Mulai lengkap **Paket A + B + C + D** (*termasuk `mac_c5b9_pore` & `abo_transferase_schematic`*), atau **Paket A + B + C** dulu tanpa Paket D?
2. **Penempatan `BLENDER HD`:** **Khusus Mode Lab** *(direkomendasikan agar Mode Belajar tetap super ringan & `+0 KB`)*?
3. **Target ukuran aset:** Ketat **`≤ 600 KB` gzip** *(ramah GitHub Pages & HP)* atau **`≤ 1.2 MB` gzip** (*ultra-detail desktop*)?
4. **Target rilis versi:** **`v3.0.0`** (konsisten dengan `GEN-OS 3D Bio-Core v3.1.0` & `Sickle-Mut 3D v3.0.0`)?
