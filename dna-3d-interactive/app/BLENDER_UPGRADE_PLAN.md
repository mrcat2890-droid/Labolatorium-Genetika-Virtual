# Rencana Upgrade Realisme 3D Blender — GEN-OS 3D Bio-Core (`DNA 3D`)

Dokumen ini merencanakan peningkatan kualitas visual **Mode Lab** pada **`GEN-OS 3D Bio-Core` (`dna-3d-interactive/app`, basis `v2.14.1`)** menggunakan **`Blender 5.2.3 LTS`** melalui *pipeline* **Hybrid GLB + Shader Dinamis Three.js**.

> **Prinsip utama:** Geometri organik berdetail tinggi, *smooth shading*, UV, dan *ambient occlusion* rongga (*cavity AO*) diproduksi secara **reproducible** oleh skrip Python Blender *headless* (`scripts/blender/`). Warna biologis, palet buta warna `Okabe-Ito`, efek `ESP`, filter atom/basa, *clipping plane*, serta animasi progresif sains tetap **100% dinamis di Three.js**.

---

## 1. Hasil Audit Lingkungan & Arsitektur Saat Ini

### A. Kemampuan Blender di Sistem (Terverifikasi)
- **Executable:** `/usr/bin/blender` — **`Blender 5.2.3 LTS`** (Python `3.14.10`).
- **Modul tersedia:** `bpy.ops.export_scene.gltf` (`glTF 2.0` + `export_tangents` + `vertex colors` + opsi Draco), **`numpy`**, **`PIL` (Pillow)**, dan **`mathutils.bvhtree.BVHTree`**.
- **Catatan build OS penting:** Paket Blender di OS ini hanya mengaktifkan engine **`BLENDER_EEVEE`** (tanpa *Cycles*). Karena itu, strategi *baking* **tidak bergantung pada Cycles/GPU** — kita memakai:
  1. **Pemodelan *headless* Blender** (`bmesh`, *Metaball*, *Bevel*, *Subdivision Surface*, *Curve sweep*, *Weighted/Smooth Normals*).
  2. ***Ambient Occlusion / Cavity Baking* via `BVHTree.ray_cast()`** ke *vertex color* (cepat, akurat, deterministik, `0` noise).
  3. **Generator tekstur PBR & *environment studio* equirectangular** (`numpy` + `PIL`) langsung di *pipeline* yang sama.

### B. Kondisi Kode `dna-3d-interactive/app` (`v2.14.1`)
- **Geometri ([dnaGeometries.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/dnaGeometries.ts)):** Nukleotida `A/T/G/C`, gula deoksiribosa, fosfat, interkalator, dimer timin, metil, `Mg²⁺`, dan air `H₂O` masih dirakit dari primitif `SphereGeometry`, `CylinderGeometry`, dan `ExtrudeGeometry` sederhana.
- **Tekstur ([pbrTextures.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/pbrTextures.ts)):** `DataTexture` `256×256` prosedural sederhana untuk *normal/roughness/metalness*.
- **Material ([materials.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/materials.ts)):** Sudah mendukung `MeshPhysicalMaterial` (tier `high`), `clearcoat`, `iridescence`, `setStudyThemeBlend`, `setColorblindPalette`, `setClipPlane`, dan `setGlobalFade` (dua `matBanks` untuk *crossfade*).
- **Pencahayaan ([DnaEngine.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/DnaEngine.ts)):** `RoomEnvironment` standar + `ACESFilmicToneMapping` + `EffectComposer` (`UnrealBloomPass`, `BokehPass`) + *Split View* (`setViewport`/`setScissor`).
- **Build & PWA ([vite.config.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/vite.config.ts), [clean-assets.mjs](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/scripts/clean-assets.mjs), [sw.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/public/sw.js)):** `base: './'`, `outDir: '..'`, `clean-assets.mjs` hanya membersihkan `../assets/`. Aset statis di `app/public/models/lab/` dan `app/public/textures/lab/` otomatis tersalin ke `dna-3d-interactive/models/lab/` dan `textures/lab/` tanpa mengubah alur *portal*.

---

## 2. Strategi Hybrid: Realistis di Mode Lab, Ringan di Mode Belajar

| Aspek | Mode Belajar (SMA) | Mode Lab — Standar | Mode Lab — **Blender HD** |
| :--- | :--- | :--- | :--- |
| **Sumber Geometri** | Prosedural (`dnaGeometries.ts`) | Prosedural (`dnaGeometries.ts`) | **`.glb` Blender (`public/models/lab/`)** |
| **Beban Unduh Awal** | `0 KB` tambahan | `0 KB` tambahan | ***Lazy-load* saat masuk Mode Lab** |
| **Pencahayaan Studio** | Studio cerah *sky-mint* | `RoomEnvironment` | **Studio darkfield equirectangular kustom** |
| **Cavity / Kedalaman** | Bersih & jelas | Standar PBR | ***Baked BVHTree AO* + *micro-normal* PBR** |
| **Fallback Otomatis** | Selalu aktif | Selalu aktif | Jatuh ke `dnaGeometries.ts` jika gagal/tier `low` |

> **Aturan emas warna & shader:** File `.glb` **tidak** mem-*bake* warna mati (`A/T/G/C/U`). Setiap `.glb` memisahkan sub-mesh sesuai *material slot* (`frame_C`, `atoms_N`, `atoms_O`, `atoms_H`, `ring_fill`, `badge_mount`) sehingga `materials.ts` tetap bisa mengganti warna (`Okabe-Ito`, `BIO`, `CPK`, `Ball & Stick`, `ESP`), memudarkan komponen (*filter*), memotong dengan `ClipPlane`, dan melakukan *crossfade* mulus.

---

## 3. Daftar Aset 3D Blender & Spesifikasi Ilmiah

Sebelum memodelkan setiap aset, parameter koordinat & ikatan tetap disinkronkan dengan `getLocalNucleotideAtoms` di [dnaGeometries.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/dnaGeometries.ts) dan literatur kristalografi (**B-DNA**: rise `3.4 Å`, twist `34.3°`, Ø `20 Å`, `C2'-endo`; **A-DNA**: rise `2.55 Å`, twist `32.7°`, Ø `23 Å`, `C3'-endo`; **Z-DNA**: rise `3.7 Å`, twist `-30°`, *left-handed*, zig-zag `syn/anti`).

### Paket A — Inti Nukleotida & Tulang Punggung (*Prioritas Tertinggi*)
1. **`nucleotide_A.glb`, `nucleotide_T.glb`, `nucleotide_G.glb`, `nucleotide_C.glb`, `nucleotide_U.glb`**
   - Cincin aromatik purin/pirimidin dengan *smooth filleted bond junctions* (ikatan kovalen meruncing halus di pertemuan atom, **bukan** silinder menusuk bola kasar!).
   - *Sub-mesh* terpisah: `frame_C`, `atoms_N`, `atoms_O`, `atoms_H`, `ring_fill` (pelat aromatik *beveled* melengkung tipis di sisi π-stacking), dan `badge_mount` (dudukan huruf mikro tanpa *z-fighting*).
   - Titik jangkar glikosidik (`C1' → N9/N1`) dan bidang ikatan Watson–Crick dipertahankan presisi agar `A=T` (2 ikatan H) & `G≡C` (3 ikatan H) serta `MeasurementTool` (`Å`/`nm`) tetap akurat.
2. **`sugar_deoxyribose_c2endo.glb` & `sugar_deoxyribose_c3endo.glb`**
   - Cincin furanosa 5-anggota dengan tekukan (*puckering*) **`C2'-endo`** (B-DNA/Z-DNA) dan **`C3'-endo`** (A-DNA) yang terlihat jelas saat transisi konformasi maupun *zoom* dekat!
3. **`sugar_ribose_rna.glb`**
   - Gula ribosa untuk untai **mRNA** pada mode Dogma Sentral / Transkripsi, lengkap dengan gugus **`2'-OH`** pembeda dari DNA.
4. **`phosphate_group.glb`**
   - Unit `PO₄⁻` tetrahedral halus dengan ikatan fosfodiester *filleted* dan *socket* menyatu rapi pada *ribbon* tulang punggung.

### Paket B — Kondisi Molekuler & Solvasi
5. **`intercalator_ligand.glb`**
   - Molekul interkalator aromatik trisiklik organik (profil menyerupai etidium/doksorubisin dengan cincin planar ter-*bevel* & rantai samping kationik) menggantikan `ExtrudeGeometry` polos.
6. **`thymine_dimer_cpd.glb`**
   - Jembatan **siklobutana `C5–C5 / C6–C6`** presisi yang terbentuk di antara dua residu timin saat `thymine_dimer` aktif (dan dilepas saat animasi perbaikan NER).
7. **`methyl_group_5mc.glb`**
   - Gugus metil `-CH₃` tetrahedral dengan lobus *van der Waals* halus di posisi `C5` sitosin (`CpG`).
8. **`hydration_water.glb`**
   - Molekul `H₂O` utuh dengan sudut **`104.5°`** berpermukaan *smooth metaball* (menggantikan 3 bola terpisah).

### Paket C — Kompleks Enzim Skematis *(Opsional — "Wow Factor" Replikasi & Transkripsi)*
> Wajib diberi label jujur di UI Mode Lab: *"Representasi skematis enzim — bukan peta kerapatan cryo-EM eksperimental."*
9. **`enzyme_helicase_ring.glb`** — Heksamer cincin 6-subunit **Helikase** yang bergerak membuka garpu replikasi (`unzipProgress` / `replicationProgress`).
10. **`enzyme_dnapol_clamp.glb`** — *Sliding clamp* toroidal (analog PCNA/β-clamp) + domain katalitik **DNA Polimerase** skematis.
11. **`enzyme_rnap_shell.glb`** — Cangkang translusen **RNA Polimerase** mengitari *transcription bubble* saat mode `transcription`.

### Paket D — Pencahayaan Studio PBR & Peta Permukaan (`public/textures/lab/`)
12. **`lab_studio_env.hdr`** (`512×256` equirectangular RGBE via `RGBELoader`) — 3 *softbox* studio ilmiah (key dingin-putih netral, fill biru tua redup, rim *cyan/indigo* tipis) agar kilau basah (*clearcoat*) fosfat & basa aromatik tampak realistis **tanpa** membuat mode `ESP` menyilaukan.
13. **Peta PBR seamless `512px` / `1024px`** (`normalMap`, `roughnessMap`, `metalnessMap`): guratan organik heliks halus pada tulang punggung fosfodiester dan mikro-permukaan satin pada cincin aromatik basa.

---

## 4. Tahapan Eksekusi (5 Fase Berurutan)

### Fase B1 — Fondasi Pipeline Blender & Aset Inti (`Paket A`) *(✅ Selesai)*
- [x] Buat `scripts/blender/common_bmesh.py`:
  - Utilitas pembuatan ikatan *filleted/tapered*, *subdivision*, *smooth normals*, UV silindris/planar bersih (`v = 0.5 + dz` selaras `CanvasTexture` `flipY = true`), dan ***BVHTree` hemisphere AO baker* ke *vertex color* `Col` → glTF `COLOR_0`.
  - Validasi anggaran segitiga dan ekspor `.glb` teroptimasi tanpa Draco (`export_tangents=False`, total `631.9 KB` raw / `242.5 KB` gzip!).
- [x] Buat `scripts/blender/build_dna_core_assets.py` → menghasilkan `public/models/lab/{nucleotide_*,sugar_*,phosphate_group}.glb` dan `public/models/lab/manifest.json` (versi, jumlah segitiga, *bounding box*, `aoRange`, SHA-256 singkat).
- [x] Tambahkan `"build:blender"` di `package.json` untuk regenerasi satu perintah.
- [x] Buat **`src/three/blenderAssetLoader.ts`**:
  - *Lazy-load* via `GLTFLoader` + *in-memory cache* + integrasi mulus di `DnaEngine.ts` (khusus `sceneTheme === 'lab'` & tier `high`/`medium`).
  - *Fallback* otomatis ke `dnaGeometries.ts` jika `.glb` gagal dimuat atau perangkat berada pada tier `low`; **`0` request GLB di Mode Belajar**.
- [x] **Verifikasi visual B1:** Audit Chrome DevTools `1440×900` (`9/9 GLB 200 OK`, orientasi `A/T/G/C` lurus atas & bawah, ikatan hidrogen `A=T`/`G≡C` pas, `A-DNA` stabil, `0 error / 0 warning / 0 DevTools issue`).

### Fase B2 — Tekstur Studio PBR, Integrasi Shader `cavity AO` & Kontrol Kualitas *(✅ Selesai)*
- [x] Buat `scripts/blender/generate_lab_textures.py` (`numpy` + `PIL`) → menghasilkan `public/textures/lab/lab_studio_env.hdr` (`512×256` darkfield studio RGBE, `129.1 KB` gz) dan 4 peta PBR seamless `512px` (`dna_atom_normal`, `dna_atom_roughness`, `dna_backbone_normal`, `dna_backbone_roughness`; total `375.4 KB` gz).
- [x] Perbarui **`src/three/materials.ts`** dan **`src/three/DnaEngine.ts`**:
  - Aktifkan **`vertexColors: true` (`cavity AO` dari `COLOR_0` Blender)** khusus sub-mesh `bio` Blender (`sugarNode`, `sugarFill`, `phosphateNode`, `base.*`, `ringFill.*`, `baseElement.*`) + redam glare spekular `ring_fill` (`roughness: 0.38`, `clearcoat: 0.30`, `opacity: 0.46`, `emissiveIntensity: 0.14`) — menjaga `badge_mount` tetap tajam serta warna `Okabe-Ito` & filter tetap utuh.
  - Integrasikan `lab_studio_env.hdr` melalui `RGBELoader` + `PMREMGenerator` khusus saat Mode Lab `Blender HD` aktif (transisi mulus tanpa *flicker* atau request ulang).
- [x] Tambahkan pemilih **`Detail Geometri Mode Lab: Auto / Standar / Blender HD`** di [OpticsTab.tsx](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/components/controls/OpticsTab.tsx) (desktop & HP via `localStorage` `'genos_lab_detail_mode'`).
- [x] **Verifikasi visual B2:** Audit Chrome DevTools `1440×900` — **4/4 PASS** (`9/9 GLB` + `5/5 tekstur 200 OK`, glare `ring_fill` tenang & `cavity AO` bervolume, toggle `Standar ↔ Blender HD` `0` request ulang, `Okabe-Ito` bersih, Mode Belajar `0` request aset lab, `0 error / 0 warning / 0 DevTools issue`).

### Fase B3 — Aset Kondisi Molekuler (`Paket B`) & Transisi *Puckering* Gula *(✅ Selesai)*
- [x] Buat `scripts/blender/build_condition_assets.py` untuk `intercalator_ligand.glb` (trisiklik aromatik planar, `29.8 KB` gz), `thymine_dimer_cpd.glb` (sangkar siklobutana `C5–C5 / C6–C6`, `13.1 KB` gz), `methyl_group_5mc.glb` (`-CH₃` tetrahedral `109.5°`, `8.9 KB` gz), dan `hydration_water.glb` (leher `O–H` **`104.5°`**, `5.0 KB` gz).
- [x] Hubungkan di [dnaBuilder.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/three/dnaBuilder.ts) termasuk peralihan visual *live* **`C2'-endo` ↔ `C3'-endo`** saat gelombang transisi **`B-DNA ↔ A-DNA`** menyapu pasangan basa, *ribose `2'-OH`* pada node mRNA, serta kalibrasi sudut `H–O–H` `104.5°`!

### Fase B4 — Kompleks Enzim Skematis (`Paket C`, *Opsional*) *(✅ Selesai)*
- [x] Buat `scripts/blender/build_enzyme_assets.py` untuk **Helikase heksamerik** (`10.0 KB` gz), **Sliding Clamp DNA Polimerase** (`9.8 KB` gz), dan **RNA Polimerase** translusen (`8.6 KB` gz).
- [x] Sinkronkan posisi & rotasi enzim di `dnaBuilder.ts` terhadap `replicationProgress`, `unzipSweep`, dan `transcriptionProgress` (non-blocking raycast agar pengguna tetap bisa mengklik basa DNA di dalamnya).
- [x] Tambahkan toggle **`Enzim Skematis (Helikase / Polimerase)`** di [OpticsTab.tsx](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/src/components/controls/OpticsTab.tsx) + catatan jujur *"Representasi skematis enzim — bukan peta kerapatan cryo-EM eksperimental."*

### Fase B5 — Optimasi, Uji Ekspor `.GLB/.STL`, PWA & Audit 6 Viewport *(✅ Selesai)*
- [x] Optimasi ukuran total `models/lab/` + `textures/lab/`: **`16 GLB` (`327.7 KB` gz) + `HDR 384×192 & 4 PBR` (`241.0 KB` gz) = `568.6 KB` gz total** (**di bawah target `600 KB` gz** tanpa Draco!).
- [x] Perbarui [sw.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/dna-3d-interactive/app/public/sw.js) ke `genos-dna3d-v3.0.0` (*lazy runtime cache*; `models/lab/` & `textures/lab/` tidak dimasukkan ke `SHELL_URLS` agar Mode Belajar tetap instan).
- [x] Perbarui `package.json` ke **`v3.0.0`** (`build:blender` menjalankan seluruh 4 skrip Pipeline), `README.md`, dan `CHANGELOG.md`.
- [x] Audit Chrome DevTools 6 viewport (`1440×900`, `1280×720`, `820×1180`, `390×844` `60 FPS`, `360×640` `60 FPS`, `844×390`) + uji `Paket B`, `Paket C`, `Split View` (`B vs Z`), ekspor `.GLB` (berjalan normal; 1 *warning* internal benign `THREE.GLTFExporter: Merged metalnessMap and roughnessMap textures.`), `sw.js` `activated`, Mode Belajar **`0` request aset lab**, **`0` console error / `0` DevTools issue**.

---

## 5. Anggaran Teknis & Target Performa

| Parameter | Target Maksimal | Catatan |
| :--- | :--- | :--- |
| Segitiga per template nukleotida | `1.200 – 2.200 tris` | Di-*share* sebagai template/instanced |
| Total `public/models/lab/*.glb` (A+B) | `≤ 900 KB` mentah (`≤ 350 KB` gzip) | Tanpa WASM decoder Draco |
| Total `public/models/lab/*.glb` (+C Enzim) | `≤ 1.3 MB` mentah (`≤ 500 KB` gzip) | Diunduh hanya saat dibutuhkan |
| `lab_studio_env.hdr` + PBR maps | `≤ 550 KB` | Resolusi `512×256` HDR + `512px` PBR |
| Beban unduh awal **Mode Belajar** | **`+0 KB`** | Sepenuhnya *lazy-load* |
| FPS Desktop (`1440×900`, tier `high`) | `≥ 55–60 FPS` | Tetap memakai *instancing* & shader hemat |
| FPS Mobile / Tablet (`medium`) | `≥ 30–60 FPS` | Otomatis pakai `Standar` di tier `low` |

---

## 6. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Build Blender OS tidak punya Cycles | `bpy.ops.object.bake` Cycles gagal | Gunakan `mathutils.bvhtree.BVHTree` AO ray-cast ke *vertex color* + peta PBR `numpy/PIL` |
| Mesh `.glb` bergeser dari koordinat ikatan H / `MeasureTool` | Ikatan hidrogen melayang atau salah ukur `Å` | Validasi otomatis di skrip Blender agar titik jangkar `C1'`, `N9/N1`, dan `P` identik dengan `getLocalNucleotideAtoms` |
| *Vertex color* AO menimpa `instanceColor` / tint `Okabe-Ito` | Warna basa kusam atau berubah aneh | Kalibrasi `COLOR_0` pada rentang abu-terang `0.45 – 1.0` (murni *multiply* AO, tanpa hue!) dan uji di `BIO/CPK/ESP/Okabe-Ito` |
| Draco meningkatkan kompleksitas offline PWA | Gagal memuat di jaringan tertutup | Mulai tanpa Draco; optimalkan topologi bersih + `gzip` terlebih dahulu |
| `sw.js` menyimpan cache lama atau membengkakkan *precache* | Mode Belajar lambat terpasang | Jangan masukkan `models/lab/` ke `SHELL_URLS`; biarkan *runtime cache* bekerja saat Mode Lab dibuka |

---

## 7. Keputusan yang Perlu Dikonfirmasi Sebelum Mulai Fase B1

1. **Cakupan aset:** Jalankan **Paket A + B saja** dulu (nukleotida, gula `C2'/C3'-endo`, fosfat, interkalator, `CPD`, metil, `H₂O`), atau sekaligus sertakan **Paket C (Enzim Helikase, Polimerase & RNA Polimerase skematis)**?
2. **Di mana `Blender HD` aktif:** **Khusus Mode Lab** *(direkomendasikan agar Mode Belajar tetap super ringan & ikonik)*, atau sediakan juga tombol opsional di Mode Belajar desktop?
3. **Target ukuran aset:** Ketat **`< 600 KB` gzip** *(ramah HP & PWA)* atau **Ultra `< 1.5 MB` gzip** *(prioritas detail maksimal untuk desktop)*?
4. **Target rilis versi:** **`v2.15.0`** (minor upgrade aset) atau **`v3.0.0`** (tonggak visual Blender)?
