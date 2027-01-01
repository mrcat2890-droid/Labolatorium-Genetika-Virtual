# Rencana Upgrade Realisme 3D Blender — `chromosome-3d-interactive` (`v2.0.0 → v3.0.0`)

Dokumen ini merencanakan peningkatan realisme visual **Mode Lab** pada **`chromosome-3d-interactive`** menggunakan **`Blender 5.2.3 LTS`** melalui arsitektur **Dual-Pipeline Bersih (`THREE.JS` vs `BLENDER HD · HDR`)** — menyelaraskan kualitas visual kromosom metafase dengan **`GEN-OS 3D Bio-Core` (DNA 3D `v3.1.0`)**, **`Sickle-Mut 3D v3.0.0`**, dan **`HEMATO-LAB 3D v3.0.0`**.

> **Prinsip utama:** Geometri organik kromatin berlapis lup, cekungan konstriksi primer/sekunder, UV rapi, dan *cavity ambient occlusion* (`BVHTree`) diproduksi secara **reproducible** oleh skrip Python Blender *headless* (`scripts/blender/`). Seluruh morphing/pembengkokan fleksibel anafase, penandaan pita `G-bands` / mutasi struktural (`5p-`, `rob(14;21)`, `t(9;22)`), palet **`Okabe-Ito`**, serta **Dual Chromosome Split View (`1` `WebGLRenderer`)** tetap **100% dinamis di Three.js**.

---

## 1. Lingkungan Blender & Kendala Sistem (Terverifikasi)

- **Executable:** `/usr/bin/blender` — **`Blender 5.2.3 LTS`** (Python `3.14.10`).
- **Modul tersedia:** `bpy.ops.export_scene.gltf`, **`numpy`**, **`PIL` (Pillow)**, dan **`mathutils.bvhtree.BVHTree`**.
- **Catatan penting OS:** Paket Blender hanya mengaktifkan **`BLENDER_EEVEE`** (tanpa *Cycles*). Karena itu, strategi *baking* mengikuti pola sukses 3 proyek saudara:
  1. **Pemodelan organik *headless* Blender** (`bmesh`, *sculpted chromatin loops*, *bevel*, *helical sweeps*, *smooth shading*).
  2. ***Hemisphere Cavity AO* deterministik via `BVHTree.ray_cast()`** ke atribut *vertex color* `Col` (glTF `COLOR_0`).
  3. **Generator HDR studio & peta PBR seamless** (`numpy` + `PIL`) langsung di pipeline `scripts/blender/`.
- **Aturan Three.js `0.187`:** Gunakan **`HDRLoader`** (`three/addons/loaders/HDRLoader.js`, bukan `RGBELoader` yang usang) dan **`THREE.PCFShadowMap`**. Ekspor `.glb` **tanpa Draco WASM** agar 100% ramah offline PWA & cepat dibuka.

---

## 2. Arsitektur Dual-Pipeline (`src/scene/renderTierConfig.ts`)

| Aspek | Jalur **`THREE.JS`** (`three_procedural`) | Jalur **`BLENDER HD · HDR`** (`blender_hd`) |
| :--- | :--- | :--- |
| **Kapan Aktif Otomatis** | **Mode Belajar**, perangkat **`low` / hemat daya**, *software WebGL* (`SwiftShader`), & *fallback* offline | **Mode Lab** pada perangkat **`medium` / `ultra`** (dan `auto` pada GPU *hardware*) |
| **Beban Unduh Awal** | **`+0 KB`** (100% prosedural) | ***Lazy-load* saat masuk Mode Lab** (di luar `CORE_ASSETS` `sw.js`) |
| **Geometri Kromosom** | Prosedural bersih Three.js | **`.glb` Blender `5.2.3 LTS` (`public/models/lab/`)** |
| **Pencahayaan & Peta Mikro** | `RoomEnvironment` + tekstur kanvas ringan | **`karyo_lab_studio.hdr` (`PMREM`) + 6 peta PBR seamless** |
| **Kedalaman Lekukan** | Standar PBR | ***Baked BVHTree Cavity AO* (`COLOR_0`)** |
| **Kontrol & Indikator UI** | Lencana **`THREE.JS`** + pesan ramah di tier `low` | Lencana **`BLENDER HD`** + toggle `Auto / Three.js / Blender HD` |

> **Aturan emas warna & shader:** File `.glb` **tidak** mem-*bake* warna mati (*SEM* vs *Fluorescent DAPI/FISH* vs *Okabe-Ito* vs segmen mutasi). Warna tematik tetap diterapkan secara dinamis lewat material/uniform Three.js yang dikalikan secara halus dengan *baked cavity AO* (`COLOR_0`).

---

## 3. Daftar Aset 3D Blender & Landasan Ilmiah

Sebelum pemodelan, seluruh proporsi & struktur diselaraskan dengan **`ISCN 2020`** dan model kondensasi kromatin modern (**`Maeshima et al. 2016`; `Gibcus et al. 2018`** — *helical bottle-brush scaffold* dengan lup kondensin II/I, **bukan** serat kaku 30 nm).

### Paket A — Arsitektur Inti Kromosom (*Prioritas Utama — Fase B1*)
1. **`chromatid_arm_looped_hd.glb`**
   - Segmen lengan kromatid **organik berbenjol mikro / *bottle-brush chromatin loops*** (menggantikan `TubeGeometry` pipa sosis halus!). Topologi *ring* teratur agar tetap mudah ditekuk secara fleksibel saat simulasi **Anafase (`V / J / I`)** dan diberi pita **`G-bands`** tanpa *floating cylinder sleeves*.
   - *Baked BVHTree cavity AO* di celah antar-lup kromatin sehingga tampil mirip citra mikroskop elektron **SEM** nyata.
2. **`centromere_cohesin_ring_hd.glb`**
   - Pinggang konstriksi primer (*alpha-satellite*) yang menyempit realistis + **cincin protein kohesin ganda (`SMC1/SMC3–RAD21`)** berbentuk *tri-partite ring* dengan pengait *kleisin* (menggantikan `SphereGeometry` + `TorusGeometry` polos). Memudahkan animasi pelepasan kohesin saat separase aktif di anafase.
3. **`kinetochore_trilaminar_hd.glb`**
   - Pelat **kinetokor trilaminar** bertekstur organik: *inner plate* (`CENP-C/T`), *interzone*, dan *outer plate* (`KMN network`) lengkap dengan tonjolan *fibril* pengikat `Ndc80` (menggantikan 2 cakram silinder datar).
4. **`telomere_tloop_cap_hd.glb`**
   - Tudung terminal pelindung ber-motif **lengkung `T-loop`** melingkar dengan kerah protein **shelterin** (`TRF1/TRF2/POT1`) di keempat ujung lengan kromatid (menggantikan bola kuning polos).
5. **`nor_satellite_stalk_hd.glb`**
   - Tangkai **konstriksi sekunder (`NOR`)** ramping berpilin + badan **satelit (*trabant*)** organik untuk kromosom akrosentris **`13, 14, 15, 21, 22`** (tidak ditampilkan pada `Y`!).

### Paket C — Studio HDR & Peta PBR Seamless (*Fase B2*)
6. **`karyo_lab_studio.hdr`** (`384×192` Radiance RGBE via `numpy` + `PIL`)
   - Pencahayaan *cytogenetics darkfield* berdasar **indigo–violet–obsidian** yang menyatu dengan palet `GEN-OS`: *key softbox* dingin-netral untuk menonjolkan relief lup kromatin, *rim light* magenta–cyan untuk siluet telomer & kinetokor, serta *fill* lembut untuk memperjelas pita `G-bands`.
7. **6 Peta PBR seamless (`public/textures/lab/`, `384px` normal / `256px` roughness):**
   - `chromatin_loop_normal.png` & `chromatin_loop_roughness.png` (tekstur butir mikro *beads-on-a-string* organik `~10 nm`).
   - `giemsa_band_normal.png` & `giemsa_band_roughness.png` (kontras mikro heterokromatin padat `G+` vs eukromatin halus `G-`).
   - `kinetochore_metal_normal.png` & `kinetochore_metal_roughness.png` (detail kompleks protein berlapis & kohesin).

### Paket B — Aparatus Mitosis & Perancah Kondensasi (*Fase B3*)
8. **`centrosome_centriole_pair_hd.glb`**
   - Sepasang **sentriol ortogonal** (silinder *9-triplet* mikrotubulus) di dalam *halo* material perisentriolar (`PCM`) sebagai kutub asli penarikan anafase (sebelumnya tidak ada!).
9. **`kfiber_microtubule_bundle_hd.glb`**
   - Berkas **mikrotubulus `K-fibers`** berlekuk protofilamen halus (bukan garis `TubeGeometry(0.08)` polos) dengan ujung *plus* yang menancap pada *outer plate* `Ndc80` dan mendukung pemendekan dinamis ke arah kutub sentrosom.
10. **`condensin_loop_scaffold_hd.glb`**
    - Cincin perancah **spiral tangga (*helical staircase*)** kondensin II (lup besar) & kondensin I (lup bersarang) khusus untuk mode **`Hierarki Kromatin`** yang baru — memvisualisasikan model **`Gibcus et al. (2018)`**.

### Paket D — Referensi Molekuler *Hero* (*Opsional — Fase B4*)
11. **`nucleosome_core_11nm_schematic.glb`**
    - Model **oktamer histon (`H2A–H2B–H3–H4`)** terpisah per subunit dengan **`~1,65` lilitan untai ganda DNA (`~147 bp`)** yang membelitinya — ditampilkan secara *lazy on-demand* lewat pratinjau *drag 360°* (`1` `WebGLRenderer` via `setScissor` + *2D blit*) di panel **`Hierarki Kromatin / Bioinformatika`**.
    - **Label ilmiah wajib jujur:** *"Representasi skematis inti nukleosom ~11 nm (referensi PDB:1AOI / Luger et al. 1997) — bukan peta kerapatan kristal atomik."*

---

## 4. Target Budget Aset

- **Target budget (dikonfirmasi — prioritas HD):** **`≤ 1,2 MB` gzip** total gabungan `public/models/lab/` + `public/textures/lab/` (*lazy-load* khusus Mode Lab, di luar `CORE_ASSETS` `sw.js`; **`+0 KB` di Mode Belajar**).
- Estimasi alokasi kualitas HD:
  - Paket A (`5` GLB): `~140–240 KB` gz
  - Paket C (`1` HDR + `6` PBR): `~320–450 KB` gz
  - Paket B (`3` GLB): `~120–210 KB` gz
  - Paket D (`1` GLB `nucleosome_core_11nm_schematic.glb`): `~90–160 KB` gz
  - **Estimasi total:** **`~670–1.060 KB` gz** (masuk target **`≤ 1,2 MB` gz** dengan detail siluet lup kromatin, kinetokor, sentrosom, kondensin, dan nukleosom berkualitas HD).

---

## 5. Tahapan Eksekusi (5 Fase B1–B5)

### Fase B1 — Pipeline Blender, `renderTierConfig.ts` & Aset Inti (`Paket A`)
- [x] Buat `scripts/blender/common_bmesh.py` (konversi Y-up ↔ Z-up, *BVHTree hemisphere AO* → `COLOR_0`, validasi *bounding box*, ekspor `.glb` tanpa Draco) & tambahkan `"build:blender"` di `package.json`.
- [x] Buat `scripts/blender/build_chromosome_core_assets.py` → hasilkan `5` GLB **Paket A** + `manifest.json` (`142.6 KB` gz).
- [x] Buat `src/three/renderTierConfig.ts` + `src/three/blenderAssetLoader.ts` (*lazy-load*, cache memori, fallback prosedural) + unit test.
- [x] Verifikasi Chrome DevTools `1440×900`: Mode Belajar `0` GLB, Mode Lab `5/5` GLB `200 OK`, toggle `Auto / Three.js / Blender HD` tanpa request ulang, `0/0/0`.

### Fase B2 — Studio HDR, 6 Peta PBR Seamless & Kalibrasi `Cavity AO` (`Paket C`)
- [x] Buat `scripts/blender/generate_chromosome_textures.py` (`numpy` + `PIL`) → `karyo_lab_studio.hdr` & 6 peta PBR seamless (`328.2 KB` gz; total `A+C` `470.8 KB` gz).
- [x] Integrasikan **`HDRLoader`** + `PMREMGenerator` (swap `RoomEnvironment ↔ karyo_lab_studio.hdr`) dan kalibrasi `vertexColors` AO agar tetap serasi dengan mode `SEM`, `Fluorescent DAPI/FISH`, dan **`Okabe-Ito`**.
- [x] Verifikasi Chrome DevTools (`0/0/0`, Mode Belajar `0` request, Mode Lab `12/12` `200 OK`, toggle tanpa duplikat, `58–60 FPS`, pantulan studio organik tanpa *plastic blowout*).

### Fase B3 — Aparatus Mitosis & Perancah Kondensin (`Paket B`)
- [x] Buat `scripts/blender/build_mitosis_scaffold_assets.py` → `centrosome_centriole_pair_hd.glb`, `kfiber_microtubule_bundle_hd.glb`, & `condensin_loop_scaffold_hd.glb` (`102.4 KB` gz; total `A+B+C` `573.3 KB` gz).
- [x] Hubungkan sentrosom + K-fibers berbundel dengan pemendekan anafase dinamis dan pasang perancah spiral kondensin pada mode **`Hierarki Kromatin`**.
- [x] Verifikasi `Split View` (`Metafase vs Anafase`), animasi anafase/reset, Mode Belajar `+0 KB`, & `0/0/0`.

### Fase B4 — Hero Molekuler Nukleosom `11 nm` (`Paket D`, *Opsional*)
- [x] Buat `scripts/blender/build_nucleosome_schematic.py` → `nucleosome_core_11nm_schematic.glb` (`84.9 KB` gz, 11 submesh, `BAD_MESHES: 0`, label jujur ref. `PDB:1AOI`).
- [x] Pasang pratinjau `drag 360°` *lazy on-demand* (`1` `WebGLRenderer` via `setScissor` + *2D blit*) di panel `Bioinformatika`, dengan fallback bersih tanpa `<canvas>` pada jalur `THREE.JS` / Mode Belajar.
- [x] Verifikasi request on-demand (`0` saat load awal Lab, `16/16` setelah klik), rotasi drag, `Okabe-Ito`, & `0/0/0`.

### Fase B5 — Audit Budget, `sw.js v3.0.0`, Audit 6 Viewport & Rilis
- [x] Audit ukuran total raw & gzip di `public/models/lab/` + `public/textures/lab/` terhadap target budget (`1.311,7 KB` raw / **`658.3 KB` gz** = **53.6%** dari batas `1.228,8 KB` gz).
- [x] Naikkan versi cache `public/sw.js` ke **`chromosome-3d-v3.0.0`** (aset lab tetap di luar `CORE_ASSETS`, diuji di `pwaAndRelease.test.ts`).
- [x] Jalankan `npm run lint`, `npm test` (**32/32 lulus**), `npm run build` (`index-gOElGTlh.js`), serta audit Chrome DevTools **`0/0/0`** di seluruh **6 rasio layar** (`1440×900`, `1280×720`, `820×1180`, `390×844`, `360×640`, `844×390`).
- [x] Perbarui `package.json`, `README.md`, dan `CHANGELOG.md` ke **`v3.0.0`**.

---

## 6. Keputusan Terkonfirmasi (`2026-12-30`)

1. **Tata letak folder proyek:** **Opsi A (selaras `dna-3d-interactive/`)** — source di `chromosome-3d-interactive/app/` dengan `outDir: '..'` ke root `chromosome-3d-interactive/`.
2. **Prototipe lama `claude-create/kromosom.html`:** **dihapus** (riwayat kode lama tetap tersimpan di Git history).
3. **Cakupan aset Blender:** **penuh semua (`Paket A + B + C + D`)**, termasuk model nukleosom `11 nm` (ref. `PDB:1AOI`).
4. **Target budget gzip aset Blender (`lazy-load` Mode Lab):** prioritas **HD** → **`≤ 1,2 MB` gzip** (`+0 KB` di Mode Belajar).
5. **Urutan pengerjaan:** selesaikan **`v2.0.0` (Fase 1–7)** terlebih dahulu, lalu **`v3.0.0` Blender (B1–B5)**.
