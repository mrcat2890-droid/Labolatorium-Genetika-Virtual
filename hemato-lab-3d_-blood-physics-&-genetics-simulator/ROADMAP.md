# ROADMAP Pengembangan — HEMATO-LAB 3D (`Blood Physics & Genetics Simulator`)

Dokumen ini mencatat rencana perombakan dan peningkatan **HEMATO-LAB 3D** (`/home/th3cat/hemato-lab-3d_-blood-physics-&-genetics-simulator`) mengikuti standar keberhasilan **`GEN-OS 3D Bio-Core` (DNA 3D `v2.0–v2.14`)** dan **`Sickle-Mut 3D v2.0.0`**, disesuaikan penuh dengan domain **penggolongan darah `ABO & Rhesus`, reaksi aglutinasi/hemolisis (`C5b-9`), reologi darah (`Cannon.js`), transfusi, dan genetika Mendel**.

> **Target akhir:** Dikembangkan & diverifikasi secara *standalone* terlebih dahulu di direktori ini. Integrasi ke portal `Labolatorium-Genetika-Virtual` dilakukan belakangan setelah seluruh fase stabil.

---

## Hasil Audit Awal & Temuan Ilmiah (`2026-12-24`)

- **Stack:** React `19.0.1` + TypeScript `7.0.2` + Vite `8.3.0` + Tailwind CSS v4 + Three.js `0.187.0` + `cannon-es` `0.20.0` + `gsap` `3.15.1` + `motion` `12.23.24`.
- **Skala Kode:** ~`6.500` baris source (`src/App.tsx` `1.267` baris, `src/three/BloodSimulationScene.tsx` `1.596` baris, `src/data/bloodSystem.ts` `386` baris, `5` modal + `proceduralModels.ts` + `shaders.ts` + `soundEngine.ts`).
- **Status Lingkungan:** `node_modules` belum terpasang (`npm install` diperlukan pada awal Fase 1); belum ada skrip `npm test` maupun `ErrorBoundary`.
- **Kekuatan yang Sudah Ada:**
  - Geometri matematis **Evans & Fung** bikonkaf + epitop 3D **`Antigen A` (GalNAc biru)**, **`Antigen B` (D-Gal emas)**, **`Antigen D` (RhD hijau)**, pentamer **IgM**, dan monomer **IgG**.
  - Simulasi fisika **Cannon.js** (aliran Poiseuille, *cross-link* aglutinasi, *particle trails*, *lock-on halo* GSAP, serta 3 mode tampilan: `Aliran Vaskular`, `Slide Aglutinasi 3-Sumur`, `Epitop 10.000x`).
  - Matriks transfusi `8×8`, kalkulator genetika `ABO + Rhesus` + risiko *Eritroblastosis Fetalis (HDN / RhoGAM)*, serta *fetch* anotasi **UniProt / PDB / AlphaFold**.
- **Temuan Ilmiah yang Wajib Diperbaiki (Terverifikasi Literatur):**
  1. **`RHD` PDB ID `4C9G` KELIRU** di `src/data/bloodSystem.ts` — `4C9G` adalah *mitochondrial ADP/ATP carrier* ragi (*S. cerevisiae*), **bukan `RHD` manusia**! Hingga kini belum ada struktur kristal eksperimental langsung untuk `RHD` manusia; templat homolog kanoniknya adalah **`3HD6`** (*Human RhCG*, `2.1 Å`) bersama model **AlphaFold `Q02161`**. *(Catatan: `1LZ0`, `2RCJ`, dan `4YZF` terverifikasi benar.)*
  2. **`rs1053355` HGVS `RHD` TERTUKAR** — `bloodSystem.ts` menulis `c.809T>G (p.Val270Gly)` (Weak D tipe 1), padahal **`rs1053355` adalah `c.602C>G (p.Thr201Arg)`**. Harus dipisahkan/diverifikasi terhadap dbSNP/ISBT pada fase genetik.
- **Temuan Teknis & UX Utama:**
  1. Belum ada **Gerbang Pilihan Mode (`ModeSelectModal`)** dengan pratinjau tema 3D langsung (*Mode Belajar* cerah kaca iOS 3 tingkat vs *Mode Lab* gelap kontras tinggi).
  2. Belum ada **Misi Terpandu SMA**, **Kartu Analogi Ketuk 3D**, **Lab Mini Mutasi Gen `ABO/RHD`**, maupun **Kuis Dinamis 18 Soal + Bukti Belajar PNG `1200×675`**.
  3. Belum ada **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, tautan halus `Akses Guru`) dengan `Salin Link Kelas` & `Mode Presentasi`.
  4. `App.tsx` (`1.267` baris) perlu dipecah ke `src/components/dock/*`, ditambah **`MobileStudyShell.tsx`** & **`MobileShell.tsx`** (`≤ 768px` & *short landscape* `≤ 500px`) dengan *quick-strip* 1-tap, *bottom sheet* 2-detent, **Mode Zen**, `setViewOffset` dinamis, serta tier kualitas adaptif (**`Auto / Ultra / Sedang / Ringan`** + FPS).
  5. Belum ada **Palet Ramah Buta Warna `Okabe-Ito`** (kritis karena status **`Aman` hijau vs `Lisis` merah** & reagen **`Anti-D` hijau**) maupun **Dual Sample Split View (`1` `WebGLRenderer`)**.
  6. `index.html` masih membatasi zoom browser (`maximum-scale=1.0, user-scalable=no`); teks kecil `"laminar POISEUILLE"` perlu dirapikan; belum ada **Uji Silang *Reverse Typing*** (plasma/serum), **Kurva Viskositas Non-Newtonian Interaktif (SVG)**, **Studio Ekspor (`PNG / CSV / JSON`)**, serta **PWA Offline (`base: './'`)**.

---

## Prinsip Pengembangan Wajib

1. **Riset Ilmiah Terlebih Dahulu:** Setiap koreksi/tambahan materi (glikosiltransferase `ABO`, sistem `RHD`/Weak D, `IgM` vs `IgG` & komplemen `C5b-9`, *Forward* vs *Reverse Typing*, *Eritroblastosis Fetalis/RhoGAM*, dan reologi *Casson/Carreau-Yasuda*) wajib diverifikasi terhadap literatur/ISBT/UniProt/RCSB terlebih dahulu.
2. **Unit Test Hijau Sejak Fase 1:** Tambahkan skrip `npm test` (`tsx --test 'src/**/*.test.ts'`) dan jaga seluruh test (`bloodSystem`, transfusi, Punnett, biofisika, UI SSR) lolos di setiap fase.
3. **Pisahkan Mode Belajar vs Mode Lab:** Mode Belajar ramah siswa SMA (cerah, kaca iOS 3 tier, bahasa sederhana); Mode Lab mempertahankan kedalaman fisika `Cannon.js`, reologi, dan data struktural PDB/UniProt.
4. **Verifikasi Visual Lintas 6 Viewport:** Audit Chrome DevTools (`0 error, 0 warning, 0 issue`) pada `1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, dan `844×390`.

---

## Rencana 7 Fase

### Fase 1 — Persiapan Lingkungan, Koreksi Data Ilmiah Dasar, `ModeSelectModal` & Tema Kaca iOS *(✅ Selesai)*
- [x] Pasang `node_modules` (`npm install`), verifikasi baseline `npm run lint` & `npm run build`, tambahkan skrip `"test": "tsx --test 'src/**/*.test.ts'"`, `ErrorBoundary.tsx`, serta unit test awal `src/data/bloodSystem.test.ts`.
- [x] Perbaiki **bug ilmiah `bloodSystem.ts`** (ganti PDB `RHD` `4C9G` → templat homolog **`3HD6` (RhCG)** dengan keterangan transparan + koreksi rsID/HGVS **`rs121912763`** setelah verifikasi dbSNP/ISBT).
- [x] Rapikan `index.html` (`viewport-fit=cover`, hapus `user-scalable=no`, inline SVG favicon) & typo `"LAMINAR POISEUILLE"`.
- [x] Bangun **`ModeSelectModal.tsx`** di atas kanvas pembuluh 3D hidup (menggantikan title screen statis) dengan pratinjau langsung tema **Mode Belajar** (*pearl–sky clinical daylight*) vs **Mode Lab** (*hematology darkfield*).
- [x] Tambahkan transisi tema 3D halus di `BloodSimulationScene.tsx` + tema **iOS *smooth frosted glass*** (`.theme-study`) 3 tingkat (**`Bening / Sedang / Jelas`**) di `src/index.css` + koreksi warna linear *crimson* hemoglobin (`shaders.ts`) & hapus deprecation `THREE.Clock`/`PCFSoftShadowMap`.

### Fase 2 — Mode Belajar Ramah SMA (6 Misi, Kartu Analogi 3D & Lab Mutasi `ABO/RHD`) *(✅ Selesai)*
- [x] Susun **6 Misi Terpandu** (`src/data/studyContent.ts`) yang otomatis mengatur golongan darah, mode tampilan (`Aliran / 3-Sumur / Epitop 10.000x`), & reagen:
  1. Kenalan dengan Eritrosit & Epitop `A`, `B`, `D` (`10.000x`).
  2. Uji Aglutinasi 3-Sumur (*Forward Typing* `Anti-A / Anti-B / Anti-D`).
  3. Rahasia Donor Universal (`O−`) & Resipien Universal (`AB+`).
  4. Bahaya Salah Transfusi (Aglutinasi `IgM` & Lisis Komplemen `C5b-9`).
  5. Gen `ABO` (`Iᴬ`, `Iᴮ`, `i`) & Kodominansi `AB`.
  6. Faktor Rhesus & Risiko *Eritroblastosis Fetalis* (Pencegahan `RhoGAM`).
- [x] **Kartu Analogi Ketuk 3D** (`src/components/study/StudyCellAnalogyToast.tsx`) saat siswa mengetuk eritrosit di Mode Belajar (sehat, teraglutinasi, lisis `C5b-9`, sel donor) dengan pintasan `Mode Lab`.
- [x] **Lab Mini Mutasi Gen `ABO & RHD`** (`src/components/study/AboMutationLab.tsx`): ubah alel **`Iᴬ / Iᴮ / i (c.261delG)`** dan **`RHD (DD / Dd / dd)`** secara interaktif (`18` kombinasi teruji unit test) untuk melihat perubahan **glikosiltransferase → gula terminal (`GalNAc / D-Gal / H-Antigen`) + epitop 3D langsung** di eritrosit!
- [x] Audit Chrome DevTools `1440×900` + polesan kontras `.theme-study` (`bg-slate-900/70`, `bg-white/10`, badge `Fenotipe: AB+`, tombol `bg-emerald-700`), **`9/9` test PASS**, dan **`0 error / 0 warning / 0 issue`**.

### Fase 3 — Modularisasi `App.tsx`, UI Khusus HP/Landscape & Performa Adaptif *(✅ Selesai)*
- [x] Pecah `App.tsx` (`1.677` → modular ringkas) ke `src/components/dock/*` (`dockTypes.ts`, `LearnDockContent.tsx`, `LabBloodTab.tsx`, `LabPhysicsTab.tsx`, `LabZoomTab.tsx`, `LabTriageTab.tsx`).
- [x] Buat **`MobileStudyShell.tsx`** & **`MobileShell.tsx`** untuk `≤ 768px` dan *short phone landscape* `≤ 500px`:
  - *Quick-strip* 1-tap tanpa backdrop gelap + *bottom sheet* 2-detent (*half/full*) dengan gestur *swipe-down* + strip akses cepat `Aliran / 3-Sumur / Epitop / Genetika / Transfusi / PDB` di layar sempit.
  - **Mode Zen** (sembunyikan UI; keluar via tombol `Tampilkan UI` / `Esc`).
  - `setViewOffset` dinamis agar pembuluh, 3-sumur, & sel lock-on selalu berada di ruang terbuka.
- [x] Tier kualitas adaptif (**`Auto / Ultra / Sedang / Ringan`**) di `src/utils/qualityTier.ts` dengan `Adaptive DPR`, pengatur *shadow/particle trails*, & indikator **FPS ~1 Hz** (`60 FPS` terverifikasi di Chrome DevTools).
- [x] Audit 6 viewport (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`): **SEMUA PASS**, **`15/15` test PASS**, dan **`0 error / 0 warning / 0 issue`**.

### Fase 4 — Kuis Dinamis (18 Soal), Bukti Belajar PNG & Mode Guru Tersembunyi *(✅ Selesai)*
- [x] Perluas kuis menjadi **Bank Kuis Dinamis (`StudyQuiz.tsx`, 18 soal)**: 12 soal konseptual (`ABO`, `RHD`, `IgM/IgG`, `C5b-9`, *RhoGAM*, `Band 3`) + 6 generator acak (membaca hasil uji 3-sumur, matriks kompatibilitas transfusi, Punnett `ABO+Rh`, & prediksi genotipe `c.261delG`/`c.796C>A`), sesi **`5 / 10 soal`**, progres `localStorage` *(tetap mempertahankan mode permainan Triage 3-sumur di Mode Lab!)*.
- [x] Generator **Kartu Bukti Belajar PNG (`1200×675`)** bergaya *pearl–sky glass* (nama siswa opsional, predikat, misi selesai, skor terbaik, ringkasan sampel/transfusi).
- [x] **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, tautan halus `Akses Guru` di `ModeSelectModal`): **`Salin Link Kelas`** (tanpa `guru=1`, memuat `mode`, `bt`, `donor`, `view`, `misi`) & **`Mode Presentasi`** (*Fullscreen* + *clicker* `← / → / PageUp / PageDown / Esc`).
- [x] Audit Chrome DevTools desktop `1440×900` + mobile `390×844` (`id`/`name`/`autoComplete` ditambahkan pada input nama sertifikat): **`20/20` test PASS**, dan **`0 error / 0 warning / 0 issue`**.

### Fase 5 — Aksesibilitas (`Okabe-Ito`) & *Dual Sample Split View* *(✅ Selesai)*
- [x] **Palet Ramah Buta Warna `Okabe-Ito`** (`src/utils/palette.ts`, tombol `Okabe-Ito` di header, tersimpan di `localStorage`):
  - Mengubah warna status transfusi (**Aman `#0072B2/#56B4E9`** vs **Lisis `#D55E00`**, peringatan **`#E69F00`**), epitop/reagen 3D (`▲` biru langit `#56B4E9`, `⬡` kuning `#F0E442`, `●` magenta RhD `#CC79A7` + perbaikan elevasi kubah RhD di atas membran bikonkaf Evans & Fung), matriks transfusi `8×8`, serta label/legenda HUD (`SUMUR 3: ANTI-D (Rh)` magenta).
- [x] **Dual Sample Split View (`1` `WebGLRenderer` via `setViewport` + `setScissor`)** (`src/utils/splitView.ts`, `SplitViewOverlay.tsx`):
  - Preset **`Transfusi Aman (O− → A+) vs Lisis (AB+ → O−)`**.
  - Preset **`Golongan A+ vs B+`**.
  - Auto-collapse panel/sheet; kiri–kanan di desktop/landscape, atas–bawah di HP portrait (`<canvas> === 1` terverifikasi).
- [x] Audit Chrome DevTools (`1440×900`, `390×844`, `360×640` header `358 === 358`): **`23/23` test PASS**, dan **`0 error / 0 warning / 0 issue`**.

### Fase 6 — Peningkatan Sains Mode Lab *(✅ Selesai)*
- [x] **Uji Silang *Reverse Typing* (Serum/Plasma)** melengkapi *Forward Typing* 3-sumur (`Sel A₁`, `Sel B`, `Kontrol Sel O`) di `src/utils/rheologyAndCrossmatch.ts`, strip ringkas `LabBloodTab.tsx`, serta simulator diskrepansi interaktif di `TransfusionModal.tsx` (*Grup I antibodi hilang/lemah*, *reaktivitas tak terduga*, & *kontrol O positif*).
- [x] **Kurva Reologi Darah Non-Newtonian Interaktif (SVG)** (`RheologyCurveSvg.tsx`): **Carreau-Yasuda** (`μ₀=56 cP`, `μ∞=3.45 cP`, `λ=3.313 s`, `n=0.3568`, `a=2.0`, Hct 45%, 37°C) & **Casson** (`τ_y=0.004 Pa`, `μ_c=3.2 cP`) — klik/geser untuk mengatur `shearStressLevel` pembuluh 3D; kalkulasi live `bloodViscosityCp` di `BloodSimulationScene.tsx` diselaraskan ke model Carreau-Yasuda.
- [x] **Indikator Risiko `HDN` / *Crossmatch* Terkalibrasi** (`calibrateHdnRisk`: jadwal **`Minggu 12–16`**, **`Minggu 28` RhoGAM `300 μg`**, **`≤72 Jam Pasca Lahir`** di `GeneticsModal.tsx`) & pembaruan catatan klinis `BioscienceModal.tsx` (status struktur eksperimental **`3HD6` RhCG** Gruswitz 2010 PNAS `2,1 Å` vs prediksi **AlphaFold `Q02161`** `pLDDT 85.1`).
- [x] **Studio Ekspor Mode Lab** (`LabExportTab.tsx`, `src/utils/labExport.ts`): Snapshot **`PNG 1× / 2×`** (render sinkron kanvas 3D murni tanpa `preserveDrawingBuffer`), **`.CSV`** telemetri hemodinamika (`Re`, `WSS`, `μ`, `CY`, `Casson`, aglutinasi, hemolisis), dan **`.JSON`** laporan parameter + hasil *crossmatch*.
- [x] Audit Chrome DevTools (`1440×900` & `390×844` 5-tab `347 === 347`, seluruh API live UniProt/PDB/AlphaFold `200 OK`, overlap label SVG `γ̇` diperbaiki): **`28/28` test PASS**, dan **`0 error / 0 warning / 0 issue`**.

### Fase 7 — PWA Offline, Audit Final 6 Viewport & Dokumentasi Produksi *(✅ Selesai)*
- [x] Konfigurasi `base: './'` + aset PWA relatif (`public/icon.svg`, `public/manifest.webmanifest`, `public/sw.js` `hemato-lab-v2.0.0`, terdaftar khusus produksi di `src/main.tsx`).
- [x] Audit final Chrome DevTools (`0 error, 0 warning, 0 DevTools issue`, Service Worker `activated`, semua aset `200 OK`) di semua **6 rasio layar** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`) + `npm run lint`, **`31/31` test PASS**, dan `npm run build` (`v2.0.0`).
- [x] Pembaruan dokumentasi akhir: `README.md` & `CHANGELOG.md` (`v2.0.0`), `package.json` → `2.0.0`, dan `src/data/pwaAndRelease.test.ts`.
- [x] *(Integrasi Portal GEN-OS)* Sudah terhubung dua arah dengan `Simulasi-Penggolongan-Darah.html` (`9ea1157`).

---

## Ringkasan Urutan Eksekusi

| Fase | Fokus Utama | Status |
| :--- | :--- | :--- |
| **Fase 1** | Setup `node_modules` + Koreksi `RHD`/`rs121912763` + `ModeSelectModal` + Kaca iOS | ✅ Selesai |
| **Fase 2** | 6 Misi SMA + Kartu Analogi 3D + Lab Mini Mutasi `ABO / RHD` | ✅ Selesai |
| **Fase 3** | Pecah `App.tsx` + UI HP/Landscape + `setViewOffset` + Adaptive DPR | ✅ Selesai |
| **Fase 4** | Kuis Dinamis 18 Soal + Bukti Belajar PNG + Akses Guru Tersembunyi | ✅ Selesai |
| **Fase 5** | Palet `Okabe-Ito` + Dual Sample Split View (1 `WebGLRenderer`) | ✅ Selesai |
| **Fase 6** | *Reverse Typing* + Kurva Reologi SVG + Studio Ekspor `PNG/CSV/JSON` | ✅ Selesai |
| **Fase 7** | PWA Offline + Audit Chrome 6 Rasio + `README`/`CHANGELOG` | ✅ Selesai |
