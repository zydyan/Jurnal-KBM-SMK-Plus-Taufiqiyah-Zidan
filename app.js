const STORAGE_KEY = 'jurnalkbm_v1';
const STATUS_CYCLE = ['H', 'S', 'I', 'A', 'D'];
const METODE_PRESETS = {
  Kejuruan: ['PjBL (Project-Based)', 'Teaching Factory (TeFa)', 'Praktikum Lab/Bengkel', 'Demonstrasi & Simulasi', 'Uji Kompetensi / QC'],
  Umum: ['Problem-Based Learning', 'Diskusi & Presentasi', 'Literasi & Numerasi', 'Eksplorasi Konsep', 'Asesmen Formatif / Kuis']
};

const defaultData = {
  profil: {
    nama: 'Muhammad Zidan Maulana',
    nip: '-',
    tampilInstansi: false,
    instansi: 'YAYASAN PENDIDIKAN TAUFIQIYAH',
    sekolah: 'SMK "PLUS" TAUFIQIYAH',
    bidang: 'Teknik Komputer dan Informatika',
    program: 'Rekayasa Perangkat Lunak',
    npsn: '20570882',
    nss: '322051815005',
    website: 'smk.taufiqiyah.sch.id',
    email: 'smksplustaufiqiyah@gmail.com',
    alamat: 'Jl. Taufiqiyah No. 32, Bulupayung, Krebet, Bululawang, Malang',
    telp: '(0341) 8210145',
    kepsek: 'Nama Kepala Sekolah, M.Pd.',
    nipKepsek: '-',
    ta: '2026/2027',
    semester: 'Ganjil',
    gasUrl: '',
    logo: ''
  },
  mapel: [
    { id: 'm1', nama: 'Pemrograman & Basis Data', kategori: 'Kejuruan' },
    { id: 'm2', nama: 'Matematika / Mapel Umum', kategori: 'Umum' }
  ],
  kelas: [
    {
      id: 'k1', idMapel: 'm1', nama: 'XI RPL 1',
      siswa: [
        { nis: '001', nama: 'Ahmad Fauzi' },
        { nis: '002', nama: 'Budi Santoso' },
        { nis: '003', nama: 'Citra Lestari' }
      ]
    }
  ],
  atp: [
    { id: 'tp1', idMapel: 'm1', elemen: 'Basis Data', kode: 'TP.1.1', deskripsi: 'Merancang Entity Relationship Diagram (ERD) dan normalisasi tabel.' }
  ],
  jurnal: []
};

let state = loadState();
let currentAbsensi = {};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const parsed = JSON.parse(raw);
    parsed.profil = { ...defaultData.profil, ...(parsed.profil || {}) };
    return parsed;
  } catch (e) {
    return structuredClone(defaultData);
  }
}

function setSyncBadge(text) {
  const badge = document.getElementById('btn-sync-now');
  if (badge) badge.textContent = text;
}

function updateHeaderInfo() {
  const p = state.profil || {};
  document.getElementById('header-subtitle').textContent = `${p.nama || 'Guru'} • ${p.sekolah || 'Sekolah'}`;
}

async function pushToCloud() {
  const url = (state.profil && state.profil.gasUrl || '').trim();
  if (!url) {
    setSyncBadge('Lokal');
    return;
  }
  if (!navigator.onLine) {
    setSyncBadge('Offline (Antre)');
    return;
  }
  setSyncBadge('Menyimpan...');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(state)
    });
    const json = await res.json();
    if (json.status === 'saved') {
      setSyncBadge('Tersinkron ✓');
    } else {
      setSyncBadge('Gagal Sync');
    }
  } catch (err) {
    setSyncBadge('Offline / Cek URL');
  }
}

async function pullFromCloud(silent = false) {
  const url = (state.profil && state.profil.gasUrl || '').trim();
  if (!url) {
    if (!silent) alert('Isi URL Google Apps Script terlebih dahulu di menu Master & ATP.');
    return;
  }
  if (!navigator.onLine) {
    setSyncBadge('Offline');
    if (!silent) alert('Perangkat sedang offline. Sambungkan internet untuk menarik data.');
    return;
  }
  setSyncBadge('Mengambil...');
  try {
    const res = await fetch(url);
    const json = await res.json();
    if (json.status === 'ok' && json.data) {
      const savedUrl = url;
      const localLogo = (state.profil && state.profil.logo) || '';
      state = json.data;
      state.profil = { ...defaultData.profil, ...(state.profil || {}) };
      state.profil.gasUrl = savedUrl;
      if (!state.profil.logo && localLogo) state.profil.logo = localLogo;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      refreshAllUI();
      setSyncBadge('Tersinkron ✓');
      if (!silent) alert('Data terbaru berhasil ditarik dari Google Sheets!');
    } else if (json.status === 'empty') {
      setSyncBadge('Cloud Kosong');
      if (!silent) alert('Data di Google Sheets masih kosong. Klik "Simpan & Kirim ke Cloud" dari perangkat utama Anda terlebih dahulu.');
    }
  } catch (err) {
    setSyncBadge('Gagal Tarik');
    if (!silent) alert('Gagal terhubung ke Google Apps Script. Pastikan URL benar dan akses deployment diatur ke "Anyone".');
  }
}

function saveState(shouldPush = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  updateHeaderInfo();
  if (shouldPush) pushToCloud();
}

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

function refreshAllUI() {
  updateHeaderInfo();
  renderMapelSelectors();
  onMapelChange();
  renderMaster();
  renderRekap();
}

// NAVIGASI TAB
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.target).classList.add('active');
    if (btn.dataset.target === 'view-rekap') renderRekap();
  });
});

// TOMBOL SYNC DI HEADER
document.getElementById('btn-sync-now').addEventListener('click', () => pullFromCloud(false));

// INISIALISASI FORM JURNAL
function initJurnalForm() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('j-tanggal').value = today;
  document.getElementById('r-bulan').value = today.slice(0, 7);

  document.querySelectorAll('#dl-chips .chip').forEach(chip => {
    chip.addEventListener('click', () => chip.classList.toggle('active'));
  });

  refreshAllUI();
  if (state.profil && state.profil.gasUrl) {
    pullFromCloud(true);
  } else {
    setSyncBadge('Lokal');
  }
}

function renderMapelSelectors() {
  const opts = (state.mapel || []).map(m => `<option value="${m.id}">${esc(m.nama)} (${m.kategori})</option>`).join('');
  document.getElementById('j-mapel').innerHTML = opts;
  document.getElementById('k-mapel').innerHTML = opts;
  document.getElementById('a-mapel').innerHTML = opts;
  document.getElementById('r-mapel').innerHTML = `<option value="ALL">Semua Mapel</option>` + opts;
}

function onMapelChange() {
  const mapelId = document.getElementById('j-mapel').value;
  const mapelObj = (state.mapel || []).find(m => m.id === mapelId);
  if (!mapelObj) {
    document.getElementById('j-kelas').innerHTML = `<option value="">Belum ada mapel</option>`;
    onKelasChange();
    return;
  }

  document.getElementById('kategori-label').textContent = mapelObj.kategori;
  const presets = METODE_PRESETS[mapelObj.kategori] || METODE_PRESETS.Umum;
  const metodeBox = document.getElementById('metode-chips');
  metodeBox.innerHTML = presets.map((p, idx) =>
    `<button type="button" class="chip ${idx === 0 ? 'active' : ''}" data-val="${esc(p)}">${esc(p)}</button>`
  ).join('');
  metodeBox.querySelectorAll('.chip').forEach(c => {
    c.addEventListener('click', () => {
      metodeBox.querySelectorAll('.chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
    });
  });

  const atpList = (state.atp || []).filter(a => a.idMapel === mapelId);
  const tpWrap = document.getElementById('j-tp-wrapper');
  const tpSel = document.getElementById('j-tp-select');
  if (atpList.length > 0) {
    tpWrap.classList.remove('hidden');
    tpSel.innerHTML = `<option value="">-- Tanpa Tautan ATP / Input Manual --</option>` +
      atpList.map(a => `<option value="${esc(a.kode + ' - ' + a.deskripsi)}">[${esc(a.kode)}] ${esc(a.deskripsi)}</option>`).join('');
  } else {
    tpWrap.classList.add('hidden');
    tpSel.innerHTML = '';
  }

  const kelasList = (state.kelas || []).filter(k => k.idMapel === mapelId);
  document.getElementById('j-kelas').innerHTML = kelasList.length
    ? kelasList.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('')
    : `<option value="">Belum ada kelas</option>`;

  onKelasChange();
}

function onKelasChange() {
  const kelasId = document.getElementById('j-kelas').value;
  const kelasObj = (state.kelas || []).find(k => k.id === kelasId);
  currentAbsensi = {};

  if (!kelasObj || !kelasObj.siswa || !kelasObj.siswa.length) {
    document.getElementById('absen-list').innerHTML = '<small>Belum ada data siswa di kelas ini.</small>';
    updateAbsenSummary();
    return;
  }

  kelasObj.siswa.forEach((_, idx) => { currentAbsensi[idx] = { status: 'H', note: '' }; });
  renderAbsenList(kelasObj.siswa);
}

function renderAbsenList(siswaArr) {
  const container = document.getElementById('absen-list');
  container.innerHTML = siswaArr.map((s, idx) => {
    const st = currentAbsensi[idx].status;
    return `
      <div class="student-row">
        <div class="student-info">
          <span class="student-name">${idx + 1}. ${esc(s.nama)}</span>
          <input type="text" class="student-note ${st === 'H' ? 'hidden' : ''}"
            data-idx="${idx}" placeholder="Keterangan (misal: Sakit / Dispen LKS)..."
            value="${esc(currentAbsensi[idx].note)}" />
        </div>
        <button type="button" class="status-btn st-${st}" data-idx="${idx}">${st}</button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.idx;
      const cur = currentAbsensi[idx].status;
      const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length];
      currentAbsensi[idx].status = next;
      btn.textContent = next;
      btn.className = `status-btn st-${next}`;
      const noteInput = container.querySelector(`.student-note[data-idx="${idx}"]`);
      if (next === 'H') {
        noteInput.classList.add('hidden');
        currentAbsensi[idx].note = '';
      } else {
        noteInput.classList.remove('hidden');
      }
      updateAbsenSummary();
    });
  });

  container.querySelectorAll('.student-note').forEach(inp => {
    inp.addEventListener('input', () => { currentAbsensi[inp.dataset.idx].note = inp.value; });
  });

  updateAbsenSummary();
}

function updateAbsenSummary() {
  const counts = { H: 0, S: 0, I: 0, A: 0, D: 0 };
  Object.values(currentAbsensi).forEach(v => { if (counts[v.status] !== undefined) counts[v.status]++; });
  document.getElementById('absen-summary').textContent =
    `Hadir: ${counts.H} | Sakit: ${counts.S} | Izin: ${counts.I} | Alfa: ${counts.A} | Dispen: ${counts.D}`;
  return counts;
}

document.getElementById('j-mapel').addEventListener('change', onMapelChange);
document.getElementById('j-kelas').addEventListener('change', onKelasChange);

// SIMPAN JURNAL
document.getElementById('btn-simpan-jurnal').addEventListener('click', () => {
  const idMapel = document.getElementById('j-mapel').value;
  const idKelas = document.getElementById('j-kelas').value;
  const materi = document.getElementById('j-materi').value.trim();
  if (!idMapel || !idKelas || !materi) return alert('Mohon lengkapi Mapel, Kelas, dan Materi Pembelajaran.');

  const kelasObj = state.kelas.find(k => k.id === idKelas);
  const dl = Array.from(document.querySelectorAll('#dl-chips .chip.active')).map(c => c.dataset.val);
  const metodeEl = document.querySelector('#metode-chips .chip.active');
  const counts = updateAbsenSummary();

  const detailAbsen = [];
  kelasObj.siswa.forEach((s, idx) => {
    const rec = currentAbsensi[idx];
    if (rec && rec.status !== 'H') {
      detailAbsen.push({ nama: s.nama, status: rec.status, note: rec.note });
    }
  });

  const entry = {
    id: 'j_' + Date.now(),
    tanggal: document.getElementById('j-tanggal').value,
    jam: document.getElementById('j-jam').value.trim(),
    idMapel,
    idKelas,
    tp: document.getElementById('j-tp-select').value || '',
    materi,
    deepLearning: dl,
    metode: metodeEl ? metodeEl.dataset.val : '',
    refleksi: document.getElementById('j-refleksi').value.trim(),
    rekap: counts,
    detailAbsen
  };

  state.jurnal.unshift(entry);
  saveState(true);

  document.getElementById('j-materi').value = '';
  document.getElementById('j-refleksi').value = '';
  onKelasChange();
  alert('Jurnal dan presensi berhasil disimpan!');
});

// MASTER DATA & PROFIL
function renderMaster() {
  const p = state.profil || {};
  document.getElementById('p-nama').value = p.nama || '';
  document.getElementById('p-nip').value = p.nip || '';
  document.getElementById('p-tampil-instansi').checked = Boolean(p.tampilInstansi);
  document.getElementById('p-instansi').value = p.instansi || '';
  document.getElementById('p-sekolah').value = p.sekolah || '';
  document.getElementById('p-bidang').value = p.bidang || '';
  document.getElementById('p-program').value = p.program || '';
  document.getElementById('p-npsn').value = p.npsn || '';
  document.getElementById('p-nss').value = p.nss || '';
  document.getElementById('p-website').value = p.website || '';
  document.getElementById('p-email').value = p.email || '';
  document.getElementById('p-alamat').value = p.alamat || '';
  document.getElementById('p-telp').value = p.telp || '';
  document.getElementById('p-kepsek').value = p.kepsek || '';
  document.getElementById('p-nip-kepsek').value = p.nipKepsek || '';
  document.getElementById('p-ta').value = p.ta || '';
  document.getElementById('p-semester').value = p.semester || 'Ganjil';
  document.getElementById('p-gas-url').value = p.gasUrl || '';

  const logoPrev = document.getElementById('p-logo-preview');
  const btnHapusLogo = document.getElementById('btn-hapus-logo');
  if (p.logo) {
    logoPrev.src = p.logo;
    logoPrev.classList.remove('hidden');
    btnHapusLogo.classList.remove('hidden');
  } else {
    logoPrev.classList.add('hidden');
    btnHapusLogo.classList.add('hidden');
  }

  document.getElementById('list-mapel').innerHTML = (state.mapel || []).map(m => `
    <div class="list-item">
      <span><strong>${esc(m.nama)}</strong> <span class="tag-pill">${m.kategori}</span></span>
      <button type="button" class="btn-danger btn-xs" onclick="deleteMapel('${m.id}')">Hapus</button>
    </div>
  `).join('');

  document.getElementById('list-kelas').innerHTML = (state.kelas || []).map(k => {
    const m = state.mapel.find(x => x.id === k.idMapel);
    return `
      <div class="list-item">
        <span><strong>${esc(k.nama)}</strong> (${m ? esc(m.nama) : '-'}) • ${k.siswa.length} Siswa</span>
        <button type="button" class="btn-danger btn-xs" onclick="deleteKelas('${k.id}')">Hapus</button>
      </div>
    `;
  }).join('');

  document.getElementById('list-atp').innerHTML = (state.atp || []).map(a => {
    const m = state.mapel.find(x => x.id === a.idMapel);
    return `
      <div class="list-item">
        <span><strong>[${esc(a.kode)}]</strong> ${esc(a.deskripsi)} <small>(${m ? esc(m.nama) : '-'})</small></span>
        <button type="button" class="btn-danger btn-xs" onclick="deleteAtp('${a.id}')">Hapus</button>
      </div>
    `;
  }).join('');
}

// UNGGAH & KOMPRESI LOGO SEKOLAH
document.getElementById('p-logo-file').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const max = 180;
      const scale = Math.min(max / img.width, max / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      if (!state.profil) state.profil = {};
      state.profil.logo = canvas.toDataURL('image/png');
      renderMaster();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById('btn-hapus-logo').addEventListener('click', () => {
  if (state.profil) state.profil.logo = '';
  document.getElementById('p-logo-file').value = '';
  renderMaster();
});

document.getElementById('btn-save-profil').addEventListener('click', () => {
  state.profil = {
    nama: document.getElementById('p-nama').value.trim(),
    nip: document.getElementById('p-nip').value.trim(),
    tampilInstansi: document.getElementById('p-tampil-instansi').checked,
    instansi: document.getElementById('p-instansi').value.trim(),
    sekolah: document.getElementById('p-sekolah').value.trim(),
    bidang: document.getElementById('p-bidang').value.trim(),
    program: document.getElementById('p-program').value.trim(),
    npsn: document.getElementById('p-npsn').value.trim(),
    nss: document.getElementById('p-nss').value.trim(),
    website: document.getElementById('p-website').value.trim(),
    email: document.getElementById('p-email').value.trim(),
    alamat: document.getElementById('p-alamat').value.trim(),
    telp: document.getElementById('p-telp').value.trim(),
    kepsek: document.getElementById('p-kepsek').value.trim(),
    nipKepsek: document.getElementById('p-nip-kepsek').value.trim(),
    ta: document.getElementById('p-ta').value.trim(),
    semester: document.getElementById('p-semester').value,
    gasUrl: document.getElementById('p-gas-url').value.trim(),
    logo: (state.profil && state.profil.logo) || ''
  };
  saveState(true);
  alert('Profil guru & pengaturan KOP sekolah disimpan.');
});

document.getElementById('btn-pull-cloud').addEventListener('click', () => {
  const inputUrl = document.getElementById('p-gas-url').value.trim();
  if (inputUrl) {
    state.profil.gasUrl = inputUrl;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  pullFromCloud(false);
});

document.getElementById('btn-add-mapel').addEventListener('click', () => {
  const nama = document.getElementById('m-nama').value.trim();
  if (!nama) return;
  state.mapel.push({ id: 'm_' + Date.now(), nama, kategori: document.getElementById('m-kategori').value });
  document.getElementById('m-nama').value = '';
  saveState(true); renderMapelSelectors(); renderMaster(); onMapelChange();
});

document.getElementById('btn-add-kelas').addEventListener('click', () => {
  const idMapel = document.getElementById('k-mapel').value;
  const nama = document.getElementById('k-nama').value.trim();
  const rawSiswa = document.getElementById('k-siswa').value.trim();
  if (!idMapel || !nama || !rawSiswa) return alert('Isi mapel, nama kelas, dan daftar siswa.');

  const siswa = rawSiswa.split('\n').map(l => l.trim()).filter(Boolean).map((line, i) => ({
    nis: String(i + 1).padStart(3, '0'),
    nama: line
  }));
  state.kelas.push({ id: 'k_' + Date.now(), idMapel, nama, siswa });
  document.getElementById('k-nama').value = '';
  document.getElementById('k-siswa').value = '';
  saveState(true); renderMaster(); onMapelChange();
});

document.getElementById('btn-add-atp').addEventListener('click', () => {
  const idMapel = document.getElementById('a-mapel').value;
  const kode = document.getElementById('a-kode').value.trim();
  const elemen = document.getElementById('a-elemen').value.trim();
  const deskripsi = document.getElementById('a-deskripsi').value.trim();
  if (!idMapel || !kode || !deskripsi) return;
  state.atp.push({ id: 'tp_' + Date.now(), idMapel, elemen, kode, deskripsi });
  document.getElementById('a-kode').value = '';
  document.getElementById('a-deskripsi').value = '';
  saveState(true); renderMaster(); onMapelChange();
});

window.deleteMapel = id => { state.mapel = state.mapel.filter(m => m.id !== id); saveState(true); renderMapelSelectors(); renderMaster(); onMapelChange(); };
window.deleteKelas = id => { state.kelas = state.kelas.filter(k => k.id !== id); saveState(true); renderMaster(); onMapelChange(); };
window.deleteAtp = id => { state.atp = state.atp.filter(a => a.id !== id); saveState(true); renderMaster(); onMapelChange(); };

// REKAP & FILTER
function getFilteredJurnal() {
  const bulan = document.getElementById('r-bulan').value;
  const mapel = document.getElementById('r-mapel').value;
  const kelas = document.getElementById('r-kelas').value;
  return (state.jurnal || []).filter(j => {
    if (bulan && !j.tanggal.startsWith(bulan)) return false;
    if (mapel !== 'ALL' && j.idMapel !== mapel) return false;
    if (kelas !== 'ALL' && j.idKelas !== kelas) return false;
    return true;
  });
}

function renderRekap() {
  const mapelFilter = document.getElementById('r-mapel').value;
  const kelasOpts = (state.kelas || [])
    .filter(k => mapelFilter === 'ALL' || k.idMapel === mapelFilter)
    .map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('');
  const prevKelas = document.getElementById('r-kelas').value;
  document.getElementById('r-kelas').innerHTML = `<option value="ALL">Semua Kelas</option>` + kelasOpts;
  if (prevKelas) document.getElementById('r-kelas').value = prevKelas;

  const list = getFilteredJurnal();
  document.getElementById('rekap-count').textContent = `${list.length} Entri`;
  document.getElementById('rekap-list').innerHTML = list.length ? list.map(j => {
    const m = state.mapel.find(x => x.id === j.idMapel);
    const k = state.kelas.find(x => x.id === j.idKelas);
    const absenText = (j.detailAbsen || []).length
      ? j.detailAbsen.map(a => `${a.nama} (${a.status}${a.note ? ': ' + a.note : ''})`).join(', ')
      : 'Nihil (Hadir Semua)';
    return `
      <div class="list-item" style="flex-direction:column; align-items:stretch;">
        <div style="display:flex; justify-content:space-between;">
          <strong>${j.tanggal} (Jam ${esc(j.jam)}) • ${k ? esc(k.nama) : '-'}</strong>
          <button type="button" class="btn-danger btn-xs" onclick="deleteJurnal('${j.id}')">Hapus</button>
        </div>
        <small>${m ? esc(m.nama) : '-'} | Metode: ${esc(j.metode)} | DL: ${(j.deepLearning || []).join(', ')}</small>
        <div><strong>Materi:</strong> ${esc(j.materi)}</div>
        <small><strong>Presensi:</strong> H:${j.rekap.H} S:${j.rekap.S} I:${j.rekap.I} A:${j.rekap.A} D:${j.rekap.D} — <em>${esc(absenText)}</em></small>
      </div>
    `;
  }).join('') : '<small>Tidak ada data jurnal pada filter ini.</small>';
}

window.deleteJurnal = id => { state.jurnal = state.jurnal.filter(j => j.id !== id); saveState(true); renderRekap(); };
['r-bulan', 'r-mapel', 'r-kelas'].forEach(id => document.getElementById(id).addEventListener('change', renderRekap));

// EKSPOR PDF A4 LANDSCAPE — KOP TATA NASKAH DINAS RESMI & TAHUN PELAJARAN
document.getElementById('btn-export-pdf').addEventListener('click', () => {
  const rows = getFilteredJurnal();
  if (!rows.length) return alert('Tidak ada data untuk dicetak.');
  const p = state.profil || {};

  const logoHtml = p.logo ? `<img src="${p.logo}" class="kop-logo" alt="Logo Sekolah" />` : '';
  const instansiHtml = (p.tampilInstansi && p.instansi) ? `<div class="kop-instansi">${esc(p.instansi)}</div>` : '';
  const bidangHtml = p.bidang ? `<div class="kop-keahlian">Bidang Keahlian: ${esc(p.bidang)}</div>` : '';
  const programHtml = p.program ? `<div class="kop-keahlian">Program Keahlian: ${esc(p.program)}</div>` : '';

  const npsnNssParts = [];
  if (p.npsn) npsnNssParts.push(`NPSN: ${esc(p.npsn)}`);
  if (p.nss) npsnNssParts.push(`NSS/NSM: ${esc(p.nss)}`);
  const npsnNssHtml = npsnNssParts.length ? `<div>${npsnNssParts.join(' &nbsp;&nbsp; ')}</div>` : '';

  const webEmailParts = [];
  if (p.website) webEmailParts.push(`Website: ${esc(p.website)}`);
  if (p.email) webEmailParts.push(`E-mail: ${esc(p.email)}`);
  const webEmailHtml = webEmailParts.length ? `<div>${webEmailParts.join(' &nbsp;&nbsp; ')}</div>` : '';

  const alamatTelpParts = [];
  if (p.alamat) alamatTelpParts.push(esc(p.alamat));
  if (p.telp) alamatTelpParts.push(`Telp. ${esc(p.telp)}`);
  const alamatTelpHtml = alamatTelpParts.length ? `<div>${alamatTelpParts.join(', ')}</div>` : '';

  const tbody = rows.map((j, i) => {
    const m = state.mapel.find(x => x.id === j.idMapel);
    const k = state.kelas.find(x => x.id === j.idKelas);
    const tidakHadir = (j.detailAbsen || []).length
      ? j.detailAbsen.map(a => `${a.nama} (${a.status}${a.note ? ': ' + a.note : ''})`).join(', ')
      : '-';
    return `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td>${j.tanggal}<br><small>Jam ke-${esc(j.jam)}</small></td>
        <td>${m ? esc(m.nama) : '-'}<br><strong>${k ? esc(k.nama) : '-'}</strong></td>
        <td>${j.tp ? `<small><em>${esc(j.tp)}</em></small><br>` : ''}${esc(j.materi)}</td>
        <td>${esc(j.metode)}<br><small>[${(j.deepLearning || []).join(', ')}]</small></td>
        <td>H: ${j.rekap.H} | S: ${j.rekap.S} | I: ${j.rekap.I} | A: ${j.rekap.A} | D: ${j.rekap.D}<br><small>Ketidakhadiran: ${esc(tidakHadir)}</small></td>
        <td>${esc(j.refleksi || '-')}</td>
      </tr>
    `;
  }).join('');

  document.getElementById('print-area').innerHTML = `
    <div class="kop-surat">
      ${logoHtml}
      <div class="kop-teks">
        ${instansiHtml}
        <div class="kop-sekolah">${esc(p.sekolah || 'NAMA SEKOLAH')}</div>
        ${bidangHtml}
        ${programHtml}
        <div class="kop-detail">
          ${npsnNssHtml}
          ${webEmailHtml}
          ${alamatTelpHtml}
        </div>
      </div>
    </div>

    <div class="judul-dokumen">
      <h3>JURNAL KEGIATAN BELAJAR MENGAJAR &amp; PRESENSI SISWA</h3>
      <div>Tahun Pelajaran ${esc(p.ta || '-')} &bull; Semester ${esc(p.semester || '-')}</div>
    </div>

    <table class="print-meta">
      <tr>
        <td style="width:40%;"><strong>Nama Guru:</strong> ${esc(p.nama)}</td>
        <td style="width:30%;"><strong>NIP / NUPTK:</strong> ${esc(p.nip)}</td>
        <td style="width:30%; text-align:right;"><strong>Kurikulum:</strong> Kurikulum Merdeka (Deep Learning)</td>
      </tr>
    </table>

    <table class="print-table">
      <thead>
        <tr>
          <th style="width:4%;">No</th>
          <th style="width:11%;">Tanggal / Jam</th>
          <th style="width:14%;">Mata Pelajaran &amp; Kelas</th>
          <th style="width:24%;">TP / Materi Pembelajaran</th>
          <th style="width:15%;">Metode &amp; Deep Learning</th>
          <th style="width:17%;">Rekap Presensi Siswa</th>
          <th style="width:15%;">Refleksi / Kendala</th>
        </tr>
      </thead>
      <tbody>${tbody}</tbody>
    </table>

    <div class="print-sign">
      <div>Mengetahui,<br>Kepala Sekolah<br><br><br><br><strong><u>${esc(p.kepsek)}</u></strong><br>NIP. ${esc(p.nipKepsek)}</div>
      <div>Guru Mata Pelajaran,<br><br><br><br><br><strong><u>${esc(p.nama)}</u></strong><br>NIP. ${esc(p.nip)}</div>
    </div>
  `;
  window.print();
});

// EKSPOR EXCEL (.XLSX) FORMAT A4 LANDSCAPE
document.getElementById('btn-export-xlsx').addEventListener('click', async () => {
  const rows = getFilteredJurnal();
  if (!rows.length) return alert('Tidak ada data untuk diekspor.');
  if (typeof ExcelJS === 'undefined') return alert('Modul Excel masih dimuat, pastikan terhubung internet.');

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Jurnal Mengajar', {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
    }
  });

  const p = state.profil || {};
  ws.addRow([`JURNAL MENGAJAR & PRESENSI - ${(p.sekolah || '').toUpperCase()}`]);
  ws.addRow([`Guru: ${p.nama} (NIP: ${p.nip}) | Tahun Pelajaran: ${p.ta} | Semester: ${p.semester}`]);
  ws.addRow([]);

  const headerRow = ws.addRow(['No', 'Tanggal', 'Jam Ke', 'Mata Pelajaran', 'Kelas', 'TP / Materi', 'Metode', 'Deep Learning', 'H', 'S', 'I', 'A', 'D', 'Siswa Tidak Hadir', 'Catatan Refleksi']);
  headerRow.font = { bold: true };
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAD3' } };
    cell.border = { top: {style:'thin'}, left: {style:'thin'}, bottom: {style:'thin'}, right: {style:'thin'} };
  });

  rows.forEach((j, idx) => {
    const m = state.mapel.find(x => x.id === j.idMapel);
    const k = state.kelas.find(x => x.id === j.idKelas);
    const absenStr = (j.detailAbsen || []).map(a => `${a.nama} (${a.status}${a.note ? ': ' + a.note : ''})`).join('; ') || '-';
    const r = ws.addRow([
      idx + 1, j.tanggal, j.jam, m ? m.nama : '-', k ? k.nama : '-',
      (j.tp ? `[${j.tp}] ` : '') + j.materi, j.metode, (j.deepLearning || []).join(', '),
      j.rekap.H, j.rekap.S, j.rekap.I, j.rekap.A, j.rekap.D, absenStr, j.refleksi || '-'
    ]);
    r.eachCell(cell => {
      cell.border = { top: {style:'thin'}, left: {style:'thin'}, bottom: {style:'thin'}, right: {style:'thin'} };
      cell.alignment = { wrapText: true, vertical: 'top' };
    });
  });

  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 9 }, { width: 22 }, { width: 12 },
    { width: 32 }, { width: 20 }, { width: 22 }, { width: 5 }, { width: 5 },
    { width: 5 }, { width: 5 }, { width: 5 }, { width: 26 }, { width: 24 }
  ];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Jurnal_KBM_A4_Landscape_${document.getElementById('r-bulan').value || 'Semua'}.xlsx`;
  a.click();
});

// BACKUP, IMPOR JSON, & RESET
document.getElementById('btn-backup-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Backup_JurnalKBM_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
});

document.getElementById('btn-import-json').addEventListener('click', () => {
  document.getElementById('import-json-file').click();
});

document.getElementById('import-json-file').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (imported && imported.profil && Array.isArray(imported.mapel)) {
        state = imported;
        state.profil = { ...defaultData.profil, ...(state.profil || {}) };
        saveState(true);
        refreshAllUI();
        alert('Data berhasil diimpor!');
      } else {
        alert('Format file JSON tidak valid.');
      }
    } catch (err) {
      alert('Gagal membaca file JSON.');
    }
  };
  reader.readAsText(file);
});

document.getElementById('btn-reset-demo').addEventListener('click', () => {
  if (confirm('Hapus semua data dan kembalikan ke contoh awal?')) {
    localStorage.removeItem(STORAGE_KEY);
    state = loadState();
    initJurnalForm();
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

initJurnalForm();