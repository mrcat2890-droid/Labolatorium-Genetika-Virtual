# Rencana Upgrade Realisme 3D Blender — `Sickle-Mut 3D` (`v2.0.0 → v3.0.0`)

Dokumen ini merencanakan peningkatan kualitas visual **Mode Lab** pada **`Sickle-Mut 3D`** ([simulasi-hemodinamika-anemia-sel-sabit](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit), basis `v2.0.0`) menggunakan **`Blender 5.2.3 LTS`** melalui arsitektur **Dual-Pipeline Bersih (`THREE.JS` vs `BLENDER HD · HDR`)** — mengikuti standar keberhasilan **`GEN-OS 3D Bio-Core v3.1.0`** (`dna-3d`).

> **Prinsip utama:** Geometri organik berdetail tinggi, *smooth shading*, UV, dan *cavity ambient occlusion* (`BVHTree`) diproduksi secara **reproducible** oleh skrip Python Blender *headless* (`scripts/blender/`). Seluruh fisika hemodinamika (`Quemada`, `Fåhræus–Lindqvist`, `Poiseuille`), morphing GPU **`deformRBC` (`aDeform`, `aOxygen`, `aStuck`, `aPhase`)**, palet buta warna **`uOkabeIto`**, denyut sistolik `applyVesselPulseToMaterial`, dan **Dual Vessel Split View (`1` `WebGLRenderer`)** tetap **100% dinamis di Three.js**.

---

## 1. Hasil Audit Lingkungan & Arsitektur `Sickle-Mut 3D`

### A. Kemampuan Blender di Sistem (Terverifikasi)
- **Executable:** `/usr/bin/blender` — **`Blender 5.2.3 LTS`** (Python `3.14.10`).
- **Modul tersedia:** `bpy.ops.export_scene.gltf`, **`numpy`**, **`PIL` (Pillow)**, dan **`mathutils.bvhtree.BVHTree`**.
- **Catatan OS penting:** Paket Blender di OS ini hanya mengaktifkan **`BLENDER_EEVEE`** (tanpa *Cycles*). Karena itu, strategi *baking* tidak bergantung pada Cycles/GPU — kita menggunakan:
  1. **Pemodelan *headless* Blender** (`bmesh`, *sculpted ridges*, *bevel*, *curve/helical sweep*, *smooth normals*).
  2. ***Hemisphere Cavity AO* deterministik via `BVHTree.ray_cast()`** ke atribut *vertex color* `Col` (glTF `COLOR_0`).
  3. **Generator tekstur HDR studio & peta PBR seamless** (`numpy` + `PIL`) langsung di *pipeline* yang sama.

### B. Kondisi Kode `Sickle-Mut 3D v2.0.0`
- **Stack:** React `19.0.1`, TypeScript `7.0.2`, Vite `8.4.4`, Three.js **`0.187.0`**, Tailwind CSS v4, `71/71` unit test hijau (`tsx --test 'src/**/*.test.ts'`).
- **Addons tersedia (terverifikasi):** `three/addons/loaders/GLTFLoader.js`, `three/addons/loaders/RGBELoader.js`, `three/addons/environments/RoomEnvironment.js`.
- **Aset 3D saat ini ([BloodVesselScene.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/scene/BloodVesselScene.ts)):**
  - **Eritrosit (`rbcMesh`):** `InstancedMesh` prosedural *Evans & Fung* (`createBiconcaveRBCGeometry`, radius **`0.56`**, `18×8` / `22×9` segmen) dengan morphing GPU **`deformRBC`** ([shaders.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/scene/shaders.ts)) + `uOkabeIto`.
  - **Leukosit (`leukocyteMesh`, `7` sel):** `SphereGeometry(0.36, 22, 16)` dengan gelombang sinus sederhana (`createLeukocyteGeometry`).
  - **Trombosit / Vesikel plasma (`plasmaMesh`, `96–120` partikel):** `IcosahedronGeometry(0.062, 1)` yang digepengkan.
  - **Kompleks adhesi endotel `VCAM-1` (`receptorInst`, `44` unit di zona stenosis):** masih berupa **`ConeGeometry(0.042, 0.17, 6)`**!
  - **Cincin seleksi sel (`selectionReticle`):** `RingGeometry(0.76, 0.84, 32)` datar.
  - **Dinding pembuluh (`vesselGroup`):** `vesselRadiusAt(x)` (`VESSEL_LENGTH = 26`, `VESSEL_BASE_RADIUS = 3.15`, `STENOSIS_CENTER_X = 1.6`, `STENOSIS_WIDTH = 3.6`, `STENOSIS_DEPTH = 0.34`) dengan shader denyut sistolik `applyVesselPulseToMaterial`.
  - **Lingkungan & Cahaya:** `RoomEnvironment` standar, tekstur kanvas prosedural `256/512px` ([textures.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/scene/textures.ts)), `ACESFilmicToneMapping` (`0.96 ↔ 1.03`), serta catatan minor **`THREE.PCFSoftShadowMap`** di baris `649` (usang di Three.js `0.187` → dirapikan ke **`THREE.PCFShadowMap`**).
- **Build & GitHub Pages ([vite.config.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/vite.config.ts), [sw.js](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/public/sw.js)):** `base: './'`, `dist/` ikut ter-track di repo portal agar GitHub Pages langsung memuat modul. Aset di `public/models/lab/` dan `public/textures/lab/` otomatis tersalin ke `dist/` saat `npm run build`.

---

## 2. Pemisahan Tegas Dua Jalur Render (`src/scene/renderTierConfig.ts`)

| Aspek | Jalur **`THREE.JS`** (`three_procedural`) | Jalur **`BLENDER HD · HDR`** (`blender_hd`) |
| :--- | :--- | :--- |
| **Kapan Aktif Otomatis** | **Mode Belajar**, perangkat **`low` / hemat daya**, *software WebGL* (`SwiftShader`), & *fallback* offline | **Mode Lab** pada perangkat **`medium` / `ultra`** (dan `auto` saat GPU memadai) |
| **Beban Unduh Awal** | **`+0 KB`** (100% prosedural) | ***Lazy-load* saat masuk Mode Lab** (`sw.js` *runtime cache*) |
| **Geometri Sel & Molekul** | Prosedural `BloodVesselScene.ts` | **`.glb` Blender `5.2.3 LTS` (`public/models/lab/`)** |
| **Pencahayaan & Permukaan** | `RoomEnvironment` + tekstur kanvas `textures.ts` | **`blood_lab_studio.hdr` (`PMREM`) + peta PBR seamless** |
| **Kedalaman Lekukan** | Standar PBR | ***Baked BVHTree Cavity AO* (`COLOR_0`)** |
| **Kontrol & Indikator UI** | Lencana **`THREE.JS`** + pesan ramah di tier `low` | Lencana **`BLENDER HD`** + toggle `Auto / Three.js / Blender HD` |

> **Aturan emas shader & kompatibilitas:** File `.glb` **tidak** mem-*bake* warna mati (`HbAA` vs `HbSS` vs `Okabe-Ito`). Atribut **`aDeform`, `aOxygen`, `aStuck`, `aPhase`** tetap diikat dinamis pada `rbcGeo` hasil `.glb` agar morphing sel sabit, penyerapan optik Beer–Lambert, serta palet `uOkabeIto` bekerja 100% identik tanpa duplikasi fisika.

> **Kenapa dinding pembuluh tetap parametrik Three.js?** Dinding arteri `vesselGroup` harus melentur tepat mengikuti `vesselRadiusAt(x)` dan denyut sistolik `applyVesselPulseToMaterial` tanpa celah antara *intima*, *cutaway rim*, *end-cap*, dan reseptor `VCAM-1`. Oleh sebab itu, bentuk makro dinding tetap parametrik Three.js, sedangkan **detail permukaannya** ditingkatkan melalui peta PBR *endothelium* & *tunica media* serta **`blood_lab_studio.hdr`**, dan **seluruh agen biologis** di dalam lumen menggunakan `.glb` Blender!

---

## 3. Daftar Aset 3D Blender & Landasan Ilmiah

Sebelum memodelkan, seluruh dimensi & anatomi diselaraskan dengan [hemodynamics.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/simulation/hemodynamics.ts) dan literatur hematologi/biologi molekuler (*Evans & Fung 1972*, *Wishner et al. 1975 / Eaton & Hofrichter*, serta kompleks adhesi *VCAM-1 / α4β1 integrin*).

### Paket A — Agen Seluler & Adhesi Lumen (*Prioritas Utama*)
1. **`rbc_evans_fung_hd.glb`**
   - Diskus bikonkaf **Evans & Fung (1972)** presisi (radius **`0.56`**, koefisien `0.207, 2.003, -1.123`) dengan topologi *radial ring* halus agar **`deformRBC` (morph sabit)** menekuk mulus tanpa *pinching* di kutub tengah maupun ujung sabit.
   - *Baked* `BVHTree` cavity AO pada cekungan bikonkaf tengah + UV polar bersih untuk `rbc_lipid_normal/roughness`.
2. **`leukocyte_neutrophil_hd.glb`**
   - **Neutrofil / monosit** organik berpermukaan lipatan **mikrovili & pseudopodia** alami (menggantikan `SphereGeometry` sinus polos), *baked* cavity AO di sela lipatan membran agar tampak hidup saat bergulir (*margination*) di dinding endotel.
3. **`platelet_discoid_hd.glb`**
   - **Trombosit (platelet)** cakram bikonveks-pipih realistis dengan benjolan mikro α-granul halus dan tepi membulat (menggantikan `IcosahedronGeometry` polos).
4. **`adhesion_vcam1_tuft.glb`**
   - Kompleks **glikokaliks / reseptor adhesi `VCAM-1`** ber-domain *immunoglobulin-like* bercabang (menggantikan `ConeGeometry(0.042, 0.17, 6)`!) yang terpasang tepat di zona stenosis (`STENOSIS_CENTER_X = 1.6`, `STENOSIS_WIDTH = 3.6`) dan ikut berdenyut via `applyVesselPulseToMaterial`.

### Paket B — Aset Patofisiologi & Instrumen Optik
5. **`fibrin_clot_web.glb`**
   - Anyaman benang **fibrin** halus organik (*curved bmesh strands* + titik simpul) yang tumbuh bertahap di zona stenosis hanya ketika **`occlusionPercent > 30%`**, memperkuat visualisasi **krisis vaso-oklusi** tanpa menutup pandangan sel sabit.
6. **`reticle_ring_hd.glb`**
   - Cincin **reticle inspeksi mikroskop** ber-*bevel* presisi dengan 4 *tick-mark* kalibrasi (menggantikan `RingGeometry` datar saat pengguna mengetuk eritrosit).
7. **`hbs_polymer_bundle.glb`** *(Opsional — visual inspeksi sel/teori skematis)*
   - Bundel **serat heliks deoxy-HbS 14-untai** terpilin (*Wishner et al. / Dykes et al.*) yang menggambarkan nukleasi polimerisasi saat hipoksia. **Wajib berlabel jujur:** *"Representasi skematis serat deoxy-HbS 14-untai — bukan peta kerapatan cryo-EM."*

### Paket C — Studio HDR & Peta PBR Seamless (`public/textures/lab/`)
8. **`blood_lab_studio.hdr`** (`384×192` Radiance RGBE via `numpy` + `PIL`) — studio *endoscopic darkfield* berdasar *ruby–obsidian* gelap dengan:
   - *Key softbox* hangat-netral (sorotan basah membran lipid tanpa *plastic blowout*).
   - *Backlight rim strip* merah-rubi (menegaskan efek tembus cahaya Beer–Lambert di cekungan tengah eritrosit).
   - *Fill* lembut biru-abu dingin & aksen *amber* halus pada area stenosis.
9. **Peta PBR seamless (`384px` normal / `256px` roughness)** — `rbc_lipid_normal.png`, `rbc_lipid_roughness.png`, `endothelium_hd_normal.png`, `endothelium_hd_roughness.png`, `media_hd_normal.png`, `media_hd_roughness.png` (menambah ketajaman mikro di atas warna kanvas [textures.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/scene/textures.ts) tanpa membengkakkan ukuran).

### Paket D — Referensi Molekuler *Hero* (`HBB` Tetramer Skematis, *Opsional*)
10. **`hbb_tetramer_schematic.glb`** — Model kuaterner **`α₂β₂` hemoglobin** (4 subunit globular organik dengan lekukan kantong *heme* + tonjolan **Val-6 *hydrophobic patch*** pada rantai β) untuk memperkaya tampilan inspektor / **`GeneticsReferenceView`** saat membandingkan **`HbAA` vs `HbSS`**.

---

## 4. Tahapan Eksekusi (5 Fase Berurutan)

### Fase B1 — Fondasi Pipeline Blender, `renderTierConfig.ts` & Aset Inti (`Paket A`) *(✅ Selesai)*
- [x] Buat `scripts/blender/common_bmesh.py` (utilitas koordinat Three.js Y-up ↔ Blender Z-up, *filleted curves*, UV bersih, **`BVHTree` cavity AO → `COLOR_0`**, validasi bbox, dan ekspor `.glb` tanpa Draco agar 100% ramah offline PWA).
- [x] Buat `scripts/blender/build_blood_core_assets.py` → menghasilkan `public/models/lab/{rbc_evans_fung_hd,leukocyte_neutrophil_hd,platelet_discoid_hd,adhesion_vcam1_tuft}.glb` + `manifest.json` (**`104.1 KB` raw / `47.9 KB` gzip**).
- [x] Tambahkan `"build:blender"` di [package.json](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/package.json).
- [x] Buat **`src/scene/renderTierConfig.ts`** (`resolveBloodRenderPipeline`) + unit test `src/scene/renderTierConfig.test.ts` (`74/74 PASS`; memisahkan `three_procedural` vs `blender_hd`, aktif otomatis di GPU *hardware* termasuk *integrated* `Intel UHD 620`).
- [x] Buat **`src/scene/blenderAssetLoader.ts`** (*lazy-load* `GLTFLoader` + *in-memory cache* + *fallback* mulus ke geometri prosedural + migrasi `PCFSoftShadowMap` → `PCFShadowMap` + guard `setThemeMode`/`applyThemeBlend` saat WebGL mati).
- [x] Verifikasi visual B1: Chrome DevTools `1440×900` — **SEMUA PASS** (`Auto` default `BLENDER HD`, `4/4 GLB 200 OK`, morph sabit `HbAA/HbAS/HbSS`, neutrofil, trombosit, `VCAM-1` 7-domain, `0` overlap baris `Jalur Aset 3D`, klik mouse asli `Three.js ↔ Blender HD` `0` request ulang, Mode Belajar `0` GLB, **`0` error / `0` warning / `0` issue**).

### Fase B2 — Studio HDR, Peta PBR Seamless, `cavity AO` & Toggle UI *(✅ Selesai)*
- [x] Buat `scripts/blender/generate_blood_textures.py` (`numpy` + `PIL`) → menghasilkan `public/textures/lab/blood_lab_studio.hdr` & 6 peta PBR seamless (`480.7 KB` raw / **`288.7 KB` gzip**; gabungan A + B2 = **`336.6 KB` gzip ≤ `600 KB`**).
- [x] Integrasikan **`HDRLoader`** (`three/addons/loaders/HDRLoader.js`, bebas warning deprecated `RGBELoader`) + `PMREMGenerator` dan saklar *swap* `RoomEnvironment ↔ blood_lab_studio.hdr` di [BloodVesselScene.ts](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/scene/BloodVesselScene.ts) *(dengan `PCFShadowMap` Three `0.187` dan urutan `setThemeMode` sebelum `setLabDetailMode` agar Mode Belajar tetap `0` request)*.
- [x] Aktifkan *multiplier* `cavity AO` (`vertexColors`) secara terkalibrasi (tanpa merusak warna *oxblood* Beer–Lambert maupun **`uOkabeIto`**) + penghalusan `endothelium_hd_normal.png` (`periodic_smooth` `passes=2`, `strength=2.3`, `normalScale: 0.28`).
- [x] Verifikasi Chrome DevTools `1440×900` (`ignoreCache: true`, `isolatedContext` terpisah): Mode Belajar **`0` GLB / `0` tekstur**, Mode Lab **`4/4` GLB + `7/7` tekstur `200 OK`**, `Three.js ↔ Blender HD` **`0` request ulang**, endotel halus organik, **`45 FPS`**, dan **`0` error / `0` warning / `0` issue**. *(Lencana `BLENDER HD` / `THREE.JS` dan pemilih `Jalur Aset 3D Mode Lab` sudah terpasang sejak B1).*

### Fase B3 — Aset Patofisiologi & Instrumen (`Paket B`) *(✅ Selesai)*
- [x] Buat `scripts/blender/build_pathology_assets.py` untuk `fibrin_clot_web.glb` (`2.220 tris`, `34.2 KB` gz, *organic S-curved*), `reticle_ring_hd.glb` (`960 tris`, `9.5 KB` gz, ber-*bevel* 4 tick-mark), dan `hbs_polymer_bundle.glb` (`5.404 tris`, `57.3 KB` gz, `2` submesh `4 inti + 10 luar`). Total A + B + tekstur = **`437.6 KB` gzip / `600 KB`** (sisa `162.4 KB` gz).
- [x] Hubungkan anyaman **fibrin** di zona stenosis (`BloodVesselScene.ts`, *single-view* & `Split View` per sisi) agar muncul halus saat **`occlusionPercent > 30%`** dan menghilang saat `Normal (HbAA)` / oklusi turun.
- [x] Pasang `reticle_ring_hd.glb` saat sel dipilih (swap otomatis ke `RingGeometry` di jalur `THREE.JS`) dan pratinjau 3D **serat deoxy-HbS 14-untai** horizontal `1:1` (`360×104`, `1` `WebGLRenderer` via `setScissor`) di [LabInspectorTab.tsx](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/components/dock/LabInspectorTab.tsx) dengan label jujur *"Skema Dykes 1978 / Wishner 1975 — bukan peta kerapatan cryo-EM."*
- [x] Verifikasi Chrome DevTools `1440×900`: **`7/7` GLB + `7/7` tekstur `200 OK`** di Mode Lab (`39–44 FPS`), **`0` GLB / `0` tekstur** di Mode Belajar, `0` request ulang saat toggle `Three.js ↔ Blender HD`, `Split View` `HbAA` bersih vs `HbSS` berfibrin, dan **`0` error / `0` warning / `0` issue**.

### Fase B4 — Referensi Kuaterner `HbA` vs `HbS` *(Paket D — ✅ Selesai)*
- [x] Buat `scripts/blender/build_hbb_tetramer.py` → `hbb_tetramer_schematic.glb` (`3.424 tris`, `153.9 KB` raw / **`59.0 KB` gz**, `AO=[0.58, 1.0]`, `5` submesh: `hb_alpha_subunits`, `hb_beta_subunits`, `hb_heme_groups`, `hb_beta6_patch`, `hb_acceptor_pocket` **Phe85/Leu88/Ala70**). Total seluruh aset A+B+D+tekstur = **`496.7 KB` gzip / `600 KB`** (sisa `103.3 KB` gz).
- [x] Integrasikan pratinjau 3D interaktif *drag 360°* (`HbAA Glu6−` ↔ `HbSS Val6`, `1` `WebGLRenderer` via `setScissor`, *lazy on-demand* saat membuka **`Analisis Genetik HBB`** di jalur `BLENDER HD`) pada [GeneticsReferenceView.tsx](file:///home/th3cat/Labolatorium-Genetika-Virtual/simulasi-hemodinamika-anemia-sel-sabit/src/components/GeneticsReferenceView.tsx) dengan *fallback* bersih tanpa `<canvas>` di jalur `THREE.JS` / Mode Belajar dan label jujur *"bukan model atomik PDB"*.
- [x] Verifikasi Chrome DevTools `1440×900`: Mode Belajar **`0` GLB / `0` tekstur**, Mode Lab `7/7` di Simulasi 3D → **`8/8` GLB `200 OK`** setelah buka `Analisis Genetik HBB`, drag rotasi aktif, `HbSS ↔ HbAA` bersih, kembali ke Simulasi 3D **`51 FPS`**, dan **`0` error / `0` warning / `0` issue**.

### Fase B5 — Optimasi Budget, PWA `sw.js`, Audit 6 Viewport & Rilis `v3.0.0` *(✅ Selesai)*
- [x] Audit ukuran total di disk `public/models/lab/` (`8` GLB: `529.4 KB` raw / **`208.0 KB` gz**) + `public/textures/lab/` (`7` file: `480.7 KB` raw / **`288.7 KB` gz**) = **`1.010,1 KB` raw / `496.7 KB` gzip** (**≤ `600 KB` gzip**, sisa ruang `103.3 KB` gz, tanpa Draco WASM).
- [x] Naikkan versi cache **`public/sw.js`** ke **`sickle-mut-3d-v3.0.0`** (terverifikasi aktif & `models/lab/` + `textures/lab/` di luar `CORE_ASSETS`).
- [x] Uji menyeluruh: `npm run lint` (`0` error), `npm test` (**`76/76` PASS**), `npm run build` (`823ms`, `dist/assets/index-qZT-VqI2.js`), **`Okabe-Ito`**, **`Split View` (`HbAA vs HbSS` & `O₂ 98% vs 68%`)**, **`Mikroskop 2×–5×`**, **Ekspor `PNG 1×/2×`**, dan **`Analisis Genetik HBB` (`8/8` GLB + jarak label SVG kartu 03 bersih)**.
- [x] Audit Chrome DevTools **`0 error / 0 warning / 0 DevTools issue`** di seluruh **6 rasio layar** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`) — termasuk perbaikan breakpoint label penuh `<header>` ke `lg:` (`1024px`) dan `md:max-h-[440px]` dock tablet.
- [x] Perbarui `package.json`, `README.md`, & `CHANGELOG.md` ke **`v3.0.0`**. Siap di-*commit lokal* di repo portal.

---

## 5. Anggaran Teknis & Target Performa

| Parameter | Target Maksimal | Catatan |
| :--- | :--- | :--- |
| `rbc_evans_fung_hd.glb` | `800 – 1.400 tris` | Di-*instance* `~104` sel; harus aman untuk morphing `deformRBC` |
| `leukocyte_neutrophil_hd.glb` | `1.200 – 2.000 tris` | Di-*instance* hanya `7` sel |
| `platelet_discoid_hd.glb` | `200 – 450 tris` | Di-*instance* `96–120` partikel |
| `adhesion_vcam1_tuft.glb` | `400 – 750 tris` | Di-*instance* `44` unit di stenosis |
| Total `models/lab/*.glb` (A+B+D) | `≤ 850 KB` raw (`≤ 310 KB` gz) | Tanpa WASM Draco decoder |
| Total `textures/lab/*` (HDR + 6 PBR) | `≤ 550 KB` raw (`≤ 290 KB` gz) | `384×192` HDR + `384px/256px` PBR |
| **Grand Total Lazy-Load Mode Lab** | **`≤ 600 KB` gzip** | **`+0 KB` di Mode Belajar & device `low`** |
| FPS Desktop (`1440×900`, `BLENDER HD`) | `≥ 50–60 FPS` | Morphing tetap di GPU vertex shader |
| FPS HP / `Ringan` (`THREE.JS`) | `≥ 45–60 FPS` | Tidak memuat GLB/HDR sama sekali |

---

## 6. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Blender OS tidak memiliki Cycles | `bake` Cycles gagal | Gunakan `BVHTree.ray_cast()` hemisphere AO → `COLOR_0` + peta PBR `numpy`/`PIL` |
| Topologi `rbc_evans_fung_hd.glb` menimbulkan lipatan saat `deformRBC` | Ujung sel sabit bergerigi / normal pecah | Uji otomatis morph `aDeform = 0.0, 0.35, 0.75, 1.0` & pertahankan radius `0.56` + distribusi *ring* merata |
| `vertexColors` AO menimpa warna `uOkabeIto` atau Beer–Lambert | Sel tampak terlalu gelap/kusam | Kalibrasi `COLOR_0` pada abu-terang **`0.62 – 1.0`** (murni pengali AO tanpa *hue*) |
| `Three.js 0.187` *warning* bayangan lama | `console warning` > 0 | Ganti `PCFSoftShadowMap` → `PCFShadowMap` di `BloodVesselScene.ts` |
| `dist/` membengkak di repo portal | Git clone lambat | Batasi total aset `≤ 600 KB` gzip + *lazy-load* tanpa duplikasi resolusi berlebih |
| `sw.js` menyimpan aset lama atau *precache* berlebih | Mode Belajar lambat terpasang | Jangan masukkan `models/lab/` & `textures/lab/` ke `CORE_ASSETS`; gunakan *runtime cache* |

---

## 7. Keputusan Singkat Sebelum Mulai Fase B1

1. **Cakupan aset:** Mulai lengkap **Paket A + B + C** (*+ opsional Paket D tetramer `HbA/HbS`*), atau fokus **Paket A + B + C** dulu tanpa tetramer?
2. **Penempatan `BLENDER HD`:** **Khusus Mode Lab** *(direkomendasikan agar Mode Belajar tetap super ringan & ramah HP siswa)*?
3. **Target ukuran aset:** Ketat **`≤ 600 KB` gzip** *(ramah GitHub Pages & HP)* atau **`≤ 1.2 MB` gzip** (*ultra-detail desktop*)?
4. **Target rilis versi:** **`v3.0.0`** (konsisten dengan `GEN-OS 3D Bio-Core v3.0/v3.1`)?
