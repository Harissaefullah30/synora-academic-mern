import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Lecturer from './models/Lecturer.js';
import Course from './models/Course.js';
import Announcement from './models/Announcement.js';
import AcademicEvent from './models/AcademicEvent.js';
import Notification from './models/Notification.js';

function daysFromNow(days, hour = 9) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export async function seedDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Lecturer.deleteMany({}),
    Course.deleteMany({}),
    Announcement.deleteMany({}),
    AcademicEvent.deleteMany({}),
    Notification.deleteMany({})
  ]);

  const passwordHash = await bcrypt.hash('synora123', 10);
  const kmPasswordHash = await bcrypt.hash('ketuakelas123', 10);
  const saPasswordHash = await bcrypt.hash('superadmin123', 10);

  const users = await User.insertMany([
    { nim: 'superadmin', full_name: 'Super Admin SYNORA', passwordHash: saPasswordHash, role: 'super_admin', is_active: true },
    { nim: '240511047', full_name: 'Ketua Kelas TI24D', passwordHash: kmPasswordHash, role: 'km', is_active: true },
    { nim: '240511160', full_name: 'Ahmad Fauzan', passwordHash, role: 'km', is_active: true },
    { nim: '240511161', full_name: 'Siti Nurhaliza', passwordHash, role: 'sekretaris', is_active: true },
    { nim: '240511162', full_name: 'Budi Santoso', passwordHash, role: 'mahasiswa', is_active: true }
  ]);
  const kmUser = users[1];

  const lecturers = await Lecturer.insertMany([
    {
      full_name: 'Dr. Hendra Wijaya, M.Kom.',
      nip: '198403122010121002',
      email: 'hendra.wijaya@umc.ac.id',
      phone: '081234567801',
      expertise: 'Pemrograman Web & Arsitektur Sistem'
    },
    {
      full_name: 'Rina Kusuma, M.T.',
      nip: '198907152015042001',
      email: 'rina.kusuma@umc.ac.id',
      phone: '081234567802',
      expertise: 'Basis Data & Data Mining'
    },
    {
      full_name: 'Dedi Pratama, M.Cs.',
      nip: '199102202018031004',
      email: 'dedi.pratama@umc.ac.id',
      phone: '081234567803',
      expertise: 'Algoritma & Kecerdasan Buatan'
    }
  ]);

  const todayDow = new Date().getDay() === 0 ? 7 : new Date().getDay();

  const courses = await Course.insertMany([
    {
      code: 'TI2401',
      name: 'Pemrograman Web Lanjut',
      sks: 3,
      semester: '3 / Ganjil 2025',
      lecturer_id: lecturers[0]._id,
      room: 'Lab Komputer 2',
      description: 'Pengembangan aplikasi web modern menggunakan React, Express.js, dan MongoDB.',
      assignment_info: 'Proyek UTS: Migrasi SYNORA ke MERN Stack (Deadline minggu depan).',
      schedules: [{ day_of_week: todayDow, start_time: '08:00', end_time: '10:30', room: 'Lab Komputer 2' }]
    },
    {
      code: 'TI2402',
      name: 'Sistem Basis Data',
      sks: 3,
      semester: '3 / Ganjil 2025',
      lecturer_id: lecturers[1]._id,
      room: 'R.304',
      description: 'Perancangan skema relasional & NoSQL, normalisasi, dan optimasi query.',
      assignment_info: 'Tugas 3: Normalisasi 3NF modul KRS dan nilai mahasiswa.',
      schedules: [{ day_of_week: todayDow, start_time: '13:00', end_time: '15:30', room: 'R.304' }]
    },
    {
      code: 'TI2403',
      name: 'Struktur Data & Algoritma',
      sks: 3,
      semester: '3 / Ganjil 2025',
      lecturer_id: lecturers[2]._id,
      room: 'R.201',
      description: 'Analisis kompleksitas algoritma, tree, graph, dan teknik sorting.',
      assignment_info: 'Laporan praktikum perbandingan Merge Sort dan Quick Sort.',
      schedules: [{ day_of_week: (todayDow % 5) + 1, start_time: '09:30', end_time: '12:00', room: 'R.201' }]
    },
    {
      code: 'TI2404',
      name: 'Rekayasa Perangkat Lunak',
      sks: 2,
      semester: '3 / Ganjil 2025',
      lecturer_id: lecturers[0]._id,
      room: 'R.302',
      description: 'Siklus hidup pengembangan perangkat lunak, SRS, UML, dan pengujian sistem.',
      assignment_info: 'Dokumen SRS & Use Case Diagram dikumpulkan berkelompok.',
      schedules: [{ day_of_week: ((todayDow + 1) % 5) + 1, start_time: '10:00', end_time: '11:40', room: 'R.302' }]
    }
  ]);

  await Announcement.insertMany([
    {
      title: 'Pengumpulan Proyek Pemrograman Web Lanjut',
      body: 'Harap mengunggah tautan repositori dan dokumentasi README sebelum Jumat pukul 23:59 WIB.',
      pinned: true,
      course_id: courses[0]._id,
      created_by: kmUser._id
    },
    {
      title: 'Jadwal Praktikum Basis Data Minggu Ini',
      body: 'Praktikum dilaksanakan di Lab Komputer 1 sesuai kelompok masing-masing.',
      pinned: false,
      course_id: courses[1]._id,
      created_by: kmUser._id
    },
    {
      title: 'Rapat Koordinasi Kelas TI24D',
      body: 'Seluruh pengurus kelas dimohon hadir setelah jam kuliah terakhir untuk membahas agenda semester.',
      pinned: false,
      created_by: kmUser._id
    }
  ]);

  await AcademicEvent.insertMany([
    {
      title: 'Presentasi Proyek MERN Stack',
      category: 'kuliah',
      start_at: daysFromNow(2, 8),
      location: 'Lab Komputer 2',
      remind_minutes: 60
    },
    {
      title: 'Kuis Sistem Basis Data',
      category: 'ujian',
      start_at: daysFromNow(4, 13),
      location: 'R.304',
      remind_minutes: 120
    },
    {
      title: 'Batas Akhir Pengumpulan SRS',
      category: 'tugas',
      start_at: daysFromNow(6, 23),
      location: 'Portal Kelas'
    }
  ]);

  await Notification.insertMany([
    {
      user_id: kmUser._id,
      title: 'Selamat datang di SYNORA',
      body: 'Sistem SYNORA kini berjalan menggunakan Express + MongoDB.',
      link: 'courses',
      is_read: false
    }
  ]);

  return { users: users.length, lecturers: lecturers.length, courses: courses.length };
}

async function runSeed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: MONGODB_URI belum diatur di file .env');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri);
    const result = await seedDatabase();
    console.log('Seed SYNORA selesai:', result);
  } catch (err) {
    console.error('Gagal menjalankan seed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun = process.argv[1]?.replace(/\\/g, '/').endsWith('/src/seed.js');
if (isDirectRun) {
  runSeed();
}
