# ROADMAP Pengembangan — Sickle-Mut 3D (`Simulasi Hemodinamika Anemia Sel Sabit`)

Dokumen ini mencatat rencana perombakan dan peningkatan **Sickle-Mut 3D** (`/home/th3cat/simulasi-hemodinamika-anemia-sel-sabit`) dengan mengadaptasi pola keberhasilan peningkatan **`GEN-OS 3D Bio-Core` (DNA 3D `v2.0–v2.14`)** ke tema **hematologi, reologi darah, dan patologi molekuler Anemia Sel Sabit (`HBB`)**.

> **Target akhir:** Tetap dikembangkan & diverifikasi secara *standalone* terlebih dahulu di direktori ini. Integrasi ke portal `Labolatorium-Genetika-Virtual` dilakukan belakangan setelah seluruh fase stabil.

---

## Baseline Saat Ini (Terverifikasi `2026-12-23`)

- **Stack:** React 19 + TypeScript (`strict`) + Vite 8 + Tailwind CSS v4 + Three.js `0.187.0` + `tsx` test runner.
- **Kekuatan yang Sudah Ada:**
  - `src/scene/BloodVesselScene.ts` (`1.915` baris): pembuluh arteriol 3D cutaway + stenosis, sel darah bikonkaf ↔ sabit, `RoomEnvironment` PMREM, `ACESFilmicToneMapping`, lensa mikroskop 3D.
  - `src/simulation/hemodynamics.ts` (`962` baris): model `Quemada + Fahraeus-Lindqvist`, kurva disosiasi `Hill Hb–O₂` (+ Bohr/hidrasi/HbF), skala `Hagen-Poiseuille` eksak, dan fase kardiak kontinu.
  - `src/components/GeneticsReferenceView.tsx` (`888` baris): sekuens `HBB` (`p.Glu7Val` / `Glu6Val`), Punnett Square, dan tabel validasi ilmiah.
  - `src/components/ControlDock.tsx` (`1.233` baris), `RealtimeCharts.tsx`, `MicroscopeOverlay.tsx`, `ClinicalToast.tsx`, `hemodynamicAudio.ts`, serta mode awal `learn` vs `lab` (`src/utils/learningMode.ts`).
- **Baseline Verifikasi:**
  - `npm run lint` (`tsc --noEmit`): **0 error** (`exit 0`).
  - `npm test` (`tsx --test 'src/**/*.test.ts'`): **53 / 53 PASS** (`1.49s`).
- **Celah Utama Dibandingkan `dna-3d` Terbaru:**
  1. Belum ada **Menu Pilihan Mode (`ModeSelectModal`)** dengan pratinjau tema langsung.
  2. **Mode Belajar** masih memakai tema gelap yang sama dengan **Mode Lab** — belum ada lingkungan 3D cerah sejuk & kaca buram ala iOS (*smooth frosted glass*).
  3. Belum ada **misi terpandu ramah SMA**, kartu analogi ketuk terpadu, **lab mutasi `HBB` interaktif**, **kuis dinamis + bukti belajar PNG**, maupun **Mode Guru tersembunyi**.
  4. `ControlDock.tsx` cukup besar di layar HP/tablet — belum ada UI khusus HP (*quick-strip*, *bottom sheet* 2-detent, Mode Zen, & `setViewOffset` otomatis).
  5. Belum ada **Palet Ramah Buta Warna `Okabe-Ito`**, **Dual Vessel Split View (`HbAA vs HbSS`)**, kurva interaktif **Hb–O₂ / efek Bohr** + kontrol terapi klinis terkalibrasi, ekspor **PNG/CSV/JSON**, serta **PWA offline**.

---

## Prinsip Pengembangan Wajib

1. **Riset Ilmiah Terlebih Dahulu:** Setiap tambahan atau revisi teori (gen `HBB`, polimerisasi deoxy-HbS, *delay time* Eaton & Hofrichter, kurva disosiasi Hill/Bohr, terapi hidroksiurea/HbF, dan seleksi alam malaria) **wajib diverifikasi terhadap literatur terakreditasi** sebelum ditulis ke kode.
2. **Jaga Seluruh Unit Test Hijau:** Semua **53 test baseline** harus tetap lolos di setiap fase, dan fitur sains/logika UI baru wajib disertai unit test.
3. **Pisahkan Pengalaman Belajar vs Lab:** Mode Belajar harus terasa ringan, cerah, dan mudah dipahami siswa SMA; Mode Lab mempertahankan kedalaman ilmiah lengkap + audio Doppler hemodinamika.
4. **Verifikasi Visual Lintas Perangkat:** Setiap fase besar diperiksa di Chrome DevTools (`0 error, 0 warning, 0 issue`) pada desktop **`1440×900`**, laptop pendek **`1280×720`**, tablet **`820×1180`**, HP **`390×844`**, HP kompak **`360×640`**, dan HP *landscape* **`844×390`**.

---

## Rencana 7 Fase

### Fase 1 — Gerbang Pilihan Mode (`ModeSelectModal`) & Tema Cerah Kaca iOS *(Mode Belajar)*
- [x] Tambahkan `src/components/ModeSelectModal.tsx` di atas simulasi pembuluh 3D hidup dengan 2 kotak (**Mode Belajar** vs **Mode Lab**).
  - Mengklik salah satu kotak langsung mempratinjau perubahan pencahayaan/latar 3D & tema kaca modal secara *real-time* (dukungan keyboard `←/→/Enter`).
  - Simpan pilihan mode di `localStorage` (dengan bypass otomatis bila ada parameter URL `?mode=learn|lab`).
- [x] Tambahkan transisi tema 3D halus di `BloodVesselScene.ts` (`setThemeMode` + `MicrovascularEnvironment.setThemeBlend`):
  - **Mode Lab (`0`):** Darkfield hematologi `#0c0206` kontras tinggi (dipertahankan seperti sekarang).
  - **Mode Belajar (`1`):** Studio klinis cerah sejuk (*pearl–sky–soft rose* `#dfeff7`) dengan pencahayaan lembut yang **tetap mempertegas** warna merah eritrosit bikonkaf, sel sabit gelap, dan batas dinding pembuluh.
- [x] Terapkan tema **iOS *smooth frosted glass*** (`.theme-study`) untuk header, HUD, panel kontrol, tooltip, dan toast pada Mode Belajar, lengkap dengan **3 tingkat transparansi kaca (`Bening / Sedang / Jelas`)** tersimpan di `localStorage`.
- [x] Pertahankan audio Doppler hemodinamika sebagai fitur opsional (otomatis nonaktif saat masuk Mode Belajar agar tidak mengganggu kelas).

### Fase 2 — Mode Belajar Ramah SMA (Misi Terpandu, Kartu Analogi & Lab Mutasi `HBB`)
- [x] Susun **6 Misi Terpandu** (`src/data/studyContent.ts`) yang otomatis mengatur parameter 3D & sudut kamera:
  1. Kenalan dengan Darah Normal (`HbAA`, sel bikonkaf lentur).
  2. Salah Ketik 1 Huruf di Gen `HBB` (`GAG → GTG`, HGVS `p.Glu7Val` / klasik `Glu6Val`).
  3. Oksigen Turun → Protein HbS Menempel (*sticky patch* hidrofobik & serat kaku).
  4. Kemacetan Pembuluh Sempit (*krisis vaso-oklusi* `HbSS`).
  5. Menyelamatkan Aliran (efek naikkan `SpO₂` / hidrasi / `HbF`).
  6. Karier `HbAS` & Perlindungan terhadap Malaria (*heterozygote advantage*).
- [x] **Kartu Analogi Ketuk 3D**: Mengetuk sel darah normal, sel sabit, sel tersangkut, atau dinding stenosis di Mode Belajar memunculkan kartu penjelasan singkat bahasa SMA.
- [x] **Lab Mini Mutasi `HBB` Interaktif**: Siswa dapat mengganti nukleotida pada kodon ke-6/7 (`GAG ↔ GTG` atau variasi titik lain) dan langsung melihat perubahan mRNA, asam amino (bermuatan polar vs hidrofobik), dan respon simulasi 3D.
- [x] Animasi transisi progresif saat berpindah skenario (*smooth parameter ramp* + bilah progres ringkas `direct-DOM` tanpa loncat mendadak).

### Fase 3 — UI Khusus HP & Tablet (Bebas Tertutup) + Performa Adaptif
- [x] Modularisasi `ControlDock.tsx` (`1.420 → 568` baris) ke `src/components/dock/*` agar mudah dirawat.
- [x] Buat **`MobileStudyShell.tsx`** & **`MobileShell.tsx`** khusus viewport `≤ 768px`:
  - *Quick-strip* 1-tap di bagian bawah tanpa *backdrop* gelap yang menutupi pembuluh darah.
  - *Bottom sheet* 2-detent (*half / full*) dengan gestur *swipe-down* dan **Mode Zen** (sembunyikan UI).
  - Pergeseran kamera otomatis (`setViewOffset`) agar pembuluh & zona stenosis selalu berada di area atas/tengah yang lapang di `390×844`, `360×640`, `844×390`, dan `820×1180`.
- [x] Tier kualitas adaptif (**`Auto / Ultra / Sedang / Ringan`**) dengan `Adaptive DPR`, indikator FPS ringan, serta penyesuaian jumlah partikel/resolusi shadow di perangkat lemah.

### Fase 4 — Kuis Dinamis, Bukti Belajar PNG & Mode Guru Tersembunyi
- [x] Bank **Kuis Dinamis** (`StudyQuiz.tsx`): **18 soal** konseptual + soal generatif (persilangan **Punnett `HbAA / HbAS / HbSS`**, transkripsi `HBB` `GAG/GTG → mRNA`, dan interpretasi aliran darah), pilihan sesi **`5 / 10 soal`**, skor terbaik & misi selesai di `localStorage`.
- [x] Generator **Kartu Bukti Belajar PNG (`1200×675`)** bergaya *pearl–sky glass* (nama siswa opsional, predikat, misi selesai, skor kuis terbaik, & ringkasan eksperimen).
- [x] **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, atau tautan halus `Akses Guru` di `ModeSelectModal`):
  - **`Salin Link Kelas`** (URL siswa tanpa `guru=1` yang langsung memuat skenario `BP`, `HbS`, `SpO₂`, `Hct`, & misi aktif).
  - **`Mode Presentasi`** (*Fullscreen*, skala teks proyektor besar, navigasi *clicker* `← / → / PageUp / PageDown / Esc`).

### Fase 5 — Aksesibilitas (`Okabe-Ito`) & *Dual Vessel Split View*
- [x] **Palet Ramah Buta Warna `Okabe-Ito`**:
  - Mengubah warna status perfusi (lancar/lambat/sumbat), pembedaan sel normal vs sabit, garis grafik `RealtimeCharts`, dan legenda secara konsisten di **Mode Belajar** & **Mode Lab** (penting karena warna merah–hijau sulit dibedakan oleh pengguna protanopia/deuteranopia).
- [x] **Dual Vessel Split View** (menggunakan **1 `WebGLRenderer`** via `setViewport` + `setScissor` agar hemat GPU di HP):
  - Preset **`HbAA (Normal) vs HbSS (Krisis)`**.
  - Preset **`O₂ Cukup (98%) vs Hipoksia (68%)`**.
  - Auto-collapse panel samping/sheet agar kedua pembuluh berdampingan terlihat jelas tanpa terpotong.

### Fase 6 — Peningkatan Sains Mode Lab *(Riset Literatur Wajib Sebelum Coding)*
- [x] **Kurva Disosiasi `Hb–O₂` Interaktif (SVG)** berbasis persamaan **Hill + efek *Bohr* (pH, suhu, 2,3-BPG, & `HbF`)**:
  - Menampilkan `P₅₀`, titik `SpO₂/pO₂` aktif yang dapat diklik/digeser langsung untuk mengubah oksigenasi pembuluh 3D.
- [x] **Indikator *Delay Time* Polimerisasi Deoxy-HbS** (*Eaton & Hofrichter*):
  - Memperlihatkan perbedaan waktu tunda nukleasi serat `HbS` vs waktu transit kapiler (`~1 s`) yang menjelaskan mengapa tidak setiap sel langsung menyabit saat melewati kapiler normal.
- [x] **Panel Intervensi Klinis Ringkas (Edukasi Berbasis Bukti)**:
  - Tombol/preset **`Oksigenasi`**, **`Hidrasi IV`**, dan **`Hidroksiurea (Induksi HbF)`** dengan penjelasan mekanisme fisiologis singkat.
- [x] **Studio Ekspor Mode Lab**:
  - Snapshot **PNG 1× / 2×** (kanvas 3D murni), **`.CSV`** riwayat telemetri hemodinamika, dan **`.JSON`** parameter + hasil laporan validasi ilmiah.
- [x] Modularisasi `GeneticsReferenceView.tsx` (`888` baris) tetap ringkas karena seluruh fitur sains Fase 6 diisolasi di `LabScienceTab.tsx` & `biophysics.ts`.

### Fase 7 — PWA Offline, Audit Chrome DevTools & Kesiapan Integrasi GEN-OS
- [x] Aset PWA offline (`public/icon.svg`, `public/manifest.webmanifest`, `public/sw.js` terdaftar hanya saat produksi) dengan path relatif (`base: './'`).
- [x] Audit menyeluruh di Chrome DevTools (`0 error, 0 warning, 0 DevTools issue`) di semua 6 rasio layar + verifikasi `npm run lint`, `npm test`, dan `npm run build`.
- [x] Dokumentasi akhir: `README.md` dan `CHANGELOG.md` versi baru (`v2.0.0`).
- [ ] *(Tahap Akhir Terpisah)* Integrasi opsional ke `Labolatorium-Genetika-Virtual/Simulasi Mutasi Genetik/` lengkap dengan tombol **`← Beranda`** & komit git.

---

## Ringkasan Urutan Eksekusi

| Fase | Fokus Utama | Status |
| :--- | :--- | :--- |
| **Fase 1** | `ModeSelectModal` + Tema Cerah *Mode Belajar* + Kaca iOS (3 tier) | ✅ Selesai |
| **Fase 2** | 6 Misi SMA + Kartu Analogi 3D + Lab Mutasi `HBB` + Transisi Ramp | ✅ Selesai |
| **Fase 3** | Pecah `ControlDock` + UI HP/Tablet + `setViewOffset` + Adaptive DPR | ✅ Selesai |
| **Fase 4** | Kuis Dinamis 18 Soal + Bukti Belajar PNG + Akses Guru Tersembunyi | ✅ Selesai |
| **Fase 5** | Palet `Okabe-Ito` + Dual Vessel Split View (1 `WebGLRenderer`) | ✅ Selesai |
| **Fase 6** | Kurva `Hb–O₂`/Bohr + *Delay Time* Eaton-Hofrichter + Terapi + Ekspor | ✅ Selesai |
| **Fase 7** | PWA Offline + Audit Chrome 6 Rasio + `README`/`CHANGELOG` | ✅ Selesai |
