# KROMO-LAB 3D (`chromosome-3d-interactive` · `v3.0.0`)

Modul simulasi sitogenetika interaktif 3D **GEN-OS Laboratorium Genetika Virtual** yang dibangun selaras arsitektur **`GEN-OS 3D Bio-Core` (`dna-3d-interactive`)**. Source berada di [`app/`](./app/) dan output build statis berada langsung di root folder ini (`index.html`, `assets/`, `models/lab/`, `textures/lab/`, `sw.js`, `manifest.webmanifest`, `icon.svg`) agar langsung siap di GitHub Pages.

## Fitur Utama (`v3.0.0`)

### 1. Dual-Pipeline Bersih (`THREE.JS` vs `BLENDER HD · HDR`)
- **Mode Belajar (`THREE.JS`):** 100% geometri prosedural Three.js ringan (**`+0 KB`** aset Blender diunduh).
- **Mode Lab (`BLENDER HD · HDR`):** *lazy-load* saat masuk Mode Lab (`658.3 KB` gz total `Paket A + B + C + D`, target `≤ 1,2 MB` gz; di luar `CORE_ASSETS` `sw.js`):
  - **9 aset `.GLB` bebas Draco (`Blender 5.2.3 LTS` + *baked `BVHTree` cavity AO*):** `chromatid_arm_looped_hd`, `centromere_cohesin_ring_hd`, `kinetochore_trilaminar_hd`, `telomere_tloop_cap_hd`, `nor_satellite_stalk_hd`, `centrosome_centriole_pair_hd`, `kfiber_microtubule_bundle_hd`, `condensin_loop_scaffold_hd`, dan `nucleosome_core_11nm_schematic` (*on-demand* `drag 360°`, ref. `PDB:1AOI`).
  - **Pencahayaan `karyo_lab_studio.hdr` (`HDRLoader` + `PMREMGenerator`) + 6 peta PBR seamless** (`chromatin_loop_`, `giemsa_band_`, `kinetochore_metal_` normal/roughness).
  - Pemilih jalur **`Auto / Three.js / Blender HD`** di `Optik`, lencana **`THREE.JS` / `BLENDER HD`**, dan fallback aman offline.

### 2. Mode Belajar SMA (*Pearl–Indigo–Violet Daylight* · Kaca iOS 3 Tingkat)
- **Gerbang Mode Interaktif (`ModeSelectModal`)** dengan pratinjau pencahayaan 3D langsung (`Bening / Sedang / Jelas`).
- **6 Misi Terpandu**, **Lab Mini Mutasi Struktural (`ISCN 2020/2024`):** `Normal`, **`del(5)(p15.2)`**, **`inv(9)(p11q13)`**, **`rob(14;21)(q10;q10)`**, dan **`t(9;22)(q34.1;q11.2)`** (`BCR::ABL1`).
- **Mini-Game `Susun`**, **Bank Kuis Dinamis `18` Soal** + **Bukti Belajar PNG `1200×675`**, dan **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, atau toggle *Akses Guru*).

### 3. Mode Lab Sitogenetika (*Obsidian–Indigo Darkfield*)
- **4-Tab Console (`Struktur`, `Biofisika`, `Optik`, `Ekspor`)** + **`InspectorPanel`** dengan fokus kamera *live-tracking* 3D (`CEN`, `KIN`, `TEL`, `p`, `q`, `G-B`, `NOR`, `K-F`), *scrollbar* kapsul bertema *inset* dengan header tersemat.
- **3 Representasi Visual** (`SEM Relief Kromatin`, `Fluorescent Karyotype`, `Hierarki Kromatin`) dengan transisi **`scanWipe` tomografi aksial**.
- **Alat Ukur 3D (`µm / nm` & Sudut)**, **`ClipPlane` X/Y/Z**, **Kurva Kinetika Anafase SVG**, **Kalkulator Ideogram `ISCN 2020`**, **Bioinformatika Live TTL 24 Jam** (`CENP-A`, `TRF2`, `SMC2`, `Nukleosom`), dan **Pratinjau 3D Nukleosom `11 nm`** (`1` `WebGLRenderer` via `setScissor` + *2D blit*).
- **Aksesibilitas, Split View & Ekspor:** Palet **`Okabe-Ito`**, **Dual Chromosome Split View 1-kamera**, Snapshot **`PNG 1× / 2× HD`**, **`.GLB`**, **`.STL`**, **`.CSV`**, **`.JSON`**, serta impor **`.PDB` / `.JSON`**.

### 4. PWA Offline & Integrasi Portal Dua Arah
- Terhubung dua arah dengan **`Simulasi Deteksi Kromosom/Simulasi-Deteksi-Kromosom.html`**.
- Offline shell via `manifest.webmanifest` & `sw.js` (`chromosome-3d-v3.0.0`).

## Pengembangan Lokal

```bash
cd chromosome-3d-interactive/app
npm install
npm run dev                # server lokal
npm run lint               # tsc --noEmit
npm test                   # tsx --test 'src/**/*.test.ts' (32 tests)
npm run build              # build ke root ../ (index.html + assets/ + models/ + textures/ + sw.js)
npm run build:blender:all  # regenerasi seluruh 9 GLB + 1 HDR + 6 PBR via Blender 5.2.3 LTS
```

## Landasan Ilmiah
- **Maeshima et al. (2016)** & **Gibcus et al. (2018):** Model lup bersarang kondensin II (`~400 kb`) & kondensin I (`~80 kb`) dari massa nukleosom `~10–11 nm` (bukan serat kaku 30 nm).
- **Levan, Fredga & Sandberg (1964)** & **ISCN 2020/2024:** Klasifikasi `CI = p / (p + q) × 100%`, autosom akrosentris bersatelit NOR `13, 14, 15, 21, 22` (`Y` tanpa NOR).
- **Luger et al. (1997):** Struktur inti nukleosom (`PDB:1AOI`). **Tachiwana et al. (2011):** Nukleosom `CENP-A` manusia (`PDB:3AN2`).
