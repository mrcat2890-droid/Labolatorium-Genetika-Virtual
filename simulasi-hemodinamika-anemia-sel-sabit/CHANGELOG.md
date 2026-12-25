# Changelog — Sickle-Mut 3D

Seluruh perubahan besar proyek dicatat di sini mengikuti [ROADMAP.md](./ROADMAP.md).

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
