# Changelog — Sickle-Mut 3D

Seluruh perubahan besar proyek dicatat di sini mengikuti [ROADMAP.md](./ROADMAP.md) dan [BLENDER_UPGRADE_PLAN.md](./BLENDER_UPGRADE_PLAN.md).

## [3.0.0] — 2026-12-25

### Ditambahkan — Upgrade Realisme 3D Blender `5.2.3 LTS` (`Dual-Pipeline`)
- **Fase B1 — Fondasi Dual-Pipeline & Paket A (`4` GLB inti, `47.9 KB` gz):**
  - `src/scene/renderTierConfig.ts` memisahkan bersih **`THREE.JS`** (`+0 KB` di Mode Belajar, tier `Ringan`, *software WebGL*) vs **`BLENDER HD · HDR`** (Mode Lab di GPU *hardware*), lengkap dengan lencana header `BLENDER HD`/`THREE.JS` dan bar pemilih **`Jalur Aset 3D: Auto / Three.js / Blender HD`**.
  - `scripts/blender/common_bmesh.py` & `build_blood_core_assets.py` (*BVHTree* `cavity AO` → `COLOR_0`): `rbc_evans_fung_hd.glb` (*Evans & Fung 1972*, morphing GPU `deformRBC` tetap mulus), `leukocyte_neutrophil_hd.glb`, `platelet_discoid_hd.glb`, dan `adhesion_vcam1_tuft.glb` (`7` domain *Ig-like*).
  - Migrasi bayangan Three.js `0.187` ke `PCFShadowMap` & *guard* `setThemeMode` saat WebGL nonaktif.
- **Fase B2 — Studio HDR Endoskopik & PBR Seamless (`288.7 KB` gz):**
  - `scripts/blender/generate_blood_textures.py`: `blood_lab_studio.hdr` (`384×192`) + `6` peta normal/roughness seamless (`rbc_lipid`, `endothelium_hd` halus bebas faset, `media_hd`).
  - Migrasi `RGBELoader` → **`HDRLoader`** (`three/addons/loaders/HDRLoader.js`), perbaikan urutan `setThemeMode` sebelum `setLabDetailMode` (`0` request di Mode Belajar).
- **Fase B3 — Aset Patofisiologi & Optik (`Paket B`, `101.0 KB` gz):**
  - `scripts/blender/build_pathology_assets.py`: `fibrin_clot_web.glb` (aktif saat `occlusionPercent > 30%`, terjangkar di leher stenosis & akurat per sisi di `Split View`), `reticle_ring_hd.glb` (cincin mikroskop ber-*bevel*), dan `hbs_polymer_bundle.glb` (`4 inti + 10 luar` **14-untai** *Dykes 1978 / Wishner 1975*, pratinjau horizontal `1:1` di tab `Sel` dengan label jujur *"bukan peta kerapatan cryo-EM"*).
- **Fase B4 — Referensi Kuartener `α₂β₂` (`Paket D`, `59.0 KB` gz):**
  - `scripts/blender/build_hbb_tetramer.py`: `hbb_tetramer_schematic.glb` (`5` submesh: `α₁/α₂`, `β₁/β₂`, `4 heme`, `β6 Glu−/Val`, dan kantong EF `Phe85/Leu88`).
  - Pratinjau 3D interaktif *drag 360°* (`HbAA ↔ HbSS`, *lazy on-demand* di tab `Analisis Genetik HBB`, `1` `WebGLRenderer`, label jujur *"bukan model atomik PDB"*).
- **Fase B5 — Rilis & PWA `v3.0.0`:**
  - Total seluruh aset *lazy-load* Mode Lab (A+B+D+HDR/PBR) = **`496.7 KB` gzip / `600 KB`** (tanpa Draco WASM).
  - Cache `public/sw.js` dinaikkan ke **`sickle-mut-3d-v3.0.0`** (`models/lab/` & `textures/lab/` tetap di luar `CORE_ASSETS`).
  - Polesan jarak keterangan bawah SVG kartu `03. Polimerisasi Serat Deoxy-HbS` di `GeneticsReferenceView.tsx`.

## [2.0.0] — 2026-12-24

### Ditambahkan
- **Fase 1 — Gerbang Mode & Tema Cerah iOS Glass:**
  - `ModeSelectModal.tsx` dengan pratinjau langsung tema 3D *darkfield* (**Mode Lab**) vs *pearl–sky clinical daylight* (**Mode Belajar**).
  - Sistem kaca buram `.theme-study` 3 tingkat (**`Bening / Sedang / Jelas`**) tersimpan di `localStorage`.
- **Fase 2 — Mode Belajar Ramah SMA:**
  - 6 Misi Terpandu (`src/data/studyContent.ts`), `StudyCellAnalogyToast.tsx` (skala `0–100%` akurat & posisi anti-overlap saat toast krisis), `HbbMutationLab.tsx` (`NM_000518.5` HGVS/ClinVar), dan transisi parameter halus (`transitionToParams`).
- **Fase 3 — UI Khusus HP/Tablet & Performa Adaptif:**
  - Modularisasi `ControlDock.tsx` (`1.420 → 568` baris) ke `src/components/dock/*`.
  - `MobileStudyShell.tsx` & `MobileShell.tsx` (*quick-strip* 1-tap, *bottom sheet* 2-detent tanpa backdrop gelap, gestur *swipe-down*, dan dukungan *short phone landscape* `≤ 500px`).
  - **Mode Zen**, pergeseran kamera otomatis **`setViewOffset`**, tier kualitas **`Auto / Ultra / Sedang / Ringan`**, `Adaptive DPR`, dan indikator **FPS ~1 Hz**.
- **Fase 4 — Kuis Dinamis, Bukti Belajar PNG & Mode Guru Tersembunyi:**
  - `StudyQuiz.tsx` + `src/data/studyQuiz.ts` (12 soal konseptual + 6 generator Punnett/transkripsi/aliran, sesi `5 / 10 soal`, progres `localStorage`).
  - Generator sertifikat PNG **`1200×675`** (`src/utils/studyCertificate.ts`).
  - `TeacherBar.tsx` & `PresentationOverlay.tsx` tersembunyi (`?guru=1`, `Shift + G`, tautan `Akses Guru`), dengan **`Salin Link Kelas`** (tanpa `guru=1`, otomatis membuka `?misi=N`) dan navigasi *clicker*.
- **Fase 5 — Aksesibilitas `Okabe-Ito` & Dual Vessel Split View:**
  - Palet **`Okabe-Ito`** terintegrasi ke uniform GPU **`uOkabeIto`**, status perfusi, bar morfologi, dan `RealtimeCharts`.
  - **Dual Vessel Split View** (`1` `WebGLRenderer`, `setViewport` + `setScissor`) untuk preset **`HbAA vs HbSS`** & **`O₂ 98% vs 68%`** (kiri–kanan di desktop/landscape, atas–bawah di HP portrait).
- **Fase 6 — Biofisika Terverifikasi Literatur & Studio Ekspor:**
  - `src/simulation/biophysics.ts`: model **Hill + efek Bohr** (`pH`, suhu, `2,3-BPG`, `HbF`) serta *delay time* **Eaton & Hofrichter** (`n = 30`).
  - `LabScienceTab.tsx`: kurva SVG **`Hb–O₂`** interaktif (klik/geser untuk mengatur `SpO₂` 3D), timeline logaritmik `t_d` vs waktu transit kapiler (`0.5–1.5 dtk`), intervensi klinis **NIH/ASH** (`Oksigenasi`, `Hidrasi IV`, `Hidroksiurea`), serta **Studio Ekspor** (`PNG 1×/2×`, `.CSV`, `.JSON`).
- **Fase 7 — PWA Offline & Dokumentasi Produksi:**
  - Konfigurasi `base: './'`, aset relatif `public/icon.svg`, `public/manifest.webmanifest`, `public/sw.js` (terdaftar hanya saat build produksi), pembaruan `README.md` & `CHANGELOG.md`.

### Diperbaiki
- Skala ganda `× 100` pada `StudyCellAnalogyToast` dan ambang klasifikasi `getCellAnalogyCard`.
- Overlap notifikasi kanan atas antara `StudyCellAnalogyToast` dan `ClinicalToast` saat krisis vaso-oklusi.
- Header `360×640` agar bebas scrollbar dan bebas tabrakan antara `Pewarisan` dan `Jeda`.
- Aktivasi `MobileStudyShell` / `MobileShell` pada HP *landscape* (`844×390`).
- Posisi `TeacherBar` tepat di bawah `telemetry-hud` lebar Mode Lab (`0px` overlap).
- Jarak slider *thumb* `2,3-BPG` / `HbF` / `MCHC` pada `360×640` dan pill kontras label kurva `Hb–O₂`.
