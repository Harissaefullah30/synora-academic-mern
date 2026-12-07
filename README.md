# SYNORA Academic (Versi MERN)

Proyek kelompok untuk memenuhi tugas mata kuliah **Pemrograman Berbasis Platform**.

**Disusun oleh Kelompok 3**
- Haris Rizki Saefullah (240511047)
- Salwa Della Amalia (240511150)
- Najwa Pinasti (240511153)
- Nadhiya Auliyah Ramadhani (240511160)
- Rimawati (240511184)

Dosen Pengampu: Dr. Sugiyanto  
Mata Kuliah: Pemrograman Berbasis Platform  
Program Studi S1 Teknik Informatika, Fakultas Teknik  
Universitas Muhammadiyah Cirebon, 2026

## Deskripsi Singkat

**SYNORA Academic** adalah platform sistem kelas terintegrasi (dashboard kelas, informasi mata kuliah, manajemen pengguna, serta modul pendukung kelas) yang dimigrasikan dari arsitektur HTML/JS + Supabase ke stack **React (Vite) + Express + MongoDB (Mongoose)** dengan mempertahankan tampilan, warna, tipografi, dan tata letak asli SYNORA.

## Teknologi yang Digunakan

- **Front-end**: React (Vite), React Router DOM, CSS asli SYNORA + Bootstrap Icons
- **Back-end**: Express.js, Mongoose, JSON Web Token (`jsonwebtoken`), `bcryptjs`
- **Database**: MongoDB Atlas (koneksi melalui `MONGODB_URI`)

## Fitur yang Tersedia

- **Login Berbasis Role**: Autentikasi menggunakan NIM/username dan password dengan JWT.
- **Dashboard**: Ringkasan statistik kelas, jadwal hari ini, pengumuman terbaru, dan agenda terdekat.
- **CRUD Informasi Mata Kuliah**: Tambah, lihat, ubah, dan hapus mata kuliah, kontak dosen, jadwal perkuliahan, serta pengumuman mata kuliah.
- **Manajemen Pengguna** *(khusus role `super_admin`)*: Daftar akun, tambah akun, ubah role/cakupan, reset password, dan nonaktifkan/aktifkan akun.
- **Modul Kelas Tambahan**: Kalender Akademik, Absensi, Keuangan, Perpustakaan, Memories, Ruang Komunikasi, dan Class Spin.
- **Modul Lainnya**: Halaman lanjutan (seperti Inventaris dan PMB) berstatus **"Segera Hadir"**.

## Kesesuaian dengan Ketentuan Tugas

| Ketentuan | Implementasi |
| :--- | :--- |
| **React minimal 3 komponen** | Menggunakan `AppShell`, `Modal`, `Toast`, `LoginPage`, `DashboardPage`, `CoursesPage`, `SettingsPage` (serta halaman modul lainnya). |
| **Express + MongoDB** | REST API dibangun dengan Express (`synora-mern/server`) dan terhubung ke MongoDB Atlas menggunakan Mongoose. |
| **Minimal 3 operasi CRUD (1 entitas)** | Entitas **Mata Kuliah** (`Course`) mendukung penuh `GET`, `POST`, `PUT`, dan `DELETE` (`/api/courses`). |
| **UI responsif mobile & desktop** | Menggunakan CSS Grid/Flexbox dan media query asli SYNORA (`css/responsive.css`) yang telah diuji pada desktop (`1280px`) dan mobile (`375px`). |

## Struktur Folder

```text
synora-mern/
├── client/                 # Front-end React + Vite
│   ├── public/             # CSS asli SYNORA, Bootstrap Icons, dan aset logo
│   └── src/
│       ├── api/            # Helper pemanggilan REST API (/api/...)
│       ├── components/     # Komponen UI bersama (AppShell, Modal, Toast)
│       ├── pages/          # Halaman aplikasi (LoginPage, DashboardPage, CoursesPage, SettingsPage, dll.)
│       └── utils/          # Konstanta role, hak akses, dan format tanggal/rupiah
└── server/                 # Back-end Express + Mongoose
    ├── .env.example        # Contoh konfigurasi environment
    └── src/
        ├── middleware/     # Middleware autentikasi JWT & role
        ├── models/         # Skema Mongoose (User, Course, Lecturer, dll.)
        ├── routes/         # Endpoint API Express
        ├── app.js          # Konfigurasi Express, CORS, dan error handler
        ├── index.js        # Entry point server & koneksi MongoDB
        └── seed.js         # Skrip pengisian data awal
```

## Cara Install dan Menjalankan

### Prasyarat
- **Node.js** LTS (v18 atau lebih baru)
- Akun **MongoDB Atlas** (atau MongoDB lokal)

### Langkah-langkah

1. **Clone repositori** dan masuk ke folder `synora-mern`:
   ```bash
   git clone <url-repositori>
   cd synora-academic/synora-mern
   ```

2. **Install dependensi server dan client**:
   ```bash
   cd server
   npm install
   cd ../client
   npm install
   ```

3. **Konfigurasi environment server**:
   Salin `server/.env.example` menjadi `server/.env`:
   ```bash
   cd ../server
   cp .env.example .env
   ```
   *(Di Windows PowerShell: `Copy-Item .env.example .env`)*

   Buka `server/.env` lalu isi variabel berikut sesuai konfigurasi Anda:
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<nama_db>
   JWT_SECRET=<isi_secret_acak_yang_aman>
   CLIENT_ORIGIN=http://localhost:5173
   ```

4. **Jalankan skrip seed** untuk mengisi data awal ke MongoDB:
   ```bash
   npm run seed
   ```

5. **Jalankan server dan client** pada dua terminal terpisah:
   - Terminal 1 (Server):
     ```bash
     cd synora-mern/server
     npm run dev
     ```
   - Terminal 2 (Client):
     ```bash
     cd synora-mern/client
     npm run dev
     ```

6. Buka browser dan akses **`http://localhost:5173`**.

## Akun Demo untuk Login

| NIM / Username | Peran |
| :--- | :--- |
| `superadmin` | Super Admin (`super_admin`) |
| `240511047` | Ketua Kelas (`km`) |
| `240511161` | Sekretaris (`sekretaris`) |
| `240511162` | Mahasiswa (`mahasiswa`) |

> **Catatan**: Password akun demo diberikan secara terpisah kepada dosen pengampu.

## Daftar Endpoint API Utama

| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Cek status server |
| `POST` | `/api/auth/login` | Login dan mendapatkan token JWT |
| `GET` | `/api/auth/me` | Mengambil profil pengguna aktif |
| `GET` | `/api/dashboard` | Mengambil ringkasan data dashboard |
| `GET` | `/api/courses` | Mengambil daftar mata kuliah |
| `POST` | `/api/courses` | Menambahkan mata kuliah baru |
| `PUT` | `/api/courses/:id` | Memperbarui data mata kuliah |
| `DELETE` | `/api/courses/:id` | Menghapus mata kuliah |
| `GET` | `/api/users` | Mengambil daftar akun (`super_admin`) |
| `POST` | `/api/users` | Menambahkan akun baru (`super_admin`) |
| `PUT` | `/api/users/:id` | Mengubah role/cakupan akun (`super_admin`) |
| `PUT` | `/api/users/:id/password` | Reset password akun (`super_admin`) |
| `PUT` | `/api/users/:id/active` | Mengaktifkan/menonaktifkan akun (`super_admin`) |

## Screenshot & Video Demo

- **Screenshot Login**: `[Tambahkan gambar/tautan screenshot halaman Login]`
- **Screenshot Dashboard**: `[Tambahkan gambar/tautan screenshot halaman Dashboard]`
- **Screenshot Informasi Mata Kuliah**: `[Tambahkan gambar/tautan screenshot halaman Mata Kuliah]`
- **Screenshot Tampilan Mobile**: `[Tambahkan gambar/tautan screenshot tampilan Mobile]`
- **Video Demo**: `[Tambahkan tautan video demo di sini]`
