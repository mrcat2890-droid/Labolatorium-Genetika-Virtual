# ROADMAP Pengembangan — `chromosome-3d-interactive` (`v1.0 → v2.0.0`)

Dokumen ini merencanakan perombakan dan peningkatan menyeluruh modul **`chromosome-3d-interactive`** ([chromosome-3d-interactive](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive)) mengikuti standar kualitas **`GEN-OS 3D Bio-Core` (DNA 3D `v3.1.0`)**, **`Sickle-Mut 3D v3.0.0`**, dan **`HEMATO-LAB 3D v3.0.0`**.

> **Urutan kerja:** Upgrade perangkat lunak, UI/UX, koreksi ilmiah, dan arsitektur modular (**`v2.0.0`**, 7 fase di dokumen ini) diselesaikan lebih dulu, lalu dilanjutkan integrasi aset realistis **`Blender 5.2.3 LTS`** (**`v3.0.0`**, fase **B1–B5** pada [BLENDER_UPGRADE_PLAN.md](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/BLENDER_UPGRADE_PLAN.md)).

---

## 1. Hasil Audit Kode Eksisting (`v1.0` Legacy)

- **Stack saat ini:** HTML/CSS/JS statis ([index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html) `451` baris, [script.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/script.js) `1.659` baris, [style.css](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/style.css) `~35,5 KB`) + prototipe terpisah [kromosom.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/claude-create/kromosom.html) (`253` baris).
- **Dependensi eksternal:** Three.js **`r128`** & `OrbitControls` via CDN (`cdnjs.cloudflare.com` & `cdn.jsdelivr.net`) — tanpa React, TypeScript, Vite, unit test, `ErrorBoundary`, maupun dukungan offline PWA.
- **Integrasi portal saat ini:** Sudah memiliki tautan `← Beranda` (`../index.html`), **belum terhubung dua arah** ke [Simulasi-Deteksi-Kromosom.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/Simulasi%20Deteksi%20Kromosom/Simulasi-Deteksi-Kromosom.html).
- **Kekuatan yang dipertahankan:** Struktur anatomi lengkap (`p`, `q`, sentromer, kohesin, kinetokor trilaminar, telomer, pita G-bands, satelit NOR, spindel K-fibers), 3 morfologi ISCN, animasi pemisahan anafase & *exploded view*, filter komponen, dan callout 3D terproyeksi.

### A. Temuan Ilmiah & Bug Eksisting (Wajib Diperbaiki)

1. **Miskonsepsi "Serat Kromatin 30 nm" (Usang vs Literatur Modern):**
   - [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L100) menulis *"Permukaan Butir Kromatin 30 nm"* dan [script.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/script.js#L62) menulis *"Lup Kromatin Radial 30-100 nm"*, padahal mencantumkan *Maeshima et al. (2016)*.
   - **Fakta ilmiah terverifikasi (*Maeshima et al. 2016; Gibcus et al. 2018*):** Serat kaku `30 nm` umumnya tidak ditemukan *in vivo*. Kromosom metafase tersusun dari massa nukleosom `~10–11 nm` yang membentuk **lup bersarang kondensin II (`~400 kb`, luar) dan kondensin I (`~80 kb`, dalam)** pada perancah heliks (*helical bottle-brush scaffold*).
2. **Sintaks LaTeX Mentah di HTML Biasa:**
   - [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L112) dan [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L125) menampilkan literal `$\rightarrow$` dan `$\approx$` — di browser tercetak mentah sebagai teks `$\rightarrow$` / `$\approx$`, bukan `→` / `≈`.
3. **Tanda Markdown `*italic*` Mentah di Slide Tutorial:**
   - [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L373) & [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L399) menampilkan literal `*sister chromatids*`, `*Earnshaw & Laemmli 1983; Maeshima et al. 2016*`, dan `*K-fibers*` alih-alih tag `<em>`.
4. **Daftar Kromosom Akrosentris Tidak Lengkap:**
   - [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L133) hanya mencantumkan `(Chr 14, 21, 22)`, sedangkan [script.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/script.js#L100) sudah benar mencantumkan **`13, 14, 15, 21, 22`** (dengan catatan penting: **kromosom `Y` juga akrosentris, namun tidak memiliki satelit NOR**).
5. **Indeks Sentromer Preset *Metasentris* Agak Meleset:**
   - Rasio panjang preset saat ini `p = 11.2 / (11.2 + 14.5) = 43,6%`, sedikit di batas bawah kisaran *metasentris* kanonik `ISCN 2020` (`~46–50%` untuk metasentris sejati seperti **Chr 1**, `~25–37%` submetasentris, `<15–20%` akrosentris). Pola pita G-bands juga perlu diselaraskan ke ideogram referensi manusia (verifikasi tabel ISCN sebelum *coding*).
6. **Mode `Hierarki Kromatin` Belum Menampilkan Hierarki Sebenarnya:**
   - Saat ini hanya mewarnai ulang pipa `TubeGeometry` yang sama — belum memperlihatkan transisi skala **kromosom metafase (`1400 nm`) → lup kondensin II/I bersarang → nukleosom `10–11 nm` (oktamer histon + lilitan DNA)**.
7. **Geometri 3D & Fisika Mitosis Masih Primitif:**
   - Lengan `p`/`q` berupa pipa halus (`TubeGeometry`), sentromer bola gepeng, kohesin torus polos, kinetokor cakram silinder datar, telomer bola kuning (tanpa motif `T-loop`), G-bands berupa cincin silinder melayang, dan **K-fibers** berupa garis lurus statis tanpa pasangan sentrosom/sentriol maupun depolimerisasi dinamis ke kutub saat anafase.
8. **Masalah Teknis & Aksesibilitas Legacy:**
   - `maximum-scale=1.0, user-scalable=no` di [index.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/index.html#L5) menghambat aksesibilitas zoom.
   - `renderer.outputEncoding = THREE.sRGBEncoding` ([script.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/script.js#L143)) sudah usang pada Three.js modern (`0.187`).
   - `filterComponent()` ([script.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/script.js#L1395-L1407)) mengubah `opacity` pada material bersama (*shared material*), sehingga isolasi komponen berisiko memudarkan kategori lain yang berbagi material.

### B. Kesenjangan Fitur Dibandingkan `DNA 3D v3.1.0` & `HEMATO-LAB 3D v3.0.0`
- Belum ada **Dual-Mode (`Mode Belajar` kaca iOS 3 tingkat cerah vs `Mode Lab` darkfield sitogenetika)**.
- Belum ada **6 Misi Terpandu SMA**, **Kartu Analogi Ketuk 3D**, maupun **Lab Mini Mutasi Struktural Kromosom**.
- Belum ada **Kuis Dinamis 18 Soal + Bukti Belajar PNG (`1200×675`)** & **Mode Guru Tersembunyi (`?guru=1`, `Shift+G`)**.
- Belum ada **Palet Ramah Buta Warna `Okabe-Ito`** & **Dual Chromosome Split View (`1` `WebGLRenderer`)**.
- Belum ada **Kalkulator Ideogram & Indeks Sentromer `ISCN 2020` (SVG)**, **Tautan Bioinformatika Langsung (UniProt/PDB/Ensembl)**, maupun **Studio Ekspor (`PNG 1×/2×`, `CSV`, `JSON`)**.
- Belum ada **UI khusus HP/Landscape (`MobileStudyShell`, `MobileShell`, Mode Zen, `setViewOffset`, tier kualitas adaptif)** & **PWA Offline (`sw.js`, `manifest.webmanifest`)**.

---

## 2. Prinsip Pengembangan Wajib

1. **Verifikasi Ilmiah Sebelum *Coding*:** Setiap ideogram pita G-bands, breakpoint mutasi struktural (`5p-`, `rob(14;21)`, `t(9;22)`), koordinat indeks sentromer `ISCN 2020`, serta ID UniProt/PDB (`CENP-A`, `TRF2`, `SMC2`, `Histon 1AOI`) diverifikasi terlebih dahulu terhadap sumber primer.
2. **Unit Test Hijau Sejak Fase 1:** Gunakan `npm test` (`tsx --test 'src/**/*.test.ts'`) untuk menguji kalkulator indeks sentromer, klasifikasi ISCN, bank kuis, mutasi struktural, dan modul aksesibilitas/export.
3. **Zero CDN Runtime & Ramah Offline:** Bundel Three.js `0.187` lewat Vite (`base: './'`); ikon SVG inline; bebas *warning deprecation* (`PCFShadowMap`, `Timer`, `HDRLoader`).
4. **Pemisahan Tegas `Mode Belajar` vs `Mode Lab`:** Mode Belajar ringan, cerah, dan **+0 KB aset Blender**; Mode Lab menyediakan visual **`BLENDER HD · HDR`** (*lazy-load*), telemetri biofisika, dan ekspor data.
5. **Audit Chrome DevTools Lintas 6 Viewport:** Setiap fase wajib `0 error / 0 warning / 0 DevTools issue` pada `1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, dan `844×390`.

---

## 3. Rencana 7 Fase (`v1.0 → v2.0.0`)

### Fase 1 — Migrasi React 19 + TS + Vite 8, Koreksi Ilmiah, `ModeSelectModal` & Tema Kaca iOS *(✅ Selesai)*
- [x] Migrasi codebase legacy ke **React `19` + TypeScript + Vite `8` (`base: './'`) + Tailwind CSS v4 + Three.js `0.187` (`PCFShadowMap`, `Timer`, `SRGBColorSpace`, zero CDN)** dengan `ErrorBoundary`, `codeSplitting` (`react`/`three`), dan skrip `"test": "tsx --test 'src/**/*.test.ts'"` (`4/4` PASS). Struktur diselaraskan dengan `dna-3d-interactive/` (`app/` → root `chromosome-3d-interactive/`), file lama (`claude-create/`, `script.js`, `style.css`) dihapus.
- [x] Salin/perbaiki seluruh basis data sitogenetika ke `src/data/chromosomeData.ts` dan tuntaskan **semua bug audit**:
  - Hapus klaim serat kaku `30 nm` → model **`10–11 nm` nukleosom + lup bersarang kondensin II (`~400 kb`) & kondensin I (`~80 kb`)** (*Maeshima 2016; Gibcus 2018*).
  - Ganti literal LaTeX `$\rightarrow$`/`$\approx$` & Markdown `*italic*` dengan Unicode/JSX bersih.
  - Lengkapi daftar akrosentris **`13, 14, 15, 21, 22`** (catatan: **`Y`** akrosentris tanpa NOR) dan koreksi letak telomer distal di ujung satelit NOR.
  - Koreksi proporsi `p/q` preset sesuai **Levan et al. (1964) / `ISCN 2020`** (`Metasentris CI = 48,4%`, `Submetasentris CI = 27,2%`, `Akrosentris CI = 11,3%`).
  - Perbaiki isolasi komponen (`needsUpdate`, `emissiveIntensity`, material per-mesh, `cohesinGroup` terkelola).
- [x] Rapikan `index.html` (hapus `user-scalable=no`, tambah `viewport-fit=cover`, SVG favicon inline).
- [x] Bangun **`ModeSelectModal`** di atas kanvas kromosom metafase 3D hidup (pratinjau langsung **Mode Belajar** *pearl–indigo–violet daylight* kaca iOS 3 tingkat `Bening / Sedang / Jelas` vs **Mode Lab** *cytogenetics obsidian–indigo darkfield*). Audit Chrome DevTools `1440×900` & `390×844` **`0/0/0`**.

### Fase 2 — Mode Belajar Ramah SMA (6 Misi, Kartu Analogi 3D & Lab Mini Mutasi Struktural) *(✅ Selesai — selaras arsitektur `dna-3d-interactive`)*
- [x] Refactor modul selaras **`dna-3d-interactive/app/src/`** (tanpa VR demi performa): `Header.tsx`, `ControlsPanel.tsx`, `InspectorPanel.tsx` (`QUICK_INSPECTOR_COMPONENTS` + auto-fokus 3D), `AnnotationsOverlay.tsx`, `InteractionHint.tsx`, `study/StudyOverlay.tsx` (5 tab: `Misi`, `Mutasi`, `Susun`, `Coba`, `Kuis`).
- [x] **6 Misi Terpandu (`src/data/studyContent.ts`)** + pelacakan progres `localStorage` (`src/utils/studyProgress.ts`).
- [x] **Kartu Analogi Ketuk 3D** di Mode Belajar dengan saling-tutup otomatis di layar mobile `390×844`.
- [x] **Lab Mini Mutasi Struktural (`StructuralMutationLab.tsx`, `src/science/iscnCytogenetics.ts`)** terverifikasi breakpoint `ISCN 2020/2024`: `Normal`, **`del(5)(p15.2)`**, **`inv(9)(p11q13)`**, **`rob(14;21)(q10;q10)`**, dan **`t(9;22)(q34.1;q11.2)` (`BCR::ABL1`)** — masing-masing merender perubahan geometri 3D spesifik.
- [x] **Mini-Game `Susun` (`KaryotypeBuilderGame.tsx`)** klasifikasi morfologi/indeks sentromer Levan (1964) dengan streak, akurasi, dan rekor `localStorage`. Audit Chrome DevTools **`0/0/0/0`**, **`7/7` test PASS**.

### Fase 3 — Modularisasi Dock, UI Khusus HP/Landscape, Mode Zen & Kualitas Adaptif *(✅ Selesai — selaras `dna-3d-interactive`)*
- [x] Pecah `ControlsPanel.tsx` menjadi **4 tab modular** selaras DNA 3D (`src/components/controls/{StructureTab,BiophysicsTab,OpticsTab,ExportTab}.tsx`) dengan gestur *swipe-down* dan dukungan **Alat Ukur 3D (`measurementTool.ts`, `MeasurementOverlay.tsx`)** + **Potongan Melintang (`ClipPlane` X/Y/Z)** di `ChromosomeScene.ts` (VR dilewati sesuai pilihan performa).
- [x] Bangun **`MobileStudyShell.tsx`** & **`MobileShell.tsx`** (`useIsMobileViewport`: `≤ 1023px` & *short landscape* `≤ 500px`) dengan *quick-strip* 1-tap, *bottom sheet* 2-detent (*half/full*), dan tanpa *dead zone* di tablet `820×1180`.
- [x] Implementasikan **Mode Zen** (keluar via `Tampilkan UI` / `Esc`) & **`setViewOffset` dinamis** agar kromosom selalu berada di area terbuka.
- [x] Tier kualitas adaptif (**`Auto / Ultra / Sedang / Ringan`**) di `src/utils/deviceProfile.ts` dengan `Adaptive DPR`, indikator **`FPS / DPR / Draw / Frame ms`**, serta audit **6 viewport** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`) **`0/0/0/0`**.

### Fase 4 — Kuis Dinamis (18 Soal), Bukti Belajar PNG & Mode Guru Tersembunyi *(✅ Selesai — selaras `dna-3d-interactive`)*
- [x] **Bank Kuis Dinamis (`StudyQuiz.tsx`, `src/data/studyQuiz.ts`, 18 soal)**: 12 soal konseptual + 6 generator soal acak (`CI`, rasio `q/p`, satelit `NOR` vs `Y`, notasi ISCN, pos pemeriksaan SAC), opsi sesi `5 / 10 soal`, progres `localStorage`, seluruh 4 opsi teruji unik di 20 seed acak.
- [x] Generator **Kartu Bukti Belajar PNG (`1200×675`)** (`src/utils/studyCertificate.ts`) dengan nama opsional (`id`/`name`/`autoComplete`), predikat, misi selesai, rekor kuis, akurasi `Susun`, & tanggal.
- [x] **Mode Guru Tersembunyi** (`src/utils/shareState.ts`, `?guru=1`, `Shift + G`, tautan halus `Akses Guru` di `ModeSelectModal`): **`Salin Link Kelas`** (tanpa `guru=1`, memuat `mode`, `morph`, `view`, `mut`, `mission`, `labels`) & **`Mode Presentasi`** (*Fullscreen* + tombol *clicker* `← / → / PageUp / PageDown / Esc`). Audit Chrome DevTools **`0/0/0/0`**, **`15/15` test PASS**.

### Fase 5 — Palet Buta Warna (`Okabe-Ito`) & *Dual Chromosome Split View* *(✅ Selesai)*
- [x] **Palet `Okabe-Ito`** (`src/utils/palette.ts`, tombol `Okabe-Ito` di `Header` & `MobileShell`, tersimpan di `localStorage`) yang mewarnai ulang tekstur pita G-bands, lengan `p`/`q`, sentromer/kohesin, kinetokor, telomer, satelit `NOR`, dan border callout dengan kontras aktif jelas (`hud-pill-active-amber`).
- [x] **Dual Chromosome Split View (`1` `WebGLRenderer` via `setViewport`/`setScissor`)** (`src/utils/splitView.ts`, `CompareOverlay.tsx`):
  - Preset **`Meta vs Akro`**, **`Normal vs Mutan`**, dan **`Metafase vs Anafase`**.
  - Kiri–kanan di desktop/landscape, atas–bawah di tablet/HP portrait (`<canvas> === 1`), bilah preset ringkas `Meta/Akro` / `Norm/Mut` / `Meta/Ana` / `Tutup` pas tanpa terpotong di `390×844`.
  - Auto-collapse dan pemulihan panel saat klik `Tutup`. Audit Chrome DevTools **`0/0/0/0`**, **`17/17` test PASS**.

### Fase 6 — Peningkatan Sains Mode Lab (Multi-Skala, Biofisika Anafase, Ideogram & Ekspor)
- [ ] **Mode `Hierarki Kromatin` Nyata (Multi-Skala):** transisi visual dari **kromosom metafase (`1400 nm`)** → **perancah lup kondensin II (`~400 kb`) & I (`~80 kb`)** → **untaian nukleosom `10–11 nm` (oktamer histon + lilitan DNA)**. *(Pada `v3.0.0`, aset Blender `condensin_loop_scaffold_hd.glb` & `nucleosome_core_11nm_schematic.glb` memperkuat realisme mode ini.)*
- [ ] **Kalkulator Ideogram & Indeks Sentromer `ISCN 2020` (SVG Interaktif):** pengguna dapat menggeser posisi sentromer / rasio `p:q` secara langsung untuk melihat pergeseran `CI = p/(p+q) × 100%`, kelas morfologi, kelompok kromosom **`A–G`**, serta perbandingan dengan kromosom referensi manusia.
- [ ] **Simulasi Biofisika Anafase Dinamis:** pemutusan cincin kohesin (separase), **pembengkokan fleksibel kromatid (`V / J / I`)** berdasarkan rasio `p:q` & gesekan viskos sitoplasma, serta **pemendekan ujung-plus K-fibers** menuju kutub sentrosom (bukan sekadar `scale.x = 0.55`).
- [ ] **Referensi Bioinformatika Langsung (dengan *fallback* offline & TTL cache):** tautan/anotasi **UniProt / PDB / Ensembl** untuk **`CENP-A`**, **`TRF2`**, **`SMC2` (Kondensin)**, dan **Histon oktamer (`PDB:1AOI`, *Luger et al. 1997*)** — seluruh ID diverifikasi terhadap API live sebelum *coding*.
- [ ] **Studio Ekspor Mode Lab (`LabExportTab`):** snapshot **`PNG 1× / 2×`** sinkron tanpa `preserveDrawingBuffer`, **`.CSV`** metrik morfologi/ISCN/biofisika anafase, dan **`.JSON`** konfigurasi kariotipe & mutasi.

### Fase 7 — PWA Offline, Integrasi Portal Dua Arah & Rilis `v2.0.0`
- [ ] **PWA Offline (`base: './'`):** `public/icon.svg`, `public/manifest.webmanifest`, dan `public/sw.js` (`chromosome-3d-v2.0.0`, terdaftar khusus produksi).
- [ ] **Integrasi Dua Arah dengan [Simulasi-Deteksi-Kromosom.html](file:///home/th3cat/Labolatorium-Genetika-Virtual/Simulasi%20Deteksi%20Kromosom/Simulasi-Deteksi-Kromosom.html)** *(mengikuti pola `Sickle-Mut 3D` & `HEMATO-LAB 3D`)*:
  - Modal pilihan **`#mode-choice-overlay`** pada halaman teori (*Mode Belajar Teori / Deteksi Kariotipe* vs *Simulasi Kromosom 3D*, dengan parameter `?view=theory`).
  - Navigasi header di modul 3D: **`← Deteksi Kariotipe`** dan **`← Beranda GEN-OS`**.
- [ ] Audit Chrome DevTools **6 viewport** (`0 error / 0 warning / 0 issue`), `npm test` hijau, `npm run build`, serta dokumentasi `README.md` & `CHANGELOG.md` **`v2.0.0`**.

---

## 4. Ringkasan Urutan Eksekusi

| Fase | Fokus Utama | Versi Target |
| :--- | :--- | :--- |
| **Fase 1** | Migrasi React 19 + TS + Vite 8 + Three.js `0.187` + Koreksi Ilmiah + `ModeSelectModal` | ✅ Selesai (`v2.0.0-alpha.1`) |
| **Fase 2** | 6 Misi SMA + Kartu Analogi 3D + Lab Mini Mutasi Struktural (`5p-`, `rob`, `t(9;22)`) | ✅ Selesai (`v2.0.0-alpha.2`) |
| **Fase 3** | Modular Dock + UI HP/Landscape + Mode Zen + `setViewOffset` + Kualitas Adaptif | ✅ Selesai (`v2.0.0-alpha.3`) |
| **Fase 4** | Kuis Dinamis 18 Soal + Bukti Belajar PNG + Mode Guru Tersembunyi | ✅ Selesai (`v2.0.0-alpha.4`) |
| **Fase 5** | Palet `Okabe-Ito` + Dual Chromosome Split View (`1` `WebGLRenderer`) | ✅ Selesai (`v2.0.0-alpha.5`) |
| **Fase 6** | Hierarki Kromatin Nyata + Ideogram ISCN SVG + Biofisika Anafase + Ekspor | `v2.0.0-beta.1` |
| **Fase 7** | PWA Offline + Integrasi Dua Arah `Simulasi-Deteksi-Kromosom.html` + Audit 6 Viewport | **`v2.0.0`** |
| **B1–B5** | Upgrade Aset Realistis **`Blender 5.2.3 LTS`** *(lihat [BLENDER_UPGRADE_PLAN.md](file:///home/th3cat/Labolatorium-Genetika-Virtual/chromosome-3d-interactive/BLENDER_UPGRADE_PLAN.md))* | **`v3.0.0`** |
