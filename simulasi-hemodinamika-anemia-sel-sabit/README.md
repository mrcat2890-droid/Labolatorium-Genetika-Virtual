# Sickle-Mut 3D — Simulasi Hemodinamika Anemia Sel Sabit

Media pembelajaran interaktif dan laboratorium virtual 3D berbasis **React 19 + TypeScript + Three.js + Tailwind CSS v4** untuk memvisualisasikan dinamika aliran darah, polimerisasi deoxy-HbS, reologi non-Newtonian, analisis genetik gen **`HBB`**, dan efek intervensi klinis pada **Anemia Sel Sabit**.

Versi rilis saat ini: **`v3.0.0`** — Dual-Pipeline **`THREE.JS` vs `BLENDER HD · HDR`** ([BLENDER_UPGRADE_PLAN.md](./BLENDER_UPGRADE_PLAN.md), selaras dengan seluruh Fase 1–7 di [ROADMAP.md](./ROADMAP.md)).

---

## Fitur Utama

### 1. Gerbang Pilihan Mode (*Live 3D Theme Preview*)
- **`ModeSelectModal`** tampil di atas simulasi pembuluh 3D hidup dengan pratinjau langsung tema **Mode Belajar** (*pearl–sky clinical daylight*) vs **Mode Lab** (*hematology darkfield*).
- Mendukung pintasan keyboard (`← / → / A / D / Enter`), penyimpanan `localStorage`, serta bypass otomatis melalui parameter URL (`?mode=learn|lab` atau tautan kelas dari guru).

### 2. Mode Belajar (Ramah Siswa SMA)
- Tema **iOS *smooth frosted glass*** terang sejuk dengan 3 tingkat transparansi (**`Bening / Sedang / Jelas`**).
- **6 Misi Terpandu** otomatis mengatur parameter & kamera 3D (`HbAA` → mutasi `HBB` → polimerisasi → krisis vaso-oklusi → penyelamatan aliran → karier `HbAS` & malaria).
- **Kartu Analogi Ketuk 3D**: mengetuk eritrosit di lumen menampilkan analogi singkat dengan skala akurat (`Deformasi %`, `O₂ %`), tanpa menimpa toast krisis.
- **Lab Mini Mutasi `HBB`**: ubah basa DNA pada kodon `6/7` (`GAG ↔ GTG / AAG / GAA / TAG`), lihat perubahan template → mRNA → asam amino (dengan notasi **HGVS `NM_000518.5`**) dan efek langsungnya di pembuluh 3D.
- **Kuis Dinamis (18 soal)** (`5 / 10 soal`): 12 soal konseptual + 6 generator dinamis (Punnett `HbAA/HbAS/HbSS`, transkripsi DNA→mRNA, komplemen template, interpretasi aliran, & Hagen-Poiseuille).
- **Kartu Bukti Belajar PNG (`1200×675`)** bergaya *pearl–sky glass* dengan nama siswa opsional, predikat otomatis, misi selesai, dan skor terbaik.

### 3. Mode Lab (Analisis Mendalam & Dual-Pipeline `BLENDER HD · HDR`)
- **Pemisahan Jalur Aset 3D (`src/scene/renderTierConfig.ts`):**
  - **`THREE.JS`** (`+0 KB` unduhan): aktif otomatis di **Mode Belajar**, tier **`Ringan`**, *software WebGL*, & *fallback* offline.
  - **`BLENDER HD · HDR`** (*lazy-load* **496.7 KB gzip** total tanpa Draco WASM, di luar `sw.js` `CORE_ASSETS`): aktif otomatis di **Mode Lab** pada GPU *hardware* (`Auto / Three.js / Blender HD` + lencana header `BLENDER HD` / `THREE.JS`).
- **8 Aset `.glb` Blender `5.2.3 LTS` (`public/models/lab/`) + `cavity AO` (`BVHTree` → `COLOR_0`):**
  - *Paket A (Lumen):* `rbc_evans_fung_hd.glb` (*Evans & Fung 1972*), `leukocyte_neutrophil_hd.glb`, `platelet_discoid_hd.glb`, `adhesion_vcam1_tuft.glb` (`7` domain *Ig-like*).
  - *Paket B (Patologi & Optik):* `fibrin_clot_web.glb` (muncul di zona stenosis saat `occlusionPercent > 30%`, juga akurat per sisi di `Split View`), `reticle_ring_hd.glb` (cincin mikroskop ber-*bevel*), `hbs_polymer_bundle.glb` (pratinjau 3D **skematis** serat deoxy-HbS 14-untai — `4 inti + 10 luar`, *Dykes 1978 / Wishner 1975*, bukan peta kerapatan cryo-EM).
  - *Paket D (Molekuler, lazy on-demand di tab `Analisis Genetik HBB`):* `hbb_tetramer_schematic.glb` (**`α₂β₂`** `HbAA Glu6−` vs `HbSS Val6` + kantong EF `Phe85/Leu88`, rotasi *drag 360°*, bukan model atomik PDB).
- **Studio HDR & PBR Seamless (`public/textures/lab/`):** `blood_lab_studio.hdr` (`384×192`, dimuat lewat `HDRLoader` + `PMREMGenerator`) serta `6` peta normal/roughness seamless untuk membran eritrosit, *endothelium*, dan *tunica media*.
- Kontrol lengkap **Tekanan Darah (`60–180 mmHg`)**, **Deformasi HbS (`0–100%`)**, **SpO₂ (`55–100%`)**, **Hematokrit (`25–60%`)**, dan **Kecepatan Simulasi (`0.25×–2×`)**.
- **Grafik Real-Time** (`Aliran & Gelombang Tekanan`, `Viskositas & Oklusi Kapiler`) dengan skala sumbu dinamis dan `Δt` aktual.
- **Inspeksi Sel Mikroskopis & Analisis Morfologi** berbasis viewport frustum aktif + **Lensa Perbesaran Optik (`2×–5×`)** + **Audio Doppler Hemodinamika** opsional (Web Audio API, otomatis nonaktif di Mode Belajar).
- **Tab `Sains` (Biofisika & Terapi)**:
  - **Kurva Disosiasi `Hb–O₂` Interaktif (SVG)** berbasis **Hill + efek Bohr** (`pH`, suhu, `2,3-BPG`, & `HbF`) — klik/geser kurva untuk mengubah `SpO₂` pembuluh 3D.
  - **Indikator *Delay Time* Polimerisasi Deoxy-HbS** (*Eaton & Hofrichter*, eksponen **`n = 30`**) dibandingkan jendela transit kapiler **`0.5–1.5 dtk`**.
  - **Preset Intervensi Klinis (NIH/ASH)**: **`Oksigenasi`**, **`Hidrasi IV`**, dan **`Hidroksiurea (Induksi HbF ~20%)`**.
  - **Studio Ekspor**: Snapshot **`PNG 1× / 2×`**, **`.CSV`** telemetri RFC-4180, dan **`.JSON`** lengkap dengan laporan validasi ilmiah.

### 4. Responsif Lintas Perangkat, Aksesibilitas & Mode Guru
- **UI Khusus HP & Landscape** (`≤ 768px` atau *short landscape* `≤ 500px`): *quick-strip* 1-tap, *bottom sheet* 2-detent (*half/full*) tanpa backdrop gelap, gestur *swipe-down*, **Mode Zen**, serta pergeseran kamera otomatis **`setViewOffset`**.
- **Tier Kualitas Adaptif (`Auto / Ultra / Sedang / Ringan`)** dengan `Adaptive DPR`, *shadow stride*, kontrol jumlah partikel plasma, dan indikator **FPS ~1 Hz**.
- **Palet Ramah Buta Warna `Okabe-Ito`**: uniform GPU **`uOkabeIto`** (biru `#0072B2` bikonkaf ↔ oranye `#E69F00` ↔ vermilion `#D55E00` sabit/sumbat) tersinkronisasi di 3D, HUD, grafik, & legenda.
- **Dual Vessel Split View (`1` `WebGLRenderer`)**: preset **`HbAA vs HbSS`** & **`O₂ 98% vs 68%`** (kiri–kanan di desktop/landscape, atas–bawah di HP portrait).
- **Mode Guru Tersembunyi** (`?guru=1`, **`Shift + G`**, atau tautan **`Akses Guru`** di `ModeSelectModal`): **`Salin Link Kelas`** (tanpa `guru=1`, mendukung `?mode=&bp=&hbs=&spo2=&hct=&misi=`) dan **`Mode Presentasi`** (*Fullscreen* + *clicker* `← / → / PageUp / PageDown / Esc`).
- **PWA Offline**: `manifest.webmanifest`, `icon.svg`, dan `sw.js` dengan `base: './'` relatif (aktif saat produksi).

---

## Pintasan Keyboard

| Tombol | Fungsi |
| :--- | :--- |
| `Space` | Jeda / Lanjutkan simulasi |
| `H` | Sembunyikan / Tampilkan panel kontrol atau sheet mobile |
| `Z` | Aktifkan / Nonaktifkan lensa mikroskop |
| `M` | Aktifkan / Matikan audio Doppler hemodinamika |
| `Shift + G` | Buka / Tutup toolbar Mode Guru tersembunyi |
| `Esc` | Keluar dari Mode Zen atau Mode Presentasi |
| `← / → / PageUp / PageDown` | Navigasi slide pada Mode Presentasi |

---

## Menjalankan & Menguji Secara Lokal

**Prasyarat:** Node.js 20+

```bash
npm install        # pasang dependensi
npm run dev        # jalankan server dev (http://localhost:3000)
npm run lint          # pemeriksaan TypeScript strict (tsc --noEmit)
npm test              # jalankan unit test (76 test)
npm run build:blender # regenerasi 8 GLB Blender 5.2.3 LTS + HDR/PBR
npm run build         # build produksi relatif (dist/)
npm run preview    # pratinjau hasil build produksi
```

---

## Struktur Modul Utama

```text
public/
  icon.svg                      # Ikon vektor aplikasi & PWA
  manifest.webmanifest          # Manifest PWA relatif (./)
  sw.js                         # Service Worker offline (produksi)
src/
  audio/                        # Sintesis Doppler hemodinamika (Web Audio API)
  components/
    dock/                       # Modularisasi ControlDock (Controls, Charts, Inspector, Science, Learn)
    study/                      # HbbMutationLab, StudyCellAnalogyToast, StudyQuiz
    teacher/                    # TeacherBar & PresentationOverlay
    MobileStudyShell.tsx        # Quick-strip & bottom sheet Mode Belajar (<=768px & landscape)
    MobileShell.tsx             # Quick-strip & bottom sheet Mode Lab (<=768px & landscape)
    ModeSelectModal.tsx         # Gerbang pilihan mode dengan live preview
    SplitViewOverlay.tsx        # Divider & badge telemetri Dual Vessel Split View
  data/
    studyContent.ts             # 6 misi terpandu, kartu analogi, & evaluator kodon HBB
    studyQuiz.ts                # 12 soal statis + 6 generator dinamis & progres localStorage
  scene/
    BloodVesselScene.ts         # Pipeline Three.js, Split View 1-renderer, Adaptive DPR, setViewOffset
    MicrovascularEnvironment.ts # Transisi lingkungan darkfield <-> clinical daylight
    shaders.ts                  # Shader morphing RBC + uniform uOkabeIto
  simulation/
    hemodynamics.ts             # Quemada, Fahraeus-Lindqvist, Hill Hb-O2, Poiseuille
    biophysics.ts               # Hill+Bohr P50, Eaton-Hofrichter t_d (n=30), intervensi klinis
    validationBaseline.ts       # Laporan validasi ilmiah otomatis
  utils/                        # qualityTier, colorPalette, splitView, labExport, studyCertificate, teacherMode
```
