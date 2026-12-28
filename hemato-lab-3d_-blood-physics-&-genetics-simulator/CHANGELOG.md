# CHANGELOG — HEMATO-LAB 3D

Semua perubahan penting pada **`HEMATO-LAB 3D: Blood Physics & Genetics Simulator`** dicatat di dokumen ini.

---

## [3.0.0] — 2026-12-28

Rilis upgrade realisme 3D **Blender `5.2.3 LTS`** melalui **Dual-Pipeline (`THREE.JS` vs `BLENDER HD · HDR`)** khusus Mode Lab (**`818.2 KB` raw / `399.4 KB` gzip** dari batas `600 KB` gz; **`+0 KB` di Mode Belajar**).

### Fase B5 — Audit Budget, PWA `v3.0.0`, 6 Viewport & Rilis
- Audit ukuran disk & gzip: `9` GLB (`349.4 KB` raw / **`120.9 KB` gz**) + `7` file HDR/PBR (`468.8 KB` raw / **`278.5 KB` gz**) = **`818.2 KB` raw / `399.4 KB` gz** (sisa anggaran `200.6 KB` gz, tanpa Draco WASM).
- Menaikkan cache `public/sw.js` ke **`hemato-lab-v3.0.0`** (aset `models/lab/` & `textures/lab/` tetap di luar `CORE_ASSETS`, murni *runtime cache*).
- Memperbarui `package.json`, `labExport.ts`, `README.md`, `CHANGELOG.md`, dan unit test `src/data/pwaAndRelease.test.ts` ke `v3.0.0`.
- Audit menyeluruh Chrome DevTools lintas **6 viewport** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`).

### Fase B2–B4 — Studio HDR/PBR, `IgM/IgG`, `C5b-9`, Slide Wells & `ABO` Transferase (`2910e62`)
- **Paket C (`278.5 KB` gz):** `hemato_lab_studio.hdr` (`HDRLoader`, darkfield *ruby–obsidian*) + 6 peta PBR *seamless* (`rbc_lipid`, `endothelium_hd` `periodic_smooth=2`, `slide_glass`) + kalibrasi `BVHTree` cavity AO (`USE_COLOR` `0.85`).
- **Paket B (`54.2 KB` gz):** `antibody_igm_pentamer_hd.glb`, `antibody_igg_monomer_hd.glb`, `slide_well_dish_hd.glb` (+ perbaikan elevasi sel sumur `-0.58 → -0.42` bebas *clipping*), dan pori `mac_c5b9_pore_hd.glb` (`16`-subunit *poly-C9*).
- **Paket D (`37.6 KB` gz, *lazy on-demand*):** `abo_transferase_schematic.glb` dengan pratinjau *drag 360°* (`Iᴬ` ↔ `Iᴮ`) di `BioscienceModal.tsx` memakai `1` konteks WebGL (*scissor* + *2D blit*).
- Menghapus cache `__pycache__/*.pyc` dari git dan menambahkannya ke `.gitignore`.

### Fase B1 — Fondasi Dual-Pipeline & Aset Inti Paket A (`b591513`)
- Menambahkan `scripts/blender/common_bmesh.py`, `build_hemato_core_assets.py` (`rbc_evans_fung_hd`, `antigen_a_galnac_hd`, `antigen_b_dgal_hd`, `antigen_d_rhd_complex_hd` — `31.0 KB` gz), `renderTierConfig.ts`, `blenderAssetLoader.ts`, `renderTierConfig.test.ts`, serta toggle **`Auto | Three.js | Blender HD`** di `LabPhysicsTab.tsx` dan `MobileShell.tsx`.

---

## [2.0.0] — 2026-12-28

Rilis produksi penuh (Fase 1–7) termasuk integrasi dua arah dengan portal **GEN-OS Laboratorium Genetika Virtual**.

### Fase 7 — PWA Offline, Audit Final 6 Viewport & Dokumentasi
- Menambahkan aset PWA relatif: `public/icon.svg`, `public/manifest.webmanifest`, dan Service Worker `public/sw.js` (`hemato-lab-v2.0.0`, terdaftar khusus di build produksi via `src/main.tsx`).
- Menambahkan `README.md` produksi, `CHANGELOG.md`, serta unit test validasi PWA (`src/data/pwaAndRelease.test.ts`).
- Audit final lintas 6 viewport (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`).

### Fase 6 — Peningkatan Sains Mode Lab (`1e5a32b`)
- **Reverse Typing (Plasma/Serum):** verifikasi `Sel A₁`, `Sel B`, dan `Kontrol Sel O` dengan simulator diskrepansi ABO di `LabBloodTab.tsx` dan `TransfusionModal.tsx`.
- **Kurva Reologi Non-Newtonian Interaktif (SVG):** model **Carreau-Yasuda** dan **Casson** (`Hct 45%`, `37°C`) terhubung langsung ke kontrol `shearStressLevel` & kalkulasi viskositas `bloodViscosityCp`.
- **Kalibrasi Risiko `HDN / RhoGAM` & Catatan `3HD6`:** jadwal profilaksis `Minggu 12–16`, `Minggu 28`, dan `≤72 Jam Pasca Lahir` serta label transparan homolog `3HD6` RhCG vs AlphaFold `Q02161`.
- **Studio Ekspor Mode Lab (`5. Ekspor`):** Snapshot `PNG 1× / 2×` (kanvas 3D murni tanpa `preserveDrawingBuffer`), `.CSV` hemodinamika, dan `.JSON` laporan *crossmatch*.

### Fase 5 — Palet `Okabe-Ito` & Dual Sample Split View (`438af86`)
- Toggle palet ramah buta warna **`Okabe-Ito`** di header (tersimpan di `localStorage`) mengubah warna 3D epitop/reagen, rim sumur, jejak aliran, halo, matriks `8×8`, dan label HUD.
- Elevasi kubah `RhD` (`●`) dinaikkan ke `±0.315` agar selalu menonjol di atas membran bikonkaf Evans & Fung.
- **Dual Sample Split View** dengan **`1` `WebGLRenderer`** (`setViewport` + `setScissor`): preset `Aman vs Lisis` dan `A+ vs B+` (kiri–kanan desktop/landscape, atas–bawah HP portrait).
- Perbaikan overflow header `+4px` di `360×640`.

### Fase 4 — Kuis Dinamis 18 Soal, Bukti Belajar PNG & Mode Guru (`3f6e541`)
- Bank kuis `StudyQuiz.tsx` (`12` teori + `6` generator dinamis, sesi `5 / 10 soal`, progres `localStorage`).
- Generator kartu **Bukti Belajar PNG `1200×675`** bergaya *pearl–sky glass*.
- **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, tautan `Akses Guru`): `Salin Link Kelas` (tanpa `guru=1`) & `Mode Presentasi` (`← / → / PageUp / PageDown / Esc`).

### Fase 3 — Modularisasi Dock, Mobile/Landscape 2-Detent & Kualitas Adaptif (`ee8e592`)
- Memecah `App.tsx` ke `src/components/dock/*`, `MobileStudyShell.tsx`, dan `MobileShell.tsx` (`≤768px` & *short landscape* `≤500px`).
- **Mode Zen**, `setViewOffset` dinamis, serta tier kualitas **`Auto / Ultra / Sedang / Ringan`** dengan `Adaptive DPR` & FPS ~1 Hz.

### Fase 2 — Mode Belajar Ramah SMA (`36bfaee`)
- **6 Misi Terpandu** (`src/data/studyContent.ts`), **Kartu Analogi Ketuk 3D**, dan **Lab Mini Mutasi Gen `ABO & RHD`** (`18` kombinasi).
- Penyempurnaan kontras tema `.theme-study`.

### Fase 1 & Integrasi Portal (`9ea1157`)
- Koreksi ilmiah **`RHD` (`4C9G` → `3HD6` RhCG)** dan **`Weak D tipe 1` (`rs121912763`)**.
- `ModeSelectModal.tsx` dengan pratinjau langsung tema **Mode Belajar** vs **Mode Lab**, kaca iOS 3 tingkat, `ErrorBoundary.tsx`, dan skrip `npm test`.
- Integrasi dua arah `Simulasi-Penggolongan-Darah.html` (`#mode-choice-overlay`, `?view=theory`) ↔ `HEMATO-LAB 3D` (`base: './'`, `← Teori`, `← Beranda GEN-OS`).
