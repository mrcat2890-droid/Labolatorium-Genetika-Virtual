# KROMO-LAB 3D (`chromosome-3d-interactive` · `v2.0.0`)

Modul simulasi sitogenetika interaktif 3D **GEN-OS Laboratorium Genetika Virtual** yang dibangun selaras arsitektur **`GEN-OS 3D Bio-Core` (`dna-3d-interactive`)**. Source berada di [`app/`](./app/) dan output build statis berada langsung di root folder ini (`index.html`, `assets/`, `sw.js`, `manifest.webmanifest`, `icon.svg`) agar langsung siap di GitHub Pages.

## Fitur Utama (`v2.0.0`)

### 1. Mode Belajar SMA (*Pearl–Indigo–Violet Daylight* · Kaca iOS 3 Tingkat)
- **Gerbang Mode Interaktif (`ModeSelectModal`)** dengan pratinjau pencahayaan 3D langsung (`Bening / Sedang / Jelas`).
- **6 Misi Terpandu** (*Lengan p/q & Sentromer*, *Kinetokor & Anafase*, *Telomer T-Loop*, *Morfologi ISCN & Satelit NOR*, *Pita G-Bands*, *Mutasi Struktural*).
- **Lab Mini Mutasi Struktural (`ISCN 2020/2024`):** `Normal`, **`del(5)(p15.2)`** (*Cri-du-chat*), **`inv(9)(p11q13)`**, **`rob(14;21)(q10;q10)`**, dan **`t(9;22)(q34.1;q11.2)`** (`BCR::ABL1` *Philadelphia*).
- **Mini-Game `Susun`:** klasifikasi morfologi kromosom 3D dengan rumus `CI = p / (p + q)`.
- **Bank Kuis Dinamis `18` Soal** (`12` konseptual + `6` generator acak) + **Bukti Belajar PNG `1200×675`**.
- **Mode Guru Tersembunyi** (`?guru=1`, `Shift + G`, atau tautan *Akses Guru*): `Salin Link Kelas` (tanpa `guru=1`) & `Mode Presentasi` (*Fullscreen* + tombol *clicker*).

### 2. Mode Lab Sitogenetika (*Obsidian–Indigo Darkfield*)
- **4-Tab Console (`Struktur`, `Biofisika`, `Optik`, `Ekspor`)** + **`InspectorPanel`** dengan fokus cepat kamera 3D (`CEN`, `KIN`, `TEL`, `p`, `q`, `G-B`, `NOR`, `K-F`).
- **3 Representasi Visual:** `SEM Relief Kromatin`, `Fluorescent Karyotype` (DAPI / G-Bands), dan **`Hierarki Kromatin`** (perancah heliks kondensin + cincin lup + manik nukleosom `~10–11 nm`).
- **Alat Ukur 3D (`µm` & Sudut)** + preset cepat `Lengan p / q / Total / Lebar Cen`.
- **Potongan Melintang (`ClipPlane` X/Y/Z)** *real-time* untuk melihat struktur dalam kromatid.
- **Kalkulator Ideogram & Indeks Sentromer `ISCN 2020` (SVG Interaktif)**.
- **Bioinformatika Live TTL 24 Jam (On-Demand):** **`CENP-A` (`P49450` / `PDB:3AN2`)**, **`TRF2` (`Q15554`)**, **`SMC2` (`O95347`)**, **`Nukleosom H2A–H4` (`P68431` / `PDB:1AOI`)**.
- **Aksesibilitas & Perbandingan:** Palet ramah buta warna **`Okabe-Ito`** + **Dual Chromosome Split View (`1` `WebGLRenderer`)** (`Meta vs Akro`, `Normal vs Mutan`, `Metafase vs Anafase`).
- **Studio Ekspor:** Snapshot **`PNG 1× / 2× HD`** sinkron, **`.CSV`**, dan **`.JSON`**.
- **Kualitas Adaptif:** `Auto / Ultra / Sedang / Ringan`, `Adaptive DPR`, `MobileShell` / `MobileStudyShell` (`≤ 1023px` & *short landscape*), Mode Zen (`Esc`).

### 3. PWA Offline & Integrasi Portal Dua Arah
- Terhubung dua arah dengan **`Simulasi Deteksi Kromosom/Simulasi-Deteksi-Kromosom.html`** (`#mode-choice-overlay`, `?view=theory`, tautan `Deteksi Kariotipe` & `3D KROMO-LAB`).
- Mendukung offline shell via `manifest.webmanifest` & `sw.js` (`chromosome-3d-v2.0.0`).

## Pengembangan Lokal

```bash
cd chromosome-3d-interactive/app
npm install
npm run dev      # server lokal
npm run lint     # tsc --noEmit
npm test         # tsx --test 'src/**/*.test.ts' (21 tests)
npm run build    # build ke root ../ (index.html + assets/ + sw.js)
```

## Landasan Ilmiah
- **Maeshima et al. (2016)** & **Gibcus et al. (2018):** Model lup bersarang kondensin II (`~400 kb`) & kondensin I (`~80 kb`) dari massa nukleosom `~10–11 nm` (bukan serat kaku 30 nm).
- **Levan, Fredga & Sandberg (1964)** & **ISCN 2020/2024:** Klasifikasi `CI = p / (p + q) × 100%`, autosom akrosentris bersatelit NOR `13, 14, 15, 21, 22` (`Y` tanpa NOR).
- **Luger et al. (1997):** Struktur inti nukleosom (`PDB:1AOI`). **Tachiwana et al. (2011):** Nukleosom `CENP-A` manusia (`PDB:3AN2`).
