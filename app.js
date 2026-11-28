/* kredit-maliki: Template oleh Maliki Saputra (@malikisaputra) — https://malikisaputra.biz.id. Lisensi Nonkomersial Maliki Studio: wajib kredit, dilarang dijual (lihat LICENSE). */
/* Absensi Santri TPQ Tarbiyatul Aulaad — terhubung ke Google Apps Script & Google Spreadsheet. */
var KONFIG = {
  apiUrl: 'https://script.google.com/macros/s/AKfycbzK3DW3ofmivxKhTe9JkS9RD0jo1-jIAPFfGhaiP4bx7FnHrZGCng1Cj_WHHD-fCQM2JA/exec',
  logo: '',
  fotoSantriBawaan: '',
  fotoMaksPx: 400
};

(function () {
  'use strict';
  var KUNCI_CACHE = 'absensiTpq.cache.v2';
  var KUNCI_PERANGKAT = 'absensiTpq.perangkat';
  var VERSI = 2;
  var NAMA_TEMA = 'TPQ Tarbiyatul Aulaad';
  var DEMO = /[?&]demo\b/.test(location.search);

  // ---------- Utilitas ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function kunciTgl(d) { return d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate()); }
  function dariKunci(k) { var p = String(k || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
  function tambahHari(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function jamDari(iso) { if (!iso) return '--:--'; var d = new Date(iso); if (isNaN(d.getTime())) return String(iso); return dua(d.getHours()) + ':' + dua(d.getMinutes()); }
  function keMenit(hhmm) { var p = String(hhmm || '00:00').split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function durasi(m) { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + 'j ' + (m % 60) + 'm'; }
  function angka(v) { return Math.max(0, parseInt(String(v || '').replace(/\D/g, ''), 10) || 0); }
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var WARNA_AVATAR = ['#4f46e5', '#0e7490', '#be185d', '#15803d', '#c2410c', '#7c3aed', '#0f766e', '#a21caf', '#2563eb', '#b45309'];
  var kurangGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tglPanjang(d) { return HARI_P[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN_P[d.getMonth()] + ' ' + d.getFullYear(); }
  function tglPendek(k) { var d = dariKunci(k); if (isNaN(d.getTime())) return String(k || ''); return d.getDate() + ' ' + BULAN_P[d.getMonth()].slice(0, 3); }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase(); }

  function parseHariPilihan(val) {
    if (Array.isArray(val)) {
      return val.map(function (x) { return Number(x); }).filter(function (n) { return !isNaN(n) && n >= 0 && n <= 6; });
    }
    if (val === '' || val === null || val === undefined) return [1, 2, 3, 4, 5, 6];
    var s = String(val).trim();
    if (!s) return [];
    return s.split(',').map(function (x) { return Number(String(x).trim()); }).filter(function (n) { return !isNaN(n) && n >= 0 && n <= 6; });
  }

  function formatDaftarHari(arr) {
    var list = parseHariPilihan(arr).slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); });
    if (!list.length) return 'Belum dipilih';
    return list.map(function (h) { return HARI[h]; }).join(', ');
  }

  // ---------- Data ----------
  function dataKosong() {
    return {
      versi: VERSI,
      namaLembaga: 'TPQ Tarbiyatul Aulaad',
      kantor: { lat: null, lng: null, radius: 100, pakai: false, wajib: false },
      selfie: { pakai: false, wajib: false },
      pinAdmin: '',
      shift: [
        { id: 'sore', nama: 'Sore', masuk: '15:30', pulang: '17:30', toleransi: 10, ikon: 'pagi' },
        { id: 'malam', nama: 'Malam', masuk: '18:30', pulang: '20:00', toleransi: 10, ikon: 'malam' }
      ],
      karyawan: [],
      absen: [],
      izin: []
    };
  }

  var D = dataKosong();

  function normalisasiState(res) {
    var base = dataKosong();
    if (!res || typeof res !== 'object') return base;
    base.namaLembaga = res.nama_lembaga || res.namaLembaga || 'TPQ Tarbiyatul Aulaad';
    base.pinAdmin = res.pin_admin != null ? String(res.pin_admin).trim() : '';
    if (Array.isArray(res.shift) && res.shift.length) base.shift = res.shift;
    if (res.lokasi && typeof res.lokasi === 'object') {
      base.kantor = {
        lat: res.lokasi.lat != null && res.lokasi.lat !== '' ? Number(res.lokasi.lat) : null,
        lng: res.lokasi.lng != null && res.lokasi.lng !== '' ? Number(res.lokasi.lng) : null,
        radius: Number(res.lokasi.radius) || 100,
        pakai: !!res.lokasi.pakai,
        wajib: !!res.lokasi.wajib
      };
    }
    if (res.selfie && typeof res.selfie === 'object') {
      base.selfie = { pakai: !!res.selfie.pakai, wajib: !!res.selfie.wajib };
    }
    var daftarSantri = Array.isArray(res.santri) ? res.santri : (Array.isArray(res.karyawan) ? res.karyawan : []);
    base.karyawan = daftarSantri.map(function (s, i) {
      var rawHari = s.hariKerja !== undefined ? s.hariKerja : s.hari_kerja;
      return {
        id: String(s.id || ('s' + (i + 1))),
        nama: String(s.nama || '').trim(),
        jabatan: String(s.kelas_jilid || s.jabatan || '').trim(),
        shift: String(s.shift_id || s.shift || (base.shift[0] && base.shift[0].id) || 'sore').trim(),
        pin: s.pin != null ? String(s.pin).trim() : '',
        hariKerja: parseHariPilihan(rawHari),
        aktif: s.aktif !== false,
        warna: s.warna || WARNA_AVATAR[i % WARNA_AVATAR.length],
        mulai: s.mulai || ''
      };
    }).filter(function (s) { return s.nama; });

    base.absen = (Array.isArray(res.absen) ? res.absen : []).map(function (a) {
      return {
        id: String(a.id || ''),
        kid: String(a.santri_id || a.kid || ''),
        tgl: String(a.tgl || ''),
        masuk: a.masuk || null,
        pulang: a.pulang || null,
        telat: Number(a.telat) || 0,
        lembur: 0,
        jadwal: a.jadwal && typeof a.jadwal === 'object' ? a.jadwal : { masuk: a.jadwal_masuk || '', pulang: a.jadwal_pulang || '' },
        lokasi: a.lokasi || null,
        foto: false,
        sumber: String(a.sumber || 'hp')
      };
    }).filter(function (a) { return a.id && a.kid && a.tgl; });

    base.izin = (Array.isArray(res.izin) ? res.izin : []).map(function (z) {
      return {
        id: String(z.id || ''),
        kid: String(z.santri_id || z.kid || ''),
        jenis: String(z.jenis || 'izin'),
        dari: String(z.dari || ''),
        sampai: String(z.sampai || z.dari || ''),
        alasan: String(z.alasan || ''),
        status: String(z.status || 'menunggu'),
        t: z.tgl_aju || z.t || new Date().toISOString(),
        diproses: z.diproses || ''
      };
    }).filter(function (z) { return z.id && z.kid; });

    return base;
  }

  function simpanCache() {
    try { localStorage.setItem(KUNCI_CACHE, JSON.stringify(D)); } catch (e) { }
  }

  function muatCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(KUNCI_CACHE));
      if (raw && typeof raw === 'object') {
        D = normalisasiState(raw);
        NAMA_TEMA = D.namaLembaga || 'TPQ Tarbiyatul Aulaad';
      }
    } catch (e) { }
  }

  function terapkanStateBaru(res) {
    if (!res || res.ok === false) return false;
    D = normalisasiState(res);
    NAMA_TEMA = D.namaLembaga || 'TPQ Tarbiyatul Aulaad';
    $$('[data-tema-nama]').forEach(function (el) { el.textContent = NAMA_TEMA; });
    simpanCache();
    renderSemua();
    return true;
  }

  function ambilDataServer(tampilkanToast) {
    if (!KONFIG.apiUrl) return Promise.resolve(false);
    return fetch(KONFIG.apiUrl + '?action=state&_=' + Date.now(), { method: 'GET', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) {
          terapkanStateBaru(res);
          if (tampilkanToast) toast('Data tersinkronisasi');
          return true;
        }
        if (tampilkanToast) toast('Gagal memuat data dari Spreadsheet');
        return false;
      })
      .catch(function () {
        if (tampilkanToast) toast('Koneksi gagal — periksa jaringan internet');
        return false;
      });
  }

  function kirimAksiServer(payload) {
    if (!KONFIG.apiUrl) return Promise.resolve({ ok: false });
    return fetch(KONFIG.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) {
          terapkanStateBaru(res);
        }
        return res;
      })
      .catch(function () {
        toast('Gagal menyimpan ke Spreadsheet — coba lagi');
        return { ok: false };
      });
  }

  function perangkat() { try { return localStorage.getItem(KUNCI_PERANGKAT); } catch (e) { return null; } }
  function setPerangkat(id) { try { localStorage.setItem(KUNCI_PERANGKAT, id); } catch (e) { } }

  // ---------- Hitungan ----------
  function karyawan(id) { return D.karyawan.filter(function (k) { return k.id === id; })[0]; }
  function aktif() { return D.karyawan.filter(function (k) { return k.aktif !== false; }); }
  function shiftDari(k) { return D.shift.filter(function (s) { return s.id === (k && k.shift); })[0] || D.shift[0]; }
  function absenTgl(kid, tgl) { return D.absen.filter(function (a) { return a.kid === kid && a.tgl === tgl; })[0]; }
  function absenTerbuka(kid) {
    var kini = Date.now();
    return D.absen.filter(function (a) { return a.kid === kid && !a.pulang && kini - new Date(a.masuk) < 20 * 3600e3; })[0];
  }
  function izinPada(kid, tgl, semua) {
    return D.izin.filter(function (z) { return z.kid === kid && (semua || z.status === 'disetujui') && z.dari <= tgl && z.sampai >= tgl; })[0];
  }
  function statusHari(k, tgl) {
    var a = absenTgl(k.id, tgl);
    if (a) return a.telat > 0 ? 'telat' : 'hadir';
    var z = izinPada(k.id, tgl);
    if (z) return z.jenis;
    var hariIni = kunciTgl(new Date());
    if (k.mulai && tgl < k.mulai) return '';
    if (tgl > hariIni) return 'nanti';
    var daftarHari = Array.isArray(k.hariKerja) ? k.hariKerja : [1, 2, 3, 4, 5, 6];
    if (daftarHari.indexOf(dariKunci(tgl).getDay()) < 0) return 'libur';
    if (tgl === hariIni) return 'belum';
    return 'alpa';
  }
  var LABEL = { hadir: 'Hadir', telat: 'Telat', izin: 'Izin', sakit: 'Sakit', cuti: 'Cuti', alpa: 'Alpa', libur: 'Libur', belum: 'Belum absen', nanti: '' };

  function rekapRentang(k, tglAwal, tglAkhir) {
    var r = { hadir: 0, telat: 0, izin: 0, sakit: 0, cuti: 0, alpa: 0, libur: 0, belum: 0, telatMnt: 0, kerja: 0, persen: 0 };
    var cur = dariKunci(tglAwal);
    var end = dariKunci(tglAkhir);
    while (cur <= end) {
      var tgl = kunciTgl(cur);
      var s = statusHari(k, tgl);
      if (s === 'hadir' || s === 'telat') {
        r.hadir++;
        var a = absenTgl(k.id, tgl);
        if (s === 'telat' && a) { r.telat++; r.telatMnt += Number(a.telat) || 0; }
      } else if (r[s] !== undefined) {
        r[s]++;
      }
      if (s && s !== 'libur' && s !== 'nanti' && s !== 'belum') r.kerja++;
      cur = tambahHari(cur, 1);
    }
    var penyebut = r.kerja || (r.hadir + r.izin + r.sakit + r.cuti + r.alpa);
    r.persen = penyebut ? Math.round((r.hadir / penyebut) * 100) : 0;
    return r;
  }

  function rekapBulan(k, th, bl) {
    var awal = th + '-' + dua(bl + 1) + '-01';
    var akhirHari = new Date(th, bl + 1, 0).getDate();
    var akhir = th + '-' + dua(bl + 1) + '-' + dua(akhirHari);
    return rekapRentang(k, awal, akhir);
  }

  function jarakMeter(a, b) {
    var R = 6371000, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(h)));
  }

  // ---------- Komponen kecil ----------
  function avatar(k, cls) {
    var f = k.foto || KONFIG.fotoSantriBawaan;
    return '<span class="avatar ' + (cls || '') + '" data-bagian="aksen" style="background:' + esc(k.warna || WARNA_AVATAR[0]) + '" aria-hidden="true">' + esc(inisial(k.nama)) + (f ? '<img src="' + esc(f) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '</span>';
  }
  function chip(s) { return s ? '<span class="status st-' + s + '">' + esc(LABEL[s] || s) + '</span>' : ''; }
  var tToast;
  function toast(t) { var el = $('#toast'); el.textContent = t; el.classList.add('tampil'); clearTimeout(tToast); tToast = setTimeout(function () { el.classList.remove('tampil'); }, 2800); }
  var WARNA_ST = { hadir: 'var(--s-hadir)', telat: 'var(--s-telat)', izin: 'var(--s-izin)', sakit: 'var(--s-sakit)', cuti: 'var(--s-cuti)', alpa: 'var(--s-alpa)', belum: 'color-mix(in srgb, var(--teks) 22%, var(--kartu))', libur: 'var(--s-libur)' };
  function donat(svg, bagian, total, angkaTeks, ket) {
    var C = 2 * Math.PI * 48, off = 0, html = '<circle class="dasar" cx="60" cy="60" r="48"/>';
    bagian.forEach(function (b) {
      if (!b.n || !total) return;
      var pj = b.n / total * C, celah = bagian.filter(function (x) { return x.n; }).length > 1 ? 2.5 : 0;
      html += '<circle class="seg-d" cx="60" cy="60" r="48" stroke="' + b.warna + '" stroke-dasharray="' + (kurangGerak ? Math.max(0, pj - celah) : 0) + ' ' + C + '" data-pj="' + Math.max(0, pj - celah) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 60 60)"/>';
      off += pj;
    });
    html += '<text class="angka" x="60" y="64">' + esc(angkaTeks) + '</text><text class="ket" x="60" y="80">' + esc(ket) + '</text>';
    svg.innerHTML = html;
    if (!kurangGerak) requestAnimationFrame(function () { requestAnimationFrame(function () { $$('.seg-d', svg).forEach(function (c) { c.setAttribute('stroke-dasharray', c.getAttribute('data-pj') + ' ' + C); }); }); });
  }
  function legenda(ul, bagian, total) {
    ul.innerHTML = bagian.map(function (b) {
      var pct = total ? Math.round(b.n / total * 100) : 0;
      return '<li><i class="titik" style="background:' + b.warna + '"></i><span>' + esc(b.label) + '</span><b>' + b.n + '</b><span class="batang"><i style="width:' + pct + '%;background:' + b.warna + '"></i></span></li>';
    }).join('');
  }

  // ---------- Dialog (promise) ----------
  var dlg = $('#dlg'), dlgSelesai = null;
  function dialog(judul, html, aksi, saatBuka) {
    return new Promise(function (ok) {
      if (dlg.open) tutupDialog(null, true);
      $('#dlgJudul').textContent = judul;
      $('#dlgBadan').innerHTML = html;
      $('#dlgAksi').innerHTML = (aksi || []).map(function (a, i) { return '<button type="' + (a.submit ? 'submit' : 'button') + '" class="btn ' + (a.kelas || '') + '" data-i="' + i + '">' + a.label + '</button>'; }).join('');
      dlgSelesai = ok;
      $$('#dlgAksi button').forEach(function (b) {
        b.onclick = function (e) {
          e.preventDefault();
          var a = aksi[+b.getAttribute('data-i')];
          if (a.cek && a.cek() === false) return;
          tutupDialog(a.nilai === undefined ? true : (typeof a.nilai === 'function' ? a.nilai() : a.nilai));
        };
      });
      dlg.classList.remove('tutup');
      dlg.showModal();
      if (saatBuka) saatBuka($('#dlgBadan'));
      var f = $('#dlgBadan input:not([type=hidden]):not([type=checkbox]), #dlgBadan select, #dlgBadan textarea');
      if (f && !kurangGerak) setTimeout(function () { f.focus(); }, 60); else if (f) f.focus();
    });
  }
  var saatTutup = null;
  function tutupDialog(nilai, langsung) {
    var ok = dlgSelesai; dlgSelesai = null;
    if (saatTutup) { saatTutup(); saatTutup = null; }
    var akhiri = function () { dlg.classList.remove('tutup'); if (dlg.open) dlg.close(); };
    if (langsung || kurangGerak) akhiri(); else { dlg.classList.add('tutup'); setTimeout(akhiri, 190); }
    if (ok) ok(nilai);
  }
  $('#dlgTutup').onclick = function () { tutupDialog(null); };
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); tutupDialog(null); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) tutupDialog(null); });
  $('#dlgForm').addEventListener('submit', function (e) { e.preventDefault(); var b = $('#dlgAksi .utama, #dlgAksi .hijau'); if (b) b.click(); });

  // ---------- PIN ----------
  function pinPad(judul, k, pinBenar, petunjuk) {
    var isi = '';
    var html = '<div class="pin-orang">' + (k ? avatar(k) + '<b>' + esc(k.nama) + '</b><small class="redup">' + esc(k.jabatan || '') + '</small>' : '<span class="logo"><svg><use href="#i-gembok"/></svg></span><b>Masukkan PIN admin</b>') + '</div>' +
      '<div class="pin-titik" id="pinTitik" aria-hidden="true">' + new Array(pinBenar.length + 1).join('<i></i>') + '</div>' +
      '<p class="sr" id="pinSr" aria-live="polite">0 dari ' + pinBenar.length + ' angka</p>' +
      '<p class="pin-pesan" id="pinPesan">' + (petunjuk ? '<span class="redup">' + esc(petunjuk) + '</span>' : '') + '</p>' +
      '<div class="pin-pad" id="pinPad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') +
      '<button type="button" class="kosong" tabindex="-1" aria-hidden="true"></button><button type="button" data-n="0">0</button><button type="button" data-n="del" aria-label="Hapus angka"><svg><use href="#i-hapus-angka"/></svg></button></div>';
    return dialog(judul, html, [], function (badan) {
      function gambar() {
        $$('#pinTitik i', badan).forEach(function (t, i) { t.classList.toggle('isi', i < isi.length); });
        $('#pinSr', badan).textContent = isi.length + ' dari ' + pinBenar.length + ' angka';
      }
      function tekan(n) {
        if (n === 'del') { isi = isi.slice(0, -1); gambar(); return; }
        if (isi.length >= pinBenar.length) return;
        isi += n; gambar();
        if (isi.length === pinBenar.length) {
          if (isi === pinBenar) setTimeout(function () { tutupDialog(true); }, 140);
          else {
            var t = $('#pinTitik', badan); t.classList.add('salah'); $('#pinPesan', badan).textContent = 'PIN salah, coba lagi';
            setTimeout(function () { t.classList.remove('salah'); isi = ''; gambar(); }, 420);
          }
        }
      }
      $$('#pinPad button[data-n]', badan).forEach(function (b) { b.onclick = function () { tekan(b.getAttribute('data-n')); }; });
      var kb = function (e) { if (!dlg.open) return; if (/^\d$/.test(e.key)) { tekan(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { tekan('del'); e.preventDefault(); } };
      document.addEventListener('keydown', kb); saatTutup = function () { document.removeEventListener('keydown', kb); };
      setTimeout(function () { var b = $('#pinPad button[data-n="1"]', badan); if (b) b.focus(); }, 80);
    });
  }
  var sesiAdmin = DEMO;
  function perluAdmin() {
    if (!D.pinAdmin || sesiAdmin) return Promise.resolve(true);
    return pinPad('Khusus admin', null, D.pinAdmin, '').then(function (ok) { if (ok) sesiAdmin = true; return !!ok; });
  }

  // ---------- Lokasi & selfie ----------
  function ambilLokasi() {
    return new Promise(function (ok) {
      if (!navigator.geolocation) return ok({ galat: 'Browser ini tidak mendukung lokasi' });
      navigator.geolocation.getCurrentPosition(function (p) { ok({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }); },
        function (e) { ok({ galat: e.code === 1 ? 'Izin lokasi ditolak' : 'Lokasi tidak ditemukan' }); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 });
    });
  }
  function ambilSelfie(wajib) {
    var stream = null;
    var html = '<div class="selfie" id="selfieBox"><p>Menyalakan kamera…</p></div><p class="bantuan">Selfie hanya ditampilkan di perangkat ini.</p>';
    var aksi = [{ label: '<svg><use href="#i-kamera"/></svg>Ambil foto', kelas: 'utama', nilai: function () {
      var v = $('#selfieBox video'); if (!v || !v.videoWidth) return null;
      var c = document.createElement('canvas'), w = 180, h = Math.round(180 * 4 / 3); c.width = w; c.height = h;
      var x = c.getContext('2d'), sk = Math.max(w / v.videoWidth, h / v.videoHeight);
      x.translate(w, 0); x.scale(-1, 1);
      x.drawImage(v, (w - v.videoWidth * sk) / 2, (h - v.videoHeight * sk) / 2, v.videoWidth * sk, v.videoHeight * sk);
      return c.toDataURL('image/jpeg', 0.62);
    }, cek: function () { var v = $('#selfieBox video'); if (!v || !v.videoWidth) { toast('Kamera belum siap'); return false; } } }];
    if (!wajib) aksi.unshift({ label: 'Lewati', nilai: 'lewati' });
    return dialog('Selfie absen', html, aksi, function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#selfieBox').innerHTML = '<p>Kamera tidak tersedia di browser ini.</p>'; return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 } }, audio: false }).then(function (s) {
        stream = s;
        if (!dlg.open) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        $('#selfieBox').innerHTML = '<video autoplay playsinline muted></video><span class="bingkai"></span>';
        $('#selfieBox video').srcObject = s;
      }).catch(function () { $('#selfieBox').innerHTML = '<p>Kamera tidak bisa dibuka (izin ditolak atau dipakai aplikasi lain).</p>'; });
      saatTutup = function () { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); };
    });
  }

  // ---------- Alur absen ----------
  function prosesAbsen(kid, sumber) {
    var k = karyawan(kid); if (!k) { toast('Pilih santri dulu'); return Promise.resolve(); }
    var hariIni = kunciTgl(new Date()), terbuka = absenTerbuka(kid), sudah = absenTgl(kid, hariIni);
    if (!terbuka && sudah && sudah.pulang) { toast(k.nama.split(' ')[0] + ' sudah absen pulang hari ini'); return Promise.resolve(); }
    var pulang = !!terbuka, lokasi = null;
    var langkah = k.pin ? pinPad(pulang ? 'Absen pulang' : 'Absen masuk', k, String(k.pin)) : Promise.resolve(true);
    return langkah.then(function (ok) {
      if (!ok) return null;
      if (!D.kantor.pakai) return true;
      toast('Mengambil lokasi…');
      return ambilLokasi().then(function (g) {
        if (g.galat) {
          if (D.kantor.wajib) { dialog('Lokasi diperlukan', '<p>' + esc(g.galat) + '. Absen ditolak karena TPQ mewajibkan lokasi. Izinkan lokasi di browser lalu coba lagi.</p>', [{ label: 'Mengerti', kelas: 'utama' }]); return null; }
          return true;
        }
        lokasi = { lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), jarak: null };
        if (D.kantor.lat != null && D.kantor.lng != null) {
          lokasi.jarak = jarakMeter(lokasi, { lat: D.kantor.lat, lng: D.kantor.lng });
          if (D.kantor.wajib && lokasi.jarak > D.kantor.radius) {
            dialog('Di luar area TPQ', '<p>Jarakmu <b>' + lokasi.jarak.toLocaleString('id-ID') + ' m</b> dari TPQ, batasnya ' + D.kantor.radius + ' m.</p>', [{ label: 'Mengerti', kelas: 'utama' }]);
            return null;
          }
        }
        return true;
      });
    }).then(function (ok) {
      if (!ok) return null;
      if (!D.selfie.pakai) return '';
      return ambilSelfie(D.selfie.wajib).then(function (f) { if (f === null) return null; return f === 'lewati' ? '' : f; });
    }).then(function (foto) {
      if (foto === null || foto === undefined) return;
      var kini = new Date(), rec;
      if (pulang) {
        rec = Object.assign({}, terbuka, { pulang: kini.toISOString() });
        if (lokasi) rec.lokasi = lokasi;
      } else {
        var sh = shiftDari(k), tgl = hariIni;
        var mM = keMenit(sh.masuk), mP = keMenit(sh.pulang), mK = kini.getHours() * 60 + kini.getMinutes();
        if (mP < mM && mK < mP) tgl = kunciTgl(tambahHari(kini, -1));
        if (absenTgl(kid, tgl)) { toast('Sudah absen untuk ' + tglPendek(tgl)); return; }
        var dJadwal = dariKunci(tgl); dJadwal.setMinutes(keMenit(sh.masuk));
        var tel = Math.round((kini - dJadwal) / 60e3);
        rec = {
          id: uid(),
          santri_id: kid,
          kid: kid,
          tgl: tgl,
          masuk: kini.toISOString(),
          pulang: null,
          telat: tel > sh.toleransi ? tel : 0,
          jadwal: { masuk: sh.masuk, pulang: sh.pulang },
          lokasi: lokasi,
          sumber: sumber
        };
      }
      rec.santri_id = kid;
      toast('Menyimpan ke Spreadsheet…');
      return kirimAksiServer({ action: 'absen', record: rec }).then(function (res) {
        if (!res || !res.ok) return;
        var telat = !pulang && rec.telat > 0;
        var sub = pulang ? 'Durasi ' + durasi((new Date(rec.pulang) - new Date(rec.masuk)) / 60e3) : telat ? 'Telat ' + rec.telat + ' menit dari jadwal ' + rec.jadwal.masuk : 'Tepat waktu. Semangat mengaji!';
        var html = '<div class="hasil"><span class="centang' + (telat ? ' telat' : '') + '"><svg><use href="#i-cek"/></svg></span><p class="waktu">' + jamDari(pulang ? rec.pulang : rec.masuk) + '</p><b>' + (pulang ? 'Hati-hati di jalan, ' : 'Ahlan wa sahlan, ') + esc(k.nama.split(' ')[0]) + '</b><p class="redup">' + esc(sub) + '</p>' +
          (lokasi && lokasi.jarak != null ? '<span class="status st-hadir">' + lokasi.jarak + ' m dari TPQ</span>' : '') + '</div>';
        return dialog(pulang ? 'Absen pulang tercatat' : 'Absen masuk tercatat', html, [{ label: 'Selesai', kelas: 'utama' }]);
      });
    });
  }

  // ---------- Navigasi ----------
  var HAL_ADMIN = ['rekap', 'karyawan', 'atur'];
  var halAktif = 'absen';
  function buka(h, lewatiKunci) {
    if (HAL_ADMIN.indexOf(h) >= 0 && !lewatiKunci && D.pinAdmin && !sesiAdmin) { perluAdmin().then(function (ok) { if (ok) buka(h, true); }); return; }
    halAktif = h;
    $$('.hal').forEach(function (s) { s.hidden = s.id !== 'hal-' + h; });
    $$('.nav[data-hal]').forEach(function (b) { var on = b.getAttribute('data-hal') === h; b.classList.toggle('aktif', on); if (on) { b.setAttribute('aria-current', 'page'); b.setAttribute('data-bagian', 'utama'); } else { b.removeAttribute('aria-current'); b.removeAttribute('data-bagian'); } });
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + h);
    render(h);
    window.scrollTo(0, 0);
  }
  $$('.nav[data-hal]').forEach(function (b) { b.onclick = function () { buka(b.getAttribute('data-hal')); }; });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-buka]'); if (b) buka(b.getAttribute('data-buka')); });
  function render(h) { ({ absen: renderAbsen, kalender: renderKalender, rekap: renderRekap, izin: renderIzin, karyawan: renderKaryawan, atur: renderAtur })[h](); renderLencana(); }
  function renderSemua() { render(halAktif); if (!$('#kiosk').hidden) renderKiosk(); }
  function renderLencana() {
    var n = D.izin.filter(function (z) { return z.status === 'menunggu'; }).length;
    ['#lencanaIzin', '#lencanaIzin2'].forEach(function (s) { var el = $(s); if (!el) return; el.hidden = !n; el.textContent = n; el.setAttribute('aria-label', n + ' pengajuan menunggu'); });
  }

  // ---------- ABSEN ----------
  function sapaan() { var j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }
  function kidAbsen() { var p = perangkat(); if (p && karyawan(p) && karyawan(p).aktif !== false) return p; var a = aktif()[0]; return a ? a.id : null; }
  $('#pilihOrang').onchange = function () { setPerangkat(this.value); renderAbsen(); };
  function renderAbsen() {
    var kid = kidAbsen(), k = karyawan(kid), sel = $('#pilihOrang');
    sel.innerHTML = aktif().map(function (x) { return '<option value="' + x.id + '"' + (x.id === kid ? ' selected' : '') + '>' + esc(x.nama) + (x.jabatan ? ' (' + esc(x.jabatan) + ')' : '') + '</option>'; }).join('') || '<option>Belum ada santri</option>';
    $('#sapa').textContent = sapaan() + (k ? ', ' + k.nama.split(' ')[0] : '');
    var sh = shiftDari(k);
    $('#shiftChip').innerHTML = '<svg><use href="#i-' + (sh.ikon === 'malam' ? 'bulan' : 'matahari') + '"/></svg>Sesi ' + esc(sh.nama) + ' · ' + esc(sh.masuk) + '–' + esc(sh.pulang) + ' · toleransi ' + sh.toleransi + ' mnt';
    var syarat = [];
    if (D.kantor.pakai) syarat.push('<span class="' + (D.kantor.wajib ? 'peringatan' : 'ok') + '"><svg><use href="#i-pin"/></svg>' + (D.kantor.wajib ? 'Wajib dalam ' + D.kantor.radius + ' m' : 'Lokasi dicatat') + '</span>');
    if (D.selfie.pakai) syarat.push('<span class="' + (D.selfie.wajib ? 'peringatan' : 'ok') + '"><svg><use href="#i-kamera"/></svg>' + (D.selfie.wajib ? 'Selfie wajib' : 'Selfie') + '</span>');
    if (k && k.pin) syarat.push('<span><svg><use href="#i-gembok"/></svg>PIN santri</span>');
    $('#syarat').innerHTML = syarat.join('');
    renderTombol();
    renderTim();
  }
  function renderTombol() {
    var kid = kidAbsen(), k = karyawan(kid), b = $('#tombolAbsen');
    var terbuka = kid && absenTerbuka(kid), hariIni = kunciTgl(new Date()), rec = terbuka || (kid && absenTgl(kid, hariIni));
    b.classList.remove('pulang', 'selesai');
    if (!k) { $('#labelAbsen').textContent = 'Check-in'; $('#subAbsen').textContent = 'Tambah santri dulu'; }
    else if (terbuka) { b.classList.add('pulang'); $('#labelAbsen').textContent = 'Check-out'; $('#subAbsen').textContent = 'Masuk ' + jamDari(terbuka.masuk); }
    else if (rec && rec.pulang) { b.classList.add('selesai'); $('#labelAbsen').textContent = 'Selesai'; $('#subAbsen').textContent = 'Sampai jumpa besok'; }
    else { $('#labelAbsen').textContent = 'Check-in'; $('#subAbsen').textContent = 'Tap untuk absen masuk'; }
    b.setAttribute('aria-label', $('#labelAbsen').textContent + (k ? ' sebagai ' + k.nama : '') + '. ' + $('#subAbsen').textContent);
    $('#vMasuk').textContent = rec ? jamDari(rec.masuk) : '--:--';
    $('#vMasuk').className = rec && rec.telat ? 'telat' : '';
    $('#vMasuk').title = rec && rec.telat ? 'Telat ' + rec.telat + ' menit' : '';
    $('#vPulang').textContent = rec && rec.pulang ? jamDari(rec.pulang) : '--:--';
    var mnt = rec ? ((rec.pulang ? new Date(rec.pulang) : new Date()) - new Date(rec.masuk)) / 60e3 : 0;
    $('#vDurasi').textContent = durasi(mnt);
    var target = rec && rec.jadwal ? Math.max(1, (keMenit(rec.jadwal.pulang) - keMenit(rec.jadwal.masuk))) : 120;
    $('#cincinIsi').style.strokeDashoffset = 641 * (1 - Math.min(1, rec ? mnt / target : 0));
  }
  $('#tombolAbsen').onclick = function () { prosesAbsen(kidAbsen(), 'hp'); };
  function hitungHari() {
    var hariIni = kunciTgl(new Date()), c = { hadir: 0, telat: 0, izin: 0, belum: 0, libur: 0 };
    var baris = aktif().map(function (k) {
      var s = statusHari(k, hariIni);
      var g = s === 'sakit' || s === 'cuti' ? 'izin' : s === 'alpa' ? 'belum' : s;
      if (c[g] !== undefined) c[g]++;
      return { k: k, s: s, a: absenTgl(k.id, hariIni) || absenTerbuka(k.id) };
    });
    return { c: c, baris: baris };
  }
  function renderTim() {
    var h = hitungHari(), c = h.c, total = c.hadir + c.telat + c.izin + c.belum;
    var bag = [{ label: 'Tepat waktu', n: c.hadir, warna: 'var(--s-hadir)' }, { label: 'Telat', n: c.telat, warna: 'var(--s-telat)' }, { label: 'Izin/sakit', n: c.izin, warna: 'var(--s-izin)' }, { label: 'Belum absen', n: c.belum, warna: WARNA_ST.belum }];
    donat($('#donatHari'), bag, total, (c.hadir + c.telat) + '/' + total, 'hadir');
    $('#donatHari').setAttribute('aria-label', (c.hadir + c.telat) + ' dari ' + total + ' santri hadir hari ini');
    legenda($('#legendaHari'), bag, total);
    var urut = { telat: 1, hadir: 2, belum: 0, izin: 3, sakit: 3, cuti: 3, libur: 4 };
    h.baris.sort(function (a, b) { return (urut[a.s] || 0) - (urut[b.s] || 0); });
    $('#daftarTim').innerHTML = h.baris.map(function (r, i) {
      var sh = shiftDari(r.k), ket = (r.k.jabatan ? r.k.jabatan + ' · ' : '') + (r.a ? 'Masuk ' + jamDari(r.a.masuk) + (r.a.pulang ? ' · pulang ' + jamDari(r.a.pulang) : '') : 'Sesi ' + sh.nama + ' ' + sh.masuk);
      var ch = chip(r.s);
      if (r.s === 'belum' && keMenit(sh.masuk) > new Date().getHours() * 60 + new Date().getMinutes() && keMenit(sh.pulang) > keMenit(sh.masuk)) ch = '<span class="status st-libur">Mulai ' + esc(sh.masuk) + '</span>';
      else if (r.s === 'belum' && keMenit(sh.masuk) + sh.toleransi < new Date().getHours() * 60 + new Date().getMinutes()) ch = '<span class="status st-alpa">Belum absen</span>';
      return '<li style="--i:' + i + '">' + avatar(r.k) + '<span class="nm"><b>' + esc(r.k.nama) + '</b><small>' + esc(ket) + '</small></span>' + ch + '</li>';
    }).join('') || '<li class="redup">Belum ada santri. Tambahkan di menu Santri.</li>';
  }
  $('#ajukanIzin').onclick = function () { formIzin(kidAbsen()); };

  // ---------- Jam hidup ----------
  var menitTerakhir = -1;
  function detik() {
    var d = new Date(), j = dua(d.getHours()) + ':' + dua(d.getMinutes());
    $('#jamHidup').innerHTML = j + '<small>:' + dua(d.getSeconds()) + '</small>';
    $('#tglHari').textContent = tglPanjang(d);
    $('#pilJamKini').textContent = j;
    if (!$('#kiosk').hidden) { $('#kioskJam').textContent = j; $('#kioskTgl').textContent = tglPanjang(d); }
    if (d.getMinutes() !== menitTerakhir) { menitTerakhir = d.getMinutes(); if (halAktif === 'absen') { renderTombol(); renderTim(); } }
  }
  setInterval(detik, 1000);

  // ---------- KALENDER ----------
  var kalK = null, kalBulan = new Date(); kalBulan.setDate(1);
  var tglDipilih = null;
  $('#kalSebelum').onclick = function () { kalBulan.setMonth(kalBulan.getMonth() - 1); tglDipilih = null; renderKalender(); };
  $('#kalSesudah').onclick = function () { kalBulan.setMonth(kalBulan.getMonth() + 1); tglDipilih = null; renderKalender(); };
  function renderKalender() {
    var daftar = aktif();
    if (!kalK || !karyawan(kalK)) kalK = kidAbsen();
    $('#chipOrang').innerHTML = daftar.map(function (k) { return '<button class="chip" role="tab" aria-selected="' + (k.id === kalK) + '" data-k="' + k.id + '">' + avatar(k) + esc(k.nama.split(' ')[0]) + '</button>'; }).join('');
    $$('#chipOrang .chip').forEach(function (b) { b.onclick = function () { kalK = b.getAttribute('data-k'); tglDipilih = null; renderKalender(); }; });
    var k = karyawan(kalK), th = kalBulan.getFullYear(), bl = kalBulan.getMonth();
    $('#kalBulan').textContent = BULAN_P[bl] + ' ' + th;
    if (!k) { $('#kalGrid').innerHTML = '<p class="redup">Belum ada santri.</p>'; return; }
    var r = rekapBulan(k, th, bl);
    $('#kalStat').innerHTML = [['Hadir', r.hadir, 1], ['Telat', r.telat], ['Izin', r.izin + r.sakit + r.cuti], ['Alpa', r.alpa], ['Persen', r.persen + '%']].map(function (s) { return '<div' + (s[2] ? ' class="sorot" data-bagian="aksen"' : '') + '><b>' + s[1] + '</b><small>' + s[0] + '</small></div>'; }).join('');
    var awal = new Date(th, bl, 1).getDay(), awalSen = (awal + 6) % 7, akhir = new Date(th, bl + 1, 0).getDate(), hariIni = kunciTgl(new Date());
    var html = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (h) { return '<span class="hd" role="columnheader">' + h + '</span>'; }).join('');
    for (var i = 0; i < awalSen; i++) html += '<span class="hari kosong" aria-hidden="true"></span>';
    for (var t = 1; t <= akhir; t++) {
      var tgl = th + '-' + dua(bl + 1) + '-' + dua(t), s = statusHari(k, tgl), a = absenTgl(k.id, tgl);
      var lbl = t + ' ' + BULAN_P[bl] + ': ' + (LABEL[s] || 'tidak ada data') + (a ? ', masuk ' + jamDari(a.masuk) : '');
      html += '<button class="hari ' + (s || 'nanti') + (tgl === hariIni ? ' kini' : '') + (tgl === tglDipilih ? ' dipilih' : '') + '" style="--i:' + t + '" data-t="' + tgl + '" aria-label="' + esc(lbl) + '">' + t + (a ? '<small>' + jamDari(a.masuk) + '</small>' : '') + '</button>';
    }
    $('#kalGrid').innerHTML = html;
    $$('#kalGrid .hari[data-t]').forEach(function (b) { b.onclick = function () { tglDipilih = b.getAttribute('data-t'); $$('#kalGrid .dipilih').forEach(function (x) { x.classList.remove('dipilih'); }); b.classList.add('dipilih'); detailHari(k, tglDipilih); }; });
    $('#legendaKal').innerHTML = ['hadir', 'telat', 'izin', 'sakit', 'alpa', 'libur'].map(function (s) { return '<li><i style="background:' + WARNA_ST[s] + '"></i>' + LABEL[s] + '</li>'; }).join('');
    var bag = [{ label: 'Tepat waktu', n: r.hadir - r.telat, warna: 'var(--s-hadir)' }, { label: 'Telat', n: r.telat, warna: 'var(--s-telat)' }, { label: 'Izin/sakit', n: r.izin + r.sakit + r.cuti, warna: 'var(--s-izin)' }, { label: 'Alpa', n: r.alpa, warna: 'var(--s-alpa)' }];
    var tot = r.hadir + r.izin + r.sakit + r.cuti + r.alpa;
    donat($('#donatKal'), bag, tot, r.hadir + '/' + tot, 'hari hadir');
    $('#donatKal').setAttribute('aria-label', r.hadir + ' dari ' + tot + ' hari hadir');
    legenda($('#legendaKal2'), bag, tot);
    if (tglDipilih) detailHari(k, tglDipilih); else $('#detailHari').innerHTML = '<p class="redup">Pilih tanggal untuk lihat jam masuk, pulang, dan lokasi.</p>';
  }
  function detailHari(k, tgl) {
    var a = absenTgl(k.id, tgl), s = statusHari(k, tgl), z = izinPada(k.id, tgl), d = dariKunci(tgl);
    var html = '<h3>' + tglPanjang(d) + ' ' + chip(s) + '</h3>';
    if (a) {
      html += '<dl><dt>Masuk</dt><dd>' + jamDari(a.masuk) + (a.telat ? ' <span class="status st-telat">+' + a.telat + ' mnt</span>' : '') + '</dd><dt>Pulang</dt><dd>' + jamDari(a.pulang) + '</dd>' +
        '<dt>Jadwal</dt><dd>' + esc((a.jadwal && a.jadwal.masuk) || '-') + '–' + esc((a.jadwal && a.jadwal.pulang) || '-') + '</dd>' +
        '<dt>Lokasi</dt><dd>' + (a.lokasi ? (a.lokasi.jarak != null ? a.lokasi.jarak + ' m dari TPQ' : a.lokasi.lat + ', ' + a.lokasi.lng) : '—') + '</dd><dt>Lewat</dt><dd>' + (a.sumber === 'kiosk' ? 'Kiosk' : 'HP') + '</dd></dl>';
    } else if (z) html += '<p><b>' + LABEL[z.jenis] + ':</b> ' + esc(z.alasan) + '</p>';
    else html += '<p class="redup">' + (s === 'libur' ? 'Hari libur santri ini.' : s === 'alpa' ? 'Tidak ada absen dan tidak ada izin.' : 'Belum ada data.') + '</p>';
    $('#detailHari').innerHTML = html;
  }

  // ---------- REKAP (Tanggal, Minggu, Bulan, Tahun + Filter Kelas/Jilid) ----------
  var periodeRekap = 'bulan';
  var filterKelas = '';
  var rekBulan = new Date(); rekBulan.setDate(1);
  var rekTahun = new Date().getFullYear();
  var rekTanggal = kunciTgl(new Date());
  var rekMingguAcuan = kunciTgl(new Date());

  function rentangMingguDari(tglStr) {
    var d = dariKunci(tglStr);
    if (isNaN(d.getTime())) d = new Date();
    var offsetSenin = (d.getDay() + 6) % 7;
    var senin = tambahHari(d, -offsetSenin);
    var minggu = tambahHari(senin, 6);
    return {
      awal: kunciTgl(senin),
      akhir: kunciTgl(minggu),
      label: tglPendek(kunciTgl(senin)) + ' – ' + tglPendek(kunciTgl(minggu)) + ' ' + minggu.getFullYear()
    };
  }

  function daftarKelasUnik() {
    var setKelas = {};
    D.karyawan.forEach(function (k) {
      var kl = String(k.jabatan || '').trim();
      if (kl) setKelas[kl] = true;
    });
    return Object.keys(setKelas).sort(function (a, b) { return a.localeCompare(b, 'id'); });
  }

  function sinkronDropdownKelas() {
    var sel = $('#filterKelasRekap');
    if (!sel) return;
    var kelasList = daftarKelasUnik();
    if (filterKelas && kelasList.indexOf(filterKelas) < 0) filterKelas = '';
    sel.innerHTML = '<option value="">Semua Kelas / Jilid</option>' +
      kelasList.map(function (kl) {
        return '<option value="' + esc(kl) + '"' + (kl === filterKelas ? ' selected' : '') + '>' + esc(kl) + '</option>';
      }).join('');
  }

  function santriTersaring() {
    return D.karyawan.filter(function (k) {
      if (filterKelas && String(k.jabatan || '').trim().toLowerCase() !== filterKelas.trim().toLowerCase()) return false;
      return k.aktif !== false || D.absen.some(function (a) { return a.kid === k.id; });
    });
  }

  $$('.seg[data-periode]').forEach(function (b) {
    b.onclick = function () {
      periodeRekap = b.getAttribute('data-periode');
      $$('.seg[data-periode]').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      renderRekap();
    };
  });

  if ($('#filterKelasRekap')) {
    $('#filterKelasRekap').onchange = function () {
      filterKelas = this.value;
      renderRekap();
    };
  }

  if ($('#inputTanggalRekap')) {
    $('#inputTanggalRekap').onchange = function () {
      if (!this.value) return;
      if (periodeRekap === 'tanggal') rekTanggal = this.value;
      else if (periodeRekap === 'minggu') rekMingguAcuan = this.value;
      renderRekap();
    };
  }

  $('#rekSebelum').onclick = function () {
    if (periodeRekap === 'bulan') rekBulan.setMonth(rekBulan.getMonth() - 1);
    else if (periodeRekap === 'tahun') rekTahun -= 1;
    renderRekap();
  };

  $('#rekSesudah').onclick = function () {
    if (periodeRekap === 'bulan') rekBulan.setMonth(rekBulan.getMonth() + 1);
    else if (periodeRekap === 'tahun') rekTahun += 1;
    renderRekap();
  };

  function bangunDataRekap() {
    var daftar = santriTersaring();
    if (periodeRekap === 'tanggal') {
      var barisHari = daftar.map(function (k) {
        var st = statusHari(k, rekTanggal);
        var ab = absenTgl(k.id, rekTanggal);
        var iz = izinPada(k.id, rekTanggal, true);
        var ket = '—';
        if (ab) ket = ab.telat > 0 ? 'Telat ' + ab.telat + ' mnt' : 'Tepat waktu';
        else if (iz) ket = iz.alasan || LABEL[iz.jenis] || '';
        return {
          k: k,
          status: st,
          masuk: ab ? jamDari(ab.masuk) : '--:--',
          pulang: ab && ab.pulang ? jamDari(ab.pulang) : '--:--',
          telatMnt: ab ? (Number(ab.telat) || 0) : 0,
          ket: ket
        };
      });
      var hadirCount = barisHari.filter(function (x) { return x.status === 'hadir' || x.status === 'telat'; }).length;
      var telatCount = barisHari.filter(function (x) { return x.status === 'telat'; }).length;
      var izinCount = barisHari.filter(function (x) { return x.status === 'izin' || x.status === 'sakit' || x.status === 'cuti'; }).length;
      var alpaCount = barisHari.filter(function (x) { return x.status === 'alpa'; }).length;
      return {
        mode: 'tanggal',
        baris: barisHari,
        ringkas: [
          ['Hadir hari ini', hadirCount + '/' + barisHari.length, 1],
          ['Terlambat', telatCount],
          ['Izin / Sakit', izinCount],
          ['Alpa', alpaCount]
        ]
      };
    }

    var rentang = periodeRekap === 'minggu'
      ? rentangMingguDari(rekMingguAcuan)
      : periodeRekap === 'tahun'
        ? { awal: rekTahun + '-01-01', akhir: rekTahun + '-12-31', label: 'Tahun ' + rekTahun }
        : {
            awal: rekBulan.getFullYear() + '-' + dua(rekBulan.getMonth() + 1) + '-01',
            akhir: rekBulan.getFullYear() + '-' + dua(rekBulan.getMonth() + 1) + '-' + dua(new Date(rekBulan.getFullYear(), rekBulan.getMonth() + 1, 0).getDate()),
            label: BULAN_P[rekBulan.getMonth()] + ' ' + rekBulan.getFullYear()
          };

    var barisRentang = daftar.map(function (k) {
      return { k: k, r: rekapRentang(k, rentang.awal, rentang.akhir) };
    });

    var tot = { hadir: 0, kerja: 0, telat: 0, telatMnt: 0, izin: 0, alpa: 0 };
    barisRentang.forEach(function (x) {
      tot.hadir += x.r.hadir;
      tot.kerja += x.r.kerja;
      tot.telat += x.r.telat;
      tot.telatMnt += x.r.telatMnt;
      tot.izin += x.r.izin + x.r.sakit + x.r.cuti;
      tot.alpa += x.r.alpa;
    });
    var pct = tot.kerja ? Math.round((tot.hadir / tot.kerja) * 100) : 0;

    return {
      mode: 'rentang',
      periode: periodeRekap,
      rentang: rentang,
      baris: barisRentang,
      ringkas: [
        ['Tingkat kehadiran', pct + '%', 1],
        ['Santri tampil', barisRentang.length],
        ['Total telat', tot.telat + '× (' + tot.telatMnt + 'm)'],
        ['Total alpa', tot.alpa]
      ]
    };
  }

  function perbaruiKontrolPeriodeRekap() {
    var navBT = $('#navPeriodeBulanTahun');
    var wrapTgl = $('#wrapInputTanggalRekap');
    var inpTgl = $('#inputTanggalRekap');
    var lblP = $('#labelPeriodeRekap');
    var infoR = $('#infoRentangRekap');
    var labelKelas = filterKelas ? ' · Kelas/Jilid: ' + filterKelas : ' · Semua Kelas/Jilid';

    if (periodeRekap === 'tanggal') {
      if (lblP) lblP.textContent = 'Pilih Tanggal';
      if (navBT) navBT.hidden = true;
      if (wrapTgl) wrapTgl.hidden = false;
      if (inpTgl) inpTgl.value = rekTanggal;
      if (infoR) infoR.textContent = tglPanjang(dariKunci(rekTanggal)) + labelKelas;
    } else if (periodeRekap === 'minggu') {
      if (lblP) lblP.textContent = 'Pilih Tanggal dalam Minggu';
      if (navBT) navBT.hidden = true;
      if (wrapTgl) wrapTgl.hidden = false;
      if (inpTgl) inpTgl.value = rekMingguAcuan;
      var rm = rentangMingguDari(rekMingguAcuan);
      if (infoR) infoR.textContent = 'Minggu: ' + rm.label + labelKelas;
    } else if (periodeRekap === 'tahun') {
      if (lblP) lblP.textContent = 'Pilih Tahun';
      if (navBT) navBT.hidden = false;
      if (wrapTgl) wrapTgl.hidden = true;
      $('#rekBulan').textContent = String(rekTahun);
      if (infoR) infoR.textContent = 'Rekap tahunan ' + rekTahun + labelKelas;
    } else {
      if (lblP) lblP.textContent = 'Pilih Bulan';
      if (navBT) navBT.hidden = false;
      if (wrapTgl) wrapTgl.hidden = true;
      $('#rekBulan').textContent = BULAN_P[rekBulan.getMonth()] + ' ' + rekBulan.getFullYear();
      if (infoR) infoR.textContent = 'Rekap bulanan ' + BULAN_P[rekBulan.getMonth()] + ' ' + rekBulan.getFullYear() + labelKelas;
    }
  }

  function renderRekap() {
    sinkronDropdownKelas();
    perbaruiKontrolPeriodeRekap();
    var hasil = bangunDataRekap();

    $('#ringkasRekap').innerHTML = hasil.ringkas.map(function (s, i) {
      return '<div class="mini' + (s[2] ? ' sorot" data-bagian="utama' : '') + '" style="--i:' + i + '"><small>' + esc(s[0]) + '</small><b>' + esc(s[1]) + '</b></div>';
    }).join('');

    if (hasil.mode === 'tanggal') {
      $('#tabelRekap thead').innerHTML = '<tr><th scope="col">Santri</th><th scope="col">Kelas/Jilid</th><th scope="col">Status</th><th scope="col">Masuk</th><th scope="col">Pulang</th><th scope="col">Keterangan</th></tr>';
      $('#tabelRekap tbody').innerHTML = hasil.baris.map(function (x, i) {
        return '<tr style="--i:' + i + '">' +
          '<td><span class="orang">' + avatar(x.k) + '<span><b>' + esc(x.k.nama) + '</b></span></span></td>' +
          '<td>' + esc(x.k.jabatan || '—') + '</td>' +
          '<td>' + chip(x.status) + '</td>' +
          '<td>' + esc(x.masuk) + '</td>' +
          '<td>' + esc(x.pulang) + '</td>' +
          '<td>' + esc(x.ket) + '</td>' +
          '</tr>';
      }).join('') || '<tr><td colspan="6" class="redup">Tidak ada data santri untuk filter ini.</td></tr>';
      return;
    }

    $('#tabelRekap thead').innerHTML = '<tr><th scope="col">Santri</th><th scope="col">Hadir</th><th scope="col">Telat</th><th scope="col">Izin/Sakit</th><th scope="col">Alpa</th><th scope="col">Total Telat</th><th scope="col">Persentase</th></tr>';
    $('#tabelRekap tbody').innerHTML = hasil.baris.map(function (x, i) {
      var r = x.r;
      return '<tr style="--i:' + i + '">' +
        '<td><span class="orang">' + avatar(x.k) + '<span><b>' + esc(x.k.nama) + '</b><small>' + esc(x.k.jabatan || '') + '</small></span></span></td>' +
        '<td>' + r.hadir + '<span class="redup">/' + r.kerja + '</span></td>' +
        '<td>' + (r.telat ? '<span class="status st-telat">' + r.telat + '</span>' : '0') + '</td>' +
        '<td>' + (r.izin + r.sakit + r.cuti) + '</td>' +
        '<td>' + (r.alpa ? '<span class="status st-alpa">' + r.alpa + '</span>' : '0') + '</td>' +
        '<td>' + r.telatMnt + ' mnt</td>' +
        '<td class="bersih">' + r.persen + '%</td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="7" class="redup">Tidak ada data santri untuk filter ini.</td></tr>';
  }

  function unduh(nama, isi, tipe) {
    var b = new Blob([isi], { type: tipe }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = nama; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function csv(baris) { return '\ufeff' + baris.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",;\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'); }

  function eksporCsvRekap() {
    var hasil = bangunDataRekap();
    var slugKelas = filterKelas ? '-' + filterKelas.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '-semua-kelas';
    if (hasil.mode === 'tanggal') {
      var bTgl = [['Tanggal', 'Nama Santri', 'Kelas/Jilid', 'Status', 'Masuk', 'Pulang', 'Telat (menit)', 'Keterangan']];
      hasil.baris.forEach(function (x) {
        bTgl.push([rekTanggal, x.k.nama, x.k.jabatan, LABEL[x.status] || x.status || '-', x.masuk, x.pulang, x.telatMnt, x.ket]);
      });
      unduh('rekap-harian-' + rekTanggal + slugKelas + '.csv', csv(bTgl), 'text/csv;charset=utf-8');
      toast('CSV rekap tanggal diunduh');
      return;
    }

    var b = [['Periode', 'Nama Santri', 'Kelas/Jilid', 'Hari Aktif', 'Hadir', 'Telat', 'Total Telat (menit)', 'Izin/Sakit', 'Alpa', 'Persentase (%)']];
    hasil.baris.forEach(function (x) {
      var r = x.r;
      b.push([hasil.rentang.label, x.k.nama, x.k.jabatan, r.kerja, r.hadir, r.telat, r.telatMnt, r.izin + r.sakit + r.cuti, r.alpa, r.persen]);
    });
    var tagPeriode = periodeRekap === 'minggu'
      ? 'minggu-' + hasil.rentang.awal
      : periodeRekap === 'tahun'
        ? 'tahun-' + rekTahun
        : 'bulan-' + rekBulan.getFullYear() + '-' + dua(rekBulan.getMonth() + 1);
    unduh('rekap-' + tagPeriode + slugKelas + '.csv', csv(b), 'text/csv;charset=utf-8');
    toast('Rekap CSV diunduh');
  }
  $('#eksporRekap').onclick = eksporCsvRekap;
  if ($('#eksporRekapAtur')) $('#eksporRekapAtur').onclick = eksporCsvRekap;

  // ---------- IZIN ----------
  var saringIzin = 'menunggu';
  $$('.seg[data-saring]').forEach(function (b) { b.onclick = function () { saringIzin = b.getAttribute('data-saring'); $$('.seg[data-saring]').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); renderIzin(); }; });
  function renderIzin() {
    var daftar = D.izin.filter(function (z) { return z.status === saringIzin; }).sort(function (a, b) { return saringIzin === 'menunggu' ? a.dari.localeCompare(b.dari) : b.dari.localeCompare(a.dari); }).slice(0, 60);
    $('#daftarIzin').innerHTML = daftar.map(function (z, i) {
      var k = karyawan(z.kid) || { nama: 'Santri dihapus', warna: '#888' }, hari = Math.max(1, Math.round((dariKunci(z.sampai) - dariKunci(z.dari)) / 864e5) + 1);
      return '<li class="kartu izin" data-bagian="panel" style="--i:' + i + '"><div class="atas">' + avatar(k) + '<div><b>' + esc(k.nama) + '</b><small>Diajukan ' + tglPendek(kunciTgl(new Date(z.t))) + '</small></div>' + chip(z.jenis) + '</div>' +
        '<p class="tanggal"><svg><use href="#i-kal"/></svg>' + tglPendek(z.dari) + (z.sampai !== z.dari ? ' – ' + tglPendek(z.sampai) : '') + ' · ' + hari + ' hari</p><q>' + esc(z.alasan) + '</q>' +
        (z.status === 'menunggu' ? '<div class="aksi"><button class="btn bahaya" data-tolak="' + z.id + '"><svg><use href="#i-x"/></svg>Tolak</button><button class="btn hijau" data-setuju="' + z.id + '"><svg><use href="#i-cek"/></svg>Setujui</button></div>' : '<div class="aksi">' + chip(z.status) + '</div>') + '</li>';
    }).join('') || '<li class="kosong-state"><svg><use href="#i-izin"/></svg><b>' + (saringIzin === 'menunggu' ? 'Tidak ada pengajuan menunggu' : 'Belum ada data') + '</b></li>';
    $$('[data-setuju],[data-tolak]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-setuju') || b.getAttribute('data-tolak'), setuju = b.hasAttribute('data-setuju');
        perluAdmin().then(function (ok) {
          if (!ok) return;
          toast('Memperbarui status…');
          kirimAksiServer({
            action: 'updateIzin',
            id: id,
            status: setuju ? 'disetujui' : 'ditolak',
            diproses: new Date().toISOString()
          }).then(function (res) {
            if (res && res.ok) toast(setuju ? 'Pengajuan disetujui' : 'Pengajuan ditolak');
          });
        });
      };
    });
  }
  $('#izinBaru').onclick = function () { formIzin(kidAbsen()); };
  function formIzin(kid) {
    var hariIni = kunciTgl(new Date());
    var html = '<label class="label" for="izK">Santri</label><select id="izK">' + aktif().map(function (k) { return '<option value="' + k.id + '"' + (k.id === kid ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select>' +
      '<span class="label" id="izJenisL">Jenis</span><div class="tab-seg" role="radiogroup" aria-labelledby="izJenisL">' + ['izin', 'sakit'].map(function (j, i) { return '<button type="button" class="seg" role="radio" data-j="' + j + '" aria-checked="' + (i === 0) + '" aria-selected="' + (i === 0) + '">' + LABEL[j] + '</button>'; }).join('') + '</div>' +
      '<div class="dua"><div><label class="label" for="izDari">Dari</label><input type="date" id="izDari" value="' + hariIni + '"></div><div><label class="label" for="izSampai">Sampai</label><input type="date" id="izSampai" value="' + hariIni + '"></div></div>' +
      '<label class="label" for="izAlasan">Alasan</label><textarea id="izAlasan" placeholder="mis. Sakit demam / acara keluarga" maxlength="200"></textarea>';
    var jenis = 'izin';
    dialog('Ajukan izin / sakit', html, [{ label: 'Batal', nilai: null }, { label: 'Kirim pengajuan', kelas: 'utama', submit: true, cek: function () {
      var dari = $('#izDari').value, sampai = $('#izSampai').value, al = $('#izAlasan').value.trim();
      $('#izSampai').removeAttribute('aria-invalid'); $('#izAlasan').removeAttribute('aria-invalid');
      if (!dari || !sampai || sampai < dari) { $('#izSampai').setAttribute('aria-invalid', 'true'); toast('Tanggal "sampai" tidak boleh sebelum "dari"'); return false; }
      if (al.length < 3) { $('#izAlasan').setAttribute('aria-invalid', 'true'); $('#izAlasan').focus(); toast('Tulis alasan singkat dulu'); return false; }
    }, nilai: function () { return { kid: $('#izK').value, jenis: jenis, dari: $('#izDari').value, sampai: $('#izSampai').value, alasan: $('#izAlasan').value.trim() }; } }], function (badan) {
      $$('.seg[data-j]', badan).forEach(function (b) { b.onclick = function () { jenis = b.getAttribute('data-j'); $$('.seg[data-j]', badan).forEach(function (x) { x.setAttribute('aria-checked', x === b); x.setAttribute('aria-selected', x === b); }); }; });
    }).then(function (v) {
      if (!v || !v.kid) return;
      toast('Mengirim pengajuan…');
      kirimAksiServer({
        action: 'izin',
        izin: {
          id: uid(),
          santri_id: v.kid,
          jenis: v.jenis,
          dari: v.dari,
          sampai: v.sampai,
          alasan: v.alasan,
          status: 'menunggu',
          tgl_aju: new Date().toISOString()
        }
      }).then(function (res) {
        if (res && res.ok) toast('Pengajuan terkirim ke Spreadsheet');
      });
    });
  }

  // ---------- SANTRI & SESI ----------
  function renderKaryawan() {
    $('#gridKary').innerHTML = D.karyawan.map(function (k, i) {
      var sh = shiftDari(k), kerja = formatDaftarHari(k.hariKerja);
      return '<article class="kartu kary' + (k.aktif === false ? ' nonaktif' : '') + '" data-bagian="panel" style="--i:' + i + '"><div class="atas">' + avatar(k) + '<div><b>' + esc(k.nama) + '</b><small>' + esc(k.jabatan || '—') + '</small></div>' + (k.aktif === false ? '<span class="status st-libur">Nonaktif</span>' : '') + '</div>' +
        '<div class="info"><span class="tag"><svg><use href="#i-' + (sh.ikon === 'malam' ? 'bulan' : 'matahari') + '"/></svg>' + esc(sh.nama) + ' ' + esc(sh.masuk) + '</span><span class="tag"><svg><use href="#i-gembok"/></svg>' + (k.pin ? 'PIN ' + String(k.pin).length + ' digit' : 'Tanpa PIN') + '</span><span class="tag">' + esc(kerja) + '</span></div>' +
        '<div class="aksi"><button class="btn" data-ubah="' + k.id + '"><svg><use href="#i-pensil"/></svg>Ubah</button><button class="btn" data-kal="' + k.id + '"><svg><use href="#i-kal"/></svg>Kalender</button></div></article>';
    }).join('') || '<div class="kosong-state"><svg><use href="#i-orang"/></svg><b>Belum ada santri</b>Klik <b>Tambah santri</b> untuk memasukkan data ke Spreadsheet.</div>';
    $$('[data-ubah]').forEach(function (b) { b.onclick = function () { formKaryawan(karyawan(b.getAttribute('data-ubah'))); }; });
    $$('[data-kal]').forEach(function (b) { b.onclick = function () { kalK = b.getAttribute('data-kal'); tglDipilih = null; buka('kalender'); }; });
    $('#gridShift').innerHTML = D.shift.map(function (s) {
      var n = D.karyawan.filter(function (k) { return k.shift === s.id && k.aktif !== false; }).length;
      return '<button class="kartu shift" data-bagian="panel" data-shift="' + s.id + '"><span class="ikon-shift" data-bagian="aksen"><svg><use href="#i-' + (s.ikon === 'malam' ? 'bulan' : 'matahari') + '"/></svg></span><span><b>Sesi ' + esc(s.nama) + '</b><small>' + esc(s.masuk) + '–' + esc(s.pulang) + ' · toleransi ' + s.toleransi + ' mnt · ' + n + ' santri</small></span></button>';
    }).join('');
    $$('[data-shift]').forEach(function (b) { b.onclick = function () { formShift(D.shift.filter(function (s) { return s.id === b.getAttribute('data-shift'); })[0]); }; });
  }
  $('#karyBaru').onclick = function () { formKaryawan(null); };
  $('#shiftBaru').onclick = function () { formShift(null); };
  function formKaryawan(k) {
    var baru = !k;
    var hariAwal = k ? parseHariPilihan(k.hariKerja) : [1, 2, 3, 4, 5, 6];
    var dataAwal = k ? Object.assign({}, k, { hariKerja: hariAwal }) : { id: 's' + uid(), nama: '', jabatan: '', shift: D.shift[0] && D.shift[0].id, pin: '', hariKerja: [1, 2, 3, 4, 5, 6], aktif: true, warna: WARNA_AVATAR[D.karyawan.length % WARNA_AVATAR.length], mulai: kunciTgl(new Date()) };
    var html = '<label class="label" for="fkNama">Nama lengkap santri</label><input id="fkNama" value="' + esc(dataAwal.nama) + '" maxlength="60" autocomplete="off" required>' +
      '<div class="dua"><div><label class="label" for="fkJab">Kelas / Jilid</label><input id="fkJab" value="' + esc(dataAwal.jabatan) + '" maxlength="40" placeholder="mis. Jilid 2"></div><div><label class="label" for="fkShift">Sesi mengaji</label><select id="fkShift">' + D.shift.map(function (s) { return '<option value="' + s.id + '"' + (s.id === dataAwal.shift ? ' selected' : '') + '>' + esc(s.nama) + ' (' + s.masuk + ')</option>'; }).join('') + '</select></div></div>' +
      '<label class="label" for="fkPin">PIN santri (4–6 angka, kosongkan = tanpa PIN)</label><input id="fkPin" value="' + esc(dataAwal.pin) + '" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<span class="label" id="fkHariL">Hari mengaji (bisa dipilih satu per satu)</span><div class="hari-kerja" role="group" aria-labelledby="fkHariL">' + [1, 2, 3, 4, 5, 6, 0].map(function (h) { return '<label><input type="checkbox" value="' + h + '"' + (dataAwal.hariKerja.indexOf(h) >= 0 ? ' checked' : '') + '><span>' + HARI[h] + '</span></label>'; }).join('') + '</div>' +
      '<label class="saklar"><input type="checkbox" id="fkAktif"' + (dataAwal.aktif !== false ? ' checked' : '') + '><span>Aktif (muncul di absen & kiosk)</span></label>';
    var aksi = [{ label: 'Batal', nilai: null }, { label: baru ? 'Tambah' : 'Simpan', kelas: 'utama', submit: true, cek: function () {
      var nm = $('#fkNama'), pin = $('#fkPin').value.trim();
      nm.removeAttribute('aria-invalid'); $('#fkPin').removeAttribute('aria-invalid');
      if (nm.value.trim().length < 2) { nm.setAttribute('aria-invalid', 'true'); nm.focus(); toast('Isi nama santri'); return false; }
      if (pin && !/^\d{4,6}$/.test(pin)) { $('#fkPin').setAttribute('aria-invalid', 'true'); $('#fkPin').focus(); toast('PIN harus 4–6 angka'); return false; }
    }, nilai: function () {
      var terpilih = $$('.hari-kerja input:checked').map(function (c) { return +c.value; });
      return {
        aksi: 'simpan',
        santri: {
          id: dataAwal.id,
          nama: $('#fkNama').value.trim(),
          kelas_jilid: $('#fkJab').value.trim(),
          shift_id: $('#fkShift').value,
          pin: $('#fkPin').value.trim(),
          hariKerja: terpilih,
          hari_kerja: terpilih.join(','),
          aktif: $('#fkAktif').checked,
          warna: dataAwal.warna,
          mulai: dataAwal.mulai || kunciTgl(new Date())
        }
      };
    } }];
    if (!baru) aksi.unshift({ label: '<svg><use href="#i-hapus"/></svg>', kelas: 'bahaya', nilai: { aksi: 'hapus' } });
    dialog(baru ? 'Tambah santri' : 'Ubah data santri', html, aksi, function () { var h = $('#dlgAksi .bahaya'); if (h) { h.setAttribute('aria-label', 'Hapus santri'); h.style.flex = '0 0 52px'; } }).then(function (v) {
      if (!v) return;
      if (v.aksi === 'hapus') return hapusKaryawan(dataAwal);
      if (v.aksi === 'simpan') {
        toast('Menyimpan santri…');
        kirimAksiServer({ action: 'saveSantri', santri: v.santri }).then(function (res) {
          if (res && res.ok) toast(baru ? v.santri.nama + ' ditambahkan' : 'Data santri disimpan');
        });
      }
    });
  }
  function hapusKaryawan(k) {
    var n = D.absen.filter(function (a) { return a.kid === k.id; }).length;
    dialog('Hapus ' + k.nama + '?', '<p>' + n + ' catatan absen dan izinnya di Spreadsheet juga akan dihapus. Jika santri berhenti mengaji, lebih aman matikan <b>Aktif</b> saja. Ketik <b>HAPUS</b> untuk lanjut.</p><label class="label" for="konf">Konfirmasi</label><input id="konf" autocomplete="off">',
      [{ label: 'Batal', nilai: null }, { label: 'Hapus', kelas: 'bahaya', nilai: function () { return $('#konf').value.trim().toUpperCase() === 'HAPUS'; } }]).then(function (ok) {
      if (!ok) { if (ok === false) toast('Dibatalkan — ketik HAPUS untuk konfirmasi'); return; }
      toast('Menghapus data santri…');
      kirimAksiServer({ action: 'deleteSantri', id: k.id }).then(function (res) {
        if (res && res.ok) toast(k.nama + ' dihapus');
      });
    });
  }
  function formShift(s) {
    var baru = !s;
    var baseShift = s ? Object.assign({}, s) : { id: 's' + uid(), nama: '', masuk: '15:30', pulang: '17:30', toleransi: 10, ikon: 'pagi' };
    var html = '<label class="label" for="fsNama">Nama sesi mengaji</label><input id="fsNama" value="' + esc(baseShift.nama) + '" maxlength="20" placeholder="mis. Sore">' +
      '<div class="dua"><div><label class="label" for="fsMasuk">Jam masuk</label><input type="time" id="fsMasuk" value="' + esc(baseShift.masuk) + '"></div><div><label class="label" for="fsPulang">Jam pulang</label><input type="time" id="fsPulang" value="' + esc(baseShift.pulang) + '"></div></div>' +
      '<div class="dua"><div><label class="label" for="fsTol">Toleransi telat (menit)</label><input type="number" id="fsTol" min="0" max="120" value="' + baseShift.toleransi + '"></div><div><label class="label" for="fsIkon">Ikon</label><select id="fsIkon"><option value="pagi"' + (baseShift.ikon !== 'malam' ? ' selected' : '') + '>Siang/Sore</option><option value="malam"' + (baseShift.ikon === 'malam' ? ' selected' : '') + '>Malam</option></select></div></div>';
    var aksi = [{ label: 'Batal', nilai: null }, { label: baru ? 'Tambah' : 'Simpan', kelas: 'utama', submit: true, cek: function () { if (!$('#fsNama').value.trim()) { $('#fsNama').setAttribute('aria-invalid', 'true'); toast('Isi nama sesi'); return false; } },
      nilai: function () {
        return {
          aksi: 'simpan',
          data: {
            id: baseShift.id,
            nama: $('#fsNama').value.trim(),
            masuk: $('#fsMasuk').value || '15:30',
            pulang: $('#fsPulang').value || '17:30',
            toleransi: Math.min(120, angka($('#fsTol').value)),
            ikon: $('#fsIkon').value
          }
        };
      } }];
    if (!baru && D.shift.length > 1) aksi.unshift({ label: '<svg><use href="#i-hapus"/></svg>', kelas: 'bahaya', nilai: { aksi: 'hapus' } });
    dialog(baru ? 'Sesi mengaji baru' : 'Ubah sesi ' + baseShift.nama, html, aksi, function () { var h = $('#dlgAksi .bahaya'); if (h) { h.setAttribute('aria-label', 'Hapus sesi'); h.style.flex = '0 0 52px'; } }).then(function (v) {
      if (!v) return;
      var daftarBaru = D.shift.slice();
      if (v.aksi === 'hapus') {
        var pakai = D.karyawan.filter(function (k) { return k.shift === baseShift.id; }).length;
        if (pakai) { toast('Masih dipakai ' + pakai + ' santri — pindahkan dulu'); return; }
        daftarBaru = daftarBaru.filter(function (x) { return x.id !== baseShift.id; });
      } else if (v.aksi === 'simpan') {
        var idx = daftarBaru.findIndex(function (x) { return x.id === v.data.id; });
        if (idx >= 0) daftarBaru[idx] = v.data; else daftarBaru.push(v.data);
      }
      toast('Menyimpan sesi…');
      kirimAksiServer({ action: 'saveShift', shift: daftarBaru }).then(function (res) {
        if (res && res.ok) toast('Sesi mengaji disimpan');
      });
    });
  }

  // ---------- ATUR ----------
  function renderAtur() {
    $('#pakaiLokasi').checked = D.kantor.pakai;
    $('#wajibRadius').checked = D.kantor.wajib;
    $('#inLat').value = D.kantor.lat == null ? '' : D.kantor.lat;
    $('#inLng').value = D.kantor.lng == null ? '' : D.kantor.lng;
    $('#inRadius').value = D.kantor.radius;
    $('#pakaiSelfie').checked = D.selfie.pakai;
    $('#wajibSelfie').checked = D.selfie.wajib;
    $('#inPinAdmin').value = D.pinAdmin;
  }
  $('#formLokasi').onsubmit = function (e) {
    e.preventDefault();
    var lat = $('#inLat').value.trim(), lng = $('#inLng').value.trim(), la = parseFloat(lat), ln = parseFloat(lng);
    $('#inLat').removeAttribute('aria-invalid'); $('#inLng').removeAttribute('aria-invalid');
    if (lat && (isNaN(la) || la < -90 || la > 90)) { $('#inLat').setAttribute('aria-invalid', 'true'); toast('Lintang harus antara -90 dan 90'); return; }
    if (lng && (isNaN(ln) || ln < -180 || ln > 180)) { $('#inLng').setAttribute('aria-invalid', 'true'); toast('Bujur harus antara -180 dan 180'); return; }
    if ($('#wajibRadius').checked && (!lat || !lng)) { toast('Isi koordinat TPQ dulu untuk mewajibkan radius'); return; }
    var lokBaru = {
      lat: lat ? la : null,
      lng: lng ? ln : null,
      radius: Math.max(20, Math.min(5000, angka($('#inRadius').value) || 100)),
      pakai: $('#pakaiLokasi').checked || $('#wajibRadius').checked,
      wajib: $('#wajibRadius').checked
    };
    toast('Menyimpan lokasi TPQ…');
    kirimAksiServer({ action: 'saveLokasi', lokasi: lokBaru }).then(function (res) {
      if (res && res.ok) toast('Lokasi TPQ disimpan');
    });
  };
  $('#lokasiSini').onclick = function () {
    var b = this; b.disabled = true; $('#lokasiInfo').textContent = 'Mengambil lokasi…';
    ambilLokasi().then(function (g) {
      b.disabled = false;
      if (g.galat) { $('#lokasiInfo').textContent = g.galat + '. Lokasi butuh izin browser dan akses HTTPS.'; return; }
      $('#inLat').value = g.lat.toFixed(6); $('#inLng').value = g.lng.toFixed(6);
      $('#lokasiInfo').textContent = 'Lokasi didapat (akurasi ±' + g.akurasi + ' m). Klik Simpan.';
    });
  };
  $('#formSelfie').onsubmit = function (e) {
    e.preventDefault();
    var pin = $('#inPinAdmin').value.trim();
    if (pin && !/^\d{4,6}$/.test(pin)) { $('#inPinAdmin').setAttribute('aria-invalid', 'true'); toast('PIN admin harus 4–6 angka'); return; }
    $('#inPinAdmin').removeAttribute('aria-invalid');
    var sfBaru = { pakai: $('#pakaiSelfie').checked || $('#wajibSelfie').checked, wajib: $('#wajibSelfie').checked };
    toast('Menyimpan pengaturan keamanan…');
    kirimAksiServer({ action: 'saveKeamanan', selfie: sfBaru, pin_admin: pin }).then(function (res) {
      if (res && res.ok) {
        if (pin) sesiAdmin = true;
        toast('Pengaturan keamanan disimpan');
      }
    });
  };
  $('#muatUlangSync').onclick = function () {
    toast('Menyinkronkan data…');
    ambilDataServer(true);
  };
  $('#eksporAbsen').onclick = function () {
    var b = [['Tanggal', 'Nama Santri', 'Kelas/Jilid', 'Jadwal', 'Masuk', 'Pulang', 'Telat (menit)', 'Status', 'Jarak TPQ (m)', 'Lewat']];
    D.absen.slice().sort(function (a, c) { return a.tgl.localeCompare(c.tgl) || String(a.masuk || '').localeCompare(String(c.masuk || '')); }).forEach(function (a) {
      var k = karyawan(a.kid) || {};
      b.push([a.tgl, k.nama, k.jabatan, ((a.jadwal && a.jadwal.masuk) || '') + '-' + ((a.jadwal && a.jadwal.pulang) || ''), jamDari(a.masuk), a.pulang ? jamDari(a.pulang) : '', a.telat, a.telat ? 'Telat' : 'Hadir', a.lokasi && a.lokasi.jarak != null ? a.lokasi.jarak : '', a.sumber]);
    });
    unduh('log-absensi-santri-' + kunciTgl(new Date()) + '.csv', csv(b), 'text/csv;charset=utf-8');
    toast('CSV log absen diunduh');
  };
  $('#hapusSemua').onclick = function () {
    dialog('Kosongkan data sheet?', '<p>Semua data santri, catatan absen, dan izin di Google Spreadsheet akan dihapus. Ketik <b>HAPUS</b> untuk lanjut.</p><label class="label" for="konf">Konfirmasi</label><input id="konf" autocomplete="off">',
      [{ label: 'Batal', nilai: null }, { label: 'Kosongkan', kelas: 'bahaya', nilai: function () { return $('#konf').value.trim().toUpperCase() === 'HAPUS'; } }]).then(function (ok) {
      if (!ok) { if (ok === false) toast('Dibatalkan — ketik HAPUS untuk konfirmasi'); return; }
      toast('Mengosongkan data…');
      kirimAksiServer({ action: 'clearData' }).then(function (res) {
        if (res && res.ok) toast('Data santri, absen, dan izin dikosongkan');
      });
    });
  };

  // ---------- KIOSK ----------
  function renderKiosk() {
    var hariIni = kunciTgl(new Date());
    $('#kioskGrid').innerHTML = aktif().map(function (k, i) {
      var buka = absenTerbuka(k.id), rec = absenTgl(k.id, hariIni), ket = buka ? 'Masuk ' + jamDari(buka.masuk) : rec && rec.pulang ? 'Selesai' : 'Belum absen';
      return '<button class="kiosk-orang" data-kk="' + k.id + '" style="--i:' + i + '" aria-label="' + esc(k.nama + ', ' + ket) + '">' + avatar(k) + '<b>' + esc(k.nama) + '</b><small class="' + (buka ? 'masuk' : '') + '">' + ket + '</small></button>';
    }).join('');
    $$('[data-kk]').forEach(function (b) { b.onclick = function () { prosesAbsen(b.getAttribute('data-kk'), 'kiosk'); }; });
  }
  function bukaKiosk() {
    $('#kiosk').hidden = false; document.body.style.overflow = 'hidden'; renderKiosk(); detik();
    if (document.documentElement.requestFullscreen && !DEMO) document.documentElement.requestFullscreen().catch(function () { });
    setTimeout(function () { var b = $('#kioskGrid button'); if (b) b.focus(); }, 50);
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#kiosk');
  }
  function tutupKiosk() {
    perluAdmin().then(function (ok) {
      if (!ok) return;
      $('#kiosk').hidden = true; document.body.style.overflow = '';
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { });
      buka(halAktif);
    });
  }
  $('#bukaKiosk').onclick = bukaKiosk; $('#bukaKiosk2').onclick = bukaKiosk; $('#tutupKiosk').onclick = tutupKiosk;

  // ---------- PWA ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }

  // ---------- Mulai ----------
  muatCache();
  $$('[data-tema-nama]').forEach(function (e) { e.textContent = NAMA_TEMA; });
  detik();
  var awalHal = (location.hash || '').slice(1);
  if (awalHal === 'kiosk') { buka('absen'); bukaKiosk(); }
  else buka(['absen', 'kalender', 'rekap', 'izin', 'karyawan', 'atur'].indexOf(awalHal) >= 0 ? awalHal : 'absen');
  ambilDataServer(false);
})();
