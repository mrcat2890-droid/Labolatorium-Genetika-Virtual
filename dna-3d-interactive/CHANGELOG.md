# Changelog

Semua perubahan, peningkatan fitur, dan pembaruan arsitektur penting pada proyek **Model DNA 3D Ultra-Realistis (GEN-OS 3D BIO-CORE)** didokumentasikan dalam berkas ini.

Format dokumentasi ini mengacu pada standar [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan prinsip [Semantic Versioning](https://semver.org/lang/id/).

---

## [3.1.0] - 2026-12-25

### Ditambahkan (Added)
- **Pemisahan Tegas Dua Jalur Render (`renderTierConfig.ts`: `Three.js` vs `Blender HD`)**:
  - Satu sumber kebenaran `resolveRenderPipeline` memisahkan jalur **`three_procedural`** (device `low`, Mode Belajar, VR, *fallback* offline — `+0 KB`) dari **`blender_hd`** (Mode Lab device `medium`/`high`).
  - Lencana status aktif **`BLENDER HD`** / **`THREE.JS`** di header desktop Mode Lab dan tab **`Optik/VR`** (beserta alasan otomatis, misalnya *"Perangkat hemat daya terdeteksi — memakai jalur Three.js."*).
- **Paket D Pelengkap `BIO` Blender (`build_supplement_assets.py`)**:
  - **`hbond_dash.glb`** (`2.1 KB` gz): kapsul ikatan hidrogen ber-*waist chamfer* penangkap rim HDR.
  - **`ion_mg_hexahydrate.glb`** (`6.3 KB` gz): kompleks oktahedral **`[Mg(H₂O)₆]²⁺`** dengan 6 ligan koordinasi.
  - **Upgrade `nascent` & `mRNA` tanpa unduh tambahan:** pada jalur `Blender HD`, nukleotida untai anak replikasi dan basa **`mRNA` (`A/U/G/C`)** kini langsung memakai ulang GLB **`nucleotide_A/T/G/C/U.glb`** serta ribosa **`2'-OH`** (menggantikan lempeng polos `purineSlabGeo`/`pyrimidineSlabGeo`).

### Diubah (Changed)
- **Label Kontrol `Optik/VR` Lebih Jelas:** `Detail Geometri Mode Lab` diubah menjadi **`Jalur Aset 3D Mode Lab`** (`Auto / Three.js / Blender HD`).
- **PWA Cache & Pipeline:** `sw.js` dinaikkan ke `genos-dna3d-v3.1.0`; `npm run build:blender` mencakup **18 GLB** (`363.4 KB` gz) + **HDR & 4 PBR** (`241.0 KB` gz) = **`604.4 KB` gzip**.

---

## [3.0.0] - 2026-12-25

### Ditambahkan (Added)
- **Pipeline Realisme 3D `Blender 5.2.3 LTS` (`Blender HD · HDR`) Khusus Mode Lab (`Fase B1–B5`)**:
  - **Skrip *Headless* Reproducible (`app/scripts/blender/`)**: `common_bmesh.py`, `build_dna_core_assets.py`, `build_condition_assets.py`, `build_enzyme_assets.py`, dan `generate_lab_textures.py` (memakai `bmesh`, `BVHTree` hemisphere AO ke `COLOR_0`, dan `numpy` + `PIL` tanpa ketergantungan Cycles/GPU; satu perintah `npm run build:blender`).
  - **Paket A — 9 Aset Inti (`models/lab/`)**: nukleotida `A`, `T`, `G`, `C`, `U` dengan ikatan kovalen *filleted* & *twin rods* ikatan rangkap, pelat aromatik `ring_fill` ter-*bevel*, medali `badge_mount` ber-UV planar (selaras `CanvasTexture` `flipY = true`), gula deoksiribosa **`C2'-endo` / `C3'-endo`** (*live puckering* per pasangan basa di balik gelombang transisi **`B ↔ A`**), gula ribosa **`2'-OH`** untuk mRNA, dan fosfat tetrahedral `PO₄⁻`.
  - **Paket B — 4 Aset Kondisi & Solvasi**: ligan **interkalator aromatik trisiklik**, sangkar **dimer timin siklobutana (`CPD`, `C5–C5/C6–C6`)**, gugus metil **`5-mC` tetrahedral (`109.5°`)**, serta leher hidrasi **`H₂O` (`104.5°`)**.
  - **Paket C — 3 Kompleks Enzim Skematis Translusen**: **Helikase heksamerik**, **Sliding Clamp DNA Polimerase**, dan **RNA Polimerase** yang mengikuti `replicationProgress`, `unzipSweep`, dan `transcriptionProgress` (non-blocking *raycast* + label transparan *"bukan peta kerapatan cryo-EM"*).
  - **Studio HDR `PMREM` & Peta PBR Seamless (`textures/lab/`)**: `lab_studio_env.hdr` (`384×192` darkfield studio RGBE) + 4 peta normal/roughness seamless (`384px` / `256px`).
  - **Loader *Lazy-Load* & Kontrol UI (`blenderAssetLoader.ts`, `OpticsTab.tsx`)**: Mode Belajar tetap **`0 KB` tambahan**; Mode Lab otomatis memakai `Blender HD · HDR` pada tier `high`/`medium` dengan *fallback* prosedural aman serta toggle **`Detail Geometri Mode Lab` (`Auto / Standar / Blender HD`)** dan **`Enzim Skematis`**.

### Diubah (Changed)
- **Kalibrasi Shader `cavity AO` & Peredam Glare `ring_fill` (`materials.ts`)**: `vertexColors` diaktifkan khusus sub-mesh `bio` Blender sehingga kedalaman sambungan atom/cincin tampil tegas; pantulan spekular tengah `ring_fill` ditenangkan agar warna basa jenuh (termasuk palet `Okabe-Ito`).
- **Anggaran Aset & PWA Offline (`sw.js`)**: Total gabungan **16 GLB (`327.7 KB` gz) + HDR & 4 PBR (`241.0 KB` gz) = `568.6 KB` gzip** (tanpa Draco WASM). Versi Service Worker dinaikkan ke `genos-dna3d-v3.0.0` dengan *lazy runtime caching* agar instalasi awal Mode Belajar tetap instan.

---

## [1.6.0] - 2026-10-27

### Ditambahkan (Added)
- **Integrasi WebXR Hand Input API — Pelacakan Tangan 25 Sendi & Gestur Molekuler Langsung (`DnaCanvas`, `App`, `types/dna.ts`)**:
  - **Kerangka Tangan 3D Bio-Holografik (*25-Joint Articulated Hand Skeleton*)**: Merender 25 sendi anatomi tangan standar W3C (`wrist`, `thumb`, `index`, `middle`, `ring`, dan `little finger` dari metakarpal hingga ujung jari) beserta 24 tulang silinder penghubung secara *real-time* menggunakan `xrFrame.getJointPose(jointSpace, refSpace)` dengan *fallback* otomatis ke `renderer.xr.getHand(i).joints`.
  - **Indikator *Pinch Energy Orb* & *Reticle* Presisi**: Menampilkan bola energi *cyan* bercahaya dan cincin bidik (*reticle*) tepat di titik tengah antara ujung ibu jari (`thumb-tip`) dan ujung jari telunjuk (`index-finger-tip`) yang berubah warna secara dinamis saat jarak cubitan mendekati ambang aktivasi.
  - **Gestur *Pinch-to-Select* & *Direct Fingertip Touch***: Memungkinkan pengguna memilih komponen nukleotida atau memperbaiki lesi mutasi DNA hanya dengan mencubitkan ibu jari dan telunjuk (`≤ 24 mm` ambang aktif, `< 35 mm` histeresis pelepas) maupun menyentuhkan ujung jari telunjuk langsung ke molekul di ruang 3D (`≤ 11.5 cm`).
  - **Manipulasi Struktur Molekuler Langsung dengan Tangan (*Direct Hand Gestures*)**:
    - ***Pinch-Hold & Drag-to-Rotate / Elevate* (`pinch_drag`)**: Mencubit dan menahan di ruang kosong lalu menggerakkan tangan secara horizontal untuk memutar heliks DNA dengan momentum inersia mulus, atau menggerakkan tangan secara vertikal untuk mengatur ketinggian struktur molekul.
    - ***Bimanual Two-Hand Pinch Scale & Twist* (`bimanual_scale`)**: Mencubit dengan **kedua tangan secara bersamaan** untuk memperbesar/memperkecil skala heliks DNA (`0.45x` – `2.80x`) dengan merentangkan atau merapatkan kedua tangan, sekaligus memutar orientasi heliks mengikuti sudut kemiringan garis antar-tangan.
    - ***Whole-Hand Fist Grab* (`fist_grab`)**: Mengepalkan keempat jari ke arah telapak tangan di dekat molekul untuk mencengkeram dan memutar struktur DNA secara langsung.
  - **Telemetri Pelacakan Tangan & Gestur pada VR HUD**: Menambahkan lencana status `WEBXR HAND API (25 SENDI)`, indikator pemicu `HAND PINCH` / `HAND SENTUH`, serta pembacaan gestur aktif dan jarak cubitan (`mm` & persentase kekuatan cubitan) secara *real-time* di panel VR HUD.

- **Standarisasi WebXR InputSource API Multi-Headset & Haptik Universal (`DnaCanvas`)**:
  - **Deteksi & Normalisasi Profil Kontroler Lintas Platform**: Mengenali secara otomatis dan menormalisasi pemetaan sumbu/tombol untuk **Meta Quest (Touch / Quest 2 / 3 / 3S / Pro)**, **Pico XR (Pico 4 / Neo 3)**, **Valve Index Knuckles**, **HTC Vive Wand**, **Windows Mixed Reality (WMR)**, **Apple Vision Pro (`transient-pointer` Eye + Hand Pinch)**, serta **HTML5 Gamepad API**.
  - **Kalibrasi Sudut Ergonomi Sinar Laser (*Wrist-Pitch Offset*) & *3D Magnetic Aim-Assist***: Menyesuaikan kemiringan sinar laser berdasarkan geometri perangkat keras dan menambahkan kerucut bantuan bidik magnetik 3D (`≤ 0.42 m`) agar pemilihan molekul tetap akurat meskipun tangan bergetar di dalam VR.
  - **Umpan Balik Getaran *Dual-Path WebXR Haptics***: Mendukung getaran kontroler lintas *runtime* melalui jalur ganda `gamepad.hapticActuators` dan `gamepad.vibrationActuator.playEffect('dual-rumble')` saat menyorot basa, mengunci target, atau memperbaiki mutasi DNA.

### Dioptimalkan (Optimized)
- **Sinkronisasi *Depth Buffer* Stereoskopik & Pencegahan *Clipping* WebXR (`DnaCanvas`)**:
  - Mengonfigurasi fungsi kedalaman WebGL (`gl.depthFunc(gl.LEQUAL)`), `logarithmicDepthBuffer`, pengurutan render objek transparan berbasis jarak kamera gabungan (`ArrayCamera` mata kiri & kanan), serta sinkronisasi bidang klip `depthNear = 0.05m` dan `depthFar = 180.0m` melalui `XRSession.updateRenderState()` untuk menghilangkan kedipan tekstur (*Z-fighting*) dan pemotongan geometri saat pengguna mengamati molekul dari jarak sangat dekat di VR.

---

## [1.5.0] - 2026-10-26

### Ditambahkan (Added)
- **Mode Misi Game VR: Perbaikan Mutasi DNA (*CRISPR Repair Mode*) & Audio Spasial (`DnaCanvas`, `vrAudio.ts`, `TopNav`)**:
  - Mode permainan interaktif berdurasi 60 detik di dalam VR maupun desktop di mana pengguna memindai dan memperbaiki lesi/mismatch pasangan basa DNA menggunakan sinar laser kontroler VR, cubitan tangan (*Hand Pinch*), klik kursor, atau tatapan mata (*Gaze-Dwell*).
  - Dilengkapi indikator kristal oktahedral merah berdenyut pada lokus mutasi, efek ledakan partikel penyembuhan 3D, sistem skor dan kombo beruntun (*streak multiplier*), serta **Synthesizer Audio Spasial Web Audio API (`VrSpatialSoundEngine`)** tanpa ketergantungan berkas audio eksternal.
- **Kartu Inspektor Holografik 3D di Ruang Virtual & *Gaze-Dwell Selection* (`DnaCanvas`)**:
  - Panel informasi molekuler berbasis tekstur kanvas resolusi tinggi yang melayang langsung di samping komponen DNA di dalam ruang VR, dilengkapi cincin pengisian waktu tatapan (*Gaze-Dwell Reticle* 1,2 detik) untuk memilih molekul tanpa kontroler.
- **Pencahayaan PBR *RoomEnvironment* & Efek *Macro Depth of Field (BokehPass)* (`DnaCanvas`, `ControlsPanel`)**:
  - Integrasi refleksi lingkungan mikroskopis berbasis fisik (`PMREMGenerator` + `RoomEnvironment`) dengan penggeser intensitas refleksi PBR untuk memberikan kilau permukaan atom CPK dan cincin purin/pirimidin yang realistis.
  - Efek kedalaman ruang fotografi makro (`BokehPass`) yang secara otomatis mengunci jarak fokus pada nukleotida yang sedang diinspeksi saat fitur *Auto-Focus* aktif.
- **Studio Ekspor Bioinformatika (`.PDB` & `.FASTA`) dan Snapshot 3D Resolusi Tinggi (`DnaCanvas`, `BottomBar`, `ControlsPanel`)**:
  - Fitur unduhan instan untuk berkas sekuens standar **FASTA (`.fasta`)**, berkas koordinat struktur atomik 3D **Protein Data Bank (`.pdb`)** lengkap dengan rekaman `ATOM` dan `CONECT`, tabel metrik termodinamika (`.csv` / `.json`), serta tangkapan layar kanvas 3D **PNG Resolusi Tinggi** tanpa elemen UI.

---

## [1.4.0] - 2026-10-25

### Ditambahkan (Added)
- **Auto-Focus Kamera 3D pada Komponen Molekuler (`DnaCanvas` & `InspectorPanel`)**:
  - Pemusatan kamera otomatis secara mulus ke koordinat dunia 3D (*world-space centroid* via `THREE.Box3`) saat pengguna memilih komponen molekuler (`A`, `T`, `G`, `C`, `backbone`, `hbond`, `methylation`, `thymine_dimer`, `intercalator`, `ion_mg`, `water_hydration`) melalui direktori chip akses cepat di Panel Inspektor maupun klik *raycasting* langsung pada objek 3D.
  - Kalkulasi sudut pandang radial keluar (*outward radial vector*) dari sumbu tengah heliks DNA serta penyesuaian jarak fokus makro otomatis (`radius ≈ 17.5–22.0`) agar struktur molekul terlihat jelas tanpa terhalang untai di depannya.
  - **Pelacakan Target *Real-Time* (*Continuous Target Tracking*)**: Kamera secara dinamis mengikuti pergerakan komponen yang sedang diinspeksi selama rotasi otomatis heliks maupun fluktuasi termal Brownian (37°C).
  - **Siklus & Pemusatan Ulang Residu**: Menekan kembali chip komponen yang aktif atau mengklik tombol **"Pusatkan Ulang"** / **"Pusatkan Kamera"** pada `InspectorPanel` akan memindahkan fokus kamera ke residu representatif berikutnya di sekitar pusat heliks disertai efek denyut skala (*scale pulse*) dan sorotan cahaya *bloom*.
  - **Aktivasi Lapisan Otomatis**: Memilih komponen spesifik kondisi (`methylation`, `thymine_dimer`, `intercalator`) atau lingkungan seluler (`ion_mg`, `water_hydration`) dari `InspectorPanel` secara otomatis mengaktifkan mode kondisi atau lapisan solvasi terkait agar model 3D langsung tersedia dan terfokus di kanvas.
  - **Pelepasan Fokus Adaptif**: Menggeser kamera secara manual (*screen-space pan*), menekan tombol koordinat `0,0`, atau mereset kamera secara otomatis melepaskan penguncian fokus agar navigasi bebas tidak terganggu.

- **Telemetri Baterai & Indikator Latensi Headset XR pada VR HUD (`DnaCanvas` & `App`)**:
  - **Indikator Latensi & Performa Frame (`#vr-hud-latency`)**: Pengukuran waktu eksekusi frame dan latensi *motion-to-photon* (`ms`) serta laju penyegaran (`FPS`) secara *real-time* menggunakan *exponential moving average* di dalam siklus `setAnimationLoop` WebXR. Dilengkapi status diagnostik semantik: `OPTIMAL` (`≤ 14 ms`), `STABIL` (`15–22 ms`), dan `TINGGI` (`> 22 ms`).
  - **Pemantauan Baterai Perangkat/Headset XR (`#vr-hud-battery`)**: Integrasi **Web Battery Status API** (`navigator.getBattery()`) dengan pendengar peristiwa `levelchange` dan `chargingchange` secara langsung untuk menampilkan persentase daya (`BAT` / `CHG`), indikator visual bar SVG proporsional, serta peringatan warna adaptif (`optimal > 25%`, `low 13–25%`, `critical ≤ 12%`).

---

## [1.3.0] - 2026-10-25

### Ditambahkan (Added)
- **Pipeline Post-Processing *UnrealBloomPass* & Kalibrasi Anti-Silau**:
  - Integrasi `EffectComposer`, `RenderPass`, dan `UnrealBloomPass` pada `DnaCanvas` untuk memberikan pendaran cahaya neon pada sorotan molekuler, ikatan hidrogen, dan penanda lesi genetik.
  - Kontrol **Ambang Emisi (*Emission Threshold*)** (`0.00` – `1.00`) pada `ControlsPanel` untuk membatasi efek *bloom* hanya pada aksen berintensitas tinggi sehingga mencegah kebocoran cahaya (*light spill*) yang menyilaukan di seluruh adegan 3D.
  - **Dropdown Preset Cahaya Bloom**: Pilihan gaya pencahayaan instan tanpa penyesuaian manual:
    - **Subtle** (*Strength*: `0.22`, *Threshold*: `0.82`) — Pendaran lembut untuk observasi struktur kristalografi presisi tinggi.
    - **Cinematic** (*Strength*: `0.42`, *Threshold*: `0.68`) — Kontras dramatis dengan pendaran selektif yang seimbang.
    - **Extreme** (*Strength*: `0.85`, *Threshold*: `0.38`) — Sorotan pendaran neon maksimum untuk visualisasi presentasi.
    - **Custom** — Aktif otomatis saat pengguna menggeser *slider* intensitas atau ambang emisi secara manual.

### Diubah (Changed)
- **Kalibrasi Tone Mapping & Emisi Material**: Mengoptimalkan `ACESFilmicToneMapping` (`toneMappingExposure = 0.92`) dan menurunkan intensitas *emissive* dasar material agar warna CPK serta cincin basa tetap tajam, kaya kontras, dan nyaman di mata pada sesi penggunaan panjang.

---

## [1.2.0] - 2026-10-25

### Ditambahkan (Added)
- **Dukungan Realitas Virtual (WebXR 360° Immersive & Simulasi Stereoskopik)**:
  - Integrasi penuh sesi WebXR (`immersive-vr`) dengan ruang referensi `local-floor` untuk menjelajahi struktur heliks ganda DNA dalam skala ruang 360° menggunakan perangkat VR kompatibel.
  - Mode simulasi stereoskopik 360° interaktif (*fallback*) untuk perangkat desktop/mobile tanpa headset fisik, lengkap dengan *gaze reticle* tengah dan kontrol orientasi panorama.
  - Antarmuka **VR HUD Overlay** khusus sesi imersif untuk mengakses metrik telemetri dan keluar dari sesi VR dengan cepat.

### Diubah (Changed)
- **Penataan Ulang Modal Profesional, Tipografi Saintifik, & Ikonografi Vektor SVG**:
  - Merancang ulang tata letak modal panduan interaktif (`TutorialModal`), panel kontrol (`ControlsPanel`), panel inspektor (`InspectorPanel`), dan bilah navigasi agar rapi, proporsional, dan tidak menghalangi area pandang utama molekul 3D.
  - Menghapus seluruh penggunaan emotikon bergaya kasual dan menggantinya dengan sistem ikonografi vektor SVG teknis berpresisi tinggi.
  - Menstandarkan hierarki tipografi menggunakan keluarga font sans-serif modern untuk antarmuka pengguna dan font *monospace* (`tabular-nums`) untuk parameter biofisika, koordinat 3D, rumus kimia, serta sekuens nukleotida.

---

## [1.0.0] - 2026-10-24

### Ditambahkan (Added)
- **Mesin Visualisasi Kristalografi DNA 3D**:
  - Pemodelan 3D heliks ganda DNA berdasarkan koordinat kristalografi sinar-X PDB ID: 1BNA (Dickerson et al., 1982) dan model Watson-Crick.
  - Tiga konformasi alotropik: **B-DNA** (fisiologis kanan), **A-DNA** (terdehidrasi kompak), dan **Z-DNA** (heliks kidal zigzag).
  - Empat mode representasi ilmiah: **Bio-Illustrative**, **CPK Space-Filling**, **Ball & Stick**, dan **Coulombic Surface Map**.
  - Simulasi fenomena & lesi molekuler: **Normal**, **Metilasi Epigenetik (5-mC)**, **Dimer Timin (CPD)** akibat radiasi UV, dan **Interkalasi Obat Kanker**.
  - Editor sintesis sekuens nukleotida kustom (hingga 24 pb) dengan preset bioinformatika dan kalkulasi metrik termodinamika *real-time* (Kadar GC, titik leleh $T_m$, total ikatan hidrogen).
  - Simulasi biofisika dinamika termal 37°C (*Brownian motion*), lapisan solvasi air (*Spine of Hydration*), ion pelindung $\text{Mg}^{2+}$, serta animasi dekonstruksi untai (*Unzip* & *Exploded View*).

---

## [2.0.0] - 2026-12-22

### Dirombak & Ditingkatkan (Changed / Added)
- **Modularisasi Total Arsitektur Three.js & UI**: Memecah `DnaCanvas.tsx` (5.778 baris) menjadi modul `src/three/*` (`DnaEngine`, `dnaBuilder`, `dnaGeometries`, `materials`, `pbrTextures`, `cameraController`, `vrRig`, `xrInput`) dan memecah `ControlsPanel.tsx` ke `src/components/controls/*` + `VrHudOverlay.tsx`.
- **Optimalisasi Lintas Perangkat (Desktop, Tablet, HP)**: Profil kualitas `Auto / Ultra / Sedang / Ringan`, **Adaptive DPR**, *lazy render mode*, `BufferGeometryUtils.mergeGeometries`, `InstancedMesh`, laci *tablet* otomatis terlipat, *bottom sheet* HP dengan gestur *swipe-down*, breakpoint *mobile landscape*, area sentuh ≥40px, input anti-zoom iOS, serta `prefers-reduced-motion`.
- **Anotasi 3D Direct-DOM**: Menghapus *re-render storm* React 60–120 Hz dengan pembaruan `transform`/`opacity` DOM langsung dari `DnaEngine`.
- **Akurasi Ilmiah & Fitur Bioinformatika Baru**:
  - Koreksi sudut puntir kristalografi B-DNA (`34.29°`), A-DNA (`32.73°`), Z-DNA (`-30.0°`).
  - Kiralitas D-deoksiribosa benar (rotasi dyad, menghapus `scale.x = -1`).
  - Panjang model 3D tepat sesuai input sekuens pengguna (`4–48 pb`).
  - Tekukan geometris `30°` sejati untuk lesi Dimer Timin (CPD).
  - Termodinamika *nearest-neighbor* **SantaLucia (1998)** + koreksi `[Na⁺]`/`[Mg²⁺]` & simulasi **Denaturasi (Melting)** berbasis suhu.
  - Simulasi **Replikasi DNA** (cincin helikase & untai baru) dan perbaikan mode **Exploded** (pita tulang punggung ikut meledak radial tanpa *tween* duplikat).
  - **Importer `.PDB` Asli** (drag-drop lokal + ambil langsung dari RCSB: `1BNA`, `1D66`, `1ZF1`, `1DCG`).
  - Ekspor `.PDB` patuh spesifikasi (`DD-MMM-YY`, `HETATM` untuk `5CM`/`ETH`/`MG`/`HOH`, dan rekaman `CONECT`).
  - Pewarnaan elektrostatik Coulomb (ESP) kontinu & klik inspeksi aktif di seluruh mode.
- **Perbaikan Bug & Ketahanan**:
  - Isolasi material per-basa sehingga filter `A/T/G/C/backbone/hbond` tidak lagi merusak opacity atom di basa lain.
  - Perbaikan *billboarding world-space* ring VR/hand-tracking, *race condition* `requestSession`, *strict pair matching* di game CRISPR, ledakan partikel penyembuhan 3D, `localStorage` *high score*, `ErrorBoundary`, `webglcontextlost`, pembersihan penuh memori WebGL, dan `noUnusedLocals`/`noUnusedParameters` aktif di `tsconfig.json`.

---

## [2.1.0] - 2026-12-22

### Ditingkatkan (Added / Changed)
- **Animasi Transisi Halus di Semua Perubahan Bentuk & Representasi**:
  - **Unzip Resleting Progresif**: Membuka pasangan basa satu per satu secara berurutan dengan lekukan garpu Y dinamis, ikatan hidrogen putus disertai percikan mikro, dan animasi menutup terbalik (*reverse-zip*) saat kembali ke `Utuh`.
  - **Replikasi Semikonservatif (Tanpa Cincin Donat)**: Menghapus `helicaseRing` torus dan menggantinya dengan animasi DNA pecah memisah menjadi dua garpu, nukleotida komplementer baru terbang masuk & berpasangan otomatis, serta pertumbuhan dua pita tulang punggung baru bercahaya.
  - **Morphing Konformasi Langsung (`B ↔ A ↔ Z`)**: Transisi *live in-place* tanpa rebuild (sudut puntir kanan `+34.29°` berputar melewati datar menuju kiri `-30.0°`), didukung **pita tulang punggung spline dinamis** berbasis `InstancedMesh` Catmull-Rom yang selalu menempel di setiap pasangan basa.
  - **Transisi Kondisi Lesi**: Efek *pop-in* gugus metil `5-mC`, tekukan halus `0° → 30°` untuk CPD, dan *slide-in* molekul interkalator disertai pemanjangan celah.
  - **Cross-Fade & Scale Morph Representasi (`BIO ↔ CPK ↔ B&S ↔ ESP`)**: Menggunakan dua *material bank* ringan (berbagi tekstur PBR) untuk *fade* dan *morph* mulus sambil mempertahankan pose animasi aktif, diikuti pembuangan `InstancedMesh` & buffer GPU lama setelah transisi selesai.

---

## [2.2.0] - 2026-12-22

### Ditambahkan (Added)
- **Mode Belajar Interaktif Ramah Siswa SMA (`src/data/studyContent.ts`, `src/components/study/*`)**:
  - Menjadikan **Mode Belajar** sebagai tampilan awal (*default*) dengan bahasa sederhana dan sakelar instan **`Belajar | Mode Lab`** (disimpan di `localStorage` kunci `genos_app_mode`) tanpa menghapus satu pun fitur **Mode Lab**.
  - **5 Misi Terpandu** (`STUDY_LESSONS`): pengenalan struktur tangga DNA, aturan pasangan basa Chargaff, ritsleting ikatan hidrogen (`unzip`), replikasi semikonservatif (`fragmen Okazaki`), dan efek sinar UV (`dimer timin / CPD`).
  - **Tab `Coba Sendiri` & Kartu Analogi Ketuk 3D**: Mendukung 17 kartu penjelasan ramah siswa (`A`, `T`, `G`, `C`, `backbone`, `hbond`, `methylation`, `thymine_dimer`, `intercalator`, `ion_mg`, `water_hydration`, atom `C/N/O/P/H`, serta `electrostatic`/ESP).
  - **Kuis Interaktif 5 Soal (`StudyQuiz.tsx`)**: Pilihan ganda dengan umpan balik instan, penjelasan singkat, dan skor akhir.
  - **Tampilan Khusus HP (`MobileStudyShell.tsx`)**: Tanpa *backdrop* gelap, `mob-study-info-toast` ringkas di atas, tab navigasi 3 kolom (`Pelajaran` / `Coba` / `Kuis (5)`), tombol `Putar` & mode `Muatan`, serta pergeseran kamera otomatis (`setViewOffset`) agar model 3D tetap terlihat utuh.

### Diperbarui (Changed)
- **Lingkungan 3D Cerah Sejuk & Tema Kaca Bening ala iOS di Mode Belajar (`DnaEngine.ts`, `materials.ts`, `index.css`)**:
  - **Sky-Mint Daylight Bio-Studio (`sceneTheme: 'study'`)**: Transisi halus `~0.65s` dari ruang lab gelap menuju kubah gradien biru-langit pastel ke putih-mint lembut (`#9bd4ff → #cceeff → #e4f8f5 → #c7f0e6`), pencahayaan studio lembut dengan pantulan mint dari bawah, *orbs* & partikel aqua pastel (*NormalBlending*), penyesuaian `toneMappingExposure`, serta peredaman *bloom* otomatis agar DNA tetap tajam dan tidak silau. Otomatis kembali gelap imersif saat masuk **VR**.
  - **Kalibrasi Kontras Material Mode Terang (`setStudyThemeBlend`)**: Mempertegas ikatan hidrogen, atom `H`, air `H₂O`, dan pita *backbone* di atas latar cerah agar mudah diamati siswa.
  - **Tema *iOS Smooth Frosted Glass* (`.theme-study`)**: Seluruh header, panel belajar, kartu info ketuk, strip aksi mobile, dock 3 kolom, kuis, bilah progres transisi, anotasi 3D, toast, dan modal panduan menggunakan kaca buram bening (`backdrop-filter: blur(15px) saturate(185%)`, opacity tipis `0.28–0.14`, *specular rim*, teks slate gelap `#071b2d` dengan halo halus agar tetap tajam).
  - **Menu Pilihan Mode Interaktif (`ModeSelectModal.tsx`)**: Layar pilihan awal sebelum masuk ke DNA 3D (di atas heliks 3D hidup) dengan dua kotak (**Mode Belajar** & **Mode Lab**). Memilih salah satu kotak langsung mempratinjau perubahan tema modal dan lingkungan 3D secara *real-time* sebelum menekan tombol masuk (mendukung panah keyboard `←/→` & `Enter`).

---

## [2.3.0] - 2026-12-23 (Fase 1 Roadmap)

### Ditambahkan (Added)
- **Simulasi Dogma Sentral (`DNA → mRNA → Asam Amino`)**:
  - **Tabel Kodon Lengkap (`src/science/geneticCode.ts`)**: 64 kodon standar mRNA lengkap dengan nama asam amino Bahasa Indonesia, kategori kimia (`Start`, `Stop`, `Nonpolar`, `Polar`, `Basa (+)`, `Asam (−)`), konverter DNA pengkode/cetakan → mRNA (`T→U`), dan 3 preset gen mini (`Gen Mini`, `Peptida Cepat`, `Rantai Polar`).
  - **Animasi Transkripsi 3D (`src/three/dnaBuilder.ts`, `materials.ts`)**: Gelembung transkripsi lokal (`~5–6 pb`) yang bergerak naik sepanjang heliks sambil menutup kembali di belakangnya, menyusun untai **mRNA tunggal** berpita **ungu** dengan basa **Urasil (`U`)** magenta-pink, ikatan hidrogen hibrida sementara, lalu melepaskan ujung `5′` mRNA keluar secara bebas.
  - **Tab `Dogma` Interaktif (`src/components/study/CentralDogmaPanel.tsx`)**: Latihan menyusun huruf mRNA (`A/U/G/C`) dengan koreksi langsung, tombol *Isi Otomatis & Lihat Protein*, serta kartu triplet kodon → asam amino untuk Desktop, Tablet, maupun HP.
  - **Misi 6 (`studyContent.ts`)**: *Dari DNA ke Protein (Dogma Sentral)* beserta kartu info 3D **`U` (Urasil)** dan **`mrna` (Untai mRNA)** di kedua mode (`Belajar` & `Lab`), serta tombol **`Transkripsi`** di `StructureTab` dan `MobileShell` Mode Lab.

---

## [2.4.0] - 2026-12-23 (Fase 2 Roadmap)

### Ditambahkan (Added)
- **Mini-Game Susun Pasangan Basa (*Base Builder*) langsung di 3D (`BaseBuilderGame.tsx`, `dnaBuilder.ts`)**:
  - Pilihan panjang `6 / 8 / 10 / 12 pb` menampilkan 1 untai induk utuh (`s1`) + slot kosong di untai pasangan (`s2`).
  - Setiap tebakan benar meluncurkan basa 3D `s2` menempel halus, menumbuhkan `2` (`A=T`) atau `3` (`G≡C`) ikatan hidrogen bertahap, serta memanjangkan pita tulang punggung pasangan (`rib2`/`rail2`).
  - Setiap tebakan salah memicu getaran mikro lembut di kartu & slot aktif 3D disertai petunjuk ilmiah singkat.
  - Menghitung akurasi %, *streak*, menyimpan rekor di `localStorage` (`genos_base_builder_best`), dan otomatis mengembalikan DNA utuh saat berpindah tab atau masuk **Mode Lab**.
  - Terintegrasi di tab **`Rakit`** pada **Mode Belajar** desktop/tablet (5 tab) maupun HP (dock 5 kolom tanpa *backdrop* gelap).

---

## [2.5.0] - 2026-12-23 (Fase 3 Roadmap)

### Ditambahkan (Added)
- **Simulasi Perbaikan DNA 3 Tahap (NER / *Nucleotide Excision Repair*)**:
  - Saat berpindah dari **`thymine_dimer` → `normal`**, DNA menjalankan animasi berurutan: potong/eksisi 2 basa T rusak → luruskan sumbu heliks `30° → 0°` → tambal kembali T normal dan pulihkan ikatan hidrogen (`TransitionProgressBar` menampilkan tiap tahap).
  - Tombol langsung **`Beri Sinar UV`** dan **`Perbaiki DNA (NER)`** ditambahkan pada **Misi 5** (desktop & HP) serta tab **`Coba`**.
- **Bank Kuis Dinamis 18 Soal + Soal Generatif (`studyContent.ts`, `StudyQuiz.tsx`)**:
  - Pilihan **`5 Soal`** atau **`10 Soal`** acak per sesi lengkap dengan soal generatif urutan DNA komplemen & transkripsi mRNA acak.
  - Menyimpan skor kuis terbaik (`genos_quiz_best_pct`) dan daftar misi selesai (`genos_study_missions_done`) di `localStorage`.
- **Kartu Bukti Belajar PNG (`src/utils/studyCertificate.ts`)**:
  - Unduhan kartu `1200×675` PNG bergaya *sky-mint glass* berisi nama siswa (opsional), predikat, jumlah misi selesai, skor terbaik kuis, dan rekor *Base Builder*.

---

## [2.6.0] - 2026-12-23 (Fase 4 Roadmap)

### Ditambahkan (Added)
- **Mode Guru Tersembunyi (`?guru=1` / `Shift + G` / tautan halus `Akses Guru`)**:
  - UI siswa tetap 100% bersih tanpa tombol guru.
  - **Shareable URL (`src/utils/shareState.ts`)**: Tombol **`Salin Link`** (desktop/HP Mode Belajar & `ExportTab` Mode Lab) membuat tautan siswa **tanpa `guru=1`** yang langsung membuka konformasi, proses, kondisi, sekuens, gaya render, dan misi yang disiapkan guru (melewati `ModeSelectModal`).
  - **Mode Presentasi / Proyektor**: Mengaktifkan *Fullscreen API*, memperbesar skala teks & anotasi 3D (`.is-presentation`), menampilkan toolbar presentasi mengambang, dan mendukung navigasi *clicker* (`ArrowRight`/`PageDown`/`ArrowLeft`/`PageUp`/`Escape`).

---

## [2.7.0] - 2026-12-23 (Fase 5 Roadmap)

### Ditambahkan (Added)
- **Palet Ramah Buta Warna *Okabe-Ito* (`materials.ts`, `DnaEngine.ts`)**:
  - Toggle **`Palet Ramah Warna`** mengubah warna 3D `A/T/G/C/U` (termasuk DNA, mRNA, dan nascent strand) serta variabel warna CSS legenda secara instan.
- **Kontrol Transparansi Kaca (`Bening / Sedang / Jelas`)**:
  - Pilihan tingkat kebeningan kaca ala iOS di tab `Coba` **Mode Belajar** (desktop & HP), disimpan otomatis di `localStorage` (`genos_glass_level`).

### Dihapus (Removed)
- Menghapus efek suara sintetis & baca-keras TTS (`studyAudio.ts`, tombol `Dengar/Stop`, dan toggle `Efek Suara`) agar tidak terdengar robotik.

---

## [2.8.0] - 2026-12-23 (Fase 6 Roadmap)

### Ditambahkan (Added)
- **Dual Helix Split View (`DnaEngine.ts`, `CompareOverlay.tsx`)**:
  - Perbandingan berdampingan sinkron menggunakan **1 `WebGLRenderer`** (`setViewport` + `setScissor`, hemat memori di HP/tablet): **`B vs Z-DNA`**, **`B vs A-DNA`**, dan **`Normal vs Dimer Timin UV`**.
  - Menyesuaikan skala otomatis di HP *portrait* agar kedua heliks vertikal muat utuh, serta menghormati *Mode Belajar* terang, *Mode Lab* gelap, *Palet Ramah Warna*, dan mode render aktif.
  - Tersedia di tab **`Coba`** Mode Belajar (desktop & HP) serta tab **`Struktur`** Mode Lab, disertai lencana label kaca kiri/kanan dan tombol **`Tutup Bandingkan`**.

---

## [2.9.0] - 2026-12-23 (Lab Mutasi, Sorot Kodon 3D, Anti-Overlap & Fase 7)

### Ditambahkan (Added)
- **Lab Mutasi Titik (`src/science/geneticCode.ts`, `CentralDogmaPanel.tsx`)**:
  - Subtab baru **`3. Mutasi`** untuk mengganti 1 basa DNA secara langsung dan mendiagnosis **Silent**, **Missense** (lengkap dengan tombol **`Demo Sel Sabit` `GAG → GUG`**), **Nonsense (STOP dini)**, atau **Readthrough**.
- **Sorot Kodon 3D Real-Time (`dnaBuilder.ts`, `DnaEngine.ts`)**:
  - Mengklik kartu triplet di subtab **`2. Kodon`** memperbesar & memfokuskan kamera ke 3 pasang basa terkait langsung di model DNA 3D (dna + mRNA).
- **Anotasi 3D Anti-Tumpuk (`DnaEngine.ts`)**:
  - Relaksasi vertikal cepat di `projectAnnotationsDirect()` sehingga label `Major/Minor Groove`, pasangan basa, dan `5′/3′` tidak saling menimpa di layar desktop maupun HP.
- **Fase 7 — PWA Offline & Ekspor 3D `.GLB` / `.STL`**:
  - `public/icon.svg`, `public/manifest.webmanifest`, `public/sw.js` (terdaftar otomatis hanya saat produksi di `src/main.tsx`).
  - `src/three/exporters.ts` dengan *baking* otomatis `InstancedMesh` → `Mesh` agar ekspor `.GLB` (AR / PowerPoint / Blender) dan `.STL` (cetak printer 3D) utuh di semua mode render.

### Diperbaiki Setelah Audit Visual Chrome DevTools (`v2.9.1`)
- **0 Error, 0 Warning, 0 DevTools Issue** di desktop `1440×900` maupun mobile `390×844`:
  - Menghapus `208` warning `THREE.Material: parameter '...' has value of undefined` di tier mobile/medium/low (`src/three/materials.ts`).
  - Menambahkan atribut `id`/`name` pada seluruh input kontrol (`StructureTab`, `OpticsTab`, `BiophysicsTab`, `StudyQuiz`, `StudyOverlay`).
  - Auto-collapse sidebar kiri saat masuk **Dual Helix Split View** (Mode Belajar & Mode Lab) agar kedua heliks & lencana 100% terlihat jelas.
  - Memberi latar kaca buram (*frosted pill*) pada label anotasi 3D (terang di Mode Belajar, gelap di Mode Lab), memperluas jarak anti-tumpuk, serta menyembunyikan anotasi saat mode **Rakit**, fokus **Kodon**, dan **Split View**.
  - Mengganti partikel latar kotak menjadi *soft circular bokeh*, memperbesar skala Dual Helix di HP *portrait*, merapikan grid `2×2` preset `Dogma`, menambah efek *fade* tepi kanan pada area *scroll* horizontal, mencegah kebocoran klik panel ke raycast WebGL, dan memperbarui teks kartu `ModeSelectModal` (`6 misi`, `5/10 soal`).

### Diperbaiki pada Audit Rasio & Clipping (`v2.9.2`)
- **Dual Helix Split View Akurat di Semua Rasio (`DnaEngine.ts`, `index.css`)**:
  - Memperbaiki `camera.setViewOffset(hw, h, ...)` pada setengah layar *split view* agar rasio proyeksi tetap presisi, serta mereset fokus kodon & skala kamera otomatis saat masuk mode bandingkan.
  - Memperbaiki urutan CSS *media query* sehingga tombol **`Tutup Bandingkan`** pada HP *landscape* (`844×390`) tampil ringkas di bawah (`top: auto !important`), tidak lagi melar vertikal.
  - Mengkalibrasi jarak & *offset* lencana **`B-DNA` / `Z-DNA`** di HP *landscape* (`top: calc(62px + var(--sat))`), laptop pendek (`1280×720`), dan HP *portrait*.
- **Penyesuaian Framing Tablet & HP Kompak (`DnaEngine.ts`, `DnaCanvas.tsx`, `StudyOverlay.tsx`, `MobileStudyShell.tsx`, `index.css`)**:
  - Menambahkan *horizontal camera offset* otomatis pada tablet (`820×1180`) saat panel kiri terbuka agar DNA bergeser rapi ke ruang kosong kanan.
  - Merapatkan padding **`ModeSelectModal`**, panel **`Misi`**, dan tab **`Dogma`** di `360×640` & `844×390` tanpa *vertical overflow*, menaikkan posisi vertikal DNA pada `Dogma` `360×640` (`bottomFraction: 0.54`), serta menyesuaikan skala DNA otomatis (`0.76`) pada *bottom sheet* HP kompak agar ujung bawah DNA tidak tertutup kartu.
  - Menurunkan `aside` pada HP *landscape* ke `top: calc(56px + var(--sat))` agar tidak menyelip di bawah header, serta menghilangkan scrollbar tipis `12px` yang tidak perlu pada panel `Inspektor` di `1440×900`.

---

## [2.10.0] - 2026-12-23 (Mode Lab #1: Kurva Leleh SantaLucia/Owczarzy & Heatmap ΔG°₃₇)

### Ditambahkan (Added)
- **Grafik Kurva Leleh Interaktif & Heatmap Stabilitas Dinukleotida (`src/components/controls/MeltingCurveChart.tsx`, `BiophysicsTab.tsx`)**:
  - Kurva SVG *real-time* yang memplot fraksi terdenaturasi dua-keadaan van 't Hoff **`α(T)`** (`0–100%`) dan puncak diferensial UV-260 **`dα/dT`** (`K⁻¹`) beserta penanda garis **`Tₘ`** dan kursor suhu aktif yang dapat diklik/digeser langsung (*pointer capture*, mendukung mouse & layar sentuh) untuk memicu denaturasi 3D.
  - Ringkasan KPI termodinamika (`ΔH°`, `ΔS°ₑff`, `ΔG°₃₇`, `Tₘ (1M Na⁺)`), lencana rezim garam **Owczarzy (2004/2008)** (`Na⁺` / `Campuran` / `Mg²⁺`), rasio ion **`R = √[Mg²⁺]/[Na⁺]`**, konsentrasi **`Cₜ = 0.5 µM`**, serta lencana **`C₂ Palindromik`** untuk dupleks *self-complementary* (mis. `1BNA`).
  - ***Heatmap* Stabilitas Dinukleotida `ΔG°₃₇` (1 M Na⁺)** berurutan sepanjang sekuens (`5′-XY-3′`, skala warna `-0.58` hingga `-2.24 kcal/mol`) lengkap dengan panel detail klik/hover untuk `ΔH°`, `ΔS°`, dan `ΔG°₃₇` per langkah *nearest-neighbor*.

### Diperbaiki / Ditingkatkan Secara Ilmiah (Scientific Accuracy)
- **Pembaruan Mesin Termodinamika (`src/science/thermodynamics.ts`, `src/types/dna.ts`)**:
  - Inisiasi per-ujung eksak **SantaLucia (1998)** *PNAS* 95:1460 Tabel 1 (`G·C`: `ΔH° = +0.1`, `ΔS° = −2.8`; `A·T`: `ΔH° = +2.3`, `ΔS° = +4.1`), koreksi simetri `C₂` (`ΔS° = −1.4`), dan seluruh 10 parameter *nearest-neighbor* terverifikasi (akurasi `±0.01 kcal/mol` vs Tabel 1).
  - Koreksi garam 3-rezim **Owczarzy (2004 Pers. 22 & 2008 Pers. 16, 18–20)** (sesuai Biopython `saltcorr=7`) menggantikan aproksimasi linier lama; teruji kontinu pada batas `R = 0.22` (`52.2°C` vs `52.3°C`).
  - Persamaan kesetimbangan van 't Hoff eksak `x·α² + α − 1 = 0` (`α(Tₘ) = 0.500` eksak), menggantikan kurva logistik heuristik, serta probabilitas leleh lokal per pasangan basa berbasis `ΔG°₃₇,ij` asli dan *terminal fraying*.
- **Audit Visual Chrome DevTools (`0` Error, `0` Warning, `0` Issue)**:
  - Terverifikasi pada desktop `1440×900` dan mobile `390×844` (termasuk status meter denaturasi dinamis `Dupleks Utuh` / `Transisi Leleh` / `Terdenaturasi` serta gradasi tepi kanan *heatmap* horizontal).

---

## [2.11.0] - 2026-12-23 (Mode Lab #2: Alat Ukur Jarak & Sudut 3D `Å` / `nm`)

### Ditambahkan (Added)
- **Mesin Pengukuran 3D Terkalibrasi (`src/three/measurementTool.ts`, `src/three/DnaEngine.ts`, `src/three/dnaBuilder.ts`)**:
  - Mode **`Jarak (2)`** (`A ↔ B`) dan **`Sudut (3)`** (`∠ABC` dengan vertex `B`), lengkap dengan pin 3D (`A` cyan, `B` amber, `C` emerald), batang penggaris + *end-ticks*, busur sudut 28-segmen + *wedge* transparan, serta proyeksi *direct-DOM* tanpa *re-render* React per frame.
  - Konversi ganda yang akurat: untuk berkas **`.PDB`** menggunakan faktor skala eksak `1 / scaleFactor` dari koordinat kristal asli; untuk model sintetis **B/A/Z-DNA** menggunakan kalibrasi radial (`radiusAngstrom / radius`) & aksial (`riseAngstrom / heightStep`) terverifikasi.
  - 3 penggaris referensi sekali klik pada DNA sintetis: **`Diameter P–P`**, **`Rise (1 pb)`**, dan **`Pitch (1 putaran)`** (teruji eksak: B `20.0 / 3.38 / 35.49 Å`, A `23.0 / 2.56 / 28.16 Å`, Z `18.0 / 3.71 / 44.52 Å`).
- **UI Pengukuran Mode Lab (`src/components/controls/MeasurementSection.tsx`, `src/components/MeasurementOverlay.tsx`)**:
  - Terintegrasi di **Biofisika → `04. Pengukuran 3D (Jarak & Sudut)`** pada desktop maupun mobile Mode Lab, dilengkapi *toggle* satuan **`Å` / `nm`**, *chip* label atom/basa (termasuk nama atom `.PDB` `name · chain:resSeq`), HUD status ringkas di atas kanvas, serta tabel **Acuan Kristalografi** (`Saenger 1984; Drew & Dickerson 1981`).

### Diperbaiki Setelah Audit Visual Chrome DevTools
- **Filter Raycast Objek Tersembunyi (`src/three/DnaEngine.ts`)**: Mencegah *raycast* menangkap mesh tersembunyi (seperti `mrna #9` saat di luar mode transkripsi) dengan memeriksa rantai visibilitas leluhur (`cur.visible`) dan opasitas material (`>= 0.08`).
- **Bebas Tabrakan Label (`src/App.tsx`, `src/three/DnaEngine.ts`)**: Menyembunyikan label anotasi statis (`AnnotationsOverlay`) secara otomatis selama mode pengukuran aktif agar pin `A/B/C`, penggaris, dan nilai `Å / nm / °` tampil bersih.

---

## [2.12.0] - 2026-12-23 (Mode Lab #3: Bioinformatika, Pulau CpG & Enzim Restriksi REBASE)

### Ditambahkan (Added)
- **Mesin Analisis Bioinformatika (`src/science/bioinformatics.ts`)**:
  - Komposisi basa `%A / %T / %G / %C`, **`GC Skew`**, **`AT Skew`**, rasio **`Purin / Pirimidin`**, dan komplemen balik `5′→3′`.
  - Analisis **Pulau CpG (Gardiner-Garden & Frommer, 1987)** dengan `N_CpG`, `Expected`, rasio `Obs/Exp`, dan label transparan (`Kaya CpG (Pola CGI < 200 pb)` untuk oligomer `4–48 pb` beserta catatan kriteria formal `≥ 200 pb`).
  - **9 enzim restriksi palindromik REBASE/NEB**: `EcoRI`, `BamHI`, `HindIII`, `PstI`, `EcoRV`, `TaqI`, `HpaII`, `MspI`, dan `HaeIII` lengkap dengan posisi potong, tipe ujung (`5′ overhang`, `3′ overhang`, `Blunt end`), ukuran fragmen dsDNA linier, serta sensitivitas metilasi `5-mC` (`HpaII` terblokir `CᵐCGG` vs isoskizomer `MspI` tetap memotong).
- **Sorot Situs 3D & UI Mode Lab (`src/components/controls/BioinformaticsSection.tsx`, `StructureTab.tsx`, `DnaEngine.ts`, `dnaBuilder.ts`)**:
  - Seksi baru **`06. Bioinformatika & Enzim Restriksi`** di tab **Struktur** (desktop & mobile Mode Lab) lengkap dengan tombol **`Demo MCS`** (`28 pb`: `EcoRI`, `BamHI`, `HindIII`, `HpaII`, `MspI`, `TaqI`).
  - Mengklik situs enzim atau *chip* `CG` memperbesar & menyorot rentang pasangan basa terkait (`highlightedPairRange`) langsung pada model DNA 3D, serta menyembunyikan anotasi statis sementara agar fokus jelas.

### Diperbaiki
- **Akurasi Deskripsi Preset (`src/data/dnaData.ts`)**: Mengoreksi deskripsi preset `CpG Island (20 pb)` dari `95% GC` menjadi `100% GC` agar konsisten dengan komposisi aktual `CGCGCGGCCGCGCGCGGCGC`.
- **Reset Sorotan Rentang (`src/App.tsx`)**: Menghapus `highlightedPairRange` secara otomatis saat mengganti sekuens atau masuk mode Split View.

---

## [2.13.0] - 2026-12-23 (Mode Lab #4: Sinkronisasi Paritas Desktop/Mobile & Pembersihan)

### Ditambahkan / Disinkronkan
- **Indeks Komponen Lengkap 18/18 (`src/data/dnaData.ts`, `src/components/InspectorPanel.tsx`)**: Menambahkan **`U` (Urasil RNA)** dan **`mRNA` (Pita mRNA)** ke `QUICK_INSPECTOR_COMPONENTS` serta mengganti angka statis `(16)` menjadi dinamis `({QUICK_INSPECTOR_COMPONENTS.length})`.
- **Palet Ramah Buta Warna `Okabe-Ito` di Mode Lab (`src/components/controls/OpticsTab.tsx`, `ControlsPanel.tsx`, `MobileShell.tsx`, `App.tsx`)**: Kini tersedia tombol **`Palet Buta Warna (Okabe-Ito)`** di tab **Optik/VR** pada desktop maupun mobile Mode Lab.
- **Paritas Penuh `MobileShell` Mode Lab (`src/components/mobile/MobileShell.tsx`)**: Menambahkan **`Perbandingan Split View` (`B vs Z`, `B vs A`, `Normal vs UV`)** pada tab **Sekuens** mobile dan menampilkan seluruh **18** komponen pada *quick-strip* **Inspek** (sebelumnya terpotong 11).

### Dihapus & Diperbaiki
- **Pembersihan Kode Tak Terpakai**: Menghapus `src/components/MobileDock.tsx` (0 impor di seluruh proyek).
- **Auto-Framing Sekuens Panjang (`src/three/DnaEngine.ts`)**: Menyesuaikan jarak kamera otomatis untuk sekuens `> 20 pb` (mis. `poly(dG-dC) 24 pb` & `Demo MCS 28 pb`) saat mengganti sekuens maupun menekan `Reset Kamera` agar seluruh heliks tetap berada rapi di antara header dan bar bawah.

---

## [2.14.0] - 2026-12-23 (Mode Lab #5: Bidang Potong Penampang 3D `THREE.Plane`)

### Ditambahkan (Added)
- **Bidang Potong Penampang 3D Real-Time (`src/three/DnaEngine.ts`, `src/types/dna.ts`, `src/three/types.ts`)**:
  - Bidang potong `THREE.Plane` yang terikat pada orientasi lokal `dnaContainer` sehingga tetap sejajar saat DNA diputar atau diamati dari atas/bawah, lengkap dengan *guide slab* transparan + bingkai cyan tipis.
  - Mendukung 3 sumbu ortogonal (**`Aksial (Y)`**, **`Sagital (X)`**, **`Koronal (Z)`**), *slider* posisi **`5%–95%`**, **`Balik Sisi`**, dan **`Reset 50%`**, serta bekerja pada model sintetis **B/A/Z-DNA** maupun struktur kristal **`.PDB`**.
  - Terintegrasi mulus dengan sapuan transisi representasi (`clip_scan`): irisan pengguna otomatis aktif kembali setelah transisi `BIO / CPK / B&S / ESP` selesai, dan *raycast* otomatis mengabaikan atom di sisi yang terpotong.
- **Kontrol Mode Lab Desktop & Mobile (`src/components/controls/OpticsTab.tsx`, `ControlsPanel.tsx`, `MobileShell.tsx`, `DnaCanvas.tsx`, `App.tsx`)**:
  - Seksi baru **`05. Potongan Penampang 3D`** di tab **Optik/VR** pada desktop maupun mobile Mode Lab.
  - Label anotasi statis (`AnnotationsOverlay`) otomatis disembunyikan selama irisan 3D aktif agar tidak ada label mengambang di area yang sudah terpotong.

---

## [2.14.1] - 2026-12-23 (Perbaikan Mode Lab di Flipbook / Viewport Pendek)

### Diperbaiki (Fixed)
- **Panel `Kontrol` & `Inspektor` Mode Lab Terkunci di Luar Layar (`app/src/index.css`, `app/src/App.tsx`)**:
  - Di viewport *landscape* pendek dengan lebar `> 768px` dan tinggi `≤ 540px` (umum pada embed `<iframe>` flipbook seperti `800×480`, `900×500`, `960×540`, maupun ponsel *landscape* `844×390`), aturan CSS `@media (max-height: 540px) and (orientation: landscape)` sebelumnya memaksa `transform: translateX(±110%) !important` kecuali terdapat kelas `.drawer-open` — padahal tombol `Kontrol`, `Inspektor`, dan klik objek 3D pada lebar `> 768px` hanya mengubah kelas `.desktop-collapsed`.
  - Memperbaiki aturan CSS agar state `.desktop-collapsed` berfungsi normal pada viewport desktop/tablet/flipbook, membatasi perilaku *side-drawer* khusus VR mobile ke `@media (max-width: 768px) and (max-height: 540px) and (orientation: landscape)`, serta mengaktifkan mode satu-panel otomatis (`isSinglePanelViewport()`) dan auto-collapse awal saat `height ≤ 540px`.
- **Pergeseran Kamera & Batas Anotasi 3D Dinamis di Mode Lab (`app/src/three/DnaEngine.ts`, `app/src/components/DnaCanvas.tsx`, `app/src/App.tsx`)**:
  - Menambahkan `sideOffsetDir` agar DNA otomatis bergeser ke sisi layar yang kosong ketika `Kontrol` (kiri) atau `Inspektor` (kanan) dibuka di viewport sempit/flipbook.
  - Menambahkan `annotationInsets` dinamis agar label anotasi 3D tidak lagi terpotong atau tertutup di belakang panel `Inspektor` (seperti pada `1280×720` dan `1185×700`).
- **Perapian Header Mode Lab & Grid Inspektor (`app/src/index.css`)**:
  - Menambahkan `white-space: nowrap` & penyesuaian ukuran kompak (`≤ 440px`) pada `.mob-status-pill` agar badge `B-DNA · 16 pb` tetap rapi satu baris pada ponsel `390×844`.
  - Menyembunyikan `.tier-chip` FPS di `≤ 980px` agar judul header tidak terpotong di tengah lencana.
  - Menambahkan `minmax(0, 1fr)` dan `min-width: 0` pada `.inspector-directory-grid` / `.inspector-dir-btn` / `.dir-label` agar teks nama komponen panjang elipsis rapi di panel lebar `300px`.
- **Bump Cache Service Worker (`app/public/sw.js`)**: Memperbarui `CACHE_NAME` ke `genos-dna3d-v2.14.1` dan membangun ulang bundle produksi statis.
