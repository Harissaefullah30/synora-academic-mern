const card = document.querySelector('#card');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let token = sessionStorage.getItem('pmb_token') || '';
let timer;
const LABEL = { pendaftar: 'Lengkapi berkas', berkas_lengkap: 'Menunggu verifikasi admin', peserta_seleksi: 'Siap tes seleksi', diterima: 'DITERIMA', tidak_lolos: 'Tidak lolos', registrasi_ulang: 'Registrasi ulang selesai', mengundurkan_diri: 'Mengundurkan diri' };
const FLOW = ['pendaftar', 'berkas_lengkap', 'peserta_seleksi', 'diterima', 'registrasi_ulang'];
const DOCS = { ktp: 'KTP', kk: 'Kartu Keluarga', ijazah: 'Ijazah', pas_foto: 'Pas foto', transkrip: 'Transkrip (opsional)' };
const date = (d) => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

async function call(path, body) {
  const res = await fetch(`/api/pmb/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Terjadi kesalahan. Coba lagi.'), { status: res.status });
  return data;
}
const guard = (fn) => async (...args) => { try { await fn(...args); } catch (e) { alert(e.message); if (e.status === 401 && token) logout(); } };
function logout() { clearInterval(timer); token = ''; sessionStorage.removeItem('pmb_token'); login(); }

function login() {
  card.innerHTML = `<h1>Masuk Pendaftar</h1><form><label>Nomor pendaftaran</label><input id="reg" required>
    <label>Kata sandi</label><input id="pw" type="password" required><button class="btn">Masuk</button></form>`;
  card.querySelector('form').onsubmit = guard(async (e) => {
    e.preventDefault();
    token = (await call('login', { reg_number: card.querySelector('#reg').value, password: card.querySelector('#pw').value })).token;
    sessionStorage.setItem('pmb_token', token);
    show(await call('me'));
  });
}

function show(a) {
  const open = ['pendaftar', 'berkas_lengkap', 'peserta_seleksi'].includes(a.status);
  const at = FLOW.indexOf(a.status);
  const doc = ([k, label]) => {
    const has = a.docs.includes(k), ok = a.verified.includes(k);
    const state = ok ? 'Terverifikasi' : a.docNotes[k] ? `Ditolak: ${esc(a.docNotes[k])}` : has ? 'Menunggu verifikasi' : 'Belum diunggah';
    return `<label>${label}: ${state}</label>${has ? `<button class="link" data-view="${k}">Unduh</button> ` : ''}${open && !ok ? `${has ? `<button class="link" data-del="${k}">Hapus</button>` : ''}<input type="file" data-type="${k}" accept="image/jpeg,image/png,image/webp,application/pdf">` : ''}`;
  };
  card.innerHTML = `<h1>${esc(a.name)}</h1><p class="sub">${esc(a.reg_number)}, ${esc(a.program)}<br>${esc(a.email)}, daftar ${date(a.createdAt)}</p>
    <div class="help"><b>Status: ${LABEL[a.status]}</b>${a.score == null ? '' : `<br>Nilai tes: ${a.score}`}${a.nim ? `<br>NIM: ${esc(a.nim)}` : ''}</div>
    ${at < 0 ? '' : `<div style="display:flex;gap:6px;margin-top:10px">${FLOW.map((_, i) => `<div style="flex:1;height:6px;border-radius:3px;background:var(${i <= at ? '--red' : '--line'})"></div>`).join('')}</div>`}
    <h3>Berkas (maksimal 3 MB)</h3>${Object.entries(DOCS).map(doc).join('')}
    ${a.status === 'peserta_seleksi' ? '<button class="btn" id="start">Mulai tes (60 menit)</button>' : ''}
    <h3>Riwayat status</h3>${[...a.history].reverse().map((h) => `<p class="sub">${date(h.at)}: ${LABEL[h.status]}${h.note ? ` (${esc(h.note)})` : ''}</p>`).join('') || '<p class="sub">Belum ada perubahan.</p>'}
    <button class="btn ghost" id="refresh">Perbarui status</button><button class="btn ghost" id="out">Keluar</button>`;
  card.querySelectorAll('[data-view]').forEach((b) => { b.onclick = guard(async () => {
    const f = await call(`file/${b.dataset.view}`);
    Object.assign(document.createElement('a'), { href: f.data, download: `${f.type}.${f.data.slice(5, f.data.indexOf(';')).split('/')[1]}` }).click();
  }); });
  card.querySelectorAll('[data-del]').forEach((b) => { b.onclick = guard(async () => {
    if (confirm('Hapus berkas ini?')) show(await call('docs/delete', { type: b.dataset.del }));
  }); });
  card.querySelectorAll('[data-type]').forEach((input) => {
    input.onchange = () => {
      const file = input.files[0];
      if (!file || file.size > 3 * 1024 * 1024) return alert('Ukuran file maksimal 3 MB.');
      const reader = new FileReader();
      input.disabled = true;
      reader.onload = guard(async () => show(await call('docs', { type: input.dataset.type, data: reader.result })));
      reader.readAsDataURL(file);
    };
  });
  card.querySelector('#refresh').onclick = guard(async () => show(await call('me')));
  card.querySelector('#out').onclick = logout;
  const start = card.querySelector('#start');
  if (start) start.onclick = guard(test);
}

async function test() {
  const t = await call('test/start', {});
  card.innerHTML = `<h1>Tes Seleksi</h1><p class="sub">Sisa waktu: <b id="left"></b></p><form>
    ${t.questions.map((x, i) => `<label>${i + 1}. ${esc(x.q)}</label>${x.options.map((o, j) => `<div><input type="radio" style="width:auto" name="q${i}" value="${j}" ${t.answers?.[i] === j ? 'checked' : ''}> ${esc(o)}</div>`).join('')}`).join('')}
    <button class="btn">Kirim jawaban</button></form>`;
  const form = card.querySelector('form');
  const read = () => t.questions.map((_, i) => { const c = form.querySelector(`[name=q${i}]:checked`); return c ? Number(c.value) : -1; });
  form.onchange = () => call('test/save', { answers: read() }).catch(() => {});
  const send = guard(async () => {
    clearInterval(timer);
    show(await call('test/submit', { answers: read() }));
  });
  form.onsubmit = (e) => { e.preventDefault(); if (confirm('Kirim jawaban? Tidak bisa diulang.')) send(); };
  const tick = () => {
    const s = Math.max(0, Math.ceil((new Date(t.deadline) - Date.now()) / 1000));
    card.querySelector('#left').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) send();
  };
  timer = setInterval(tick, 1000);
  tick();
}

if (token) guard(async () => show(await call('me')))(); else login();
