# HEMATO-LAB 3D — Blood Physics & Genetics Simulator (`v2.0.0`)

Simulasi laboratorium virtual 3D interaktif untuk **penggolongan darah `ABO & Rhesus`**, reaksi aglutinasi/hemolisis komplemen **`C5b-9`**, hemodinamika non-Newtonian (**`Cannon.js`**, **`Carreau-Yasuda`**, **`Casson`**), matriks transfusi `8×8`, uji silang ***Forward & Reverse Typing***, pewarisan genetika Mendel (**`HDN / RhoGAM`**), serta integrasi bioinformatika **UniProt / RCSB PDB / AlphaFold**.

Terintegrasi dua arah dengan portal **GEN-OS Laboratorium Genetika Virtual** (`Simulasi Penggolongan Darah` ↔ `HEMATO-LAB 3D`).

---

## Fitur Utama (`v2.0.0`)

### Mode Belajar (Ramah Siswa SMA)
- Tema **pearl–sky *iOS frosted glass*** 3 tingkat transparansi (**`Bening / Sedang / Jelas`**).
- **6 Misi Terpandu** (eritrosit & epitop `10.000x`, uji 3-sumur, donor/resipien universal, reaksi salah transfusi `C5b-9`, kodominansi `ABO`, & risiko *Eritroblastosis Fetalis / RhoGAM*).
- **Kartu Analogi Ketuk 3D** saat mengetuk eritrosit (sehat, teraglutinasi, lisis, sel donor) dengan pintasan `Mode Lab`.
- **Lab Mini Mutasi Gen `ABO & RHD`** (`18` kombinasi alel `Iᴬ / Iᴮ / i (c.261delG)` × `DD / Dd / dd`).
- **Kuis Dinamis 18 Soal** (`12` teori terverifikasi + `6` generator acak, sesi `5 / 10 soal`, tersimpan di `localStorage`).
- **Kartu Bukti Belajar PNG (`1200×675`)** bergaya *pearl–sky glass* dengan nama siswa opsional & predikat.

### Mode Lab (Analisis Mendalam)
- Geometri bikonkaf matematis **Evans & Fung (1972)** dengan epitop 3D **`Antigen A` (`▲` GalNAc)**, **`Antigen B` (`⬡` D-Gal)**, **`Antigen D` (`●` RhD)**, pentamer **`IgM`**, dan monomer **`IgG`**.
- **3 Mode Tampilan 3D:** `Aliran Vaskular 3D`, `Slide Aglutinasi 3D` (3-sumur), dan `Epitop Sel 10.000x`.
- **Uji Silang *Forward* & *Reverse Typing*:** konfirmasi `Sel A₁`, `Sel B`, dan `Kontrol Sel O` lengkap dengan simulator diskrepansi ABO di *Matriks Transfusi*.
- **Kurva Reologi Non-Newtonian Interaktif (SVG):** memplot **Carreau-Yasuda** ($\mu_0=56\text{ cP}$, $\mu_\infty=3.45\text{ cP}$, $\lambda=3.313\text{ s}$, $n=0.3568$, $a=2.0$) dan **Casson** (`Hct 45%`, `37°C`) — klik/geser untuk mengatur *shear rate* pembuluh 3D.
- **Studio Ekspor (`5. Ekspor`):** **Snapshot `PNG 1× / 2×`** (kanvas 3D murni), **`.CSV`** telemetri hemodinamika, dan **`.JSON`** laporan parameter + hasil *crossmatch*.
- **Kalibrasi Risiko `HDN / RhoGAM`:** jadwal profilaksis `Minggu 12–16`, `Minggu 28`, dan `≤72 Jam Pasca Lahir`.
- **Kuis Triage Klinis 3-Sumur** (5 ronde pasien misteri).

### Aksesibilitas, Mobile, Mode Guru & PWA
- **Palet Ramah Buta Warna `Okabe-Ito`:** tombol toggle di header (Aman `#0072B2/#56B4E9`, Lisis `#D55E00`, Peringatan/B `#E69F00/#F0E442`, RhD `#CC79A7`).
- **Dual Sample Split View (`1` `WebGLRenderer`):** preset `Aman vs Lisis` & `A+ vs B+`, otomatis kiri–kanan di desktop/landscape dan atas–bawah di HP portrait (`Esc` keluar).
- **UI Mobile / Landscape Adaptif:** *quick-strip* 1-tap + *bottom sheet* 2-detent, **Mode Zen**, `setViewOffset` dinamis, serta tier kualitas **`Auto / Ultra / Sedang / Ringan`** + FPS ~1 Hz.
- **Mode Guru Tersembunyi:** aktif via `?guru=1`, `Shift + G`, atau tautan halus **`Akses Guru`** — dilengkapi **`Salin Link Kelas`** (otomatis menghapus `guru=1`) & **`Mode Presentasi`** (*clicker* `← / → / PageUp / PageDown / Esc`).
- **PWA Offline:** `base: './'`, `public/icon.svg`, `public/manifest.webmanifest`, dan `public/sw.js` (`hemato-lab-v2.0.0`, aktif di build produksi).

---

## Catatan Akurasi Ilmiah
- **`RHD` (`UniProt Q02161`):** belum memiliki struktur kristal eksperimental langsung; menggunakan templat homolog kanonik **`PDB:3HD6`** (*Human RhCG*, Gruswitz dkk. 2010 *PNAS*, `2,1 Å`) bersama prediksi **AlphaFold `Q02161`**.
- **Weak D tipe 1:** menggunakan ID terverifikasi **`rs121912763`** (`NM_016124.6:c.809T>G`, `p.Val270Gly`).
- **`ABO` (`P16442`, `PDB:1LZ0`), `IGHM` (`P01871`, `PDB:2RCJ`), & `SLC4A1 / Band 3` (`P02730`, `PDB:4YZF`).**

---

## Perintah Pengembangan

```bash
npm install      # Pasang dependensi
npm run dev      # Jalankan server lokal (port 3000)
npm run lint     # Cek tipe TypeScript (tsc --noEmit)
npm test         # Jalankan seluruh unit & SSR test (28+ test)
npm run build    # Build produksi ke dist/ (relative base './')
npm run preview  # Pratinjau build produksi
```

*Rincian perubahan versi tersedia di [CHANGELOG.md](./CHANGELOG.md). Status pengembangan bertahap tercatat di [ROADMAP.md](./ROADMAP.md).*
