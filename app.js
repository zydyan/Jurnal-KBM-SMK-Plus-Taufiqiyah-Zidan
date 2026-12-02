const STORAGE_KEY = 'jurnalkbm_state_v2';
const STATUS_ORDER = ['H', 'S', 'I', 'A', 'D'];

const METODE_MAP = {
  Kejuruan: [
    'PjBL (Project-Based)',
    'Teaching Factory (TeFa)',
    'Praktikum Lab / Bengkel',
    'Problem-Based (PBL)',
    'Demonstrasi & Simulasi',
    'Unjuk Kerja / Produk'
  ],
  Umum: [
    'Problem-Based (PBL)',
    'Discovery / Inquiry',
    'Diskusi Kelompok',
    'Literasi & Presentasi',
    'Cooperative Learning',
    'Ceramah Interaktif'
  ]
};

const DEFAULT_STATE = {
  profil: {
    nama: 'Muhammad Zidan Maulana, S. Tr. Anim',
    nip: '',
    tampilInstansi: true,
    instansi: 'Yayasan Pesantren Taufiqiyah',
    sekolah: 'SMK Plus Taufiqiyah',
    bidang: 'Teknik Komputer dan Informatika',
    program: 'Rekayasa Perangkat Lunak',
    npsn: '20570882',
    nss: '322051815005',
    website: 'www.smkplus.taufiqiyah.sch.id',
    email: 'smksplustaufiqiyah@gmail.com',
    alamat: 'Jl. Taufiqiyah No. 32 Bulu payung Krebet Bululawang',
    telp: '(0341) 8210145',
    kepsek: "H. Sun'an, S. Pd",
    nipKepsek: '',
    ta: '2026/2027',
    semester: 'Ganjil',
    gasUrl: '',
    logo: ''
  },
  mapel: [],
  kelas: [],
  atp: [],
  jurnal: [],
  nilaiAturan: {},
  penilaian: [],
  nilaiSkor: {}
};

let state = loadState();
let currentAbsensi = {};

/* ========== UTILITAS & MIGRASI DATA ========== */
function normalizeSiswaList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList.map(item => {
    if (typeof item === 'string') {
      return { nis: '', nisn: '', nama: item.trim(), jk: '' };
    }
    return {
      nis: String(item.nis || '').trim(),
      nisn: String(item.nisn || '').trim(),
      nama: String(item.nama || '').trim(),
      jk: String(item.jk || '').trim().toUpperCase()
    };
  }).filter(s => s.nama);
}

function migrateState(raw) {
  const merged = {
    ...DEFAULT_STATE,
    ...(raw || {}),
    profil: { ...DEFAULT_STATE.profil, ...((raw && raw.profil) || {}) },
    mapel: Array.isArray(raw && raw.mapel) ? raw.mapel : [],
    kelas: Array.isArray(raw && raw.kelas) ? raw.kelas : [],
    atp: Array.isArray(raw && raw.atp) ? raw.atp : [],
    jurnal: Array.isArray(raw && raw.jurnal) ? raw.jurnal : [],
    nilaiAturan: (raw && raw.nilaiAturan && typeof raw.nilaiAturan === 'object') ? raw.nilaiAturan : {},
    penilaian: Array.isArray(raw && raw.penilaian) ? raw.penilaian : [],
    nilaiSkor: (raw && raw.nilaiSkor && typeof raw.nilaiSkor === 'object') ? raw.nilaiSkor : {}
  };

  merged.kelas = merged.kelas.map(k => ({
    ...k,
    fase: k.fase || 'F',
    siswa: normalizeSiswaList(k.siswa)
  }));

  return merged;
}

function loadState() {
  try {
    const v2 = localStorage.getItem(STORAGE_KEY);
    if (v2) return migrateState(JSON.parse(v2));
    const v1 = localStorage.getItem('jurnalkbm_state_v1');
    if (v1) {
      const migrated = migrateState(JSON.parse(v1));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (e) {
    console.error('Gagal memuat state:', e);
  }
  return migrateState(DEFAULT_STATE);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTanggalIndo(isoDate) {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const m = parseInt(parts[1], 10) - 1;
  return `${parseInt(parts[2], 10)} ${bulan[m] || parts[1]} ${parts[0]}`;
}

/* ========== SINKRONISASI GOOGLE APPS SCRIPT ========== */
function updateSyncBadge(text, isOk = false) {
  const badge = document.getElementById('btn-sync-now');
  if (!badge) return;
  badge.textContent = text;
  if (isOk) {
    badge.style.background = '#00D615';
    badge.style.color = '#FFFFFF';
    badge.style.borderColor = 'transparent';
  } else {
    badge.style.background = 'rgba(255,255,255,0.2)';
    badge.style.color = '#FFFFFF';
    badge.style.borderColor = 'rgba(255,255,255,0.35)';
  }
}

async function pushToCloud(silent = false) {
  const url = (state.profil.gasUrl || '').trim();
  if (!url) {
    updateSyncBadge('Lokal', false);
    if (!silent) alert('URL Google Apps Script belum diisi di menu Master & ATP.');
    return;
  }
  updateSyncBadge('Menyimpan...', false);
  try {
    const res = await fetch(url, {
      method: 'POST',
      body: JSON.stringify({ action: 'sync', state })
    });
    const data = await res.json();
    if (data && data.status === 'ok') {
      updateSyncBadge('Tersinkron', true);
      if (!silent) alert('Data berhasil disimpan & disinkronkan ke Google Sheets!');
    } else {
      throw new Error((data && data.message) || 'Respon tidak valid');
    }
  } catch (err) {
    console.error(err);
    updateSyncBadge('Offline / Gagal', false);
    if (!silent) alert('Gagal mengirim ke Cloud. Data tetap aman tersimpan lokal di perangkat ini.');
  }
}

async function pullFromCloud(silent = false) {
  const url = (state.profil.gasUrl || '').trim();
  if (!url) {
    if (!silent) alert('URL Google Apps Script belum diisi.');
    return;
  }
  updateSyncBadge('Memuat...', false);
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.status === 'ok' && data.state) {
      state = migrateState(data.state);
      saveState();
      refreshAllUI();
      updateSyncBadge('Tersinkron', true);
      if (!silent) alert('Data terbaru berhasil ditarik dari Google Sheets!');
    } else {
      updateSyncBadge('Tersinkron', true);
      if (!silent) alert('Belum ada data tersimpan di Cloud.');
    }
  } catch (err) {
    console.error(err);
    updateSyncBadge('Offline', false);
    if (!silent) alert('Gagal menarik data dari Cloud. Periksa koneksi internet atau URL Apps Script.');
  }
}

/* ========== NAVIGASI TAB ========== */
function initNavigation() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.target);
      if (target) target.classList.add('active');

      if (btn.dataset.target === 'view-rekap') renderRekapJurnal();
      if (btn.dataset.target === 'view-nilai') renderNilaiView();
      if (btn.dataset.target === 'view-master') renderMasterLists();
    });
  });
}

/* ========== PROFIL & KOP SEKOLAH ========== */
function loadProfilForm() {
  const p = state.profil;
  document.getElementById('header-subtitle').textContent = p.sekolah || 'Kurikulum Merdeka & Deep Learning';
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
  document.getElementById('p-ta').value = p.ta || '2026/2027';
  document.getElementById('p-semester').value = p.semester || 'Ganjil';
  document.getElementById('p-gas-url').value = p.gasUrl || '';

  const imgPrev = document.getElementById('p-logo-preview');
  const btnHapus = document.getElementById('btn-hapus-logo');
  if (p.logo) {
    imgPrev.src = p.logo;
    imgPrev.classList.remove('hidden');
    btnHapus.classList.remove('hidden');
  } else {
    imgPrev.classList.add('hidden');
    btnHapus.classList.add('hidden');
  }
}

function initProfilHandlers() {
  document.getElementById('p-logo-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 180;
        const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        state.profil.logo = canvas.toDataURL('image/png');
        saveState();
        loadProfilForm();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('btn-hapus-logo').addEventListener('click', () => {
    state.profil.logo = '';
    document.getElementById('p-logo-file').value = '';
    saveState();
    loadProfilForm();
  });

  document.getElementById('btn-save-profil').addEventListener('click', () => {
    state.profil = {
      ...state.profil,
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
      gasUrl: document.getElementById('p-gas-url').value.trim()
    };
    saveState();
    loadProfilForm();
    if (state.profil.gasUrl) {
      pushToCloud(false);
    } else {
      alert('Profil & KOP Sekolah tersimpan secara lokal.');
    }
  });

  document.getElementById('btn-pull-cloud').addEventListener('click', () => pullFromCloud(false));
  document.getElementById('btn-sync-now').addEventListener('click', () => {
    if (state.profil.gasUrl) pushToCloud(false);
    else alert('Isi URL Google Apps Script di menu Master & ATP untuk mengaktifkan sinkronisasi Cloud.');
  });
}

/* ========== MASTER MAPEL, KELAS, DATA SISWA & ATP ========== */
function parsePasteSiswa(rawText) {
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.includes('\t')) {
      const cols = line.split('\t').map(c => c.trim());
      if (cols.length >= 3) {
        return {
          nis: cols[0] || '',
          nisn: cols[1] || '',
          nama: cols[2] || '',
          jk: (cols[3] || '').toUpperCase().replace(/[^LP]/g, '')
        };
      }
      if (cols.length === 2) {
        return { nis: cols[0] || '', nisn: '', nama: cols[1] || '', jk: '' };
      }
    }
    return { nis: '', nisn: '', nama: line, jk: '' };
  }).filter(s => s.nama);
}

function populateMapelDropdowns() {
  const ids = ['j-mapel', 'n-mapel', 'r-mapel', 'k-mapel', 'a-mapel'];
  ids.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '';
    if (id === 'r-mapel') {
      sel.innerHTML = '<option value="ALL">Semua Mata Pelajaran</option>';
    }
    if (state.mapel.length === 0) {
      sel.innerHTML += '<option value="">-- Belum ada mapel --</option>';
    } else {
      state.mapel.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.nama;
        sel.appendChild(opt);
      });
    }
    if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
  });

  const copySel = document.getElementById('k-copy-from');
  if (copySel) {
    copySel.innerHTML = '<option value="">-- Input Manual / Paste Baru --</option>';
    state.kelas.forEach(k => {
      const m = state.mapel.find(x => x.id === k.mapelId);
      const opt = document.createElement('option');
      opt.value = k.id;
      opt.textContent = `${k.nama} (${m ? m.nama : 'Mapel'} - ${k.siswa.length} siswa)`;
      copySel.appendChild(opt);
    });
  }
}

function populateKelasForMapel(mapelSelectId, kelasSelectId, includeAll = false) {
  const mapelId = document.getElementById(mapelSelectId).value;
  const kelasSel = document.getElementById(kelasSelectId);
  const prev = kelasSel.value;
  kelasSel.innerHTML = '';

  if (includeAll) {
    kelasSel.innerHTML = '<option value="ALL">Semua Kelas</option>';
  }

  const list = (mapelId === 'ALL')
    ? state.kelas
    : state.kelas.filter(k => k.mapelId === mapelId);

  if (list.length === 0 && !includeAll) {
    kelasSel.innerHTML = '<option value="">-- Belum ada kelas --</option>';
  } else {
    list.forEach(k => {
      const opt = document.createElement('option');
      opt.value = k.id;
      opt.textContent = `${k.nama} (Fase ${k.fase || 'F'})`;
      kelasSel.appendChild(opt);
    });
  }

  if (prev && [...kelasSel.options].some(o => o.value === prev)) kelasSel.value = prev;
}

function renderMasterLists() {
  populateMapelDropdowns();

  // List Mapel
  const lMapel = document.getElementById('list-mapel');
  lMapel.innerHTML = state.mapel.length === 0
    ? '<small style="color:#8F8F8F;">Belum ada mata pelajaran.</small>'
    : state.mapel.map(m => `
      <div class="list-item">
        <div><strong>${escHtml(m.nama)}</strong><br><small style="color:#626262;">Rumpun: ${escHtml(m.kategori)}</small></div>
        <button type="button" class="btn-danger btn-xs" onclick="deleteMapel('${m.id}')">Hapus</button>
      </div>
    `).join('');

  // List Kelas & Data Siswa
  const lKelas = document.getElementById('list-kelas');
  lKelas.innerHTML = state.kelas.length === 0
    ? '<small style="color:#8F8F8F;">Belum ada kelas.</small>'
    : state.kelas.map(k => {
      const m = state.mapel.find(x => x.id === k.mapelId);
      const lengkapCount = k.siswa.filter(s => s.nis || s.nisn).length;
      return `
        <div class="list-item">
          <div>
            <strong>${escHtml(k.nama)}</strong> <span class="tag-pill">Fase ${escHtml(k.fase || 'F')}</span><br>
            <small style="color:#626262;">${escHtml(m ? m.nama : '-')} • ${k.siswa.length} siswa (${lengkapCount} ber-NIS/NISN)</small>
          </div>
          <div style="display:flex; gap:5px;">
            <button type="button" class="btn-secondary btn-xs" onclick="openSiswaEditor('${k.id}')">Data Siswa</button>
            <button type="button" class="btn-danger btn-xs" onclick="deleteKelas('${k.id}')">Hapus</button>
          </div>
        </div>
      `;
    }).join('');

  // List ATP
  const lAtp = document.getElementById('list-atp');
  lAtp.innerHTML = state.atp.length === 0
    ? '<small style="color:#8F8F8F;">Belum ada bank TP/ATP.</small>'
    : state.atp.map(a => {
      const m = state.mapel.find(x => x.id === a.mapelId);
      return `
        <div class="list-item">
          <div>
            <strong>${escHtml(a.kode)}</strong> (${escHtml(m ? m.nama : '-')})<br>
            <small style="color:#626262;">${escHtml(a.elemen ? a.elemen + ' — ' : '')}${escHtml(a.deskripsi)}</small>
          </div>
          <button type="button" class="btn-danger btn-xs" onclick="deleteAtp('${a.id}')">Hapus</button>
        </div>
      `;
    }).join('');
}

window.deleteMapel = function(id) {
  if (!confirm('Hapus mata pelajaran ini beserta kelas terkait?')) return;
  state.mapel = state.mapel.filter(m => m.id !== id);
  state.kelas = state.kelas.filter(k => k.mapelId !== id);
  saveState();
  refreshAllUI();
};

window.deleteKelas = function(id) {
  if (!confirm('Hapus kelas dan daftar siswanya?')) return;
  state.kelas = state.kelas.filter(k => k.id !== id);
  saveState();
  refreshAllUI();
};

window.deleteAtp = function(id) {
  state.atp = state.atp.filter(a => a.id !== id);
  saveState();
  refreshAllUI();
};

/* ========== EDITOR DATA DIRI SISWA (NIS, NISN, NAMA, L/P) ========== */
window.openSiswaEditor = function(kelasId) {
  const k = state.kelas.find(x => x.id === kelasId);
  if (!k) return;
  const m = state.mapel.find(x => x.id === k.mapelId);
  const card = document.getElementById('siswa-editor-card');
  card.classList.remove('hidden');
  document.getElementById('se-kelas-id').value = k.id;
  document.getElementById('se-title').textContent = `Data Siswa: ${k.nama} (${m ? m.nama : ''})`;
  document.getElementById('se-fase').value = k.fase || 'F';

  renderSiswaEditorRows(k);
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function renderSiswaEditorRows(k) {
  const container = document.getElementById('se-list');
  container.innerHTML = k.siswa.map((s, idx) => `
    <div class="se-row" data-idx="${idx}">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="font-size:12px;">#${idx + 1}</strong>
        <button type="button" class="btn-danger btn-xs" onclick="removeSiswaFromEditor('${k.id}', ${idx})">Hapus</button>
      </div>
      <input type="text" class="se-nama" value="${escHtml(s.nama)}" placeholder="Nama Lengkap Siswa" style="padding:7px 9px; font-size:13px;" />
      <div class="se-grid" style="grid-template-columns: 1fr 1fr 78px;">
        <input type="text" class="se-nis" value="${escHtml(s.nis)}" placeholder="NIS" />
        <input type="text" class="se-nisn" value="${escHtml(s.nisn)}" placeholder="NISN" />
        <select class="se-jk">
          <option value="" ${!s.jk ? 'selected' : ''}>L/P</option>
          <option value="L" ${s.jk === 'L' ? 'selected' : ''}>L</option>
          <option value="P" ${s.jk === 'P' ? 'selected' : ''}>P</option>
        </select>
      </div>
    </div>
  `).join('');
}

window.removeSiswaFromEditor = function(kelasId, idx) {
  const k = state.kelas.find(x => x.id === kelasId);
  if (!k) return;
  k.siswa.splice(idx, 1);
  saveState();
  renderSiswaEditorRows(k);
  renderMasterLists();
};

function collectSiswaEditorData() {
  const rows = document.querySelectorAll('#se-list .se-row');
  const updated = [];
  rows.forEach(r => {
    const nama = r.querySelector('.se-nama').value.trim();
    if (!nama) return;
    updated.push({
      nis: r.querySelector('.se-nis').value.trim(),
      nisn: r.querySelector('.se-nisn').value.trim(),
      nama,
      jk: r.querySelector('.se-jk').value
    });
  });
  return updated;
}

function initMasterHandlers() {
  document.getElementById('btn-add-mapel').addEventListener('click', () => {
    const nama = document.getElementById('m-nama').value.trim();
    const kategori = document.getElementById('m-kategori').value;
    if (!nama) return alert('Masukkan nama mata pelajaran.');
    state.mapel.push({ id: uid('m'), nama, kategori });
    document.getElementById('m-nama').value = '';
    saveState();
    refreshAllUI();
  });

  document.getElementById('k-copy-from').addEventListener('change', e => {
    const srcId = e.target.value;
    if (!srcId) return;
    const src = state.kelas.find(x => x.id === srcId);
    if (!src) return;
    if (!document.getElementById('k-nama').value.trim()) {
      document.getElementById('k-nama').value = src.nama;
    }
    document.getElementById('k-fase').value = src.fase || 'F';
    document.getElementById('k-siswa').value = src.siswa
      .map(s => `${s.nis}\t${s.nisn}\t${s.nama}\t${s.jk}`)
      .join('\n');
  });

  document.getElementById('btn-add-kelas').addEventListener('click', () => {
    const mapelId = document.getElementById('k-mapel').value;
    const nama = document.getElementById('k-nama').value.trim();
    const fase = document.getElementById('k-fase').value;
    const rawSiswa = document.getElementById('k-siswa').value;
    if (!mapelId) return alert('Pilih mata pelajaran terlebih dahulu.');
    if (!nama) return alert('Masukkan nama kelas.');
    const siswa = parsePasteSiswa(rawSiswa);
    if (siswa.length === 0) return alert('Masukkan minimal 1 nama siswa.');

    state.kelas.push({ id: uid('k'), mapelId, nama, fase, siswa });
    document.getElementById('k-nama').value = '';
    document.getElementById('k-siswa').value = '';
    document.getElementById('k-copy-from').value = '';
    saveState();
    refreshAllUI();
    alert(`Kelas ${nama} dengan ${siswa.length} siswa berhasil disimpan.`);
  });

  document.getElementById('btn-se-close').addEventListener('click', () => {
    document.getElementById('siswa-editor-card').classList.add('hidden');
  });

  document.getElementById('btn-se-add').addEventListener('click', () => {
    const kelasId = document.getElementById('se-kelas-id').value;
    const k = state.kelas.find(x => x.id === kelasId);
    if (!k) return;
    const nama = document.getElementById('se-new-nama').value.trim();
    if (!nama) return alert('Masukkan nama lengkap siswa.');
    k.siswa = collectSiswaEditorData();
    k.siswa.push({
      nis: document.getElementById('se-new-nis').value.trim(),
      nisn: document.getElementById('se-new-nisn').value.trim(),
      nama,
      jk: document.getElementById('se-new-jk').value
    });
    document.getElementById('se-new-nis').value = '';
    document.getElementById('se-new-nisn').value = '';
    document.getElementById('se-new-nama').value = '';
    document.getElementById('se-new-jk').value = '';
    saveState();
    renderSiswaEditorRows(k);
    renderMasterLists();
  });

  document.getElementById('btn-se-save').addEventListener('click', () => {
    const kelasId = document.getElementById('se-kelas-id').value;
    const k = state.kelas.find(x => x.id === kelasId);
    if (!k) return;
    k.fase = document.getElementById('se-fase').value;
    k.siswa = collectSiswaEditorData();
    saveState();
    refreshAllUI();
    alert('Perubahan data diri siswa berhasil disimpan.');
  });

  document.getElementById('btn-se-sync-same-name').addEventListener('click', () => {
    const kelasId = document.getElementById('se-kelas-id').value;
    const k = state.kelas.find(x => x.id === kelasId);
    if (!k) return;
    k.fase = document.getElementById('se-fase').value;
    k.siswa = collectSiswaEditorData();

    let count = 0;
    state.kelas.forEach(other => {
      if (other.id !== k.id && other.nama.trim().toLowerCase() === k.nama.trim().toLowerCase()) {
        other.fase = k.fase;
        other.siswa = JSON.parse(JSON.stringify(k.siswa));
        count++;
      }
    });
    saveState();
    refreshAllUI();
    alert(count > 0
      ? `Biodata siswa disalin ke ${count} kelas lain yang bernama "${k.nama}".`
      : `Tidak ditemukan kelas lain dengan nama "${k.nama}".`);
  });

  document.getElementById('btn-add-atp').addEventListener('click', () => {
    const mapelId = document.getElementById('a-mapel').value;
    const kode = document.getElementById('a-kode').value.trim();
    const elemen = document.getElementById('a-elemen').value.trim();
    const deskripsi = document.getElementById('a-deskripsi').value.trim();
    if (!mapelId || !kode || !deskripsi) return alert('Pilih mapel, isi kode TP, dan deskripsi TP.');
    state.atp.push({ id: uid('tp'), mapelId, kode, elemen, deskripsi });
    document.getElementById('a-kode').value = '';
    document.getElementById('a-elemen').value = '';
    document.getElementById('a-deskripsi').value = '';
    saveState();
    refreshAllUI();
  });

  // Backup & Import JSON
  document.getElementById('btn-backup-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Backup_JurnalKBM_${new Date().toISOString().slice(0, 10)}.json`;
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
        const parsed = JSON.parse(ev.target.result);
        state = migrateState(parsed);
        saveState();
        refreshAllUI();
        alert('Data cadangan JSON berhasil dipulihkan!');
      } catch (err) {
        alert('File JSON tidak valid.');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    if (!confirm('Reset seluruh data lokal ke kondisi kosong awal?')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = migrateState(DEFAULT_STATE);
    saveState();
    refreshAllUI();
  });
}

/* ========== VIEW 1: JURNAL & 1-TAP PRESENSI ========== */
function updateJurnalSelectors() {
  populateKelasForMapel('j-mapel', 'j-kelas', false);
  const mapelId = document.getElementById('j-mapel').value;
  const m = state.mapel.find(x => x.id === mapelId);
  const kat = m ? m.kategori : 'Kejuruan';
  document.getElementById('kategori-label').textContent = kat;

  const metodeBox = document.getElementById('metode-chips');
  const listMetode = METODE_MAP[kat] || METODE_MAP.Kejuruan;
  metodeBox.innerHTML = listMetode.map((item, idx) => `
    <button type="button" class="chip ${idx === 0 ? 'active' : ''}" data-val="${escHtml(item)}">${escHtml(item)}</button>
  `).join('');

  // TP Dropdown
  const tpList = state.atp.filter(a => a.mapelId === mapelId);
  const tpWrap = document.getElementById('j-tp-wrapper');
  const tpSel = document.getElementById('j-tp-select');
  if (tpList.length > 0) {
    tpWrap.classList.remove('hidden');
    tpSel.innerHTML = '<option value="">-- Ketik materi manual --</option>' +
      tpList.map(t => `<option value="${escHtml(t.kode)}">${escHtml(t.kode)} — ${escHtml(t.deskripsi)}</option>`).join('');
  } else {
    tpWrap.classList.add('hidden');
    tpSel.innerHTML = '';
  }

  renderAbsenList();
}

function renderAbsenList() {
  const kelasId = document.getElementById('j-kelas').value;
  const k = state.kelas.find(x => x.id === kelasId);
  const container = document.getElementById('absen-list');
  currentAbsensi = {};

  if (!k || k.siswa.length === 0) {
    container.innerHTML = '<small style="color:#8F8F8F;">Pilih kelas terlebih dahulu atau tambahkan siswa di menu Master & ATP.</small>';
    updateAbsenSummary();
    return;
  }

  container.innerHTML = k.siswa.map((s, idx) => {
    currentAbsensi[s.nama] = { status: 'H', catatan: '' };
    const meta = [s.nis ? `NIS: ${s.nis}` : '', s.jk ? `(${s.jk})` : ''].filter(Boolean).join(' ');
    return `
      <div class="student-row">
        <div class="student-info">
          <span class="student-name">${idx + 1}. ${escHtml(s.nama)}</span>
          ${meta ? `<span class="student-meta">${escHtml(meta)}</span>` : ''}
          <input type="text" class="student-note hidden" data-nama="${escHtml(s.nama)}" placeholder="Keterangan (misal: surat dokter / lomba...)" />
        </div>
        <button type="button" class="status-btn st-H" data-nama="${escHtml(s.nama)}">H</button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const nama = btn.dataset.nama;
      const cur = currentAbsensi[nama].status;
      const next = STATUS_ORDER[(STATUS_ORDER.indexOf(cur) + 1) % STATUS_ORDER.length];
      currentAbsensi[nama].status = next;
      btn.textContent = next;
      btn.className = `status-btn st-${next}`;

      const noteInput = container.querySelector(`.student-note[data-nama="${CSS.escape(nama)}"]`);
      if (noteInput) {
        if (next === 'H') noteInput.classList.add('hidden');
        else noteInput.classList.remove('hidden');
      }
      updateAbsenSummary();
    });
  });

  container.querySelectorAll('.student-note').forEach(inp => {
    inp.addEventListener('input', () => {
      currentAbsensi[inp.dataset.nama].catatan = inp.value;
    });
  });

  updateAbsenSummary();
}

function updateAbsenSummary() {
  const c = { H: 0, S: 0, I: 0, A: 0, D: 0 };
  Object.values(currentAbsensi).forEach(v => {
    if (c[v.status] !== undefined) c[v.status]++;
  });
  document.getElementById('absen-summary').textContent =
    `Hadir: ${c.H} | Sakit: ${c.S} | Izin: ${c.I} | Alfa: ${c.A} | Dispen: ${c.D}`;
}

function initJurnalHandlers() {
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('j-tanggal').value = today;
  document.getElementById('r-bulan').value = today.slice(0, 7);

  document.getElementById('j-mapel').addEventListener('change', updateJurnalSelectors);
  document.getElementById('j-kelas').addEventListener('change', renderAbsenList);

  document.getElementById('j-tp-select').addEventListener('change', e => {
    const kode = e.target.value;
    if (!kode) return;
    const tp = state.atp.find(a => a.kode === kode);
    if (tp && !document.getElementById('j-materi').value.trim()) {
      document.getElementById('j-materi').value = tp.deskripsi;
    }
  });

  document.getElementById('dl-chips').addEventListener('click', e => {
    if (!e.target.classList.contains('chip')) return;
    e.target.classList.toggle('active');
    if (document.querySelectorAll('#dl-chips .chip.active').length === 0) {
      e.target.classList.add('active');
    }
  });

  document.getElementById('metode-chips').addEventListener('click', e => {
    if (!e.target.classList.contains('chip')) return;
    document.querySelectorAll('#metode-chips .chip').forEach(c => c.classList.remove('active'));
    e.target.classList.add('active');
  });

  document.getElementById('btn-simpan-jurnal').addEventListener('click', () => {
    const tanggal = document.getElementById('j-tanggal').value;
    const jam = document.getElementById('j-jam').value.trim();
    const mapelId = document.getElementById('j-mapel').value;
    const kelasId = document.getElementById('j-kelas').value;
    const tpKode = document.getElementById('j-tp-select').value || '-';
    const materi = document.getElementById('j-materi').value.trim();
    const refleksi = document.getElementById('j-refleksi').value.trim();

    if (!tanggal || !mapelId || !kelasId || !materi) {
      return alert('Lengkapi Tanggal, Mata Pelajaran, Kelas, dan Materi Pembelajaran.');
    }

    const m = state.mapel.find(x => x.id === mapelId);
    const k = state.kelas.find(x => x.id === kelasId);
    const dl = [...document.querySelectorAll('#dl-chips .chip.active')].map(c => c.dataset.val);
    const metodeEl = document.querySelector('#metode-chips .chip.active');
    const metode = metodeEl ? metodeEl.dataset.val : '-';

    const rekapAbsen = { H: 0, S: 0, I: 0, A: 0, D: 0 };
    const tidakHadir = [];
    Object.entries(currentAbsensi).forEach(([nama, info]) => {
      rekapAbsen[info.status]++;
      if (info.status !== 'H') {
        tidakHadir.push(`${nama} (${info.status}${info.catatan ? ': ' + info.catatan : ''})`);
      }
    });

    state.jurnal.unshift({
      id: uid('j'),
      tanggal,
      jam,
      mapelId,
      mapelNama: m ? m.nama : '-',
      kelasId,
      kelasNama: k ? k.nama : '-',
      tpKode,
      materi,
      deepLearning: dl,
      metode,
      refleksi,
      rekapAbsen,
      tidakHadir,
      detailAbsensi: JSON.parse(JSON.stringify(currentAbsensi))
    });

    saveState();
    document.getElementById('j-materi').value = '';
    document.getElementById('j-refleksi').value = '';
    renderAbsenList();

    if (state.profil.gasUrl) {
      pushToCloud(true);
    }
    alert('Jurnal & Presensi berhasil disimpan!');
  });
}

/* ========== VIEW 2: REKAP NILAI KURIKULUM MERDEKA 2026 ========== */
function getAturanKey(mapelId, kelasId) {
  return `${mapelId}__${kelasId}`;
}

function getAturanNilai(mapelId, kelasId) {
  const key = getAturanKey(mapelId, kelasId);
  return {
    mode: 'sumatif',
    kktp: 75,
    bobotF: 40,
    bobotSlm: 40,
    bobotSas: 20,
    ...(state.nilaiAturan[key] || {})
  };
}

function hitungPredikatKM(nilai, kktp) {
  if (nilai === null || nilai === undefined || isNaN(nilai)) {
    return { kode: '-', label: 'Belum Lengkap', tuntas: false };
  }
  if (nilai < kktp - 15) {
    return { kode: 'PB', label: 'Perlu Bimbingan', tuntas: false };
  }
  if (nilai < kktp) {
    return { kode: 'C', label: 'Cukup (Perlu Penguatan)', tuntas: false };
  }
  if (nilai <= kktp + 12) {
    return { kode: 'B', label: 'Baik (Tercapai)', tuntas: true };
  }
  return { kode: 'SB', label: 'Sangat Baik (Mahir)', tuntas: true };
}

function hitungRekapSiswa(siswa, listPenilaian, aturan) {
  const skorMap = {};
  const byJenis = { Formatif: [], SLM: [], STS: [], SAS: [] };

  listPenilaian.forEach(p => {
    const valRaw = (state.nilaiSkor[p.id] && state.nilaiSkor[p.id][siswa.nama] !== undefined)
      ? state.nilaiSkor[p.id][siswa.nama]
      : '';
    if (valRaw !== '' && !isNaN(Number(valRaw))) {
      const num = Number(valRaw);
      skorMap[p.id] = num;
      if (byJenis[p.jenis]) byJenis[p.jenis].push(num);
    } else {
      skorMap[p.id] = null;
    }
  });

  const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const rataFormatif = avg(byJenis.Formatif);
  const rataSlm = avg(byJenis.SLM);
  const gabunganStsSas = [...byJenis.STS, ...byJenis.SAS];
  const rataStsSas = avg(gabunganStsSas);
  const semuaSumatif = [...byJenis.SLM, ...byJenis.STS, ...byJenis.SAS];
  const rataSumatif = avg(semuaSumatif);

  let nilaiAkhir = null;
  if (aturan.mode === 'bobot') {
    let totalBobot = 0;
    let totalSkor = 0;
    if (rataFormatif !== null && aturan.bobotF > 0) {
      totalSkor += rataFormatif * aturan.bobotF;
      totalBobot += aturan.bobotF;
    }
    if (rataSlm !== null && aturan.bobotSlm > 0) {
      totalSkor += rataSlm * aturan.bobotSlm;
      totalBobot += aturan.bobotSlm;
    }
    if (rataStsSas !== null && aturan.bobotSas > 0) {
      totalSkor += rataStsSas * aturan.bobotSas;
      totalBobot += aturan.bobotSas;
    }
    if (totalBobot > 0) nilaiAkhir = Math.round((totalSkor / totalBobot) * 10) / 10;
  } else {
    if (rataSumatif !== null) {
      nilaiAkhir = Math.round(rataSumatif * 10) / 10;
    } else if (rataFormatif !== null) {
      nilaiAkhir = Math.round(rataFormatif * 10) / 10;
    }
  }

  const predikat = hitungPredikatKM(nilaiAkhir, aturan.kktp);
  return {
    skorMap,
    rataFormatif: rataFormatif !== null ? Math.round(rataFormatif * 10) / 10 : null,
    rataSumatif: rataSumatif !== null ? Math.round(rataSumatif * 10) / 10 : null,
    nilaiAkhir,
    predikat
  };
}

function renderNilaiView() {
  populateKelasForMapel('n-mapel', 'n-kelas', false);
  const mapelId = document.getElementById('n-mapel').value;
  const kelasId = document.getElementById('n-kelas').value;
  const k = state.kelas.find(x => x.id === kelasId);

  document.getElementById('n-fase-badge').textContent = `Fase ${(k && k.fase) || 'F'}`;

  // Load aturan
  const aturan = getAturanNilai(mapelId, kelasId);
  document.getElementById('n-mode-hitung').value = aturan.mode;
  document.getElementById('n-kktp').value = aturan.kktp;
  document.getElementById('n-bobot-f').value = aturan.bobotF;
  document.getElementById('n-bobot-slm').value = aturan.bobotSlm;
  document.getElementById('n-bobot-sas').value = aturan.bobotSas;
  document.getElementById('n-bobot-box').classList.toggle('hidden', aturan.mode !== 'bobot');

  // TP dropdown for Nilai
  const tpList = state.atp.filter(a => a.mapelId === mapelId);
  const tpWrap = document.getElementById('n-tp-wrapper');
  const tpSel = document.getElementById('n-tp-select');
  if (tpList.length > 0) {
    tpWrap.classList.remove('hidden');
    tpSel.innerHTML = '<option value="">-- Tanpa tautan TP / Ketik manual --</option>' +
      tpList.map(t => `<option value="${escHtml(t.kode)}">${escHtml(t.kode)} — ${escHtml(t.deskripsi)}</option>`).join('');
  } else {
    tpWrap.classList.add('hidden');
    tpSel.innerHTML = '';
  }

  // Daftar komponen penilaian untuk Mapel + Kelas ini
  const listPenilaian = state.penilaian.filter(p => p.mapelId === mapelId && p.kelasId === kelasId);
  const listContainer = document.getElementById('n-list-penilaian');
  listContainer.innerHTML = listPenilaian.length === 0
    ? '<small style="color:#8F8F8F;">Belum ada komponen penilaian untuk kelas ini. Tambahkan di form atas.</small>'
    : listPenilaian.map(p => `
      <div class="list-item">
        <div>
          <span class="badge-jenis bj-${escHtml(p.jenis)}">${escHtml(p.jenis)}</span>
          <strong>${escHtml(p.nama)}</strong>
          ${p.tanggal ? `<small style="color:#8F8F8F;"> (${formatTanggalIndo(p.tanggal)})</small>` : ''}
        </div>
        <button type="button" class="btn-danger btn-xs" onclick="deletePenilaian('${p.id}')">Hapus</button>
      </div>
    `).join('');

  // Dropdown pilih penilaian untuk diisi
  const pilihSel = document.getElementById('n-pilih-penilaian');
  const prevPenilaian = pilihSel.value;
  pilihSel.innerHTML = '';
  if (listPenilaian.length === 0) {
    pilihSel.innerHTML = '<option value="">-- Buat kolom penilaian dahulu --</option>';
  } else {
    listPenilaian.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `[${p.jenis}] ${p.nama}`;
      pilihSel.appendChild(opt);
    });
    if (prevPenilaian && [...pilihSel.options].some(o => o.value === prevPenilaian)) {
      pilihSel.value = prevPenilaian;
    }
  }

  renderInputSkorSiswa();
  renderLegerNilaiTable();
}

window.deletePenilaian = function(penilaianId) {
  if (!confirm('Hapus kolom penilaian ini beserta skornya?')) return;
  state.penilaian = state.penilaian.filter(p => p.id !== penilaianId);
  delete state.nilaiSkor[penilaianId];
  saveState();
  renderNilaiView();
};

function renderInputSkorSiswa() {
  const mapelId = document.getElementById('n-mapel').value;
  const kelasId = document.getElementById('n-kelas').value;
  const penilaianId = document.getElementById('n-pilih-penilaian').value;
  const k = state.kelas.find(x => x.id === kelasId);
  const aturan = getAturanNilai(mapelId, kelasId);
  const container = document.getElementById('n-input-siswa-list');

  if (!k || k.siswa.length === 0) {
    container.innerHTML = '<small style="color:#8F8F8F;">Belum ada data siswa di kelas ini.</small>';
    return;
  }
  if (!penilaianId) {
    container.innerHTML = '<small style="color:#8F8F8F;">Tambahkan kolom penilaian di bagian 1 untuk mulai mengisi nilai.</small>';
    return;
  }

  const skorObj = state.nilaiSkor[penilaianId] || {};
  container.innerHTML = k.siswa.map((s, idx) => {
    const val = skorObj[s.nama] !== undefined ? skorObj[s.nama] : '';
    const num = val !== '' ? Number(val) : NaN;
    const badgeClass = isNaN(num) ? 'kktp-empty' : (num >= aturan.kktp ? 'kktp-ok' : 'kktp-low');
    const badgeText = isNaN(num) ? '-' : (num >= aturan.kktp ? 'OK' : 'Rem');
    const meta = [s.nis ? `NIS: ${s.nis}` : '', s.jk || ''].filter(Boolean).join(' • ');

    return `
      <div class="student-row">
        <div class="student-info">
          <span class="student-name">${idx + 1}. ${escHtml(s.nama)}</span>
          ${meta ? `<span class="student-meta">${escHtml(meta)}</span>` : ''}
        </div>
        <div class="score-input-wrap">
          <input type="number" inputmode="decimal" min="0" max="100" step="0.5"
            class="score-input" data-nama="${escHtml(s.nama)}" value="${escHtml(val)}" placeholder="0-100" />
          <span class="kktp-dot ${badgeClass}">${badgeText}</span>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.score-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const dot = inp.parentElement.querySelector('.kktp-dot');
      const v = inp.value.trim();
      if (v === '' || isNaN(Number(v))) {
        dot.className = 'kktp-dot kktp-empty';
        dot.textContent = '-';
      } else if (Number(v) >= aturan.kktp) {
        dot.className = 'kktp-dot kktp-ok';
        dot.textContent = 'OK';
      } else {
        dot.className = 'kktp-dot kktp-low';
        dot.textContent = 'Rem';
      }
    });
  });
}

function renderLegerNilaiTable() {
  const mapelId = document.getElementById('n-mapel').value;
  const kelasId = document.getElementById('n-kelas').value;
  const k = state.kelas.find(x => x.id === kelasId);
  const aturan = getAturanNilai(mapelId, kelasId);
  const listPenilaian = state.penilaian.filter(p => p.mapelId === mapelId && p.kelasId === kelasId);
  const table = document.getElementById('n-leger-table');
  const statBar = document.getElementById('n-stat-summary');

  if (!k || k.siswa.length === 0) {
    table.innerHTML = '<tr><td style="padding:12px; color:#8F8F8F;">Belum ada data siswa.</td></tr>';
    statBar.textContent = 'Rata-rata Kelas: 0 | Tertinggi: 0 | Terendah: 0 | Tuntas KKTP: 0%';
    return;
  }

  const headCols = listPenilaian.map(p => `<th>${escHtml(p.nama)}<br><small style="font-weight:400;">(${escHtml(p.jenis)})</small></th>`).join('');
  let html = `
    <thead>
      <tr>
        <th>No</th>
        <th>NIS</th>
        <th>Nama Siswa</th>
        <th>L/P</th>
        ${headCols}
        <th>Rata Formatif</th>
        <th>Rata Sumatif</th>
        <th>Nilai Akhir</th>
        <th>Capaian KKTP (${aturan.kktp})</th>
      </tr>
    </thead>
    <tbody>
  `;

  const nilaiAkhirArr = [];
  let tuntasCount = 0;

  k.siswa.forEach((s, idx) => {
    const res = hitungRekapSiswa(s, listPenilaian, aturan);
    if (res.nilaiAkhir !== null) {
      nilaiAkhirArr.push(res.nilaiAkhir);
      if (res.predikat.tuntas) tuntasCount++;
    }

    const nilaiCols = listPenilaian.map(p => {
      const v = res.skorMap[p.id];
      const low = v !== null && v < aturan.kktp;
      return `<td style="${low ? 'color:#FF3939; font-weight:700;' : ''}">${v !== null ? v : '-'}</td>`;
    }).join('');

    html += `
      <tr>
        <td>${idx + 1}</td>
        <td>${escHtml(s.nis || '-')}</td>
        <td class="left"><strong>${escHtml(s.nama)}</strong></td>
        <td>${escHtml(s.jk || '-')}</td>
        ${nilaiCols}
        <td>${res.rataFormatif !== null ? res.rataFormatif : '-'}</td>
        <td>${res.rataSumatif !== null ? res.rataSumatif : '-'}</td>
        <td><strong>${res.nilaiAkhir !== null ? res.nilaiAkhir : '-'}</strong></td>
        <td><span class="kktp-dot ${res.nilaiAkhir === null ? 'kktp-empty' : (res.predikat.tuntas ? 'kktp-ok' : 'kktp-low')}">${escHtml(res.predikat.label)}</span></td>
      </tr>
    `;
  });

  html += '</tbody>';
  table.innerHTML = html;

  if (nilaiAkhirArr.length > 0) {
    const avgKelas = (nilaiAkhirArr.reduce((a, b) => a + b, 0) / nilaiAkhirArr.length).toFixed(1);
    const maxVal = Math.max(...nilaiAkhirArr);
    const minVal = Math.min(...nilaiAkhirArr);
    const pctTuntas = Math.round((tuntasCount / k.siswa.length) * 100);
    statBar.textContent = `Rata-rata Kelas: ${avgKelas} | Tertinggi: ${maxVal} | Terendah: ${minVal} | Tuntas KKTP: ${tuntasCount}/${k.siswa.length} (${pctTuntas}%)`;
  } else {
    statBar.textContent = `Rata-rata Kelas: - | Tertinggi: - | Terendah: - | Tuntas KKTP: 0/${k.siswa.length} (0%)`;
  }
}

function initNilaiHandlers() {
  document.getElementById('n-mapel').addEventListener('change', renderNilaiView);
  document.getElementById('n-kelas').addEventListener('change', renderNilaiView);

  document.getElementById('n-mode-hitung').addEventListener('change', e => {
    document.getElementById('n-bobot-box').classList.toggle('hidden', e.target.value !== 'bobot');
  });

  document.getElementById('btn-save-aturan-nilai').addEventListener('click', () => {
    const mapelId = document.getElementById('n-mapel').value;
    const kelasId = document.getElementById('n-kelas').value;
    if (!mapelId || !kelasId) return;

    const mode = document.getElementById('n-mode-hitung').value;
    const kktp = Number(document.getElementById('n-kktp').value) || 75;
    const bobotF = Number(document.getElementById('n-bobot-f').value) || 0;
    const bobotSlm = Number(document.getElementById('n-bobot-slm').value) || 0;
    const bobotSas = Number(document.getElementById('n-bobot-sas').value) || 0;

    if (mode === 'bobot' && (bobotF + bobotSlm + bobotSas !== 100)) {
      return alert('Total persentase bobot Formatif + SLM + STS/SAS harus tepat 100%.');
    }

    state.nilaiAturan[getAturanKey(mapelId, kelasId)] = { mode, kktp, bobotF, bobotSlm, bobotSas };
    saveState();
    renderNilaiView();
    alert('Pengaturan pengolahan nilai & KKTP tersimpan.');
  });

  document.getElementById('n-tp-select').addEventListener('change', e => {
    const kode = e.target.value;
    if (!kode) return;
    const jenis = document.getElementById('n-jenis').value;
    const namaInp = document.getElementById('n-nama-penilaian');
    if (!namaInp.value.trim()) {
      namaInp.value = `${jenis} - ${kode}`;
    }
  });

  document.getElementById('btn-add-penilaian').addEventListener('click', () => {
    const mapelId = document.getElementById('n-mapel').value;
    const kelasId = document.getElementById('n-kelas').value;
    const jenis = document.getElementById('n-jenis').value;
    const tanggal = document.getElementById('n-tanggal-penilaian').value;
    const tpKode = document.getElementById('n-tp-select').value || '';
    const nama = document.getElementById('n-nama-penilaian').value.trim();

    if (!mapelId || !kelasId) return alert('Pilih mata pelajaran dan kelas terlebih dahulu.');
    if (!nama) return alert('Masukkan nama atau kode penilaian.');

    const newId = uid('pn');
    state.penilaian.push({ id: newId, mapelId, kelasId, jenis, tpKode, nama, tanggal });
    state.nilaiSkor[newId] = {};
    saveState();

    document.getElementById('n-nama-penilaian').value = '';
    renderNilaiView();
    document.getElementById('n-pilih-penilaian').value = newId;
    renderInputSkorSiswa();
  });

  document.getElementById('n-pilih-penilaian').addEventListener('change', renderInputSkorSiswa);

  document.getElementById('btn-simpan-nilai').addEventListener('click', () => {
    const penilaianId = document.getElementById('n-pilih-penilaian').value;
    if (!penilaianId) return alert('Pilih kolom penilaian terlebih dahulu.');
    if (!state.nilaiSkor[penilaianId]) state.nilaiSkor[penilaianId] = {};

    document.querySelectorAll('#n-input-siswa-list .score-input').forEach(inp => {
      const nama = inp.dataset.nama;
      const val = inp.value.trim();
      if (val === '') {
        delete state.nilaiSkor[penilaianId][nama];
      } else {
        const clamped = Math.max(0, Math.min(100, Number(val)));
        state.nilaiSkor[penilaianId][nama] = clamped;
      }
    });

    saveState();
    renderLegerNilaiTable();
    if (state.profil.gasUrl) pushToCloud(true);
    alert('Nilai siswa berhasil disimpan!');
  });

  document.getElementById('btn-export-nilai-pdf').addEventListener('click', printLegerNilaiPdf);
  document.getElementById('btn-export-nilai-xlsx').addEventListener('click', exportLegerNilaiXlsx);
}

/* ========== VIEW 3: REKAP JURNAL ========== */
function getFilteredJurnal() {
  const bulan = document.getElementById('r-bulan').value;
  const mapelId = document.getElementById('r-mapel').value;
  const kelasId = document.getElementById('r-kelas').value;

  return state.jurnal.filter(j => {
    if (bulan && !j.tanggal.startsWith(bulan)) return false;
    if (mapelId && mapelId !== 'ALL' && j.mapelId !== mapelId) return false;
    if (kelasId && kelasId !== 'ALL' && j.kelasId !== kelasId) return false;
    return true;
  });
}

function renderRekapJurnal() {
  populateKelasForMapel('r-mapel', 'r-kelas', true);
  const list = getFilteredJurnal();
  document.getElementById('rekap-count').textContent = `${list.length} Entri`;

  const container = document.getElementById('rekap-list');
  if (list.length === 0) {
    container.innerHTML = '<small style="color:#8F8F8F;">Belum ada jurnal pada filter bulan/mapel/kelas ini.</small>';
    return;
  }

  container.innerHTML = list.map(j => `
    <div class="list-item" style="align-items:flex-start;">
      <div>
        <strong>${formatTanggalIndo(j.tanggal)} (Jam ${escHtml(j.jam)}) — ${escHtml(j.kelasNama)}</strong><br>
        <small style="color:#3880FF; font-weight:600;">${escHtml(j.mapelNama)}</small><br>
        <div style="margin:4px 0;">${escHtml(j.materi)}</div>
        <small style="color:#626262;">
          H:${j.rekapAbsen.H} S:${j.rekapAbsen.S} I:${j.rekapAbsen.I} A:${j.rekapAbsen.A} D:${j.rekapAbsen.D}
          ${j.tidakHadir && j.tidakHadir.length ? ` • Tidak hadir: ${escHtml(j.tidakHadir.join(', '))}` : ''}
        </small>
      </div>
      <button type="button" class="btn-danger btn-xs" onclick="deleteJurnal('${j.id}')">Hapus</button>
    </div>
  `).join('');
}

window.deleteJurnal = function(id) {
  if (!confirm('Hapus entri jurnal ini?')) return;
  state.jurnal = state.jurnal.filter(j => j.id !== id);
  saveState();
  renderRekapJurnal();
};

function initRekapHandlers() {
  document.getElementById('r-bulan').addEventListener('change', renderRekapJurnal);
  document.getElementById('r-mapel').addEventListener('change', renderRekapJurnal);
  document.getElementById('r-kelas').addEventListener('change', renderRekapJurnal);
  document.getElementById('btn-export-pdf').addEventListener('click', printJurnalPdf);
  document.getElementById('btn-export-xlsx').addEventListener('click', exportJurnalXlsx);
}

/* ========== CETAK PDF RESMI (KOP TATA NASKAH DINAS) ========== */
function buildKopHtml() {
  const p = state.profil;
  const logoHtml = p.logo ? `<img src="${p.logo}" class="kop-logo" alt="Logo" />` : '';
  const instansiHtml = (p.tampilInstansi && p.instansi)
    ? `<div class="kop-instansi">${escHtml(p.instansi)}</div>` : '';
  const keahlianParts = [
    p.bidang ? `Bidang Keahlian : ${escHtml(p.bidang)}` : '',
    p.program ? `Program Keahlian : ${escHtml(p.program)}` : ''
  ].filter(Boolean);
  const keahlianHtml = keahlianParts.length
    ? `<div class="kop-keahlian">${keahlianParts.join('<br>')}</div>` : '';

  const regParts = [
    p.npsn ? `NPSN : ${escHtml(p.npsn)}` : '',
    p.nss ? `NSS/NSM : ${escHtml(p.nss)}` : '',
    p.website ? `Website : ${escHtml(p.website)}` : '',
    p.email ? `E-mail : ${escHtml(p.email)}` : ''
  ].filter(Boolean).join(' &nbsp;|&nbsp; ');

  const addrParts = [
    p.alamat ? escHtml(p.alamat) : '',
    p.telp ? `Telp. ${escHtml(p.telp)}` : ''
  ].filter(Boolean).join(' &nbsp;|&nbsp; ');

  return `
    <div class="kop-surat">
      ${logoHtml}
      <div class="kop-teks">
        ${instansiHtml}
        <div class="kop-sekolah">${escHtml(p.sekolah || 'NAMA SEKOLAH')}</div>
        ${keahlianHtml}
        <div class="kop-detail">
          ${regParts ? `${regParts}<br>` : ''}
          ${addrParts}
        </div>
      </div>
    </div>
  `;
}

function buildSignHtml(tanggalCetak) {
  const p = state.profil;
  return `
    <div class="print-sign">
      <div>
        Mengetahui,<br>Kepala Sekolah<br><br><br><br>
        <strong><u>${escHtml(p.kepsek || '....................................')}</u></strong><br>
        ${p.nipKepsek ? `NIP. ${escHtml(p.nipKepsek)}` : 'NIP. -'}
      </div>
      <div>
        Malang, ${tanggalCetak}<br>Guru Mata Pelajaran<br><br><br><br>
        <strong><u>${escHtml(p.nama || '....................................')}</u></strong><br>
        ${p.nip ? `NIP. ${escHtml(p.nip)}` : 'NIP. -'}
      </div>
    </div>
  `;
}

function printJurnalPdf() {
  const list = getFilteredJurnal().slice().reverse();
  if (list.length === 0) return alert('Tidak ada data jurnal untuk dicetak.');

  const p = state.profil;
  const rows = list.map((j, i) => `
    <tr>
      <td style="text-align:center;">${i + 1}</td>
      <td>${formatTanggalIndo(j.tanggal)}<br><small>Jam ${escHtml(j.jam)}</small></td>
      <td>${escHtml(j.mapelNama)}<br><strong>${escHtml(j.kelasNama)}</strong></td>
      <td>${escHtml(j.tpKode)}</td>
      <td>${escHtml(j.materi)}<br><small><em>${escHtml((j.deepLearning || []).join(', '))} • ${escHtml(j.metode)}</em></small></td>
      <td style="text-align:center;">${j.rekapAbsen.H}</td>
      <td style="text-align:center;">${j.rekapAbsen.S}</td>
      <td style="text-align:center;">${j.rekapAbsen.I}</td>
      <td style="text-align:center;">${j.rekapAbsen.A}</td>
      <td style="text-align:center;">${j.rekapAbsen.D}</td>
      <td>${j.tidakHadir && j.tidakHadir.length ? escHtml(j.tidakHadir.join(', ')) : '-'}</td>
      <td>${escHtml(j.refleksi || '-')}</td>
    </tr>
  `).join('');

  document.getElementById('print-area').innerHTML = `
    ${buildKopHtml()}
    <div class="judul-dokumen">
      <h3>JURNAL KEGIATAN BELAJAR MENGAJAR (KBM) & PRESENSI SISWA</h3>
      <div>Tahun Pelajaran ${escHtml(p.ta)} — Semester ${escHtml(p.semester)}</div>
    </div>
    <table class="print-meta">
      <tr>
        <td style="width:18%;"><strong>Nama Guru</strong></td><td style="width:32%;">: ${escHtml(p.nama)}</td>
        <td style="width:18%;"><strong>Bulan / Periode</strong></td><td style="width:32%;">: ${escHtml(document.getElementById('r-bulan').value || 'Semua')}</td>
      </tr>
    </table>
    <table class="print-table">
      <thead>
        <tr>
          <th rowspan="2" style="width:28px;">No</th>
          <th rowspan="2" style="width:92px;">Hari / Tanggal</th>
          <th rowspan="2" style="width:115px;">Mapel / Kelas</th>
          <th rowspan="2" style="width:52px;">TP</th>
          <th rowspan="2">Materi & Strategi Deep Learning</th>
          <th colspan="5">Rekap Presensi</th>
          <th rowspan="2" style="width:130px;">Siswa Tidak Hadir</th>
          <th rowspan="2" style="width:110px;">Refleksi / Kendala</th>
        </tr>
        <tr>
          <th style="width:24px;">H</th>
          <th style="width:24px;">S</th>
          <th style="width:24px;">I</th>
          <th style="width:24px;">A</th>
          <th style="width:24px;">D</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${buildSignHtml(formatTanggalIndo(new Date().toISOString().slice(0, 10)))}
  `;

  window.print();
}

function printLegerNilaiPdf() {
  const mapelId = document.getElementById('n-mapel').value;
  const kelasId = document.getElementById('n-kelas').value;
  const m = state.mapel.find(x => x.id === mapelId);
  const k = state.kelas.find(x => x.id === kelasId);
  if (!m || !k || k.siswa.length === 0) return alert('Pilih mata pelajaran dan kelas yang memiliki data siswa.');

  const p = state.profil;
  const aturan = getAturanNilai(mapelId, kelasId);
  const listPenilaian = state.penilaian.filter(pn => pn.mapelId === mapelId && pn.kelasId === kelasId);
  const thNilai = listPenilaian.map(pn => `<th>${escHtml(pn.nama)}<br><small>(${escHtml(pn.jenis)})</small></th>`).join('');

  const nilaiArr = [];
  let tuntas = 0;

  const rows = k.siswa.map((s, idx) => {
    const res = hitungRekapSiswa(s, listPenilaian, aturan);
    if (res.nilaiAkhir !== null) {
      nilaiArr.push(res.nilaiAkhir);
      if (res.predikat.tuntas) tuntas++;
    }
    const tdNilai = listPenilaian.map(pn => `<td>${res.skorMap[pn.id] !== null ? res.skorMap[pn.id] : '-'}</td>`).join('');
    return `
      <tr>
        <td>${idx + 1}</td>
        <td>${escHtml(s.nis || '-')}</td>
        <td>${escHtml(s.nisn || '-')}</td>
        <td style="text-align:left;">${escHtml(s.nama)}</td>
        <td>${escHtml(s.jk || '-')}</td>
        ${tdNilai}
        <td>${res.rataFormatif !== null ? res.rataFormatif : '-'}</td>
        <td>${res.rataSumatif !== null ? res.rataSumatif : '-'}</td>
        <td><strong>${res.nilaiAkhir !== null ? res.nilaiAkhir : '-'}</strong></td>
        <td>${escHtml(res.predikat.label)}</td>
      </tr>
    `;
  }).join('');

  const avg = nilaiArr.length ? (nilaiArr.reduce((a, b) => a + b, 0) / nilaiArr.length).toFixed(1) : '-';
  const max = nilaiArr.length ? Math.max(...nilaiArr) : '-';
  const min = nilaiArr.length ? Math.min(...nilaiArr) : '-';
  const pct = k.siswa.length ? Math.round((tuntas / k.siswa.length) * 100) : 0;

  document.getElementById('print-area').innerHTML = `
    ${buildKopHtml()}
    <div class="judul-dokumen">
      <h3>DAFTAR NILAI CAPAIAN KOMPETENSI PESERTA DIDIK (KURIKULUM MERDEKA)</h3>
      <div>Tahun Pelajaran ${escHtml(p.ta)} — Semester ${escHtml(p.semester)}</div>
    </div>
    <table class="print-meta">
      <tr>
        <td style="width:18%;"><strong>Mata Pelajaran</strong></td><td style="width:35%;">: ${escHtml(m.nama)}</td>
        <td style="width:18%;"><strong>Kelas / Fase</strong></td><td style="width:29%;">: ${escHtml(k.nama)} / Fase ${escHtml(k.fase || 'F')}</td>
      </tr>
      <tr>
        <td><strong>Guru Pengampu</strong></td><td>: ${escHtml(p.nama)}</td>
        <td><strong>Batas KKTP</strong></td><td>: ${aturan.kktp} (${aturan.mode === 'bobot' ? `Bobot F:${aturan.bobotF}% SLM:${aturan.bobotSlm}% SAS:${aturan.bobotSas}%` : '100% Rata-Rata Sumatif'})</td>
      </tr>
    </table>
    <table class="print-table" style="text-align:center;">
      <thead>
        <tr>
          <th style="width:26px;">No</th>
          <th style="width:62px;">NIS</th>
          <th style="width:76px;">NISN</th>
          <th>Nama Peserta Didik</th>
          <th style="width:28px;">L/P</th>
          ${thNilai}
          <th style="width:52px;">Rata Form.</th>
          <th style="width:52px;">Rata Sum.</th>
          <th style="width:52px;">Nilai Akhir</th>
          <th style="width:105px;">Ketercapaian KKTP</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:6px; font-size:9.5pt;">
      <strong>Ringkasan Statistik Kelas:</strong> Rata-Rata Kelas: <strong>${avg}</strong> &nbsp;|&nbsp; Nilai Tertinggi: <strong>${max}</strong> &nbsp;|&nbsp; Nilai Terendah: <strong>${min}</strong> &nbsp;|&nbsp; Ketuntasan KKTP: <strong>${tuntas} dari ${k.siswa.length} siswa (${pct}%)</strong>
    </div>
    ${buildSignHtml(formatTanggalIndo(new Date().toISOString().slice(0, 10)))}
  `;

  window.print();
}

/* ========== EKSPOR EXCEL (.XLSX) A4 LANDSCAPE ========== */
async function exportJurnalXlsx() {
  if (!window.ExcelJS) return alert('Library Excel sedang dimuat, silakan coba beberapa detik lagi.');
  const list = getFilteredJurnal().slice().reverse();
  if (list.length === 0) return alert('Tidak ada data jurnal untuk diekspor.');

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Jurnal KBM', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const p = state.profil;
  ws.addRow([p.sekolah || 'SMK PLUS TAUFIQIYAH']);
  ws.addRow([`JURNAL KEGIATAN BELAJAR MENGAJAR — TA ${p.ta} (${p.semester})`]);
  ws.addRow([`Guru: ${p.nama}`]);
  ws.addRow([]);

  const headerRow = ws.addRow(['No', 'Tanggal', 'Jam Ke', 'Mata Pelajaran', 'Kelas', 'TP', 'Materi', 'Deep Learning', 'Metode', 'H', 'S', 'I', 'A', 'D', 'Siswa Tidak Hadir', 'Refleksi']);
  headerRow.font = { bold: true };
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  });

  list.forEach((j, i) => {
    const r = ws.addRow([
      i + 1, j.tanggal, j.jam, j.mapelNama, j.kelasNama, j.tpKode, j.materi,
      (j.deepLearning || []).join(', '), j.metode,
      j.rekapAbsen.H, j.rekapAbsen.S, j.rekapAbsen.I, j.rekapAbsen.A, j.rekapAbsen.D,
      (j.tidakHadir || []).join(', ') || '-', j.refleksi || '-'
    ]);
    r.eachCell(cell => {
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });
  });

  ws.columns.forEach(col => { col.width = 16; });
  ws.getColumn(1).width = 5;
  ws.getColumn(7).width = 30;

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `JurnalKBM_${document.getElementById('r-bulan').value || 'Rekap'}.xlsx`;
  a.click();
}

async function exportLegerNilaiXlsx() {
  if (!window.ExcelJS) return alert('Library Excel sedang dimuat, silakan coba beberapa detik lagi.');
  const mapelId = document.getElementById('n-mapel').value;
  const kelasId = document.getElementById('n-kelas').value;
  const m = state.mapel.find(x => x.id === mapelId);
  const k = state.kelas.find(x => x.id === kelasId);
  if (!m || !k || k.siswa.length === 0) return alert('Pilih mata pelajaran dan kelas yang memiliki data siswa.');

  const p = state.profil;
  const aturan = getAturanNilai(mapelId, kelasId);
  const listPenilaian = state.penilaian.filter(pn => pn.mapelId === mapelId && pn.kelasId === kelasId);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Rekap Nilai', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  ws.addRow([p.sekolah || 'SMK PLUS TAUFIQIYAH']);
  ws.addRow([`DAFTAR NILAI KURIKULUM MERDEKA — TA ${p.ta} (${p.semester})`]);
  ws.addRow([`Mata Pelajaran: ${m.nama} | Kelas: ${k.nama} (Fase ${k.fase || 'F'}) | KKTP: ${aturan.kktp}`]);
  ws.addRow([]);

  const headers = ['No', 'NIS', 'NISN', 'Nama Siswa', 'L/P', ...listPenilaian.map(pn => `${pn.nama} (${pn.jenis})`), 'Rata Formatif', 'Rata Sumatif', 'Nilai Akhir', 'Ketercapaian KKTP'];
  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true };
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  });

  k.siswa.forEach((s, idx) => {
    const res = hitungRekapSiswa(s, listPenilaian, aturan);
    const rowVals = [
      idx + 1,
      s.nis || '-',
      s.nisn || '-',
      s.nama,
      s.jk || '-',
      ...listPenilaian.map(pn => res.skorMap[pn.id] !== null ? res.skorMap[pn.id] : ''),
      res.rataFormatif !== null ? res.rataFormatif : '',
      res.rataSumatif !== null ? res.rataSumatif : '',
      res.nilaiAkhir !== null ? res.nilaiAkhir : '',
      res.predikat.label
    ];
    const r = ws.addRow(rowVals);
    r.eachCell(cell => {
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });
  });

  ws.columns.forEach(col => { col.width = 14; });
  ws.getColumn(1).width = 5;
  ws.getColumn(4).width = 28;
  ws.getColumn(headers.length).width = 22;

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `RekapNilai_${m.nama}_${k.nama}.xlsx`.replace(/\s+/g, '_');
  a.click();
}

/* ========== INISIALISASI APLIKASI ========== */
function refreshAllUI() {
  loadProfilForm();
  populateMapelDropdowns();
  updateJurnalSelectors();
  renderMasterLists();
  renderRekapJurnal();
  renderNilaiView();
}

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initProfilHandlers();
  initMasterHandlers();
  initJurnalHandlers();
  initNilaiHandlers();
  initRekapHandlers();
  refreshAllUI();

  if (state.profil.gasUrl) {
    pullFromCloud(true);
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});