export const APP_CONFIG = {
  name: 'SYNORA',
  slogan: 'One Class, One Connected Space',
  className: 'TI24D',
  institution: 'Universitas Muhammadiyah Cirebon',
  quote: 'Belajar bersama, bertumbuh bersama, melangkah lebih jauh.'
};

export const ROLES = {
  km: 'Ketua Kelas (KM)',
  sekretaris: 'Sekretaris',
  bendahara: 'Bendahara',
  dosen: 'Dosen',
  super_admin: 'Super Admin',
  admin_prodi: 'Admin Prodi',
  admin_pmb: 'Admin PMB',
  admin_keuangan: 'Admin Keuangan',
  mahasiswa: 'Mahasiswa',
  asisten_lab: 'Asisten Laboratorium',
  kaprodi: 'Ketua Program Studi (Kaprodi)',
  dekan: 'Dekan',
  admin_universitas: 'Admin Universitas',
  calon_mahasiswa: 'Calon Mahasiswa'
};

export const isStudentRole = (r) => r === 'mahasiswa' || r === 'asisten_lab';

const MATRIX = {
  dashboard: { km: 'r', sekretaris: 'r', bendahara: 'r', dosen: 'r', super_admin: 'r' },
  attendance: { km: 'crud', sekretaris: 'crud', dosen: 'r' },
  finance: { km: 'crud', bendahara: 'crud', super_admin: 'crud' },
  courses: { km: 'crud', sekretaris: 'crud', dosen: 'r', mahasiswa: 'r', asisten_lab: 'r', super_admin: 'crud' },
  library: { km: 'crud', sekretaris: 'crud', dosen: 'r', mahasiswa: 'r', super_admin: 'crud' },
  memories: { km: 'crud', sekretaris: 'crud', bendahara: 'r', dosen: 'r', mahasiswa: 'r', super_admin: 'crud' },
  settings: { km: 'r', sekretaris: 'r', bendahara: 'r', dosen: 'r', mahasiswa: 'r', asisten_lab: 'r', super_admin: 'r' },
  users: { super_admin: 'crud' },
  calendar: { km: 'crud', sekretaris: 'crud', dosen: 'r', mahasiswa: 'r', asisten_lab: 'r', super_admin: 'crud' },
  communication: { km: 'crud', sekretaris: 'crud', bendahara: 'crud', dosen: 'crud', super_admin: 'crud' },
  announcements: { km: 'crud', sekretaris: 'crud', bendahara: 'r', dosen: 'r', super_admin: 'crud' },
  classspin: { km: 'crud', sekretaris: 'crud', super_admin: 'crud' },
  portal: { mahasiswa: 'crud', asisten_lab: 'crud', km: 'crud', sekretaris: 'crud', bendahara: 'crud' }
};

export function can(role, module, action = 'r') {
  const letter = { read: 'r', view: 'r', create: 'c', update: 'u', delete: 'd' }[action] || action;
  return (MATRIX[module]?.[role] || '').includes(letter);
}

export const MENU = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill', module: 'dashboard' },
  { id: 'attendance', path: '/attendance', label: 'Absensi', icon: 'bi-person-check-fill', module: 'attendance' },
  { id: 'finance', path: '/finance', label: 'Keuangan', icon: 'bi-wallet2', module: 'finance' },
  { id: 'courses', path: '/courses', label: 'Informasi Mata Kuliah', icon: 'bi-journal-bookmark-fill', module: 'courses' },
  { id: 'library', path: '/library', label: 'Perpustakaan', icon: 'bi-collection-fill', module: 'library' },
  { id: 'memories', path: '/memories', label: 'Memories', icon: 'bi-camera-fill', module: 'memories' },
  { id: 'settings', path: '/settings', label: 'Pengaturan', icon: 'bi-gear-fill', module: 'settings' },
  { id: 'calendar', path: '/calendar', label: 'Kalender Akademik', icon: 'bi-calendar3', module: 'calendar' },
  { id: 'communication', path: '/communication', label: 'Ruang Komunikasi', icon: 'bi-chat-dots-fill', module: 'communication' },
  { id: 'class-spin', path: '/class-spin', label: 'Class Spin', icon: 'bi-shuffle', module: 'classspin' },
  { id: 'student-portal', path: '/student-portal', label: 'Portal Saya', icon: 'bi-house-heart-fill', module: 'portal', first: true }
];

const CLASS_ROLES = ['km', 'sekretaris', 'bendahara', 'dosen', 'super_admin'];
export function menuFor(role) {
  const items = MENU.filter(
    (m) => can(role, m.module, 'r') && !(m.id === 'dashboard' && !CLASS_ROLES.includes(role))
  );
  return [...items.filter((m) => m.first), ...items.filter((m) => !m.first)];
}

export const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function fmtDate(d, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!d) return '-';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? '-' : dt.toLocaleDateString('id-ID', opts);
}

export function fmtDateTime(d) {
  if (!d) return '-';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? '-'
    : dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const hhmm = (t) => (t ? String(t).slice(0, 5) : '-');

export function fmtTime(d) {
  if (!d) return '-';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? '-'
    : dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function fmtBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function fmtRupiah(n) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(n) || 0);
}

export function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export function applyTheme() {
  let t = 'light';
  try {
    t = localStorage.getItem('synora_theme') || 'light';
  } catch {
    /* ignore */
  }
  document.documentElement.setAttribute('data-theme', t);
}
