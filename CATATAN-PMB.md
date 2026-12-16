# Catatan PMB Synora (15 Desember 2026)

## Alur yang sudah ditulis kodenya (belum dites jalan)
1. Calon mahasiswa mengisi nama dan email.
2. Verifikasi OTP 6 digit (berlaku 5 menit).
3. Mengisi data diri, program studi, dan kata sandi, lalu mendapat nomor pendaftaran.
4. Masuk dengan nomor pendaftaran, unggah KTP, KK, ijazah, pas foto (JPG/PNG/PDF, maks. 3 MB, transkrip opsional).
5. Admin memverifikasi per berkas; setelah diterima bisa daftar ulang dan diberi NIM.
6. Tes seleksi 60 menit. Nilai di atas 75 diterima.

## Harus beres sebelum dipakai kampus
- [ ] Seluruh alur dicoba dengan data contoh (termasuk kode salah, file terlalu besar, ditolak admin)
- [ ] Email OTP aktif (BREVO_API_KEY, MAIL_FROM di Vercel)
- [ ] Soal resmi menggantikan 5 soal contoh
- [ ] Batas permintaan OTP per alamat IP
- [ ] Fitur lupa kata sandi
- [ ] Persetujuan pendaftar atas pengolahan data pribadi, serta aturan penyimpanan dan penghapusan KTP/KK
- [ ] Akun khusus Admin PMB, kata sandi bawaan diganti
- [ ] Izin resmi dari pihak kampus

## Perlu ditanyakan ke kampus atau dosen
- Daftar program studi yang dibuka tahun ini
- Jadwal dan gelombang pendaftaran
- Ada biaya pendaftaran atau tidak
- Berkas yang wajib diunggah
- Aturan tes: jumlah soal, durasi, nilai lulus, boleh mengulang atau tidak
- Langkah setelah diterima (daftar ulang, pembayaran, NIM)
- Siapa yang menjadi admin

## Belum dibuat
Tambah/edit pendaftar oleh admin, jadwal tes terpisah, email hasil.
