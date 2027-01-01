# CHANGELOG — `KROMO-LAB 3D` (`chromosome-3d-interactive`)

## `v3.0.0` (2027-01-01) — Rilis Produksi Dual-Pipeline `Blender 5.2.3 LTS` (`Paket A + B + C + D`)
- **Fase B5 (Final Audit & Rilis):**
  - Cache `public/sw.js` naik ke **`chromosome-3d-v3.0.0`** (seluruh `models/lab/` dan `textures/lab/` tetap di luar `CORE_ASSETS`, sehingga Mode Belajar **`+0 KB`**; diverifikasi oleh `pwaAndRelease.test.ts`).
  - Audit total aset lab **`A + B + C + D`**: **`9` GLB (`330.1 KB` gz) + `1` HDR + `6` PBR (`328.2 KB` gz) = `658.3 KB` gz** (`1.311,7 KB` raw; `570.5 KB` gz di bawah batas **`≤ 1.228,8 KB` gz**).
  - Poles kecil: teks fase `AnaphaseCurveChart` selalu sinkron dengan tombol animasi `Pisahkan Kromatid (Anafase)`, dan *offset* label `Telomer`/`Satelit NOR` pada kromosom akrosentris diperlebar agar bebas menyinggung tudung.
  - Penambahan `"build:blender:all"` di `package.json` serta pembaruan `README.md`, `CHANGELOG.md`, dan `BLENDER_UPGRADE_PLAN.md`.
- **Fase B4 (`v3.0.0-alpha.8`, `Paket D`):** `nucleosome_core_11nm_schematic.glb` (`84.9 KB` gz, 11 submesh, ref. `PDB:1AOI`), pratinjau *on-demand drag 360°* (`1` `WebGLRenderer` via `setScissor` + *2D blit*) dengan warna dinamis `Okabe-Ito` dan *disclaimer* ilmiah jujur.
- **Fase B3 (`v3.0.0-alpha.7`, `Paket B`):** `centrosome_centriole_pair_hd.glb`, `kfiber_microtubule_bundle_hd.glb` (pemendekan anafase dinamis), dan `condensin_loop_scaffold_hd.glb` (`102.4 KB` gz) + perbaikan merge `mesh.userData` pada `registerMesh()`.
- **Polish Scrollbar (`d77c370`):** `overflow-hidden rounded-2xl` + header/tab tersemat + `.thin-scroll` kapsul gradien bertema & `.no-scrollbar` di *quick-strip* mobile.
- **Fase B2 (`v3.0.0-alpha.6`, `Paket C`):** `karyo_lab_studio.hdr` (`HDRLoader` + `PMREMGenerator`) + 6 peta PBR seamless (`328.2 KB` gz) dengan swap `RoomEnvironment ↔ HDR` dan `dataset.envSource`.
- **Perbaikan Geometri & Raycast (`f1e4d7d`, `36b03ab`):** pembaruan `computeBoundingBox()` + basis *right-handed* `(B, T, N)` pada `deformArmAlongCurve()` dan *winding* CCW keluar pada `createOrganicArmGeometry()` (lengan `p`/`q` kembali solid dan responsif diklik di seluruh mode); *live-tracking focus tween* menghilangkan pergeseran kamera pasca-zoom.

## `v3.0.0-alpha.5` (2027-01-01) — Final Non-VR Micro-Parity P7 (100% `dna-3d-interactive`)
- **HDR Composer & Tier Profil (`deviceProfile.ts`, `ChromosomeScene.ts`):** `WebGLRenderTarget` `HalfFloatType` + `RGBAFormat` + `msaaSamples` (`4` pada tier `high`), `bloomResolutionScale` (`0.75 / 0.5 / 0.35`), gating `allowBloom`/`allowDof` per tier (otomatis mati di `low`), rekonstruksi composer saat ganti kualitas, serta `disposePostProcessing()` eksplisit pada `bloomPass`, `bokehPass`, `outputPass`, `composer`, dan `composerRT`.
- **Guard Performa & iPadOS (`deviceProfile.ts`, `ChromosomeScene.ts`):** adaptive DPR dilewati pada software WebGL (`!softwareGl`), deteksi iPadOS (`MacIntel + maxTouchPoints > 1`) & UA tablet/mobile, `prefersReducedMotion()` bersama, serta sinkronisasi `scene.environmentIntensity` langsung pada `scene` & `compareScene`.
- **Layout Single-Panel, Guru & Toast (`App.tsx`, `ModeSelectModal.tsx`, `MobileStudyShell.tsx`, `ExportTab.tsx`, `ControlsPanel.tsx`, `MobileShell.tsx`):** `sideOffsetDir` asimetris Mode Lab (`-1 / 0 / +1`) + auto-tutup panel seberang pada `≤ 1180px`, `toastTimerRef` antitumpuk, tombol **`Link`** Guru di header HP Mode Belajar, toggle status **`Akses Guru Aktif (Nonaktifkan)`** di `ModeSelectModal`, kelas CSS root `.is-colorblind` / `.is-presentation`, serta toast global `onNotify` untuk seluruh ekspor studio. Cache `sw.js` naik ke `chromosome-3d-v3.0.0-alpha.5`.

## `v3.0.0-alpha.4` (2026-12-30) — Deep 1:1 Parity Complete (Sub-Fase P5–P6)
- **Presisi Engine, Snapshot, Exporter & Split View (`ChromosomeScene.ts`, `exporters.ts`, `measurementTool.ts`, `App.tsx`):**
  - `captureSnapshotPng()` merender via `composer.render()` saat Bloom/DoF aktif serta membersihkan & memulihkan `viewOffset` sementara.
  - `exporters.ts` melakukan *bake* `InstancedMesh` (berikut `instanceColor`, melewati skala `0`) untuk ekspor `.GLB`/`.STL` lengkap termasuk nukleosom & kristal `.PDB`.
  - Split View tersinkron **1 kamera** (zoom, orbit tilt, dan pan terkunci antar dua kromosom) dengan `fitScale` responsif *portrait* & *short landscape* (`compareCamera` statis dihapus).
  - *Live radial focus tracking* (`focusedAnchor` + `prevRadialAngle`), fokus langsung saat klik 3D, pelepasan fokus saat drag manual (`controls.start`), `BokehPass` adaptif ter-smooth (`1.4× / 0.0068` saat fokus vs `0.55× / 0.0020` overview), normal bidang potong `scanWipe` mengikuti `chromosomeGroup.quaternion`, filter raycast mengabaikan material transparan (`opacity < 0.08`), bidang kipas sudut transparan `arcFill` pada pengukur sudut 3D, serta atribut diagnostik `<canvas>` (`dataset.pipeline`, `dataset.geomSource`, `dataset.envSource`).
  - Shortcut keyboard `Arrow` (+ `Shift` pan), `+`/`-` zoom, `Escape` tutup panel `Controls`/`Inspector`, dan sinkronisasi `fullscreenchange` untuk `isPresentationMode`.
- **Mobile UX, Mode Belajar, Grafik & Animasi (`MobileShell.tsx`, `MobileStudyShell.tsx`, `StudyOverlay.tsx`, `InspectorPanel.tsx`, `Header.tsx`, `AnaphaseCurveChart.tsx`, `KaryotypeBuilderGame.tsx`, `index.css`):**
  - Dock HP Mode Lab kini 5 kategori dengan tab **`Inspek`** (*quick-strip* `CEN..NOR` 1-tap).
  - `MobileStudyShell` beralih ke *Clear-View Zero-Backdrop* (kartu ringkas non-blocking + *quick-strip* `Coba` lengkap + `bottomFraction` adaptif).
  - `StudyOverlay` menambahkan *legend strip* klik-langsung di tab `Misi` serta tombol `Jeda Putar / Reset Kamera` di `Coba`.
  - `InspectorPanel` dilengkapi handle *swipe-down* mobile, bar `AUTO-FOKUS 3D AKTIF`, dan kartu metrik cepat (`CI`, `q/p`, `Est. L`).
  - `Header` menampilkan subjudul dinamis `{Morfologi} · {Mode} · CI%` dan tombol cepat `.JSON` di samping `PNG`.
  - `AnaphaseCurveChart` diperkaya gradient area fill, kurva kecepatan `dv/dt`, penanda fase, 3 KPI (`Jarak`, `Kohesin`, `Tegangan`), dan tombol lompat fase.
  - `KaryotypeBuilderGame` menambahkan opsi jumlah soal (`3 Cepat / Lengkap`), `Acak Ulang`, dan animasi `@keyframes builderMicroShake` + `fadeInModal` (hormati `prefers-reduced-motion`). Cache `sw.js` naik ke `chromosome-3d-v3.0.0-alpha.4`.

## `v3.0.0-alpha.3` (2026-12-30) — Full Non-VR 1:1 Parity Complete (Sub-Fase P2–P4)
- **Axial Tomography Scan Wipe (`ChromosomeScene.ts`):** sapuan bidang potong ganda (`scanPlaneOut`/`scanPlaneIn`) + cincin pindai `scanRing` bercahaya saat berpindah `SEM ↔ Fluorescent FISH ↔ Hierarki Kondensin` (`1.25s`, otomatis `0.12s` pada *reduced motion*, terkunci aman dengan translasi termal `position.y`).
- **Mobile UX 1:1 `dna-3d-interactive` (`MobileShell.tsx`, `MobileHeader.tsx`, `MobileInspectorCard.tsx`):** dock 4 kategori (`Bentuk / Mode / Proses / Menu`) + *1-Tap Quick-Strip* horizontal, kartu *floating mini-inspector* tanpa *half-sheet*, auto-collapse sheet pasca aksi besar, serta header HP menampilkan `{Meta/Sub/Akro} · CI% · FPS` + tombol `Panduan (?)`.
- **Panel & Mode Belajar (`StudyOverlay.tsx`, `MobileStudyShell.tsx`, `InspectorPanel.tsx`, `ModeSelectModal.tsx`, `StructureTab.tsx`):** tombol `Sembunyikan / Buka Panel` desktop, 4 preset *Split View* langsung (`Tunggal / Meta vs Akro / Norm vs Mut / Meta vs Ana`), penghapusan tombol duplikat di `Misi` mobile, grid 2 kolom *Indeks Komponen* saat kosong, dan tautan `← Beranda GEN-OS` di modal sambutan.
- **Bioinformatika Interaktif, Umpan Balik 3D & Persistensi (`BioinformaticsSection.tsx`, `StructuralMutationLab.tsx`, `KaryotypeBuilderGame.tsx`, `utils/preferences.ts`):** *stacked bar* proporsi `p/q/G+`, tombol `3D` fokus langsung tiap protein, auto-focus titik patah saat mutasi dipilih, efek *shake/pulse* 3D pada jawaban mini-game `Susun`, serta persistensi `localStorage` teruji (`kromo_user_preferences_v1`). Cache `sw.js` naik ke `chromosome-3d-v3.0.0-alpha.3`.

## `v3.0.0-alpha.2` (2026-12-30) — Parity Plan Sub-Fase P1 (Reliabilitas WebGL & Mekanika 3D)
- **Pemulihan & Keandalan GPU (`ChromosomeCanvas.tsx`, `ChromosomeScene.ts`):** handler `webglcontextlost`/`webglcontextrestored` + overlay pemulihan, `ResizeObserver`, dukungan `prefers-reduced-motion`, dan hysteresis penyesuaian DPR (`3.5s`).
- **Mekanika 3D 1:1 `dna-3d-interactive`:** bidang panduan visual **`clipGuideGroup`** saat `ClipPlane` aktif, kubah langit gradien **`studySkyDome`** + *bloom decay* (`themeBlend^2.2`), partikel bokeh halus radial (`THREE.Points`), fokus kamera **`computeOutwardFocusPose`** menghadap sisi luar + `bloomPulseBoost`, navigasi kontinu **`WASD/QE`**, guard `pointercancel`/`contextmenu`, serta hook `triggerBuilderFeedback(ok)` untuk *shake/pulse* mini-game.
- **Poles B1:** profil ujung *dome taper* `chromatid_arm_looped_hd.glb` dihaluskan (`40.6 KB` gz) agar p-arm Akrosentris membulat mulus di bawah tangkai NOR, serta auto-reset seleksi `NOR` saat pindah ke `Metasentris`/`Submetasentris`. Cache `sw.js` naik ke `chromosome-3d-v3.0.0-alpha.2`.

## `v3.0.0-alpha.1` (2026-12-30) — Blender `5.2.3 LTS` Fase B1 (`Paket A` + Dual-Pipeline)
- **Pipeline Blender `5.2.3 LTS` Headless (`scripts/blender/common_bmesh.py`, `build_chromosome_core_assets.py`):** skrip `"build:blender"` menghasilkan **5 aset HD `.GLB` bebas Draco** (`142.6 KB` gzip total, `312 KB` raw) dengan *hemisphere cavity AO* (`BVHTree.ray_cast()` → `COLOR_0`):
  - `chromatid_arm_looped_hd.glb` (`2,580` tris, `40.8 KB` gz — ditekuk dinamis mengikuti `CatmullRomCurve3` & tetap mendukung `G-bands`, `del/inv/rob/t`, dan anafase)
  - `centromere_cohesin_ring_hd.glb` (`1,896` tris, `27.6 KB` gz — cincin kohesin `SMC1/SMC3–RAD21`)
  - `kinetochore_trilaminar_hd.glb` (`1,344` tris, `16.0 KB` gz — *inner/outer plate* + fibril `Ndc80`)
  - `telomere_tloop_cap_hd.glb` (`2,180` tris, `33.5 KB` gz — kerah shelterin + lengkung `T-loop`)
  - `nor_satellite_stalk_hd.glb` (`2,532` tris, `28.2 KB` gz — tangkai NOR berpilin + satelit *trabant*)
- **Dual-Pipeline Bersih (`three/renderTierConfig.ts`, `three/blenderAssetLoader.ts`):** Mode Belajar tetap `THREE.JS` (`+0 KB` unduh aset), Mode Lab *lazy-load* GLB satu kali (cache memori, fallback aman bila offline), lencana dinamis **`THREE.JS` / `BLENDER HD`** di `Header`, serta pemilih **`Auto / Three.js / Blender HD`** di `OpticsTab` (desktop & mobile). Cache `sw.js` naik ke `chromosome-3d-v3.0.0-alpha.1` (`models/lab/` tetap di luar `CORE_ASSETS`).

## `v2.2.0` (2026-12-30) — Full Non-VR 1:1 Parity Pack (`dna-3d-interactive`)
- **D-Pad Kamera 6-DoF (`OpticsTab.tsx`, `cameraController.ts`):** matriks ganda `PAN (X / Y)` (`↑↓←→` + `0,0`) dan `ORBIT (15°)` (`⤒⤓⟲⟳` + `＋－`).
- **Alat Ukur 3D & Kartu Acuan (`MeasurementSection.tsx`, `measurementTool.ts`):** silinder kaliper + tick ujung + busur sudut 3D, toggle satuan **`µm / nm`**, chip titik `A/B/C`, dan kartu *Acuan Morfometri (Levan 1964 / ISCN 2020)*.
- **ClipPlane Lengkap & Guard Raycast:** tombol **`Balik Sisi`** (`flipped`), **`Reset Irisan`**, serta filter raycast agar area terpotong tidak ikut ter-klik.
- **Direct-DOM Overlay (Zero 60Hz Re-Render):** `AnnotationsOverlay.tsx` & `MeasurementOverlay.tsx` menulis transform langsung via `ref` (`AnnotationDomUpdater`, `MeasurementOverlayUpdater`) lengkap dengan safe inset panel & sheet mobile.
- **Impor/Drag-Drop `.JSON` & Viewer Kristal `.PDB` (`science/pdbParser.ts`, `ChromosomeCanvas.tsx`):** drag-drop langsung ke kanvas atau unggah laporan kariotipe `.json` KROMO-LAB & struktur kristal RCSB terverifikasi (**`1AOI`** Nukleosom, **`3AN2`** CENP-A) berbasis `InstancedMesh`.
- **Hotkey Global & UX Lengkap:** `R` (reset), `Spasi` (play/pause), `1/2/3` (Meta/Sub/Akro), `Esc` bertingkat, `InteractionHint` interaktif, pintasan `PNG` di Header, legenda warna & bar densitas Giemsa + `Salin Link Kelas` di `ExportTab`, preset **`Custom`** Bloom & toggle `Okabe-Ito` di `OpticsTab`, `Pusatkan Ulang / Semua Indeks` di `InspectorPanel`, toolbar mengambang `.study-pres-bar` + tombol `Mengerti!` di `StudyOverlay`, serta `TutorialModal` 5-slide lengkap. Cache `sw.js` naik ke `chromosome-3d-v2.2.0`.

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
