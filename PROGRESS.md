# PROGRESS — Aplikasi Manajemen Proyek Gantt

Dokumen status kerja. Sumber kebenaran fitur tetap
`Blueprint Full-Stack Aplikasi Gantt Chart (untuk AI Agent).md`.
Jika sesi terputus, lanjutkan dari item pertama yang belum dicentang.

Terakhir diperbarui: 2026-12-28 (akhir Fase 6).

## 1. Checklist fase

### Fase 0 — Fondasi

- [x] Monorepo npm workspaces: `shared`, `server`, `client` (`package.json` root)
- [x] `tsconfig.base.json` strict + tsconfig per workspace (typecheck dan build terpisah)
- [x] Workspace `shared` (`@gantt/shared`) dengan entry `src/index.ts` dan build ke `dist/`
- [x] Server Express kosong (`@gantt/server`) dengan `GET /api/health`
- [x] Client Vite + React 18 + Tailwind CSS (`@gantt/client`), proxy `/api` → `http://localhost:3001`
- [x] Skrip root: `dev`, `build`, `typecheck`, `test`, `db:migrate`, `db:seed`, `db:reset`
- [x] `.gitignore` dan `.env.example`
- [x] `PROGRESS.md` berisi checklist fase dan acceptance

**Gate Fase 0**: `npm install` dan `npm run typecheck` sukses — **LOLOS** (lihat Bagian 10).

### Fase 1 — Mesin inti (`shared`)

- [x] `types.ts` — tipe domain dan kontrak mesin (`ISODate`, `Priority`, `DependencyType`, entitas Bagian 5, `ScheduleTaskInput`, `ScheduledTask`)
- [x] `dates.ts` — tanggal UTC murni (`parseISODate`, `formatISODate`, `addDays`, `dayOfWeek`, `compareISODate`, `eachDate`)
- [x] `calendar.ts` — `isWorkingDay`, `nextWorkingDay`, `shiftWorkingDays`, `workingDaysBetween`, `eachWorkingDay`, validasi `weekendDays`, parser kolom `"0,6"`
- [x] `scheduler.ts` — topologi Kahn, rumus FS/SS + lag, `startDate` sebagai batas awal, roll-up induk, `ScheduleError` (`CYCLE_DETECTED`, `DEPENDENCY_ON_SUMMARY`, `TASK_DEPTH_EXCEEDED`, dll.)
- [x] `cpm.ts` — ordinal hari kerja, forward/backward pass, `totalFloat`, jalur kritis terurut ES
- [x] `pert.ts` — `te`, variansi, kolom jaringan, total variansi/simpangan baku jalur kritis
- [x] `cost.ts` — tarif harian (`salary / 22`), biaya tugas/proyek, `formatRupiah`, deteksi over-alokasi harian
- [x] `schemas.ts` — skema zod untuk register, login, proyek, tugas, dependensi, resource, assignment, kalender, libur, pindah tugas
- [x] `index.ts` mengekspor seluruh mesin
- [x] Unit test seluruh fungsi murni termasuk semua vektor uji 6.11 (80 test, 7 file)

**Gate Fase 1**: `npm test -w shared` lolos — **LOLOS** (80/80 test, lihat Bagian 9).

### Fase 2 — Backend

- [x] Skema Prisma Bagian 5 + migrasi `20261228051135_init` (`server/prisma`)
- [x] Auth: register, login, me, middleware Bearer JWT, rate limit login/register
- [x] Seluruh rute Bagian 7 + middleware error/validasi + cek kepemilikan (404 untuk data pengguna lain)
- [x] `services/recompute.ts` (mesin `shared` + simpan atomik) dan `services/snapshot.ts`
- [x] `services/analysis.ts` (CPM, jalur kritis, PERT, biaya, beban resource)
- [x] Skrip `db:migrate`, `db:seed`, `db:reset`, `db:generate` di workspace server (dan delegasi dari root)
- [x] Seed idempoten Bagian 9 (17 tugas, 13 dependensi, 13 assignment, 4 resource, 2 libur)
- [x] `.env` lokal berisi `JWT_SECRET` acak; server gagal start bila `JWT_SECRET` kosong
- [x] Test integrasi Supertest dengan database SQLite terpisah (6 file, 35 test)

**Gate Fase 2**: typecheck dan test server lolos, `npm run db:seed` berhasil — **LOLOS** (lihat Bagian 8).

### Fase 3 — Frontend

- [x] Token desain Tailwind v4 sesuai DESIGN.md (brand teal, neutral tinted, semantik, radius, shadow) + font Inter
- [x] Komponen UI dasar: Button (variant/loading), Field/TextInput/Textarea/Select, Card, Badge, Modal, ConfirmDialog, Toast, skeleton/empty/error state
- [x] Provider aplikasi: QueryClient, BrowserRouter, ToastProvider, AuthProvider + rute terlindungi
- [x] Layout responsif: sidebar desktop, drawer mobile, tab proyek, panel auth split-screen
- [x] Halaman Login, Register, dan Projects (buat/hapus proyek, state kosong/loading/error)
- [x] Halaman Gantt: tabel WBS + timeline SVG (zoom Hari/Minggu/Bulan, hari ini, arsiran akhir pekan/libur, progres, bar induk bracket), panah FS/SS, drag & resize, sorot jalur kritis, dialog tugas + editor predecessor/alokasi
- [x] Halaman Tim: tabel anggota, CRUD, tugas teralokasi, biaya per anggota, peringatan over-alokasi
- [x] Halaman Kalender: checkbox tujuh hari, daftar libur (tambah/hapus), kalender bulanan mini, toast "Jadwal diperbarui"
- [x] Halaman Analisis: ringkasan, tabel CPM, daftar jalur kritis, estimasi PERT, diagram PERT dengan zoom dan node kritis merah
- [x] Test komponen jsdom (bar Gantt + panah FS/SS dari data seed, validasi form tugas, node kritis PERT) — 3 file, 11 test
- [x] Fase 4 menambah test komponen dialog tugas (hapus + konfirmasi) — total 4 file, 13 test client

**Gate Fase 3**: typecheck, test, dan build client lolos — **LOLOS** (lihat Bagian 7).

### Fase 4 — Integrasi dan verifikasi

- [x] `npm install`, `npm run typecheck`, `npm test`, `npm run build` lolos tanpa error
- [x] `npm run dev`: `http://localhost:3001/api/health` dan `http://localhost:5173` merespons
- [x] Seluruh Acceptance Checklist Bagian 12 ditandai (diverifikasi lewat API dan UI)

**Gate Fase 4**: keempat perintah verifikasi lolos dan checklist tercentang — **LOLOS** (lihat Bagian 6).

### Fase 5 — Rapikan sebelum push

- [x] `.gitignore` mengecualikan `node_modules`, `dist`, `.env`, `*.db`, `*.db-journal`, dan `coverage` (ditambah `build`, `.env.*` selain `.env.example`, `*.db-wal`/`*.db-shm`, log, dan folder editor)
- [x] README.md ditinjau dan dilengkapi: deskripsi, fitur, tech stack, prasyarat, instalasi/env, cara jalan, akun demo, test/build (128 test), ringkasan API, asumsi, keamanan & data
- [x] Pemindaian rahasia dan file terabaikan: tidak ada token/kunci privat; hanya placeholder di `.env.example` dan password akun demo/fixture test yang memang terdokumentasi
- [x] Simulasi `git init` di direktori sementara: hanya file sumber yang ter-track; `.env`, `*.db`, `node_modules`, `dist`, dan `coverage` terabaikan

**Gate Fase 5**: `.gitignore` dan pemindaian lolos; `git status` sebenarnya baru bisa dijalankan setelah `git init` di Fase 6 (lihat Bagian 5).

### Fase 6 — Push ke GitHub

- [x] URL repository diberikan manusia: `https://github.com/EkaAyuu/gantt-project-app.git`
      — repo kosong `gantt-project-app.` (titik di akhir) di akun pengguna di-rename menjadi `gantt-project-app` atas persetujuan pengguna
- [x] `git init`, commit awal (`bc5cee9`), `git branch -M main`, `git remote add origin`, `git push -u origin main`
- [x] Commit dokumentasi Fase 6 (`PROGRESS.md`) di-push ke `origin/main`

**Gate Fase 6**: `git log` menunjukkan commit dan `git push` sukses — **LOLOS** (lihat Bagian 4).

## 2. Acceptance checklist (Bagian 12)

**Tugas**

- [x] Tambah, ubah, dan hapus tugas berhasil — API + dialog Gantt (termasuk tombol hapus + konfirmasi)
- [x] Durasi, tanggal mulai, prioritas, dan warna tersimpan — PATCH lalu GET snapshot, dan tampil di tabel Gantt
- [x] Sub-tugas (parent-child) bisa dibuat, dan induk menghitung rentang serta progres otomatis — rentang 23–29 Okt, durasi 5 hari, progres 70%

**Dependensi dan Gantt**

- [x] Predecessor FS dan SS dengan lag mengubah posisi bar sesuai 6.4 dan vektor uji 6.11 — FS lag 0 → 28 Okt, SS lag 2 → 30 Okt, lag 1 → 29 Okt
- [x] Bar Gantt tampil, ada panah dependensi (FS dan SS), dan bar bisa di-drag serta di-resize — 12 bar daun + 13 panah; drag 19→20 Okt, resize 3→4 hari
- [x] Dependensi yang membentuk siklus ditolak dengan pesan jelas — 422 `CYCLE_DETECTED`, dependensi tidak tersimpan

**Resource**

- [x] Tambah anggota tim (nama, email, peran, gaji) dan alokasikan ke tugas — API dan dialog Tim
- [x] Biaya dan peringatan over-alokasi muncul benar — biaya Rp 3.500.000 (1.000.000 × 3 × 50% + 1.000.000 × 2 × 100%), 2 hari over-alokasi; banner muncul di halaman Tim

**Kalender**

- [x] Ubah akhir pekan dan tambah hari libur, lalu jadwal bergeser otomatis — 23 Okt non-kerja → mulai 25 Okt; libur 26 Okt → selesai 28 Okt; toast "Jadwal diperbarui"
- [x] Durasi tidak menghitung akhir pekan dan hari libur — 3 hari dari Jumat 23 Okt selesai Selasa 27 Okt

**Analisis**

- [x] Halaman Analisis menampilkan Critical Path dan diagram PERT, node kritis berwarna merah — 9 node kritis merah pada proyek seed

**Persistensi dan akun**

- [x] Data tidak hilang saat halaman di-refresh (data berasal dari database) — anggota baru tetap ada setelah reload; login ulang tetap melihat tugas yang sama
- [x] Register, login, dan logout berfungsi, dan pengguna A tidak bisa melihat data pengguna B — register lewat form, login lewat form, logout menghapus token; akses silang 404

**Repository**

- [x] Ada folder `src` di tiap workspace, `package.json`, dan `README.md`
- [x] `node_modules`, `.env`, dan file database tidak ikut ter-commit — diverifikasi di repo sementara (Fase 5) dan pada tree `origin/main` setelah push (Fase 6): 111 file, tanpa `.env`, `*.db`, `node_modules`, `dist`, maupun `coverage`
- [x] `npm run typecheck`, `npm test`, dan `npm run build` lolos tanpa error

## 3. Struktur kerangka saat ini

```
package.json            (workspaces + skrip root)
tsconfig.base.json      (strict, ES2022, NodeNext)
.gitignore  .env.example  README.md  PROGRESS.md
shared/package.json     @gantt/shared  → src/{types,dates,calendar,scheduler,
                                        cpm,pert,cost,schemas,index}.ts + *.test.ts
server/package.json     @gantt/server  → src/{index,app,config,db}.ts
    prisma/              schema.prisma, migrations/, seed.ts
    src/middleware/      auth.ts, error.ts, validate.ts
    src/routes/          auth, projects, tasks, dependencies, resources,
                         assignments, calendar, analysis
    src/services/        snapshot.ts, access.ts, recompute.ts, analysis.ts
    src/tests/           setup, global-setup, helpers, *.test.ts
client/package.json     @gantt/client  → index.html, vite.config.ts, vitest.config.ts
    src/auth/            AuthProvider.tsx, routes.tsx
    src/components/      layout/, ui/, projects/, gantt/, tasks/, pert/, team/
    src/hooks/           queries.ts
    src/lib/             api.ts, format.ts, gantt.ts
    src/pages/           Login, Register, Projects, Gantt, Team, Calendar, Analysis
    src/tests/           setup.ts, fixtures.ts
    src/styles/          index.css (token Tailwind v4)
```

## 4. Catatan verifikasi Fase 6 (2026-12-28)

| Langkah | Hasil |
| --- | --- |
| `git init` | Repo dibuat di root proyek (branch awal `master`), lalu `git branch -M main` |
| Pemeriksaan staged | 111 file; tidak ada `.env`, `*.db`, `node_modules`, `dist`, atau `coverage`; `.env.example` tetap ikut |
| Commit awal | `bc5cee9` — "Initial commit: Gantt Chart project management app" |
| Remote | `origin` → `https://github.com/EkaAyuu/gantt-project-app.git` (fetch dan push) |
| `git push -u origin main` | Sukses: `* [new branch] main -> main`, upstream `origin/main` terpasang |
| Verifikasi remote | `git ls-remote origin main` = `bc5cee9b3757e7d6f6cbd9f6c7ad7939bee5e455`; `git ls-tree -r origin/main` berisi 111 file dan bersih dari file terlarang |
| Status kerja | `git status --short --branch` bersih (`## main...origin/main`) |

Catatan: push pertama gagal (`Repository not found`) karena repo di akun pengguna bernama
`gantt-project-app.` (titik di akhir). Setelah dicek lewat API GitHub dan dikonfirmasi
pengguna, repo kosong tersebut di-rename menjadi `gantt-project-app`, lalu push berhasil.

Dokumentasi ini diperbarui lewat commit terpisah setelah push awal dan di-push ulang ke
`origin/main`.

## 5. Catatan verifikasi Fase 5 (2026-12-28)

| Pemeriksaan | Hasil |
| --- | --- |
| Isi `.gitignore` | `node_modules/`, `dist/`, `build/`, `coverage/`, `.env` + `.env.*` dengan pengecualian `!.env.example`, `*.db`, `*.db-journal`, `*.db-wal`, `*.db-shm`, log, `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db` |
| Simulasi repo sementara | Direktori `.tmp-ignore-check` (dibuat lalu dihapus) berisi salinan `.gitignore` dan file contoh; `git status` hanya menampilkan `.env.example`, `.gitignore`, `README.md`, `package-lock.json`. `git check-ignore` menyatakan **IGNORED** untuk `node_modules`, semua `dist`, `server/prisma/dev.db`, `*.db-journal`, `coverage`, `.env`, `.env.local`, `.env.production`; `.env.example` tetap tracked |
| Pemindaian token/kunci | Tidak ada pola JWT (`eyJ…`), private key, Stripe/GitHub/Google/AWS/Slack token di file proyek |
| Pemindaian kata kunci rahasia | Hanya placeholder di `.env.example` (`JWT_SECRET=ganti-dengan-string-acak`), README, dan Blueprint; tidak ada nilai nyata |
| Password literal | Hanya fixture test (`Rahasia123`, `pendek`, `salah-password`) dan akun demo `demo@example.com` / `Demo12345` yang memang diminta blueprint dan didokumentasikan di README |
| File `.env` lokal | Ada di root, 3 baris (`DATABASE_URL`, `JWT_SECRET`, `PORT`), JWT_SECRET 96 karakter; isi tidak ditampilkan dan file terabaikan Git |
| Database lokal | `server/prisma/dev.db` dan `server/prisma/test.db` ada secara lokal untuk development/test; keduanya cocok dengan pola `*.db` dan tidak masuk daftar file repo |
| README | Ditinjau ulang: jumlah test dikoreksi menjadi 128 (80 shared + 35 server + 13 client), dokumentasi `CLIENT_ORIGIN` opsional, perintah `npm run start -w @gantt/server`, struktur repo, serta bagian Keamanan dan data |

Catatan: `git init` belum dijalankan (tetap di Fase 6 sesuai instruksi), sehingga gate `git status`
sebenarnya diverifikasi lewat simulasi repo sementara. Tidak ada file proyek yang diubah
selain `README.md` dan `PROGRESS.md` pada fase ini.

## 6. Catatan verifikasi Fase 4 (2026-12-28)

Gate dijalankan berurutan dari root setelah `npm install`:

| Perintah | Hasil |
| --- | --- |
| `npm install` | exit 0 (sempat gagal EPERM karena proses `tsx watch` lama masih memegang query engine Prisma; proses dihentikan lalu install berhasil) |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0 — 80 shared + 35 server + 13 client = **128 test** |
| `npm run build` | exit 0 — shared, server, dan client (`dist/` 442 kB JS, 34 kB CSS) |
| `npm run dev` + `curl /api/health` dan `curl :5173` | HTTP 200 keduanya; log: shared watch 0 error, Vite siap, server di port 3001 |

Verifikasi Acceptance Checklist dilakukan lewat API (script Node sementara di luar repo,
48 assertion terhadap database development) dan lewat UI di Chrome headless melalui
DevTools Protocol (19 langkah + 2 langkah register), memakai akun demo dan akun uji baru:

**API (48/48 lolos)** — meliputi: register/login/me tanpa `passwordHash`; CRUD proyek dan
tugas; field durasi/tanggal/prioritas/warna/progres tersimpan; roll-up induk (rentang,
durasi kerja, progres tertimbang) dan hitung ulang setelah anak dihapus; pindah tugas;
FS/SS + lag dan perubahan lag; siklus ditolak; resource, alokasi, biaya, dan
over-alokasi; ubah akhir pekan dan hari libur menggeser jadwal; kelengkapan CPM;
PERT per tugas pada proyek seed; akses silang pengguna 404 dua arah; persistensi
setelah login ulang; hapus proyek menghapus data terkait.

**UI (19/19 lolos, 0 error konsol)** — login lewat form; bar Gantt + panah FS/SS;
tambah/ubah/hapus tugas lewat dialog (tombol hapus ditambahkan di Fase 4, dengan
konfirmasi dan test komponen `TaskDialog.test.tsx`); drag bar
(19 → 20 Okt); resize (3 → 4 hari); sorot jalur kritis; halaman Tim (anggota seed,
biaya, tambah/hapus anggota, data bertahan setelah reload); kalender (ubah akhir
pekan + toast, tambah/hapus libur); Analisis (jalur kritis, diagram PERT dengan 9
node merah); logout menghapus token. Register lewat form juga diuji terpisah:
akun baru melihat state kosong tanpa data pengguna lain, lalu logout berhasil.

Data seed yang sempat berubah karena uji drag (Kickoff 20 Okt/4 hari) dipulihkan
lewat `PATCH` ke 19 Okt/3 hari; analisis kembali berakhir 2026-12-16 dengan 9 tugas
kritis, 17 tugas, dan 2 hari libur. Akun uji yang dibuat saat verifikasi (3 akun,
tanpa proyek) dihapus lewat Prisma; database development kini hanya berisi akun demo
beserta proyek seed. Server dev dan Chrome headless sudah dihentikan (port
3001/5173/9222 bebas).

## 7. Catatan verifikasi Fase 3 (2026-12-28)

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck -w @gantt/client` | exit 0 |
| `npm test -w @gantt/client` | exit 0 — 3 file, 11 test lolos (Vitest + Testing Library, jsdom) |
| `npm run build -w @gantt/client` | exit 0 — `dist/` 442 kB JS (135 kB gzip), 34 kB CSS (7 kB gzip) |
| `npm run typecheck` / `npm test` / `npm run build` (root) | exit 0 — 80 test shared + 35 test server + 11 test client |
| Smoke headless Chrome (login demo, lalu `/projects`, Gantt, Tim, Kalender, Analisis) | login tampil; daftar proyek memuat data seed; Gantt merender 29 elemen bar (17 grup + 12 badan bar) dan 13 panah dependensi; Tim menampilkan peringatan over-alokasi; Kalender dan Analisis tampil; Analisis merender 12 node PERT; tidak ada error di console browser |

Catatan: rangkaian provider (QueryClient, Router, Toast, Auth) belum terpasang di
`main.tsx` saat awal Fase 3 — aplikasi tidak bisa dirender. Kini dipasang berlapis di
`main.tsx`, dan rute `/projects/:id/{gantt,team,calendar,analysis}` didaftarkan di
`App.tsx`.

Belum diverifikasi di Fase 3: Acceptance Checklist Bagian 12 secara menyeluruh dan
alur drag/resize lewat pointer sungguhan (baru diuji lewat data dan smoke render);
keduanya dijadwalkan di Fase 4.

## 8. Catatan verifikasi Fase 2 (2026-12-28)

| Perintah | Hasil |
| --- | --- |
| `npm run db:migrate` (`prisma migrate dev --name init`) | exit 0 — migrasi `20261228051135_init` dibuat dan diterapkan ke `server/prisma/dev.db` |
| `npm run db:seed` (dijalankan 2x) | exit 0 — tetap 1 user, 1 proyek, 17 tugas, 13 dependensi, 13 assignment, 4 resource, 2 libur (idempoten) |
| `npm run typecheck -w @gantt/server` | exit 0 |
| `npm test -w @gantt/server` | exit 0 — 6 file, 35 test lolos |
| `npm run typecheck` / `npm test` / `npm run build` (root) | exit 0 — 80 test shared + 35 test server |
| `npm run dev` + curl `/api/health`, `/api/auth/login` (demo), `/api/projects`, `/api/projects/:id/analysis` | HTTP 200; proyek seed tampil; analisis: selesai 2026-12-16, 42 hari kerja, 9 tugas kritis, 4.1 non-kritis |
| Start dengan `JWT_SECRET` kosong | gagal dengan pesan "JWT_SECRET belum diatur. Salin .env.example menjadi .env..." |

Catatan: test menemukan bug nyata — `.partial()` pada skema create tugas tetap
menerapkan default (`progress: 0`, `color`), sehingga PATCH tugas induk selalu
ditolak. Skema update kini ditulis eksplisit tanpa default.

Saat Fase 2 selesai belum ada UI client; UI kini tersedia (Fase 3). Belum ada:
verifikasi seluruh Acceptance Checklist (Fase 4) dan README (Fase 5).

## 9. Catatan verifikasi Fase 1 (2026-12-28)

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck -w @gantt/shared` | exit 0 |
| `npm test -w @gantt/shared` | exit 0 — 7 file, 80 test lolos |
| `npm run typecheck` (root) | exit 0 |
| `npm test` (root) | exit 0 (hanya workspace shared yang punya test) |
| `npm run build` (root) | exit 0 — `shared/dist` berisi deklarasi + JS mesin |

Vektor uji 6.11 yang dibuktikan oleh test: Jumat 2026-10-23 + 3 hari → 2026-10-27;
FS lag 0 → mulai 2026-10-28; SS lag 2 → mulai 2026-10-27; libur Senin 2026-10-26 →
selesai 2026-10-28; CPM A/B/C/D menghasilkan PE = 8, A/C/D kritis, B float 3.

Belum ada: pemakaian mesin oleh server/client (Fase 2–3), test integrasi, dan
tampilan antarmuka.

## 10. Catatan verifikasi Fase 0 (2026-12-28)

Dijalankan di Node v24.22.1 / npm 11.19.1 (Windows, bash):

| Perintah | Hasil |
| --- | --- |
| `npm install` (bertahap per workspace) | sukses, 0 vulnerability |
| `npm run typecheck` | exit 0 (shared, server, client) |
| `npm run build` | exit 0 (shared `dist/`, server `dist/`, client `dist/` 140 kB JS / 7,8 kB CSS) |
| `npm run dev -w @gantt/server` + `curl /api/health` | HTTP 200 `{"status":"ok","timestamp":"..."}` |
| `npm run dev -w @gantt/client` + `curl :5173/` dan `:5173/api/health` | HTTP 200 dan proxy `/api` HTTP 200 |

Belum diverifikasi pada Fase 0: `npm test` (belum ada test), `db:*` (Prisma belum ada),
dan tampilan aplikasi sesungguhnya (masih halaman placeholder).

## 11. Asumsi dan catatan

- Nama paket workspace: `@gantt/shared`, `@gantt/server`, `@gantt/client`; folder tetap `shared`, `server`, `client`.
- Tailwind CSS v4 dengan plugin `@tailwindcss/vite` (blueprint tidak mematok versi). Token warna/tipografi DESIGN.md ada di `client/src/styles/index.css` (brand teal, neutral tinted, radius 6/10/16, shadow sm/md/lg, font Inter).
- React dikunci ke 18 sesuai blueprint. Versi terpasang: TypeScript 7.1.2, Vite 8.4.6, Express 5.3, Tailwind 4.3, zod 4.6.7, Vitest 5.1.2.
- Konstanta mesin yang tidak dipatok blueprint: `MAX_TASK_DEPTH = 3` level, `WORKING_DAYS_PER_MONTH = 22`, batas lag ±365 hari, batas durasi 3650 hari.
- `detectOverAllocation` mengembalikan satu entri per (resource, hari kerja) yang melebihi 100%; urut menurut resource lalu tanggal.
- `criticalPathUncertainty` mengembalikan `null` bila jalur kritis kosong atau ada node kritis yang belum punya estimasi optimistis/pesimistis.
- `npm run typecheck` membangun `shared` lebih dulu karena server dan client memakai tipe dari `shared/dist`. Hal yang sama dilakukan `npm run dev` sebelum menjalankan watcher.
- Prisma dipin ke 6.19.3. `npm install` tanpa pin memasang CLI Prisma 8 yang tidak lagi menyediakan alur `prisma migrate dev`/`db seed` klasik yang diminta blueprint; Prisma 8 juga tidak kompatibel dengan client 7 pada rangkaian awal.
- Skrip `db:*` server memakai `dotenv-cli -e ../.env` agar CLI Prisma membaca `.env` root; `postinstall` server menjalankan `prisma generate`.
- `.env` lokal (JWT_SECRET acak 96 karakter) sudah dibuat di root dan tetap masuk `.gitignore`; `.env.example` tidak berisi rahasia.
- Validasi `JWT_SECRET` kosong sudah diverifikasi: proses gagal start dengan pesan jelas.
- Test integrasi memakai database terpisah `server/prisma/test.db` (dibuat ulang lewat `prisma db push` sebelum test, dihapus setelah sesi, dan diabaikan git).
- CORS hanya mengizinkan `http://localhost:5173` (client development); API diakses lewat proxy Vite. Rate limit login/register 30 permintaan per 15 menit.
- Mutasi yang mengubah jadwal mengembalikan `{ tasks }`; mutasi lain mengembalikan entitasnya (proyek/resource/assignment) atau `204` untuk hapus. Ini mengikuti aturan respons Bagian 7.
- PATCH tugas induk menolak field yang dihitung (`durationDays`, `startDate`, `progress`, estimasi) dengan 422 `SUMMARY_FIELDS_ONLY`; nama/deskripsi/prioritas/warna tetap boleh.
- Nilai biaya di API tidak dibulatkan (bisa pecahan karena `salary / 22`); pembulatan hanya dilakukan `formatRupiah` untuk tampilan.
- `npm audit --omit=dev` melaporkan 4 kerentanan high pada dependensi transitif Prisma (`@prisma/config` → `effect`); perbaikannya hanya lewat Prisma 8 (breaking) sehingga dicatat sebagai batasan, bukan diabaikan diam-diam.
- Client menyimpan token di localStorage key `gantt.token` dan preferensi zoom di `gantt.zoom`; data lain selalu dari API (tidak ada state global tambahan).
- Warna di dalam SVG timeline (arsiran akhir pekan/libur, garis grid, panah) memakai nilai hex langsung karena atribut SVG tidak membaca kelas token; nilainya disamakan dengan token CSS.
- Diagram PERT memakai skala 60%–180%; tabel CPM memakai ordinal hari kerja dari mesin `shared`.
- Halaman Tim memakai `GET /projects/:id/analysis` untuk biaya dan peringatan over-alokasi, halaman Kalender memakai snapshot proyek dan katalog hari yang sama dengan endpoint kalender.
- Test komponen client memakai fixture yang mencerminkan jadwal seed (proyek mulai 2026-10-19, akhir pekan Sabtu–Minggu) dan merender komponen murni tanpa jaringan.
- Tidak ada mode gelap: DESIGN.md memintanya hanya bila diminta, dan brief tidak memintanya.
- Repository Git sudah diinisialisasi dan di-push ke `https://github.com/EkaAyuu/gantt-project-app` (branch `main`); repo awalnya bernama `gantt-project-app.` dan di-rename atas persetujuan pengguna.
