# ROADMAP Pengembangan — GEN-OS 3D Bio-Core (DNA 3D)

Dokumen ini mencatat rencana pengembangan lanjutan setelah rilis **v2.2.0** (Mode Belajar cerah *sky-mint*, tema kaca bening iOS, dan menu pilihan `ModeSelectModal`). Setiap fitur disusun bertahap agar tetap menjaga performa lintas perangkat (desktop, tablet, HP, WebXR) serta akurasi ilmiah.

---

## Ringkasan Fase Prioritas

| Fase | Fokus Utama | Dampak untuk Siswa/Guru | Estimasi |
| :--- | :--- | :--- | :--- |
| **Fase 1** | Dogma Sentral (DNA → mRNA → Asam Amino) | Sangat Tinggi (materi inti ujian SMA) | Menengah |
| **Fase 2** | Mini-Game Susun Pasangan Basa (A–T / G–C) | Sangat Tinggi (belajar aktif di 3D) | Menengah |
| **Fase 3** | Perbaikan DNA UV (NER), Bank Kuis & Sertifikat | Tinggi (menutup alur lesi & evaluasi) | Kecil–Menengah |
| **Fase 4** | Mode Guru: Shareable URL & Mode Presentasi | Tinggi (siap dipakai di kelas) | Kecil |
| **Fase 5** | Audio Halus, Web Speech & Palet Ramah Buta Warna | Menengah (aksesibilitas & retensi) | Kecil |
| **Fase 6** | Transkripsi Gelembung 3D & Split View (Dual Helix) | Tinggi (visual *wow-factor* sains) | Besar |
| **Fase 7** | PWA Offline & Ekspor `.GLB`/`.STL`/AR | Tinggi (install di HP & cetak 3D) | Menengah |

---

## Fase 1 — Simulasi Dogma Sentral (DNA → mRNA → Asam Amino) ✅ Selesai
Tujuan: Menunjukkan alur ekspresi gen lengkap secara bertahap dan sesuai kaidah biologi molekuler.

- [x] Buat tabel kodon genetik lengkap (`64` triplet mRNA → asam amino / `START` / `STOP`) di `src/science/geneticCode.ts`.
- [x] Tambahkan konverter sekuens DNA (`5'→3'`) menjadi untai pengkode, untai cetakan (`3'→5'`), mRNA (penggantian **T → U** / Urasil), serta daftar kodon dan asam amino.
- [x] Tambahkan visualisasi untai **mRNA tunggal** di `src/three/dnaBuilder.ts` (pita ribosa-fosfat warna ungu/cyan lembut + huruf `U` berbeda warna) yang tumbuh keluar saat mode transkripsi aktif.
- [x] Buat tampilan interaktif sederhana di **Mode Belajar** (`StudyOverlay` & `MobileStudyShell`):
  - Langkah 1: Buka sebagian pasangan basa DNA.
  - Langkah 2: Susun huruf mRNA (`A→U`, `T→A`, `G→C`, `C→G`).
  - Langkah 3: Sorot triplet kodon & tampilkan kartu rantai asam amino yang terbentuk (mis. `AUG → Metionin`).
- [x] Tambahkan 1 misi baru (**Misi 6: Dari DNA ke Protein**) di `src/data/studyContent.ts`.

---

## Fase 2 — Mini-Game Susun Pasangan Basa (*Base Builder*) ✅ Selesai
Tujuan: Membuat siswa langsung berlatih aturan Chargaff (`A=T`, `G≡C`) pada model 3D.

- [x] Tambahkan mode latihan rumpang (contoh: 6–12 pasangan basa ditampilkan sebagai 1 untai utuh + slot kosong di sisi pasangan).
- [x] Saat siswa memilih basa yang benar (`A`, `T`, `G`, atau `C`):
  - Basa 3D meluncur halus menempel ke slotnya.
  - 2 ikatan hidrogen (`A=T`) atau 3 ikatan hidrogen (`G≡C`) terbentuk bertahap.
  - Pita tulang punggung pasangan ikut memanjang.
- [x] Saat salah: getaran mikro lembut + penjelasan singkat mengapa tidak cocok (bukan efek *gamey* berlebihan).
- [x] Skor akurasi, *streak* beruntun, dan tombol main ulang (simpan rekor di `localStorage`).
- [x] Desain ringan tanpa *backdrop* gelap di HP agar slot DNA 3D tetap terlihat utuh.

---

## Fase 3 — Perbaikan DNA (NER), Bank Kuis Dinamis & Ringkasan Nilai ✅ Selesai
Tujuan: Melengkapi siklus kerusakan–perbaikan DNA dan memudahkan tugas/evaluasi kelas.

- [x] **Simulasi Perbaikan DNA (NER / Tabir Surya)**:
  - Lanjutan dari kondisi *Kena Sinar UV* (`thymine_dimer`).
  - Tombol **Perbaiki DNA** yang memicu animasi bertahap: potong segmen T–T rusak → luruskan sumbu heliks `30° → 0°` → pasang T normal kembali + bentuk ulang ikatan hidrogen.
- [x] **Bank Kuis Dinamis (15–20 soal)**:
  - Acak 5–10 soal per sesi dari bank soal yang mencakup struktur, Chargaff, replikasi, UV/mutasi, epigenetik, dan dogma sentral.
  - Tambahkan soal generatif berbasis urutan DNA acak (mis. *"Komplemen dari `ATGCCA` adalah?"*).
- [x] **Kartu Ringkasan Belajar / Unduh PNG**:
  - Menampilkan misi yang sudah selesai, skor terbaik kuis, dan skor *Base Builder*.
  - Tombol **Simpan Bukti Belajar (PNG)** lengkap dengan kolom nama siswa (opsional) untuk dikumpulkan ke guru.

---

## Fase 4 — Fitur Guru & Presentasi Kelas (Tersembunyi Khusus Guru) ✅ Selesai
Tujuan: Mempermudah guru menyiapkan materi sekali lalu membagikannya ke seluruh siswa tanpa memenuhi UI siswa.

- [x] **Akses Guru Tersembunyi**: Aktif hanya lewat **`?guru=1`**, pintasan keyboard **`Shift + G`**, atau tautan halus **`Akses Guru`** di menu awal.
- [x] **Shareable URL (Tautan Berbagi State)**:
  - Encode parameter penting ke query string (`?mode=study&conf=Z&proc=replication&cond=normal&seq=...&render=bio&mission=...`).
  - Parsing URL otomatis saat aplikasi dimuat (langsung membuka adegan yang disiapkan guru **tanpa** menyertakan `?guru=1` agar UI siswa tetap bersih).
  - Tombol **Salin Link** di `StudyOverlay` (dan `Link` di `MobileStudyShell`) serta tab `ExportTab` (**Mode Lab**) hanya muncul saat Akses Guru aktif.
- [x] **Mode Presentasi / Proyektor**:
  - Tombol layar penuh (*Fullscreen API*) + ukuran teks/anotasi lebih besar agar terbaca dari bangku belakang kelas.
  - Navigasi misi mendukung tombol panah keyboard / *wireless presenter clicker* (`ArrowRight` / `ArrowLeft` / `PageDown` / `PageUp` / `Escape`).

---

## Fase 5 — Aksesibilitas & Kenyamanan Visual ✅ Selesai
Tujuan: Meningkatkan kenyamanan belajar bagi beragam kondisi penglihatan dan layar perangkat.

- [x] **Palet Warna Ramah Buta Warna (*Colorblind-Safe*)**:
  - Tambahkan toggle **Palet Aman Warna** (mengacu pada skema *Okabe-Ito*) yang mengubah warna basa `A/T/G/C/U` di 3D sekaligus badge legenda di UI.
- [x] **Kontrol Transparansi Kaca (Opsional)**:
  - Pilihan singkat *Bening / Sedang / Jelas* untuk kaca di **Mode Belajar** jika perangkat siswa punya layar redup atau preferensi kontras tinggi.
- [ ] ~~Efek Audio & Baca-Keras (TTS)~~ *(dihapus atas permintaan pengguna karena suara sintesis browser terdengar robotik).*

---

## Fase 6 — Visual Sains 3D Lanjutan ✅ Selesai
Tujuan: Menambah daya tarik visual tingkat lanjut baik di **Mode Belajar** maupun **Mode Lab**.

- [x] **Gelembung Transkripsi (*Transcription Bubble*)**: *(telah selesai & terintegrasi di Fase 1)*
  - Animasi 5–6 pasangan basa membuka lokal di tengah heliks, mRNA menjuntai keluar lewat celah tersebut, lalu DNA menutup kembali saat gelembung bergerak dari bawah ke atas.
- [x] **Perbandingan Berdampingan (*Dual Helix / Split View*)**:
  - Menampilkan dua model DNA sinkron (`B vs Z-DNA`, `B vs A-DNA`, `Normal vs Dimer Timin UV`) dengan rotasi & kamera terhubung.
  - Menggunakan *single WebGLRenderer* + `setViewport`/`setScissor` agar hemat memori di HP/tablet.

---

## Fase 7 — PWA Offline, Cetak 3D & WebAR ✅ Selesai (WebAR via `.GLB`)
Tujuan: Menjadikan aplikasi siap pakai di lingkungan sekolah dengan sinyal terbatas dan mendukung proyek nyata.

- [x] **PWA (Progressive Web App)**:
  - Menambahkan `public/manifest.webmanifest`, `public/icon.svg`, dan `public/sw.js` (*network-first with cache fallback*, aktif di build produksi) agar bisa dipasang ke layar utama HP (*Add to Home Screen*) dan dibuka offline.
- [x] **Ekspor Model 3D (`.GLB` / `.STL`)**:
  - Integrasi `GLTFExporter` / `STLExporter` (`src/three/exporters.ts`) dengan *baking* otomatis `InstancedMesh` → `Mesh` supaya seluruh mode (`BIO`/`CPK`/`B&S`/`ESP`) siap dicetak di printer 3D atau dipakai di presentasi 3D.
- [x] **Siap AR (`.GLB`)**:
  - Ekspor `.GLB` langsung dapat dibuka di AR Quick Look (iOS), Scene Viewer (Android), PowerPoint 3D, maupun Blender tanpa ketergantungan CDN eksternal.

## Peningkatan Tambahan v2.9.0 ✅ Selesai
- [x] **Lab Mutasi Titik (*Silent / Missense / Nonsense / Readthrough*)** lengkap dengan demo **Anemia Sel Sabit (`GAG → GUG`)**.
- [x] **Sorot Kodon 3D Real-Time** dari kartu triplet di tab **`Dogma`** (kamera ikut memusatkan triplet yang dipilih).
- [x] **Anotasi 3D Anti-Tumpuk** (relaksasi jarak vertikal langsung di `DnaEngine.projectAnnotationsDirect` tanpa *re-render* React).

---

## Catatan Desain & Prinsip Teknis (Tetap Dijaga)
- **Dua mode tetap harmonis**: **Mode Belajar** cerah *sky-mint* + kaca bening ala iOS; **Mode Lab** gelap saintifik; **VR** selalu gelap imersif.
- **Animasi akurat & tenang**: Tanpa efek hiperbola/percikan berlebihan — selalu berpegang pada mekanisme sains bertahap.
- **Bebas *backdrop* gelap di HP**: Semua fitur baru di perangkat mobile wajib menjaga DNA 3D tetap terlihat.
- **TypeScript ketat & performa tinggi**: Jaga `npm run build` (`tsc && vite build`) tetap lolos tanpa error dengan `strict`, `noUnusedLocals`, dan `noUnusedParameters`; gunakan `InstancedMesh` dan pembaruan DOM langsung (*direct-DOM refs*) untuk animasi per-frame.
