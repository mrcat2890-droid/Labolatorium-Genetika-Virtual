# CHANGELOG — `KROMO-LAB 3D` (`chromosome-3d-interactive`)

## `v2.1.0` (2026-12-30) — Parity Pack 1:1 `dna-3d-interactive` (Non-VR)
- **Post-Processing Studio (`OpticsTab.tsx`):** `EffectComposer` + `RenderPass` + `UnrealBloomPass` (`Subtle / Cinematic / Extreme` + slider *Glow/Ambang*), `BokehPass` (*Depth-of-Field* + slider *Aperture*), dan slider `Refleksi Lingkungan Studio` (`envMapIntensity`).
- **Ekspor 3D (`three/exporters.ts`):** unduh model aktif **`.GLB`** (Blender/Web) dan **`.STL`** (*3D printing*) langsung dari `ExportTab.tsx`.
- **Kontrol Kamera Lengkap (`three/cameraController.ts`):** mode `Orbit / Geser (Pan)`, preset sudut pandang `Depan / Samping / Atas`, dan langkah `Zoom +/−`, `Auto`, `Reset`.
- **Kurva Pemisahan Anafase (`AnaphaseCurveChart.tsx`, `science/anaphasePhysics.ts`):** grafik SVG interaktif untuk menggeser (*scrub*) progres *Metafase → Pemotongan Kohesin → Anafase A → Anafase B* langsung pada model 3D.
- **Alat Inspeksi & Kalibrasi Lanjutan:** **`TransitionProgressBar.tsx`** (DOM-ref tanpa re-render React), **`Metric Scale Bar (µm)`** real-time, tombol **`Berikutnya`** di `InspectorPanel` / `MobileInspectorCard` (siklus instans), dan **Sorot Pita Lokus ISCN** (`p22`, `q23`, `q31`, dll.).
- **Dekomposisi & Mode Belajar:** `ChromosomeCanvas.tsx`, `MobileHeader.tsx`, `MobileInspectorCard.tsx`, tombol **`Tutup Panel / Buka Panel`** Mode Belajar desktop, serta pintasan **`Okabe-Ito`** & **`Bandingkan 2×`** di tab `Coba` (`StudyOverlay` & `MobileStudyShell`). Cache `sw.js` naik ke `chromosome-3d-v2.1.0`.

## `v2.0.0` (2026-12-30) — Rilis Produksi PWA & Integrasi Portal
- **Fase 7:** PWA Offline (`icon.svg`, `manifest.webmanifest`, `sw.js` `chromosome-3d-v2.0.0`), integrasi portal dua arah dengan `Simulasi-Deteksi-Kromosom.html` (`#mode-choice-overlay`, `?view=theory`, `Deteksi Kariotipe` ↔ `3D KROMO-LAB`), `README.md`, `CHANGELOG.md`, `pwaAndRelease.test.ts`, dan audit final 6 viewport.
- **Fase 6 (`v2.0.0-beta.1`):** Kalkulator Ideogram & Indeks Sentromer `ISCN 2020` (SVG interaktif), bioinformatika live UniProt/PDB dengan cache TTL 24 jam (`CENP-A P49450 / PDB:3AN2`, `TRF2 Q15554`, `SMC2 O95347`, `Nukleosom P68431 / PDB:1AOI`), kluster manik nukleosom `~10–11 nm` pada mode `Hierarki Kromatin`, dan Studio Ekspor (`PNG 1×/2× HD`, `.CSV`, `.JSON`).
- **Fase 5 (`v2.0.0-alpha.5`):** Palet ramah buta warna `Okabe-Ito` (tersimpan di `localStorage`) dan Dual Chromosome Split View (`1` `WebGLRenderer`, preset `Meta vs Akro`, `Normal vs Mutan`, `Metafase vs Anafase`).
- **Fase 4 (`v2.0.0-alpha.4`):** Bank Kuis Dinamis `18` soal (`12` konseptual + `6` generator acak), Bukti Belajar PNG `1200×675`, dan Mode Guru Tersembunyi (`?guru=1`, `Shift + G`, *Akses Guru*, `Salin Link Kelas` tanpa `guru=1`, `Mode Presentasi`).
- **Fase 3 (`v2.0.0-alpha.3`):** Modularisasi 4-tab `ControlsPanel`, `MeasurementTool` (`µm`/Sudut), `ClipPlane` (`X/Y/Z`), `MobileShell` & `MobileStudyShell` (`≤ 1023px` & *short landscape*), Mode Zen (`Esc`), `setViewOffset`, dan kualitas adaptif (`Auto / Ultra / Sedang / Ringan`).
- **Fase 2 (`v2.0.0-alpha.2`):** Penyelarasan struktur 1:1 dengan `dna-3d-interactive/app/src/` (tanpa VR), `StudyOverlay` 5 tab (`Misi`, `Mutasi`, `Susun`, `Coba`, `Kuis`), 6 misi SMA, Lab Mini Mutasi Struktural (`del(5)(p15.2)`, `inv(9)(p11q13)`, `rob(14;21)(q10;q10)`, `t(9;22)(q34.1;q11.2)`), mini-game `Susun`, dan `InspectorPanel` auto-fokus.
- **Fase 1 (`v2.0.0-alpha.1`):** Migrasi React `19` + TypeScript + Vite `8` + Tailwind v4 + Three.js `0.187` (tanpa CDN), perbaikan ilmiah (hapus mitos serat kaku 30 nm, perbaikan LaTeX/Markdown mentah, daftar akrosentris lengkap `13, 14, 15, 21, 22`, letak telomer di ujung satelit NOR, proporsi Levan 1964), `ModeSelectModal`, tema kaca iOS 3 tingkat, dan penghapusan prototipe lama.

*(Tahap berikutnya: `v3.0.0` integrasi aset realistis **`Blender 5.2.3 LTS` B1–B5** sesuai [BLENDER_UPGRADE_PLAN.md](./BLENDER_UPGRADE_PLAN.md).)*
