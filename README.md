# Gantt Proyek — Aplikasi Manajemen Proyek Gantt Chart

Aplikasi web full-stack untuk merencanakan proyek dengan Gantt Chart: jadwal hari
kerja, dependensi FS/SS, alokasi tim, kalender libur, serta analisis jalur kritis
(CPM) dan estimasi PERT.

## Fitur

- **Akun** — register, login JWT, logout; setiap pengguna hanya melihat proyeknya
  sendiri (data pengguna lain menghasilkan 404).
- **Proyek** — daftar, buat, hapus, dan snapshot lengkap proyek.
- **Gantt** — tabel WBS + timeline SVG, zoom Hari/Minggu/Bulan, garis hari ini,
  arsiran akhir pekan dan hari libur, bar progres, bar induk bergaya bracket,
  panah dependensi FS/SS, drag untuk menggeser tanggal, tarik tepi kanan untuk
  durasi, dan toggle sorot jalur kritis.
- **Tugas** — tambah, ubah, hapus, pindah induk, sub-tugas maksimal tiga level;
  tugas induk menghitung rentang, durasi kerja, dan progres tertimbang otomatis.
- **Dependensi** — FS dan SS dengan lag hari kerja; siklus, duplikat, dan
  dependensi pada tugas induk ditolak dengan pesan jelas.
- **Tim** — anggota (nama, email, peran, gaji), alokasi ke tugas, biaya per
  anggota, dan peringatan over-alokasi harian.
- **Kalender** — pilih hari akhir pekan, kelola hari libur, kalender bulanan mini;
  perubahan langsung menghitung ulang seluruh jadwal.
- **Analisis** — ringkasan proyek, tabel CPM (ES/EF/LS/LF/float), daftar jalur
  kritis, estimasi PERT, diagram PERT dengan node kritis merah, biaya, dan beban
  resource.

## Tech stack

| Lapisan | Teknologi |
| --- | --- |
| Monorepo | npm workspaces (`shared`, `server`, `client`), TypeScript strict |
| Frontend | React 18, Vite, Tailwind CSS v4, TanStack Query, React Router, react-hook-form + zod, Lucide |
| Backend | Node.js, Express 5, Prisma 6, SQLite, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit` |
| Test | Vitest, Supertest, Testing Library (jsdom) |

Logika penjadwalan, CPM, PERT, biaya, dan skema zod berada di paket `shared` dan
dipakai bersama server dan client — tidak ada duplikasi mesin di sisi lain.

## Struktur repository

```
package.json             skrip root + workspaces
tsconfig.base.json       konfigurasi TypeScript strict
.gitignore               artefak yang tidak boleh masuk repo
.env.example             template konfigurasi (tanpa rahasia)
README.md  PROGRESS.md    dokumentasi dan status pengerjaan
shared/src/              mesin: dates, calendar, scheduler, cpm, pert, cost, schemas
server/prisma/           schema.prisma, migrations/, seed.ts
server/src/              app, config, routes/, services/, middleware/, tests/
client/src/              pages/, components/, auth/, hooks/, lib/, styles/
```

## Prasyarat

- Node.js 22 atau lebih baru (diuji pada Node 24.22.1, npm 11.19.1)
- Git dan browser modern

## Instalasi

```bash
npm install
cp .env.example .env
```

Isi `.env` di root:

```dotenv
DATABASE_URL=file:./dev.db
JWT_SECRET=<string acak minimal 32 karakter>
PORT=3001
```

Variabel opsional `CLIENT_ORIGIN` (default `http://localhost:5173`) dapat
ditambahkan bila client berjalan di origin lain.

Membuat `JWT_SECRET` acak:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Server menolak start bila `JWT_SECRET` kosong. `.env` (dan varian `.env.*` selain
`.env.example`) serta database `*.db` sudah tercantum di `.gitignore`; jangan
pernah meng-commit nilai aslinya. `.env.example` hanya berisi placeholder dan
aman di-commit.

Siapkan database dan data contoh:

```bash
npm run db:migrate   # buat/menerapkan migrasi Prisma
npm run db:seed      # data demo, idempoten (aman dijalankan berulang)
```

`npm run db:reset` menghapus database lalu menerapkan ulang seluruh migrasi —
hanya untuk lingkungan development. Setelah reset, jalankan `npm run db:seed`
bila ingin mengisi kembali data demo.

## Menjalankan aplikasi

```bash
npm run dev
```

- Client: <http://localhost:5173>
- API: <http://localhost:3001/api/health>

`npm run dev` membangun `shared` lebih dulu, lalu menjalankan watcher `shared`,
server (`tsx watch`), dan client (Vite) bersamaan.

Akun demo:

```
Email:    demo@example.com
Password: Demo12345
```

Seed membuat proyek "Pengembangan Aplikasi Mobile Toko Online" (mulai
2026-10-19, akhir pekan Sabtu–Minggu) berisi 17 tugas dalam 5 grup, 13
dependensi FS/SS, 4 anggota tim, 13 alokasi, dan 2 hari libur
(2026-11-11 dan 2026-12-25).

## Test dan build

```bash
npm run typecheck   # shared, server, client
npm test           # 80 test shared + 35 test server + 13 test client = 128 test
npm run build      # shared/dist, server/dist, client/dist
```

Per workspace:

```bash
npm test -w @gantt/shared
npm test -w @gantt/server
npm test -w @gantt/client
```

Test integrasi server memakai database SQLite terpisah (`server/prisma/test.db`)
yang dibuat lewat `prisma db push` dan tidak menyentuh database development.

Menjalankan aplikasi hasil build:

```bash
npm run start -w @gantt/server   # setelah npm run build
```

## Ringkasan API

Prefiks `/api`, format JSON. Selain `/auth/register`, `/auth/login`, dan
`/health`, semua rute membutuhkan header `Authorization: Bearer <token>`.

| Method dan path | Fungsi |
| --- | --- |
| GET `/health` | Cek server hidup |
| POST `/auth/register`, `/auth/login` | Daftar dan masuk, mengembalikan token + user |
| GET `/auth/me` | Data pengguna saat ini |
| GET, POST `/projects` | Daftar dan buat proyek |
| GET, PATCH, DELETE `/projects/:id` | Snapshot lengkap, ubah, hapus proyek |
| POST `/projects/:id/tasks` | Buat tugas (boleh dengan `parentId`) |
| PATCH, DELETE `/tasks/:id` | Ubah/hapus tugas beserta sub-tugasnya |
| POST `/tasks/:id/move` | Ubah induk dan posisi tugas |
| POST `/tasks/:id/dependencies` | Tambah predecessor (`predecessorId`, `type`, `lagDays`) |
| PATCH, DELETE `/dependencies/:id` | Ubah atau hapus dependensi |
| GET, POST `/projects/:id/resources` | Daftar dan tambah anggota tim |
| PATCH, DELETE `/resources/:id` | Ubah atau hapus anggota |
| POST `/tasks/:id/assignments` | Alokasikan resource ke tugas |
| PATCH, DELETE `/assignments/:id` | Ubah atau hapus alokasi |
| PUT `/projects/:id/calendar` | Atur `weekendDays` |
| POST `/projects/:id/holidays`, DELETE `/holidays/:id` | Kelola hari libur |
| GET `/projects/:id/analysis` | CPM, jalur kritis, PERT, biaya, beban resource |

Error memakai bentuk `{ "error": { "code", "message", "details" } }` dengan
status 400/422 (validasi), 401, 404, dan 409 (konflik). Mutasi yang mengubah
jadwal mengembalikan `{ "tasks": [...] }` berisi seluruh tugas terbaru.

## Asumsi

- Blueprint tidak mematok versi Prisma. Prisma dipin ke **6.19.3** karena Prisma 8
  tidak lagi menyediakan alur `prisma migrate dev` yang diminta blueprint.
- Akhir pekan default Sabtu–Minggu (`"0,6"`); `weekendDays` disimpan sebagai
  string hari (0 = Minggu … 6 = Sabtu) dan minimal satu hari harus hari kerja.
- Tarif harian anggota = gaji bulanan / 22 hari kerja. Nilai biaya di API tidak
  dibulatkan; pembulatan rupiah hanya untuk tampilan.
- Token JWT berlaku 7 hari dan disimpan di `localStorage` (`gantt.token`);
  preferensi zoom disimpan di `gantt.zoom`. Data lain selalu berasal dari API.
- CORS hanya mengizinkan `http://localhost:5173`; API diakses lewat proxy Vite.
  Login dan register dibatasi 30 permintaan per 15 menit.
- Batas yang tidak dipatok blueprint: kedalaman tugas 3 level, lag ±365 hari,
  durasi 1–3650 hari.
- Siklus dependensi ditolak sebagai validasi (422, kode `CYCLE_DETECTED`)
  sebelum dependensi disimpan.
- Tugas induk tidak boleh memiliki dependensi atau alokasi; setelah menjadi
  induk, field jadwalnya read-only dan dihitung dari sub-tugas.
- Analisis PERT memakai `Te = (O + 4M + P) / 6`; ketidakpastian jalur kritis
  hanya dilaporkan bila seluruh tugas kritis memiliki estimasi optimistis dan
  pesimistis.
- Tidak ada mode gelap; tema mengikuti DESIGN.md (teal, neutral tinted, Inter).
- `npm audit --omit=dev` melaporkan 4 kerentanan high pada dependensi transitif
  Prisma (`@prisma/config` → `effect`); perbaikannya memerlukan Prisma 8 yang
  breaking, sehingga dicatat sebagai batasan.

## Keamanan dan data

- `passwordHash` tidak pernah dikirim ke client; password di-hash dengan bcryptjs.
- `JWT_SECRET` wajib diisi dan tidak boleh di-commit. File `.env`, database
  `*.db`, `node_modules`, `dist`, dan `coverage` diabaikan oleh `.gitignore`.
- Semua data proyek dicek kepemilikannya di server; pengguna lain mendapat 404.
- Repositori ini tidak menyertakan database atau kredensial apa pun. Akun demo
  hanya dibuat oleh `npm run db:seed` di database lokal.

Status pengerjaan per fase dan catatan verifikasi ada di [`PROGRESS.md`](PROGRESS.md).

## Tampilan Aplikasi (Screenshot)
<img width="959" height="497" alt="Screenshot 2026-12-28 162755" src="https://github.com/user-attachments/assets/ea345337-cc39-4785-a778-64601e100845" />
<img width="952" height="492" alt="Screenshot 2026-12-28 162816" src="https://github.com/user-attachments/assets/da60663e-8bcf-4f30-9131-7b3ee36158c3" />
