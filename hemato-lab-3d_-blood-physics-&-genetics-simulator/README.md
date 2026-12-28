# HEMATO-LAB 3D — Blood Physics & Genetics Simulator (`v3.0.0`)

Simulasi laboratorium virtual 3D interaktif untuk **penggolongan darah `ABO & Rhesus`**, reaksi aglutinasi/hemolisis komplemen **`C5b-9`**, hemodinamika non-Newtonian (**`Cannon.js`**, **`Carreau-Yasuda`**, **`Casson`**), matriks transfusi `8×8`, uji silang ***Forward & Reverse Typing***, pewarisan genetika Mendel (**`HDN / RhoGAM`**), serta integrasi bioinformatika **UniProt / RCSB PDB / AlphaFold**.

Mulai **`v3.0.0`**, **Mode Lab** dilengkapi **Dual-Pipeline Render Bersih (`THREE.JS` vs `BLENDER HD · HDR`)**: aset **Blender `5.2.3 LTS`** (`9` `.glb` + `hemato_lab_studio.hdr` + `6` peta PBR *seamless* — hanya **`399.4 KB` gzip**, *lazy-load* khusus Mode Lab sehingga **Mode Belajar tetap `+0 KB`**).

Terintegrasi dua arah dengan portal **GEN-OS Laboratorium Genetika Virtual** (`Simulasi Penggolongan Darah` ↔ `HEMATO-LAB 3D`).

---

## Fitur Utama (`v3.0.0`)

### Dual-Pipeline Aset 3D (`THREE.JS` vs `BLENDER HD · HDR`)
- **`THREE.JS`** (*default* di Mode Belajar, tier `Ringan`, *software WebGL*, & *fallback* offline): **`+0 KB`** unduh aset eksternal.
- **`BLENDER HD · HDR`** (*opt-in* / otomatis di GPU *hardware* pada Mode Lab, *runtime cache* di `sw.js`, **total `818.2 KB` raw / `399.4 KB` gzip**):
  - **Paket A (`31.0 KB` gz):** `rbc_evans_fung_hd.glb` (Evans & Fung `1972`, `BVHTree` cavity AO), `antigen_a_galnac_hd.glb` (`▲` kristal GalNAc + fukosa), `antigen_b_dgal_hd.glb` (`⬡` cincin D-Galaktosa), `antigen_d_rhd_complex_hd.glb` (`●` 12-heliks transmembran RhD + kubah trimerik).
  - **Paket B (`54.2 KB` gz):** `antibody_igm_pentamer_hd.glb` (pentamer skematis valensi `10` + rantai-J), `antibody_igg_monomer_hd.glb` (`IgG` Y-monomer), `slide_well_dish_hd.glb` (collar sumur anodized ber-*bevel*), `mac_c5b9_pore_hd.glb` (pori cincin `16`-subunit *poly-C9* `C5b-9`, aktif saat lisis).
  - **Paket C (`278.5 KB` gz):** `hemato_lab_studio.hdr` (`HDRLoader`, darkfield *ruby–obsidian*) + 6 peta PBR *seamless* (`rbc_lipid`, `endothelium_hd`, `slide_glass`).
  - **Paket D (`37.6 KB` gz, *lazy on-demand*):** `abo_transferase_schematic.glb` (pratinjau *drag 360°* **`Iᴬ` ↔ `Iᴮ`** di `BioscienceModal` via `1` konteks WebGL + *2D blit*).
- **Toggle:** `Auto | Three.js | Blender HD` di Tab `2. Fisika & Shader` (tersimpan di `localStorage`).

### Mode Belajar (Ramah Siswa SMA)
- Tema **pearl–sky *iOS frosted glass*** 3 tingkat (**`Bening / Sedang / Jelas`**).
- **6 Misi Terpandu**, **Kartu Analogi Ketuk 3D**, **Lab Mini Mutasi Gen `ABO & RHD`** (`18` kombinasi), **Kuis Dinamis 18 Soal** (`localStorage`), dan **Kartu Bukti Belajar PNG (`1200×675`)**.

### Mode Lab (Analisis Mendalam)
- **3 Mode Tampilan 3D:** `Aliran Vaskular 3D`, `Slide Aglutinasi 3D` (3-sumur), dan `Epitop Sel 10.000x`.
- **Uji Silang *Forward* & *Reverse Typing*:** konfirmasi `Sel A₁`, `Sel B`, `Kontrol Sel O` + simulator diskrepansi ABO.
- **Kurva Reologi Non-Newtonian Interaktif (SVG):** **Carreau-Yasuda** ($\mu_0=56\text{ cP}$, $\mu_\infty=3.45\text{ cP}$, $\lambda=3.313\text{ s}$, $n=0.3568$, $a=2.0$) & **Casson** (`Hct 45%`, `37°C`).
- **Studio Ekspor (`5. Ekspor`):** **Snapshot `PNG 1× / 2×`** (kanvas 3D murni), **`.CSV`** hemodinamika, dan **`.JSON`** laporan *crossmatch*.
- **Kalibrasi Risiko `HDN / RhoGAM`:** jadwal profilaksis `Minggu 12–16`, `Minggu 28`, dan `≤72 Jam Pasca Lahir`.

### Aksesibilitas, Mobile, Mode Guru & PWA
- **Palet Ramah Buta Warna `Okabe-Ito`:** sinkron ke seluruh geometri `.glb` Blender, matriks `8×8`, dan HUD.
- **Dual Sample Split View (`1` `WebGLRenderer`):** `Aman vs Lisis` & `A+ vs B+` (horizontal di desktop/landscape, vertikal di HP portrait).
- **UI Mobile / Landscape Adaptif:** *quick-strip* 1-tap, *bottom sheet* 2-detent, **Mode Zen**, `setViewOffset`, serta **`Auto / Ultra / Sedang / Ringan`** + FPS ~1 Hz.
- **Mode Guru Tersembunyi:** `?guru=1`, `Shift + G`, atau tautan **`Akses Guru`** (`Salin Link Kelas` tanpa `guru=1` & `Mode Presentasi`).
- **PWA Offline:** `base: './'`, `public/icon.svg`, `public/manifest.webmanifest`, dan `public/sw.js` (`hemato-lab-v3.0.0`, aset `models/lab/` & `textures/lab/` murni *runtime cache*).

---

## Catatan Akurasi Ilmiah
- **`RHD` (`UniProt Q02161`):** templat homolog kanonik **`PDB:3HD6`** (*Human RhCG*, Gruswitz dkk. 2010 *PNAS*, `2,1 Å`) bersama prediksi **AlphaFold `Q02161`** (*belum ada kristal eksperimental langsung `RHD` manusia*).
- **Weak D tipe 1:** **`rs121912763`** (`NM_016124.6:c.809T>G`, `p.Val270Gly`).
- **`ABO` (`P16442`, `PDB:1LZ0`, Patenaude dkk. 2002):** motif `DVD` (`Asp211–Val212–Asp213`) mengikat `Mn²⁺`; substitusi **`Leu266Met / Gly268Ala`** menentukan spesifisitas `UDP-GalNAc` vs `UDP-D-Gal`. *(Pratinjau `abo_transferase_schematic.glb` berlabel jujur skematis — bukan peta atomik PDB.)*

---

## Perintah Pengembangan

```bash
npm install        # Pasang dependensi
npm run dev        # Jalankan server lokal (port 3000)
npm run lint       # Cek tipe TypeScript (tsc --noEmit)
npm test           # Jalankan seluruh unit & SSR test (34 test)
npm run build:blender  # Bangun ulang seluruh GLB Blender 5.2.3 LTS headless
npm run build      # Build produksi ke dist/ (relative base './')
npm run preview    # Pratinjau build produksi
```

*Riwayat rilis tersedia di [CHANGELOG.md](./CHANGELOG.md). Rencana teknis Blender ada di [BLENDER_UPGRADE_PLAN.md](./BLENDER_UPGRADE_PLAN.md).*
