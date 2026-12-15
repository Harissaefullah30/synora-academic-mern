const card = document.querySelector('#card');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function call(path, body, method) {
  const res = await fetch(`/api/pmb/admin/${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('synora_token')}` },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Terjadi kesalahan.');
  return data;
}

let rows = [];
const COLS = ['reg_number', 'name', 'program', 'status', 'score', 'email', 'phone', 'gender', 'birth_place', 'birth_date', 'address', 'school', 'school_major', 'grad_year', 'nim'];
// Awalan ' mencegah isian pendaftar dibaca Excel sebagai rumus
const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
function downloadCsv() {
  const text = [COLS, ...rows.map((r) => COLS.map((c) => r[c]))].map((line) => line.map(cell).join(',')).join('\r\n');
  const href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href, download: 'pendaftar-pmb.csv' }).click();
}

async function load() {
  const list = await call('applicants');
  rows = list;
  const cfg = await call('config');
  card.innerHTML = `<h1>Verifikasi Berkas PMB</h1><p class="sub">${list.length} pendaftar</p><button class="btn ghost" data-csv="1">Unduh data (CSV)</button>` + (list.map((a) => `<div class="help"><b>${esc(a.name)}</b> (${esc(a.reg_number)})<br>${esc(a.program)}, ${esc(a.status)}<br>${esc(a.email)}, ${esc(a.phone)}<br>${esc(a.school)}${a.score == null ? '' : `, nilai ${a.score}`}
    ${a.docs.map((d) => `<div>${d}${a.verified.includes(d) ? ' (terverifikasi)' : ''}: <button class="link" data-file="${a.id}" data-type="${d}">Unduh</button> <button class="link" data-doc="${a.id}" data-type="${d}" data-ok="1">Setujui</button> <button class="link" data-doc="${a.id}" data-type="${d}">Tolak</button></div>`).join('')}
    ${a.status === 'diterima' || a.status === 'registrasi_ulang' ? `<button class="btn" data-status="registrasi_ulang" data-id="${a.id}">Daftar ulang / isi NIM</button>` : ''}
    ${['tidak_lolos', 'mengundurkan_diri'].includes(a.status) ? '' : `<button class="link" data-status="mengundurkan_diri" data-id="${a.id}">Tandai mengundurkan diri</button>`}</div>`).join('') || '<p>Belum ada pendaftar.</p>') + `<h2>Periode &amp; kuota</h2>
    <p class="sub">Satu baris per periode: Nama | Program studi | Mulai | Selesai | Kuota (0 = tanpa batas). Kosong = semua prodi terbuka.</p>
    <textarea id="periods" rows="5">${esc(cfg.periods.map((p) => [p.name, p.program, p.start, p.end, p.quota].join(' | ')).join('\n'))}</textarea>
    <h2>Tes seleksi</h2>
    <label>Durasi (menit)</label><input id="duration" type="number" value="${cfg.duration}">
    <label>Nilai lulus (diterima jika di atas nilai ini)</label><input id="pass" type="number" value="${cfg.passScore}">
    <p class="sub">Soal: pisahkan dengan baris kosong. Baris 1 pertanyaan, baris berikutnya pilihan, awali jawaban benar dengan *. Kosong = soal contoh.</p>
    <textarea id="questions" rows="10">${esc(cfg.questions.map((x) => [x.q, ...x.options.map((o, i) => (i === x.answer ? '*' : '') + o)].join('\n')).join('\n\n'))}</textarea>
    <button class="btn" data-cfg="1">Simpan pengaturan</button>`;
}

card.onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  try {
    if (b.dataset.cfg) {
      const lines = (id) => card.querySelector(id).value.split('\n').map((l) => l.trim()).filter(Boolean);
      const periods = lines('#periods').map((l) => { const [name, program, start, end, quota] = l.split('|').map((x) => x.trim()); return { name, program, start, end, quota }; });
      const questions = card.querySelector('#questions').value.split(/\n\s*\n/).map((blk) => blk.split('\n').map((l) => l.trim()).filter(Boolean)).filter((l) => l.length).map(([q, ...opts]) => ({
        q, options: opts.map((o) => o.replace(/^\*/, '').trim()), answer: opts.findIndex((o) => o.startsWith('*'))
      }));
      await call('config', { periods, questions, duration: card.querySelector('#duration').value, passScore: card.querySelector('#pass').value }, 'PUT');
      alert('Pengaturan tersimpan.');
    } else if (b.dataset.csv) downloadCsv();
    else if (b.dataset.file) {
      const f = await call(`file/${b.dataset.file}/${b.dataset.type}`);
      Object.assign(document.createElement('a'), { href: f.data, download: `${f.type}.${f.data.slice(5, f.data.indexOf(';')).split('/')[1]}` }).click();
    } else if (b.dataset.doc) {
      const note = b.dataset.ok ? '' : prompt('Alasan penolakan:');
      if (note === null) return;
      await call(`doc/${b.dataset.doc}/${b.dataset.type}`, { approve: !!b.dataset.ok, note });
      await load();
    } else if (b.dataset.status) {
      const nim = b.dataset.status === 'registrasi_ulang' ? prompt('NIM (boleh kosong):') : '';
      if (nim === null || (b.dataset.status === 'mengundurkan_diri' && !confirm('Yakin?'))) return;
      await call(`status/${b.dataset.id}`, { status: b.dataset.status, nim });
      await load();
    }
  } catch (err) { alert(err.message); }
};

load().catch((e) => { card.innerHTML = `<h1>Admin PMB</h1><p>${esc(e.message)}</p><a href="/">Masuk sebagai super admin</a>, lalu buka halaman ini lagi.`; });
