# HELIX-3D — GEN-OS 3D Bio-Core (`v3.0.0`)

Modul **[07] HELIX-3D** pada **Laboratorium Genetika Virtual (GEN-OS)** — eksplorasi molekuler heliks ganda DNA 3D interaktif lintas perangkat (**Desktop, Laptop, Tablet, HP, dan Headset WebXR**) yang dibangun dengan **React 18 + TypeScript (Strict) + Vite + Three.js** dan dikompilasi ke berkas statis siap pakai di folder ini (`index.html`, `assets/`, `sw.js`, `manifest.webmanifest`, `icon.svg`).

> **Integrasi Portal GEN-OS:** Membuka `dna-3d-interactive/index.html` langsung berfungsi tanpa server build (mendukung GitHub Pages, `<iframe>` E-Module Flipbook, dan tautan kembali **`← Beranda`** ke `../index.html` di seluruh mode).

---

## Ringkasan Fitur (`v3.0.0`)

### 1. Mode Belajar (Ramah Siswa SMA)
- **Menu Pilihan Mode (`ModeSelectModal`)**: Pratinjau langsung tema **Mode Belajar** (*sky-mint daylight* + *iOS frosted glass*) dan **Mode Lab** (*dark bio-core*) sebelum masuk.
- **6 Misi Terpandu**, **19 kartu analogi**, **Tab `Dogma`** (transkripsi mRNA `T→U`, tabel **64 kodon** + sorot 3D, **Lab Mutasi Titik** `GAG → GUG` sel sabit), **Tab `Rakit`** (*Base Builder* Chargaff 3D), **perbaikan NER 3 tahap**, **Tab `Kuis` dinamis (18 soal + generatif)** & **bukti belajar PNG (`1200×675`)**, serta **Akses Guru** tersembunyi (`?guru=1` / `Shift+G`).

### 2. Mode Lab (Riset, Biofisika & Kristalografi)
- **Kurva Leleh SantaLucia (1998) & Owczarzy (2004/2008) (`v2.10.0`)**: Grafik SVG interaktif `α(T)` van 't Hoff eksak + puncak diferensial UV-260 `dα/dT` (klik/geser suhu langsung), 3 rezim garam (`Na⁺` / `Campuran` / `Mg²⁺`, rasio `R`, `C₂ Palindromik`), serta *heatmap* `ΔG°₃₇` dinukleotida.
- **Alat Ukur Jarak & Sudut 3D (`v2.11.0`)**: Mode **`Jarak (2)`** & **`Sudut (3)`** terkalibrasi (`Å` / `nm`) untuk `.PDB` maupun heliks sintetis **B/A/Z-DNA**, 3 penggaris referensi (`Diameter P–P`, `Rise`, `Pitch`), serta tabel **Acuan Kristalografi**.
- **Bioinformatika, Pulau CpG & Enzim Restriksi REBASE (`v2.12.0`)**: Komposisi `%A/%T/%G/%C`, `GC/AT Skew`, Pulau CpG (*Gardiner-Garden & Frommer, 1987*), komplemen balik, 9 enzim palindromik (`EcoRI`, `BamHI`, `HindIII`, `PstI`, `EcoRV`, `TaqI`, `HpaII`, `MspI`, `HaeIII` lengkap dengan efek blokade `5-mC` `HpaII` vs `MspI`), tombol **`Demo MCS`**, dan sorot situs langsung di 3D.
- **Paritas Desktop/Mobile & Aksesibilitas (`v2.13.0`)**: **Indeks Komponen lengkap 18/18** (termasuk `U` & `mRNA`), palet ramah buta warna **`Okabe-Ito`**, **`Split View` (`B vs Z`, `B vs A`, `Normal vs UV`)** di desktop & mobile, serta *auto-framing* untuk sekuens panjang (`> 20 pb`).
- **Bidang Potong Penampang 3D `THREE.Plane` (`v2.14.0`)**: Irisan *real-time* sumbu **`Aksial (Y)`**, **`Sagital (X)`**, dan **`Koronal (Z)`** (`5%–95%`, `Balik Sisi`, `Reset 50%`) pada model prosedural maupun `.PDB`.
- **Mode Lab `Blender HD · HDR` (`v3.0.0`, *Lazy-Load* Khusus Mode Lab)**:
  - **16 aset `.glb` Blender `5.2.3 LTS` (`327.7 KB` gz)** + **`lab_studio_env.hdr` & 4 peta PBR seamless (`241.0 KB` gz)** — total **`568.6 KB` gzip**, **`0 KB` beban awal di Mode Belajar**.
  - **Paket A (Inti):** nukleotida `A/T/G/C/U` berikatan *filleted* & *double-bond twin rods*, medali `badge_mount` ber-UV planar, gula **`C2'-endo ↔ C3'-endo`** (*live puckering* saat transisi `B ↔ A`), ribosa **`2'-OH`**, fosfat `PO₄⁻` tetrahedral, dan **`cavity AO` (`BVHTree`)**.
  - **Paket B (Kondisi & Solvasi):** ligan **interkalator aromatik trisiklik**, sangkar **dimer timin siklobutana (`CPD`)**, gugus **`5-mC` tetrahedral (`109.5°`)**, dan leher hidrasi **`H₂O` (`104.5°`)**.
  - **Paket C (Enzim Skematis):** **Helikase heksamerik**, **Sliding Clamp DNA Polimerase**, dan **RNA Polimerase** translusen (toggle **`Enzim Skematis`** di tab `Optik/VR` + catatan jujur *"bukan peta kerapatan cryo-EM"*).
  - Toggle **`Detail Geometri Mode Lab: Auto / Standar / Blender HD`** (tersimpan di `localStorage`, *fallback* prosedural otomatis pada tier `low`/offline).
- **Impor/Ekspor, HDR & WebXR**: Drag-drop/RCSB `.PDB` (`1BNA`, `1D66`, `1ZF1`, `1DCG`), ekspor **PNG 1×/2×**, **`.PDB`**, **`.FASTA`**, **`.CSV`**, **`.JSON`**, **`.GLB`**, **`.STL`**, `UnrealBloomPass`, `BokehPass`, dan game **CRISPR Repair**.

---

## Struktur Direktori

```text
dna-3d-interactive/
├── index.html              # Hasil build produksi (siap dibuka langsung / GitHub Pages / iframe)
├── assets/                 # Bundle JS/CSS relatif (./assets/...)
├── models/lab/             # 16 aset .glb Blender 5.2.3 LTS (lazy-load Mode Lab)
├── textures/lab/           # lab_studio_env.hdr + 4 peta PBR seamless (lazy-load Mode Lab)
├── icon.svg                # Ikon PWA
├── manifest.webmanifest    # Metadata PWA (scope ./)
├── sw.js                   # Service worker offline (scope ./)
├── README.md               # Dokumentasi modul ini
├── CHANGELOG.md            # Riwayat pembaruan v1.0.0 → v3.0.0
├── LICENSE
└── app/                    # Kode sumber editable (React 18 + TypeScript + Vite)
    ├── index.html
    ├── package.json
    ├── vite.config.ts      # base: './', build.outDir: '..'
    ├── scripts/clean-assets.mjs
    ├── public/
    └── src/
```

## Pengembangan & Build Ulang

```bash
cd app
npm install
npm run dev      # http://localhost:3000 (HMR aktif)
npm run lint     # tsc --noEmit
npm run build:blender  # Regenerasi 16 GLB Blender + HDR + PBR maps
npm run build    # Type-check, bersihkan ../assets, lalu build statis ke ../
```
