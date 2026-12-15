import { useState } from 'react';
import { Link } from 'react-router-dom';
import './pmb.css';

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const PRODI = ['Teknik Informatika', 'Sistem Informasi', 'Manajemen', 'Akuntansi', 'Ilmu Komunikasi'];
const FEATURES = [
  ['bi-phone', '100% online', 'Tanpa antre. Bisa dari HP atau laptop.'],
  ['bi-shield-check', 'Aman & terverifikasi', 'Email dikonfirmasi dengan kode OTP 6 digit.']
];

async function post(path, body, token) {
  const res = await fetch(`${BASE}/pmb/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body)
  }).catch(() => {
    throw new Error('Tidak bisa terhubung ke server. Coba lagi.');
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Permintaan gagal.');
  return data;
}

export default function PmbPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({});
  const [token, setToken] = useState('');
  const [reg, setReg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');

  function toggleTheme() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('synora_theme', theme); } catch { /* ignore */ }
    setDark(!dark);
  }

  async function run(action) {
    setBusy(true);
    setError('');
    try { await action(); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  const sendOtp = () => run(async () => {
    await post('otp', form);
    setStep(2);
  });

  function submit(e) {
    e.preventDefault();
    if (step === 1) return sendOtp();
    run(async () => {
      if (step === 2) {
        const r = await post('verify', form);
        setToken(r.token);
        setReg(r.reg_number);
        setStep(r.reg_number ? 4 : 3);
      } else {
        setReg((await post('register', form, token)).reg_number);
        setStep(4);
      }
    });
  }

  const field = (name, label, props = {}) => (
    <label>
      {label}
      <input required value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
    </label>
  );

  return (
    <div className="pmb">
      <header>
        <img src="/assets/logo/synora-icon.svg" alt="" />
        <div>
          <strong>PMB Universitas Muhammadiyah Cirebon</strong>
          <small>Sistem Penerimaan Mahasiswa Baru</small>
        </div>
        <button type="button" onClick={toggleTheme}>
          <i className={`bi ${dark ? 'bi-sun' : 'bi-moon-stars'}`} /> {dark ? 'Mode terang' : 'Mode gelap'}
        </button>
        <Link to="/"><i className="bi bi-box-arrow-in-right" /> Masuk</Link>
      </header>

      <main>
        <section>
          <span className="pmb-badge">Pendaftaran Mahasiswa Baru dibuka</span>
          <h1>Wujudkan <em>masa depanmu</em> bersama UMC</h1>
          <p>Daftar online dari rumah: verifikasi email, lalu lengkapi data diri.</p>
          <ul>
            {FEATURES.map(([icon, title, text]) => (
              <li key={title}>
                <i className={`bi ${icon}`} />
                <div><strong>{title}</strong><small>{text}</small></div>
              </li>
            ))}
          </ul>
        </section>

        <form className="pmb-card" onSubmit={submit}>
          <ol>
            {['Email', 'Verifikasi', 'Data diri'].map((s, i) => (
              <li key={s} className={step > i ? 'on' : ''}><b>{i + 1}</b>{s}</li>
            ))}
          </ol>

          {step === 1 && (
            <>
              <h2>Daftar Calon Mahasiswa Baru</h2>
              <p>Kami akan mengirim kode verifikasi 6 digit ke email Anda.</p>
              {field('full_name', 'Nama lengkap', { minLength: 3, autoComplete: 'name' })}
              {field('email', 'Alamat email aktif', { type: 'email', autoComplete: 'email' })}
            </>
          )}
          {step === 2 && (
            <>
              <h2>Cek email Anda</h2>
              <p>Kode dikirim ke {form.email} dan berlaku 5 menit.</p>
              {field('code', 'Kode verifikasi', { inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6, autoComplete: 'one-time-code' })}
            </>
          )}
          {step === 3 && (
            <>
              <h2>Lengkapi data diri</h2>
              {field('phone', 'Nomor WhatsApp', { type: 'tel' })}
              {field('birth_date', 'Tanggal lahir', { type: 'date' })}
              {field('school', 'Asal sekolah')}
              <label>
                Program studi
                <select required value={form.program || ''} onChange={(e) => setForm({ ...form, program: e.target.value })}>
                  <option value="">Pilih program studi</option>
                  {PRODI.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
              {field('address', 'Alamat')}
            </>
          )}
          {step === 4 && (
            <>
              <h2>Pendaftaran terkirim</h2>
              <p>Simpan nomor pendaftaran Anda:</p>
              <output>{reg}</output>
            </>
          )}

          {error && <div className="pmb-error" role="alert">{error}</div>}
          {step < 4 && (
            <button className="pmb-go" disabled={busy}>
              {busy ? 'Memproses...' : ['Kirim Kode Verifikasi', 'Verifikasi', 'Kirim Pendaftaran'][step - 1]}
            </button>
          )}
          {step === 2 && (
            <button type="button" className="pmb-link" disabled={busy} onClick={sendOtp}>Kirim ulang kode</button>
          )}
        </form>
      </main>
    </div>
  );
}
