'use strict';
const $ = (s, el = document) => el.querySelector(s);
const aman = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const idBaru = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

// ---------- kategori ----------
// Uang yang lewat tapi bukan laba/pendapatan: ikut saldo, tidak ikut laba.
const BUKAN_LABA = new Set(['Investasi', 'Dari Investasi', 'Setor ke Bisnis', 'Setor Dana', 'Tarik Dana', 'Kenaikan Nilai', 'Penurunan Nilai', 'Saldo Awal', 'Setor Modal', 'Terima Pinjaman', 'Bayar Pokok Pinjaman', 'Tarik Pribadi', 'Pinjamkan Uang', 'Pinjaman Kembali', 'Dipakai Pribadi', 'Dipakai Bisnis', 'Dipakai Investasi']);
const KATEGORI = {
  bisnis: {
    masuk: ['Penjualan', 'Jasa', 'Pendapatan Lain', 'Setor Modal', 'Terima Pinjaman', 'Pinjaman Kembali', 'Dari Investasi', 'Saldo Awal'],
    keluar: ['Stok & Bahan', 'Iklan', 'Gaji Tim', 'Operasional', 'Ongkir', 'Software & Tools', 'Pajak & Admin', 'Lain-lain', 'Tarik Pribadi', 'Investasi', 'Bayar Pokok Pinjaman', 'Pinjamkan Uang'],
  },
  pribadi: {
    masuk: ['Gaji', 'Dari Bisnis', 'Bonus', 'Hadiah', 'Pemasukan Lain', 'Terima Pinjaman', 'Pinjaman Kembali', 'Dari Investasi', 'Saldo Awal'],
    keluar: ['Makan & Minum', 'Belanja', 'Transportasi', 'Tagihan', 'Tempat Tinggal', 'Kesehatan', 'Keluarga', 'Hiburan', 'Sedekah', 'Lain-lain', 'Investasi', 'Setor ke Bisnis', 'Bayar Pokok Pinjaman', 'Pinjamkan Uang'],
  },
  investasi: {
    masuk: ['Setor Dana', 'Dividen & Bunga', 'Kenaikan Nilai', 'Saldo Awal'],
    keluar: ['Tarik Dana', 'Biaya & Pajak', 'Penurunan Nilai'],
  },
};
const NAMA = { utama: 'Utama', pribadi: 'Pribadi', bisnis: 'Bisnis', investasi: 'Investasi' };
// Uang yang pindah antarbagian: catatan di satu sisi otomatis punya kembaran di sisi lain.
const ANTAR = {
  'bisnis keluar Tarik Pribadi': [['pribadi', 'Dari Bisnis']], 'pribadi masuk Dari Bisnis': [['bisnis', 'Tarik Pribadi']],
  'pribadi keluar Setor ke Bisnis': [['bisnis', 'Setor Modal']], 'bisnis masuk Setor Modal': [['pribadi', 'Setor ke Bisnis']],
  'pribadi keluar Investasi': [['investasi', 'Setor Dana']], 'bisnis keluar Investasi': [['investasi', 'Setor Dana']],
  'investasi masuk Setor Dana': [['pribadi', 'Investasi'], ['bisnis', 'Investasi']],
  'pribadi masuk Dari Investasi': [['investasi', 'Tarik Dana']], 'bisnis masuk Dari Investasi': [['investasi', 'Tarik Dana']],
  'investasi keluar Tarik Dana': [['pribadi', 'Dari Investasi'], ['bisnis', 'Dari Investasi']],
};
const DOMPET = { pribadi: ['Bank', 'Tunai', 'E-Wallet'], bisnis: ['Bank', 'Tunai', 'E-Wallet'], investasi: ['Tokocrypto', 'Indodax', 'Saham', 'Reksa Dana', 'Emas'] };
const HALAMAN = {
  utama: [['ringkasan', 'Dashboard'], ['transaksi', 'Transaksi'], ['atur', 'Pengaturan']],
  pribadi: [['ringkasan', 'Ringkasan'], ['masuk', 'Pemasukan'], ['keluar', 'Pengeluaran'], ['anggaran', 'Anggaran'], ['transaksi', 'Semua Transaksi'], ['utang', 'Utang Piutang'], ['atur', 'Pengaturan']],
  bisnis: [['ringkasan', 'Ringkasan'], ['masuk', 'Pemasukan'], ['keluar', 'Pengeluaran'], ['laporan', 'Laba Rugi'], ['transaksi', 'Semua Transaksi'], ['utang', 'Utang Piutang'], ['atur', 'Pengaturan']],
  investasi: [['ringkasan', 'Aset'], ['masuk', 'Pemasukan'], ['keluar', 'Pengeluaran'], ['transaksi', 'Transaksi'], ['atur', 'Pengaturan']],
};
const IK = {
  mata: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', matatutup: '<path d="M3 9.5c2 3 5 5 9 5s7-2 9-5M12 14.5V18M6.5 13.2 4.8 16M17.5 13.2l1.7 2.8"/>', bawah: '<path d="m6 9 6 6 6-6"/>', cari: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  dompet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V17a2.5 2.5 0 0 0 2.5 2.500H20V8H6.500M16 14h.01"/>', toko: '<path d="M4 10v9h16v-9M3 10l2-5h14l2 5zM10 19v-5h4v5"/>', tren: '<path d="m4 16 5-5 4 4 7-8M15 7h5v5"/>', jam: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>', hapus: '<path d="M9 6h11v12H9l-6-6zM12.5 9.500l5 5M17.5 9.500l-5 5"/>',
  lagi: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  ringkasan: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>',
  transaksi: '<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l4-4M17 20l-4-4"/>',
  utang: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3-5.5 6.5-5.500s5.9 1.9 6.5 5.500M16 5a3.5 3.5 0 0 1 0 6.500M18 15c2 .8 3.2 2.5 3.5 5"/>',
  laporan: '<path d="M6 3h9l4 4v14H6zM9.5 12h6M9.5 16h6M9.5 8h2"/>',
  anggaran: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.500V12l6 6"/>',
  atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  masuk: '<path d="M17 7 7 17M7 9v8h8"/>', keluar: '<path d="M7 17 17 7M9 7h8v8"/>', pindah: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
  kiri: '<path d="m14 6-6 6 6 6"/>', kanan: '<path d="m10 6 6 6-6 6"/>', tambah: '<path d="M12 5v14M5 12h14"/>',
};
const ik = n => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${IK[n]}</svg>`;

// ---------- format ----------
const nf = new Intl.NumberFormat('id-ID');
const rp = n => (n < 0 ? '−' : '') + 'Rp' + nf.format(Math.abs(n));
const ringkas = n => {
  const a = Math.abs(n), f = (x, s) => String(+x.toFixed(1)).replace('.', ',') + s;
  return a >= 1e9 ? f(n / 1e9, ' M') : a >= 1e6 ? f(n / 1e6, ' jt') : a >= 1e3 ? f(n / 1e3, ' rb') : String(n);
};
const persen = x => (Math.round(x * 1000) / 10).toString().replace('.', ',') + '%';
const isoTgl = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hariIni = () => isoTgl(new Date());
const keTgl = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const namaTgl = s => s === hariIni() ? 'Hari ini' : keTgl(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
const tglPendek = s => keTgl(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const namaBulan = (b, m = 'long') => keTgl(b).toLocaleDateString('id-ID', { month: m, year: m === 'long' ? 'numeric' : undefined });
const geser = (b, n) => { const d = keTgl(b); d.setMonth(d.getMonth() + n); return isoTgl(d).slice(0, 7); };

// ---------- keadaan ----------
const ingat = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
let db = null, terkunci = false;
let mode = NAMA[ingat('money.mode')] ? ingat('money.mode') : 'utama';
let halaman = 'ringkasan', bulan = hariIni().slice(0, 7), cari = '', saring = '';

async function api(p, badan) {
  if (HP) return HP.api(p, badan);
  let r;
  try {
    r = await fetch('/api/' + p, badan === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) });
  } catch { throw new Error('Nggak bisa nyambung ke server. Cek jaringan atau NAS.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && db) { db = null; $('#dlg').close(); pintu(true); }
    throw new Error(j.salah || 'Terjadi kesalahan');
  }
  return j;
}
const HP = window.buatHP ? window.buatHP({ aman, ubahDb: baru => { if (terkunci || !db) return; db = baru; if (!dlg.open) gambar(); }, segarkan: () => { if ((halaman === 'atur' || (mode === 'investasi' && halaman === 'ringkasan')) && !dlg.open) gambar(); } }) : null;
const cekServer = async isi => { if (!HP && !Inti.paham({}, isi) && !Inti.paham(await api('status'), isi)) throw new Error('Server Money di NAS masih versi lama. Restart project money di Container Manager dulu.'); };
const ubah = async ops => { await cekServer(ops); const baru = await api('ubah', { ops }); if (terkunci) return; db = baru; gambar(); };

// ---------- hitungan ----------
let gab = null;
// Gabungan semua bagian buat dashboard utama. Catatan kembar cukup muncul sekali (sisi uang keluar).
function gabungan() {
  if (!gab || gab.db !== db) gab = { db, utang: [], anggaran: [], transaksi: ['pribadi', 'bisnis', 'investasi'].flatMap(m => db[m].transaksi.filter(t => !(t.pasangan && t.jenis === 'masuk')).map(t => ({ ...t, m }))) };
  return gab;
}
// Uang bagian ini yang dipakai bayar pengeluaran bagian lain. Cuma tampilan: catatan aslinya ada di bagian lain itu.
const dipakaiLain = m => Object.keys(DOMPET).filter(x => x !== m).flatMap(x => db[x].transaksi.filter(t => t.sumber === m).map(t => ({ ...t, m: x, kategori: 'Dipakai ' + NAMA[x], catatan: [t.kategori, t.catatan].filter(Boolean).join(' · '), sumber: undefined, utangId: undefined })));
const D = () => mode === 'utama' ? gabungan() : { ...db[mode], transaksi: [...db[mode].transaksi, ...dipakaiLain(mode)] };
// Semua yang mengubah isi dompet satu bagian
const arusDompet = m => [...db[m].transaksi.filter(t => !t.sumber || t.sumber === m), ...dipakaiLain(m)];
const bukanLaba = k => BUKAN_LABA.has(k) || (mode === 'utama' && k === 'Dari Bisnis');
const diBulan = b => D().transaksi.filter(t => t.tanggal.startsWith(b));
function hitung(b) {
  let masuk = 0, keluar = 0;
  for (const t of diBulan(b)) {
    if (t.jenis === 'pindah' || bukanLaba(t.kategori)) continue;
    if (t.jenis === 'masuk') masuk += t.jumlah; else keluar += t.jumlah;
  }
  return { masuk, keluar, sisa: masuk - keluar };
}
function perKategori(b, jenis, semua) {
  const m = new Map();
  for (const t of diBulan(b)) if (t.jenis === jenis && (semua || !bukanLaba(t.kategori))) m.set(t.kategori, (m.get(t.kategori) || 0) + t.jumlah);
  return [...m].sort((a, b) => b[1] - a[1]);
}
function saldoDompet(bagian = mode) {
  const m = new Map(), tambah = (a, n) => m.set(a, (m.get(a) || 0) + n);
  for (const t of arusDompet(bagian)) {
    if (t.jenis === 'pindah') { tambah(t.akun, -t.jumlah); tambah(t.akunKe, t.jumlah); }
    else tambah(t.akun, t.jenis === 'masuk' ? t.jumlah : -t.jumlah);
  }
  // Akun exchange yang tersambung: pakai nilai asli dari exchange, bukan hitungan catatan.
  if (bagian === 'investasi') for (const a of db.investasi.aset) m.set(a.nama, Math.round(nilaiAset(a)));
  return [...m];
}
const nilaiAset = (a, h = 'harga') => a.kas + a.koin.reduce((s, k) => s + k.jumlah * (k[h] ?? k.harga), 0);
const saldo = (m = mode) => saldoDompet(m).reduce((a, [, n]) => a + n, 0);
// Dana bersih yang disetor ke satu akun investasi
const modalAkun = n => arusDompet('investasi').reduce((a, t) => a + (t.jenis === 'pindah' ? (t.akunKe === n ? t.jumlah : t.akun === n ? -t.jumlah : 0) : t.akun !== n ? 0 : ['Setor Dana', 'Saldo Awal'].includes(t.kategori) ? t.jumlah : t.kategori === 'Tarik Dana' || t.kategori.startsWith('Dipakai ') ? -t.jumlah : 0), 0);
// Yang menambah pembayaran: piutang dibayar = uang masuk, utang dibayar = uang keluar.
const terbayar = u => D().transaksi.filter(t => t.utangId === u.id).reduce((a, t) => a + t.jumlah, 0);
const sisaUtang = u => Math.max(0, u.jumlah - terbayar(u));
const urut = l => [...l].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat);
const daftarUnik = (bawaan, pakai) => [...new Set([...bawaan, ...pakai.filter(Boolean)])];
const daftarKategori = (m, j) => daftarUnik(KATEGORI[m][j], db[m].transaksi.filter(t => t.jenis === j).map(t => t.kategori));
const daftarDompet = m => daftarUnik(DOMPET[m], [...db[m].aset.map(a => a.nama), ...arusDompet(m).flatMap(t => [t.akun, t.akunKe])]);

// ---------- potongan tampilan ----------
function barisTrx(t) {
  const judul = t.jenis === 'pindah' ? `${t.akun} ke ${t.akunKe}` : t.kategori;
  const ket = t.jenis === 'pindah' ? [t.m && NAMA[t.m], 'Pindah dompet', t.catatan] : [t.m && NAMA[t.m], t.sumber ? `Dari ${NAMA[t.sumber]}: ${t.akun}` : t.akun, t.catatan];
  const tanda = t.jenis === 'masuk' ? '+' : t.jenis === 'keluar' ? '−' : '';
  return `<li><button class="baris" data-a="editTrx" data-m="${t.m || mode}" data-id="${t.id}"><span class="arah ${t.jenis}">${ik(t.jenis)}</span>
    <span style="min-width:0"><span class="t" style="display:block">${aman(judul)}</span><span class="s" style="display:block">${aman(ket.filter(Boolean).join(' · '))}</span></span>
    <span class="n angka ${t.jenis}">${tanda}${rp(t.jumlah)}</span></button></li>`;
}
function daftarTrx(l) {
  let html = '', tgl = '';
  for (const t of l) {
    if (t.tanggal !== tgl) { tgl = t.tanggal; html += `<li class="tgl">${namaTgl(tgl)}</li>`; }
    html += barisTrx(t);
  }
  return `<ul class="daftar">${html}</ul>`;
}
const hampa = (teks, tombol = '') => `<div class="hampa"><p>${teks}</p>${tombol}</div>`;
const tbCatat = `<button class="tb" data-a="tambahTrx">${ik('tambah')}Catat transaksi</button>`;
const pilihBulan = () => `<div class="bulan"><button data-a="bulan" data-n="-1" aria-label="Bulan sebelumnya">${ik('kiri')}</button><span>${namaBulan(bulan)}</span><button data-a="bulan" data-n="1" aria-label="Bulan berikutnya">${ik('kanan')}</button></div>`;
const kepala = (judul, kanan = '') => `<div class="kepala"><h1>${judul}</h1>${kanan}</div>`;
const tbUtama = `<button class="tb utama" data-a="tambahTrx" title="Tombol cepat: N">${ik('tambah')}Catat</button>`;

function banding(kini, lalu) {
  if (!lalu) return `Belum ada data ${namaBulan(geser(bulan, -1), 'long')}`;
  const s = kini - lalu;
  return s === 0 ? 'Sama dengan bulan lalu' : `${s > 0 ? '▲ Naik' : '▼ Turun'} ${rp(Math.abs(s))} dari bulan lalu`;
}
// Lebar gambar grafik mengikuti lebar kotaknya, supaya ukuran tulisannya tetap sama.
const lebarGrafik = setengah => innerWidth < 600 ? 380 : innerWidth <= 1000 ? 760 : setengah ? 500 : mode === 'pribadi' ? 1000 : 680;
function langkahRapi(maks) {
  const kasar = maks / 4, p = 10 ** Math.floor(Math.log10(kasar));
  return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= kasar);
}
function grafik() {
  const data = Array.from({ length: 6 }, (_, i) => geser(bulan, i - 5)).map(b => ({ b, ...hitung(b) }));
  const nM = mode === 'bisnis' ? 'Omzet' : 'Masuk', nK = mode === 'bisnis' ? 'Biaya' : 'Keluar', nS = mode === 'bisnis' ? 'Laba' : 'Sisa';
  const maks = Math.max(...data.flatMap(d => [d.masuk, d.keluar]));
  let isi;
  if (!maks) isi = hampa('Grafik muncul setelah ada transaksi dalam 6 bulan ini.');
  else {
    const W = lebarGrafik(true), H = 230, kiri = 52, bawah = 26, lk = langkahRapi(maks), atas = Math.ceil(maks / lk) * lk;
    const y = v => 8 + (H - bawah - 8) * (1 - v / atas), lebar = (W - kiri) / 6, bw = W < 600 ? 15 : 22;
    const btg = (x, v, w) => { if (!v) return ''; const h = Math.max(2, y(0) - y(v)), r = Math.min(4, h); return `<path fill="var(--${w})" d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`; };
    let s = '';
    for (let v = 0; v <= atas + 1e-6; v += lk) s += `<line class="kis" x1="${kiri}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${kiri - 8}" y="${y(v) + 4}" text-anchor="end">${ringkas(v)}</text>`;
    data.forEach((d, i) => {
      const cx = kiri + lebar * (i + .5), tip = `${namaBulan(d.b)}\n${nM}: ${rp(d.masuk)}\n${nK}: ${rp(d.keluar)}\n${nS}: ${rp(d.sisa)}`;
      s += btg(cx - bw - 1, d.masuk, 'masuk') + btg(cx + 1, d.keluar, 'keluar') + `<text x="${cx}" y="${H - 6}" text-anchor="middle">${namaBulan(d.b, 'short')}</text>
        <rect class="kena" x="${kiri + lebar * i}" y="0" width="${lebar}" height="${H - bawah}" rx="6" tabindex="0" role="img" aria-label="${tip.replace(/\n/g, ', ')}" data-tip="${tip}"/>`;
    });
    isi = `<div class="grafik"><svg viewBox="0 0 ${W} ${H}">${s}</svg></div><details><summary>Lihat sebagai tabel</summary><div class="gulir"><table class="kecil"><thead><tr><th>Bulan</th><th>${nM}</th><th>${nK}</th><th>${nS}</th></tr></thead><tbody>${data.map(d => `<tr class="angka"><td>${namaBulan(d.b)}</td><td>${rp(d.masuk)}</td><td>${rp(d.keluar)}</td><td>${rp(d.sisa)}</td></tr>`).join('')}</tbody></table></div></details>`;
  }
  return `<header><h2>6 bulan terakhir</h2><div class="legenda"><span><i style="background:var(--masuk)"></i>${nM}</span><span><i style="background:var(--keluar)"></i>${nK}</span></div></header>${isi}`;
}
// Garis berjalan: total dari tanggal 1, bulan ini dibanding bulan lalu.
function berjalan(b, nilai) {
  const [y, m] = b.split('-').map(Number), n = new Date(y, m, 0).getDate(), hari = Array(n).fill(0);
  for (const t of diBulan(b)) if (t.jenis !== 'pindah' && !BUKAN_LABA.has(t.kategori)) hari[+t.tanggal.slice(8) - 1] += nilai(t);
  let total = 0;
  return hari.map(x => total += x);
}
// deret: [{nama, warna, data, isi, putus}], label: teks sumbu X per titik ('' = tidak ditulis)
function garis(deret, label, judulTip, setengah, tinggi = 230) {
  const semua = deret.flatMap(d => d.data), hi = Math.max(0, ...semua), lo = Math.min(0, ...semua);
  const W = lebarGrafik(setengah), kiri = 52, kanan = 12, bawah = 26, lk = langkahRapi(hi - lo), atas = Math.ceil(hi / lk) * lk, dasar = Math.floor(lo / lk) * lk;
  const n = label.length, x = i => kiri + (W - kiri - kanan) * (n < 2 ? .5 : i / (n - 1)), y = v => 8 + (tinggi - bawah - 8) * (1 - (v - dasar) / (atas - dasar));
  let s = '';
  for (let v = dasar; v <= atas + lk / 1e3; v += lk) s += `<line class="kis ${Math.abs(v) < lk / 1e3 ? 'nol' : ''}" x1="${kiri}" x2="${W - kanan}" y1="${y(v)}" y2="${y(v)}"/><text x="${kiri - 8}" y="${y(v) + 4}" text-anchor="end">${ringkas(Math.round(v))}</text>`;
  for (const d of deret) {
    if (!d.data.length) continue;
    const jalur = d.data.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(''), u = d.data.length - 1;
    if (d.isi) s += `<path d="${jalur}L${x(u)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${d.warna}" opacity=".13"/>`;
    s += `<path d="${jalur}" fill="none" stroke="${d.warna}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${d.putus ? 'stroke-dasharray="2 5"' : ''}/>`;
    if (!d.putus) s += `<circle cx="${x(u)}" cy="${y(d.data[u])}" r="4.5" fill="${d.warna}" stroke="var(--panel)" stroke-width="2"/>`;
  }
  const lebar = (W - kiri - kanan) / Math.max(1, n - 1);
  label.forEach((l, i) => {
    if (l) s += `<text x="${x(i)}" y="${tinggi - 6}" text-anchor="middle">${l}</text>`;
    const t = [judulTip(i), ...deret.filter(d => i < d.data.length).map(d => d.nama + ': ' + rp(d.data[i]))].join('\n');
    s += `<g class="titik" tabindex="0" role="img" aria-label="${t.replace(/\n/g, ', ')}" data-tip="${t}"><rect x="${x(i) - lebar / 2}" y="0" width="${lebar}" height="${tinggi - bawah}" fill="transparent"/><line x1="${x(i)}" x2="${x(i)}" y1="8" y2="${tinggi - bawah}"/></g>`;
  });
  return `<div class="grafik"><svg viewBox="0 0 ${W} ${tinggi}">${s}</svg></div>`;
}
function grafikBerjalan() {
  const bis = mode === 'bisnis', nilai = t => bis ? (t.jenis === 'masuk' ? t.jumlah : -t.jumlah) : (t.jenis === 'keluar' ? t.jumlah : 0);
  const lalu = geser(bulan, -1), kini = hariIni().slice(0, 7);
  let a = berjalan(bulan, nilai); const b = berjalan(lalu, nilai), warna = bis ? 'var(--masuk)' : 'var(--keluar)';
  const n = Math.max(a.length, b.length);
  if (bulan === kini) a = a.slice(0, Math.max(+hariIni().slice(8), ...diBulan(bulan).map(t => +t.tanggal.slice(8))));
  const nA = namaBulan(bulan, 'short'), nB = namaBulan(lalu, 'short'), kosong = ![...a, ...b].some(Boolean);
  return `<header><h2>${bis ? 'Laba berjalan' : 'Belanja berjalan'}</h2><div class="legenda"><span><i class="grs" style="background:${warna}"></i>${nA}</span><span><i class="grs pts"></i>${nB}</span></div></header>` + (kosong ? hampa('Grafik muncul setelah ada transaksi.')
    : garis([{ nama: nB, warna: 'var(--redup)', data: b, putus: true }, { nama: nA, warna, data: a, isi: true }], Array.from({ length: n }, (_, i) => [0, 7, 14, 21, 28].includes(i) ? String(i + 1) : ''), i => 'Sampai tanggal ' + (i + 1)));
}
// Uang di luar investasi per akhir bulan. Nilai investasi lama tidak diketahui, jadi tidak digambar di sini.
function grafikKas() {
  const bl = Array.from({ length: 6 }, (_, i) => geser(bulan, i - 5));
  const isi = m => bl.map(b => arusDompet(m).reduce((a, t) => a + (t.jenis === 'pindah' || t.tanggal.slice(0, 7) > b ? 0 : t.jenis === 'masuk' ? t.jumlah : -t.jumlah), 0));
  const p = isi('pribadi'), b = isi('bisnis');
  return `<header><h2>Saldo akhir bulan</h2><div class="legenda"><span><i class="grs" style="background:var(--masuk)"></i>Rekening</span><span><i class="grs" style="background:var(--bisnis)"></i>Bisnis</span></div></header>` + ([...p, ...b].some(Boolean) ? garis([{ nama: 'Rekening', warna: 'var(--masuk)', data: p }, { nama: 'Bisnis', warna: 'var(--bisnis)', data: b }], bl.map(x => namaBulan(x, 'short')), i => namaBulan(bl[i]), true) : hampa('Grafik muncul setelah ada transaksi.'));
}
function grafikInvest() {
  const r = db.investasi.riwayat, tgl = [...new Set(r.map(x => x.tanggal))].sort(), akhir = new Map(), data = [];
  for (const t of tgl) { r.filter(x => x.tanggal === t).forEach(x => akhir.set(x.bursa, x.nilai)); data.push(Math.round([...akhir.values()].reduce((a, n) => a + n, 0))); }
  const d = data.slice(-60), l = tgl.slice(-60), langkah = Math.max(1, Math.ceil(l.length / 5));
  return `<header><h2>Nilai di exchange per hari</h2></header>` + (d.length > 1 ? garis([{ nama: 'Nilai', warna: 'var(--aksen)', data: d, isi: true }], l.map((x, i) => i % langkah ? '' : keTgl(x).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })), i => tglPendek(l[i])) : hampa(d.length ? 'Baru tercatat hari ini. Grafiknya kebentuk mulai besok.' : 'Grafik muncul setelah exchange disambungkan.'));
}
function grafikSaldo() {
  const bl = Array.from({ length: 6 }, (_, i) => geser(bulan, i - 5));
  const data = bl.map(b => arusDompet(mode).reduce((a, t) => a + (t.jenis === 'pindah' || t.tanggal.slice(0, 7) > b ? 0 : t.jenis === 'masuk' ? t.jumlah : -t.jumlah), 0));
  return `<header><h2>${mode === 'bisnis' ? 'Kas' : 'Tabungan'} akhir bulan</h2></header>` + (data.some(Boolean) ? garis([{ nama: 'Saldo', warna: 'var(--aksen)', data, isi: true }], bl.map(b => namaBulan(b, 'short')), i => namaBulan(bl[i]), true) : hampa('Grafik muncul setelah ada transaksi.'));
}
function batangKategori(jenis = 'keluar', semua = false) {
  let l = perKategori(bulan, jenis, semua);
  if (!l.length) return hampa(`Belum ada ${jenis === 'masuk' ? 'pemasukan' : 'pengeluaran'} bulan ini.`);
  if (l.length > 6) l = [...l.slice(0, 5), [`${l.length - 5} kategori lain`, l.slice(5).reduce((a, x) => a + x[1], 0)]];
  const maks = Math.max(...l.map(x => x[1]));
  return `<div class="btg">${l.map(([k, n]) => `<div><div class="atas"><span>${aman(k)}</span><b class="angka">${rp(n)}</b></div><div class="rel"><i style="width:${n / maks * 100}%;background:var(--${jenis})"></i></div></div>`).join('')}</div>`;
}
function dompetKotak() {
  const l = saldoDompet();
  return `<header><h2>Isi dompet sekarang</h2></header>` + (l.length ? `<div class="btg">${l.map(([a, n]) => `<div class="atas"><span>${aman(a)}</span><b class="angka ${n < 0 ? 'min' : ''}">${rp(n)}</b></div>`).join('')}</div>` : hampa('Catat "Saldo Awal" buat mulai.'));
}
function terbaru() {
  const l = urut(diBulan(bulan)).slice(0, 6);
  return `<header><h2>Transaksi terbaru</h2>${l.length ? '<button data-a="ke" data-h="transaksi">Lihat semua</button>' : ''}</header>${l.length ? daftarTrx(l) : hampa(`Belum ada transaksi di ${namaBulan(bulan)}.`, tbCatat)}`;
}
function meterAnggaran(edit) {
  const pakai = new Map(perKategori(bulan, 'keluar'));
  return `<div class="btg">${D().anggaran.map(a => {
    const p = pakai.get(a.kategori) || 0, sisa = a.jumlah - p;
    return `<div><div class="atas"><b>${aman(a.kategori)}</b><span class="angka">${rp(p)} <span class="redup">/ ${rp(a.jumlah)}</span></span></div>
      <div class="rel angg ${sisa < 0 ? 'habis' : ''}"><i style="width:${Math.min(100, p / a.jumlah * 100)}%"></i></div>
      <div class="atas kecil" style="margin-top:4px"><span class="${sisa < 0 ? 'lewat' : 'redup'}">${sisa < 0 ? 'Lewat ' + rp(-sisa) : 'Sisa ' + rp(sisa)}</span>${edit ? `<button class="redup" data-a="anggaran" data-id="${a.id}" style="text-decoration:underline">Ubah</button>` : ''}</div></div>`;
  }).join('')}</div>`;
}
function barisUtang(u) {
  const sisa = sisaUtang(u), lewat = sisa && u.tempo && u.tempo < hariIni();
  const ket = !sisa ? 'Lunas' : u.tempo ? (lewat ? 'Lewat tempo ' : 'Jatuh tempo ') + tglPendek(u.tempo) : 'Tanpa jatuh tempo';
  return `<li class="utg"><button class="baris" data-a="editUtang" data-id="${u.id}"><span class="arah ${u.jenis === 'piutang' ? 'masuk' : 'keluar'}">${ik(u.jenis === 'piutang' ? 'masuk' : 'keluar')}</span>
    <span style="min-width:0"><span class="t" style="display:block">${aman(u.nama)}</span><span class="s ${lewat ? 'lewat' : ''}" style="display:block">${ket}${u.catatan ? ' · ' + aman(u.catatan) : ''}</span></span>
    <span class="n angka">${rp(sisa || u.jumlah)}${sisa && sisa < u.jumlah ? `<br><span class="kecil redup">dari ${rp(u.jumlah)}</span>` : ''}</span></button>${sisa ? `<button class="tb" data-a="bayar" data-id="${u.id}">Bayar</button>` : ''}</li>`;
}

// ---------- halaman ----------
const naikTurun = (n, dasar) => `<span class="${n < 0 ? 'turun' : 'naik'}">${n < 0 ? '▼' : '▲'} ${rp(Math.abs(Math.round(n)))}${dasar > 0 ? ` (${persen(Math.abs(n) / dasar)})` : ''}</span>`;
// Kartu besar: label, angka, keterangan, dan batang kecil 6 bulan (batang terakhir = bulan dipilih).
const mini = (l, ket) => { const m = Math.max(...l, 0); return m > 0 ? `<div class="mini" aria-hidden="true"><div>${l.map(n => `<i style="height:${Math.max(7, Math.max(0, n) / m * 100)}%"></i>`).join('')}</div>${ket}</div>` : ''; };
const enam = f => Array.from({ length: 6 }, (_, i) => f(geser(bulan, i - 5)));
// Bagian atas halaman: judul + kartu saldo di atas lengkungan lime. bagian = daftar yang dompetnya dirinci saat dibuka.
let rinci = false, tutupSaldo = ingat('money.tutup') === '1';
const LEKUK = '<svg class="lekuk" viewBox="0 0 140 30" aria-hidden="true"><path d="M0 30C34 30 34 0 70 0S106 30 140 30Z"/></svg>';
const aksi = l => `<div class="aksi">${l.map(([i, n, a]) => `<button ${a}><span>${ik(i)}</span>${n}</button>`).join('')}</div>`;
const CATAT = [['masuk', 'Masuk'], ['keluar', 'Keluar'], ['pindah', 'Pindah']].map(([j, n]) => [j, n, `data-a="tambahTrx" data-j="${j}"`]);
const puncak = (atas, kartu, bagian = []) => {
  const l = bagian.flatMap(m => saldoDompet(m).filter(([, n]) => n).map(([a, n]) => `<div class="atas"><span>${bagian.length > 1 ? NAMA[m] + ' · ' : ''}${aman(a)}</span><b class="angka ${n < 0 ? 'min' : ''}">${rp(n)}</b></div>`));
  return `<div class="puncak">${atas}${kartu}${l.length ? `<div class="rinci btg" id="rinci" ${rinci ? '' : 'hidden'}>${l.join('')}</div><button class="tarik" data-a="rinci" aria-expanded="${rinci}" aria-controls="rinci" aria-label="Rincian dompet">${LEKUK}${ik('bawah')}</button>` : ''}</div>`;
};
const hero = (label, n, ket, kanan = '', bawah = '') => `<section class="hero"><p>${label}</p><div class="angkanya"><p class="raksasa angka ${n < 0 ? 'min' : ''}">${rp(n)}</p><button class="mata" data-a="intip" aria-pressed="${tutupSaldo}" aria-label="Sembunyikan angka">${ik(tutupSaldo ? 'matatutup' : 'mata')}</button></div><div class="bawah"><div class="redup kecil">${ket}</div>${kanan}</div>${bawah}</section>`;
const ubin = (ikon, label, nilai, pil = '', warna = '', aksi = '') => { const t = aksi ? 'button' : 'div'; return `<${t} class="ubin" ${aksi} ${warna ? `style="--w:var(${warna})"` : ''}><span class="atas">${ik(ikon)}${pil && (pil.startsWith('<') ? pil : `<span class="pil">${pil}</span>`)}</span><span class="redup kecil">${label}</span><b class="angka ${nilai.length > 13 ? 'pj' : ''} ${nilai[0] === '−' ? 'min' : ''}">${nilai}</b></${t}>`; };
const pilPersen = (n, dasar, ket = '') => dasar > 0 ? `<span class="pil ${n < 0 ? 'turun' : 'naik'}">${n < 0 ? '▼' : '▲'} ${persen(Math.abs(n) / dasar)}${ket}</span>` : '';
const cincin = p => { const x = Math.max(0, Math.min(1, p)), K = 2 * Math.PI * 17; return `<svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="17" fill="none" stroke="#3a4a16" stroke-width="4"/><circle cx="21" cy="21" r="17" fill="none" stroke="var(--aksen)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${x * K} ${K}" transform="rotate(-90 21 21)" ${x ? '' : 'opacity="0"'}/><text x="21" y="24.5" text-anchor="middle">${Math.round(p * 100)}%</text></svg>`; };
const jumlahKoin = n => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 8 }).format(n);
const hargaBeli = k => k.manual ?? k.rata;
const H = {
  utama() {
    const b = { pribadi: saldo('pribadi'), bisnis: saldo('bisnis'), investasi: saldo('investasi') }, total = b.pribadi + b.bisnis + b.investasi, k = hitung(bulan);
    const positif = Object.values(b).reduce((a, n) => a + Math.max(0, n), 0), a = db.investasi.aset, ubahHari = a.reduce((s, x) => s + nilaiAset(x) - nilaiAset(x, 'harga24'), 0), dulu = a.reduce((s, x) => s + nilaiAset(x, 'harga24'), 0);
    const jam = new Date().getHours(), salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam', warna = { pribadi: '--masuk', bisnis: '--bisnis', investasi: '--invest' };
    const sisi = (m, ikon, judul, pil) => ubin(ikon, judul, rp(b[m]), pil, warna[m], `data-a="mode" data-m="${m}"`);
    return puncak(`<div class="kepala"><div class="salam"><img src="icon.svg" alt=""><div><p>${salam}</p><h1>DarDerDor Money</h1></div></div>${k.masuk ? `<div class="sisa" title="Bagian pemasukan ${namaBulan(bulan)} yang belum kepakai">${cincin(k.sisa / k.masuk)}<span>Sisa<br>pemasukan</span></div>` : ''}</div>`,
      hero('Total semua saldo', total, `<span class="pil ${k.sisa < 0 ? 'turun' : 'naik'}">${k.sisa < 0 ? '▼' : '▲'} <span class="angka">${rp(Math.abs(k.sisa))}</span></span> selisih ${namaBulan(bulan)}`, '', aksi([...CATAT, ['tren', 'Investasi', 'data-a="mode" data-m="investasi"']])), ['pribadi', 'bisnis', 'investasi']) + `<div class="petak">
      <h2 class="judul p12">Saldo per bagian</h2>
      <div class="ubins">${sisi('pribadi', 'dompet', 'Saldo rekening', 'Pribadi')}${sisi('bisnis', 'toko', 'Saldo bisnis', 'Bisnis')}${sisi('investasi', 'tren', 'Saldo investasi', pilPersen(ubahHari, dulu, ' 24 jam') || 'Investasi')}${ubin('jam', 'Sisa bulan ini', rp(k.sisa), namaBulan(bulan, 'short'))}</div>
      <section class="kotak polos p7">${terbaru()}</section>
      <section class="kotak p5 pas"><header><h2>Pengeluaran terbesar</h2></header>${batangKategori()}</section>
      <div class="kepala p12" style="margin:10px 0 0"><h2 class="judul" style="margin:0 auto 0 0">Arus uang</h2>${pilihBulan()}</div>
      <section class="kotak p12 btg" style="grid-template-columns:1fr 1fr"><div><span class="redup kecil">Pemasukan</span><br><b class="angka">${rp(k.masuk)}</b></div><div><span class="redup kecil">Pengeluaran</span><br><b class="angka">${rp(k.keluar)}</b></div></section>
      <section class="kotak p6">${grafik()}</section><section class="kotak p6">${grafikKas()}</section></div>`;
  },
  investasi() {
    const s = saldo(), a = db.investasi.aset, koin = a.flatMap(x => x.koin.map(k => ({ ...k, a: x }))).filter(k => k.jumlah * k.harga >= 1000 || !k.harga || k.manual).sort((x, y) => y.jumlah * y.harga - x.jumlah * x.harga);
    const dulu = a.reduce((t, x) => t + nilaiAset(x, 'harga24'), 0), kini = a.reduce((t, x) => t + nilaiAset(x), 0);
    const tahu = koin.filter(k => hargaBeli(k)), modal = tahu.reduce((t, k) => t + k.jumlah * hargaBeli(k), 0), laba = tahu.reduce((t, k) => t + k.jumlah * k.harga, 0) - modal, kas = a.reduce((t, x) => t + x.kas, 0);
    const st = HP ? HP.bursa() : [], ada = st.filter(x => x.ada), sibuk = ada.some(x => x.sibuk), baru = a.length ? new Date(Math.max(...a.map(x => x.waktu))) : null;
    const pesan = ada.filter(x => x.pesan).map(x => `<p class="kecil ${x.gagal ? 'lewat' : 'redup'}">${aman(x.nama)}: ${aman(x.pesan)}</p>`).join('');
    return puncak(kepala('Investasi', (ada.length ? `<button class="tb" data-a="tarik" ${sibuk ? 'disabled' : ''}>${sibuk ? 'Mengambil…' : 'Perbarui'}</button>` : '') + tbUtama),
      hero('Nilai investasi', s, (baru ? 'Harga per ' + baru.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Dari catatan sendiri') + pesan, '', aksi([...CATAT, ['atur', 'Exchange', 'data-a="ke" data-h="atur"']])), ['investasi']) + `<div class="petak">
      <div class="ubins">${ubin('jam', 'Perubahan 24 jam', dulu ? rp(Math.round(kini - dulu)) : '–', pilPersen(kini - dulu, dulu))}${ubin('tren', 'Untung / rugi aset', modal ? rp(Math.round(laba)) : '–', pilPersen(laba, modal))}${ubin('dompet', 'Rupiah nganggur', rp(Math.round(kas)), 'Di exchange')}${ubin('anggaran', 'Jumlah aset', String(koin.length), 'Koin')}</div>
      ${!a.length ? `<section class="kotak p12">${hampa(HP ? 'Sambungkan exchange biar saldo dan untung ruginya kebaca otomatis.' : 'Exchange disambungkan dari aplikasi Android. Hasilnya muncul di sini setelah HP sinkron.', HP ? '<button class="tb" data-a="ke" data-h="atur">Sambungkan exchange</button>' : '')}</section>` : ''}
      ${koin.length ? `<section class="kotak p12"><header><h2>Aset lu</h2></header><ul class="daftar">${koin.map(k => { const n = k.jumlah * k.harga, m = hargaBeli(k); return `<li><button class="koin" data-a="koin" data-id="${k.a.id}" data-k="${aman(k.kode)}"><span class="lambang">${aman(k.kode.slice(0, 4))}</span><span class="kiri"><b>${aman(k.kode)}</b><span class="kecil redup">${jumlahKoin(k.jumlah)} · ${aman(k.a.nama)}</span></span><span class="tengah kecil"><span class="redup">Beli ${m ? rp(Math.round(m)) : '–'}</span><span class="redup">Kini ${k.harga ? rp(Math.round(k.harga)) : 'nggak ada harga'}</span></span><span class="kanan angka"><b>${rp(Math.round(n))}</b><span class="kecil">${m ? naikTurun(n - m * k.jumlah, m * k.jumlah) : '<span class="redup">Isi harga beli</span>'}</span>${k.harga24 ? `<span class="kecil redup">24 jam ${k.harga < k.harga24 ? '−' : '+'}${persen(Math.abs(k.harga / k.harga24 - 1))}</span>` : ''}</span></button></li>`; }).join('')}</ul></section>` : ''}
      <section class="kotak p7">${grafikInvest()}</section>
      <section class="kotak p5"><header><h2>Per akun</h2></header>${saldoDompet().length ? `<div class="btg">${saldoDompet().map(([n, v]) => { const m = modalAkun(n); return `<div><div class="atas"><b>${aman(n)}</b><b class="angka">${rp(v)}</b></div>${m > 0 ? `<div class="atas kecil"><span class="redup">Disetor ${rp(m)}</span>${naikTurun(v - m, m)}</div>` : ''}</div>`; }).join('')}</div>` : hampa('Belum ada akun investasi.')}</section>
      <section class="kotak p12">${terbaru()}</section></div>`;
  },
  arus(jenis) {
    const l = urut(diBulan(bulan).filter(t => t.jenis === jenis)), total = l.reduce((a, t) => a + t.jumlah, 0), luar = l.filter(t => bukanLaba(t.kategori)).reduce((a, t) => a + t.jumlah, 0), nama = jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran';
    const lalu = D().transaksi.filter(t => t.jenis === jenis && t.tanggal.startsWith(geser(bulan, -1))).reduce((a, t) => a + t.jumlah, 0), tb = `<button class="tb utama" data-a="tambahTrx" data-j="${jenis}">${ik('tambah')}Catat</button>`;
    return puncak(kepala(`${nama} ${NAMA[mode].toLowerCase()}`, pilihBulan() + tb), hero('Total ' + namaBulan(bulan), total, banding(total, lalu) + (luar && mode !== 'investasi' ? `<br>${rp(luar)} di antaranya modal, pinjaman, atau pindah dana, jadi nggak dihitung ${jenis === 'masuk' ? 'pendapatan' : 'biaya'}.` : ''), mini(enam(b => D().transaksi.reduce((a, t) => a + (t.jenis === jenis && t.tanggal.startsWith(b) ? t.jumlah : 0), 0)), '6 bulan'))) + `<div class="petak">
      <section class="kotak p5"><header><h2>Per kategori</h2></header>${batangKategori(jenis, true)}</section>
      <section class="kotak polos p7">${l.length ? daftarTrx(l) : hampa(`Belum ada ${nama.toLowerCase()} di ${namaBulan(bulan)}.`)}</section></div>`;
  },
  masuk: () => H.arus('masuk'),
  keluar: () => H.arus('keluar'),
  ringkasan() {
    if (mode === 'utama') return H.utama();
    if (mode === 'investasi') return H.investasi();
    const k = hitung(bulan), l = hitung(geser(bulan, -1)), s = saldo();
    const tagih = D().utang.filter(u => sisaUtang(u) && u.tempo).sort((a, b) => a.tempo.localeCompare(b.tempo)).slice(0, 4);
    if (mode === 'bisnis') return puncak(kepala('Ringkasan bisnis', pilihBulan() + tbUtama),
      hero('Laba bersih ' + namaBulan(bulan), k.sisa, banding(k.sisa, l.sisa), mini(enam(b => hitung(b).masuk), 'Omzet 6 bulan'), aksi([...CATAT, ['laporan', 'Laba Rugi', 'data-a="ke" data-h="laporan"']])), ['bisnis']) + `<div class="petak">
      <div class="ubins">${ubin('masuk', 'Omzet', rp(k.masuk), pilPersen(k.masuk - l.masuk, l.masuk) || namaBulan(bulan, 'short'), '--masuk', 'data-a="ke" data-h="masuk"')}${ubin('keluar', 'Biaya', rp(k.keluar), namaBulan(bulan, 'short'), '--keluar', 'data-a="ke" data-h="keluar"')}${ubin('anggaran', 'Margin', k.masuk ? persen(k.sisa / k.masuk).replace('-', '−') : '–', 'Laba / omzet', '--invest')}${ubin('dompet', 'Total kas', rp(s), 'Sekarang')}</div>
      <section class="kotak p8">${grafikBerjalan()}</section>
      <section class="kotak p4"><header><h2>Biaya terbesar</h2></header>${batangKategori()}</section>
      <section class="kotak p6">${grafik()}</section>
      <section class="kotak p6">${grafikSaldo()}</section>
      <section class="kotak polos p7">${terbaru()}</section>
      <div class="p5 tumpuk"><section class="kotak">${dompetKotak()}<div class="btg garisatas"><div class="atas"><b>Total kas</b><b class="angka ${s < 0 ? 'min' : ''}">${rp(s)}</b></div></div></section>
      <section class="kotak"><header><h2>Jatuh tempo</h2><button data-a="ke" data-h="utang">Kelola</button></header>${tagih.length ? `<ul class="daftar">${tagih.map(barisUtang).join('')}</ul>` : hampa('Nggak ada tagihan yang nunggu.')}</section></div></div>`;
    return puncak(kepala('Uang pribadi', pilihBulan() + tbUtama),
      hero('Uang lu sekarang', s, 'Semua dompet pribadi', mini(enam(b => hitung(b).keluar), 'Belanja 6 bulan'), aksi([...CATAT, ['utang', 'Utang', 'data-a="ke" data-h="utang"']])), ['pribadi']) + `<div class="petak">
      <div class="ubins">${ubin('masuk', 'Pemasukan', rp(k.masuk), namaBulan(bulan, 'short'), '--masuk', 'data-a="ke" data-h="masuk"')}${ubin('keluar', 'Pengeluaran', rp(k.keluar), namaBulan(bulan, 'short'), '--keluar', 'data-a="ke" data-h="keluar"')}${ubin('jam', 'Sisa bulan ini', rp(k.sisa), k.masuk ? persen(k.sisa / k.masuk).replace('-', '−') : namaBulan(bulan, 'short'))}${ubin('anggaran', 'Anggaran kepakai', (() => { const g = D().anggaran, m = new Map(perKategori(bulan, 'keluar')), t = g.reduce((a, x) => a + x.jumlah, 0); return t ? persen(g.reduce((a, x) => a + (m.get(x.kategori) || 0), 0) / t) : '–'; })(), D().anggaran.length + ' kategori', '--invest', 'data-a="ke" data-h="anggaran"')}</div>
      <section class="kotak p12">${grafikBerjalan()}</section>
      <section class="kotak p6">${grafik()}</section>
      <section class="kotak p6"><header><h2>Paling banyak keluar</h2></header>${batangKategori()}</section>
      <section class="kotak p12"><header><h2>Anggaran bulan ini</h2><button data-a="ke" data-h="anggaran">Atur</button></header>${D().anggaran.length ? meterAnggaran() : hampa('Pasang batas belanja per kategori biar nggak kebablasan.')}</section>
      <section class="kotak p12">${terbaru()}</section>
      <section class="kotak p6">${grafikSaldo()}</section>
      <section class="kotak p6">${dompetKotak()}</section>
      ${tagih.length ? `<section class="kotak p12"><header><h2>Jatuh tempo</h2><button data-a="ke" data-h="utang">Kelola</button></header><ul class="daftar">${tagih.map(barisUtang).join('')}</ul></section>` : ''}</div>`;
  },
  transaksi() {
    const kat = [...new Set(diBulan(bulan).map(t => t.kategori).filter(Boolean))].sort();
    if (saring && !['j:masuk', 'j:keluar', 'j:pindah'].includes(saring) && !kat.includes(saring.slice(2))) saring = '';
    const o = (v, t) => `<option value="${aman(v)}" ${saring === v ? 'selected' : ''}>${aman(t)}</option>`;
    return kepala('Transaksi', pilihBulan() + `<button class="tb" data-a="csv">Unduh CSV</button>` + tbUtama) +
      `<div class="saring"><input class="cari" id="cari" type="search" placeholder="Cari catatan, kategori, dompet" aria-label="Cari transaksi" value="${aman(cari)}">
      <select class="cari" id="saring" aria-label="Saring">${o('', 'Semua')}${o('j:masuk', 'Uang masuk')}${o('j:keluar', 'Uang keluar')}${o('j:pindah', 'Pindah dompet')}${kat.map(k => o('k:' + k, k)).join('')}</select></div><section class="kotak" id="hasil">${H.hasil()}</section>`;
  },
  tersaring() {
    const q = cari.toLowerCase();
    return urut(diBulan(bulan)).filter(t => (!saring || (saring[0] === 'j' ? t.jenis : t.kategori) === saring.slice(2)) && (!q || [t.kategori, t.catatan, t.akun, t.akunKe].join(' ').toLowerCase().includes(q)));
  },
  hasil() {
    const l = H.tersaring();
    if (!l.length) return cari || saring ? hampa('Nggak ada yang cocok sama pencarian ini.') : hampa(`Belum ada transaksi di ${namaBulan(bulan)}.`, tbCatat);
    return daftarTrx(l);
  },
  utang() {
    const bag = (j, judul, ket) => {
      const l = D().utang.filter(u => u.jenis === j).sort((a, b) => !sisaUtang(a) - !sisaUtang(b) || (a.tempo || '9').localeCompare(b.tempo || '9'));
      return `<section class="kotak p6"><header><h2>${judul}</h2><b class="angka">${rp(l.reduce((a, u) => a + sisaUtang(u), 0))}</b></header>${l.length ? `<ul class="daftar">${l.map(barisUtang).join('')}</ul>` : hampa(ket)}</section>`;
    };
    return kepala('Utang piutang', `<button class="tb utama" data-a="tambahUtang">${ik('tambah')}Tambah</button>`) + `<div class="petak">${bag('piutang', 'Orang utang ke kita', 'Nggak ada yang utang ke kita.')}${bag('utang', 'Kita utang ke orang', 'Bebas utang.')}</div>`;
  },
  laporan() {
    const lalu = geser(bulan, -1), k = hitung(bulan), l = hitung(lalu);
    const bag = (jenis, judul) => {
      const a = new Map(perKategori(bulan, jenis)), b = new Map(perKategori(lalu, jenis));
      const semua = [...new Set([...a.keys(), ...b.keys()])];
      return `<tr class="sub"><td colspan="3">${judul}</td></tr>${semua.map(x => `<tr class="angka"><td>${aman(x)}</td><td>${rp(a.get(x) || 0)}</td><td class="redup">${rp(b.get(x) || 0)}</td></tr>`).join('') || '<tr><td colspan="3" class="redup">Belum ada</td></tr>'}`;
    };
    const jml = (t, a, b, c = 'jml') => `<tr class="${c} angka"><td>${t}</td><td>${rp(a)}</td><td class="redup">${rp(b)}</td></tr>`;
    return kepala('Laba rugi', pilihBulan() + '<button class="tb" data-a="cetak">Cetak / PDF</button>') + `<section class="kotak" style="max-width:820px"><div class="gulir"><table><thead><tr><th></th><th>${namaBulan(bulan)}</th><th>${namaBulan(lalu)}</th></tr></thead><tbody>
      ${bag('masuk', 'Pendapatan')}${jml('Total pendapatan', k.masuk, l.masuk)}${bag('keluar', 'Biaya')}${jml('Total biaya', k.keluar, l.keluar)}${jml('Laba bersih', k.sisa, l.sisa, 'akhir')}</tbody></table></div>
      <p class="kecil redup" style="margin-top:16px">Dihitung dari uang yang sudah masuk dan keluar. Modal, pinjaman, saldo awal, dan tarik pribadi nggak dihitung sebagai laba atau biaya.</p></section>`;
  },
  anggaran() {
    return kepala('Anggaran', pilihBulan() + `<button class="tb utama" data-a="anggaran">${ik('tambah')}Tambah</button>`) + `<section class="kotak">${D().anggaran.length ? meterAnggaran(true) : hampa('Belum ada anggaran. Contoh: Makan & Minum maksimal Rp2.000.000 sebulan.')}</section>`;
  },
  atur() {
    if (HP) return kepala('Pengaturan') + HP.pengaturan();
    return kepala('Pengaturan') + `<div class="atur"><section class="kotak"><h2>Cadangan data</h2><p>Satu file berisi semua catatan dari semua bagian. Server juga bikin cadangan otomatis tiap hari, disimpan 30 hari.</p><div class="kaki"><button class="tb" data-a="cadangan">Unduh cadangan</button><button class="tb" data-a="pulihkan">Pulihkan dari file</button></div><input type="file" id="berkas" accept=".json,application/json" hidden></section>
      <section class="kotak"><h2>Perangkat ini</h2><p>Keluar kalau ini bukan perangkat lu sendiri.</p><button class="tb" data-a="keluar">Keluar</button></section></div>`;
  },
};

function gambar() {
  if (!db || terkunci) return;
  if (!HALAMAN[mode].some(h => h[0] === halaman)) halaman = 'ringkasan';
  if (!$('.kerangka')) $('#app').innerHTML = `<div class="kerangka"><aside class="sisi"><div class="merek"><img src="icon.svg" alt=""><span><small>DarDerDor</small>Money</span></div><nav class="nav" aria-label="Menu"></nav></aside>
    <div class="badan"><div class="atasan"><div class="saklar" role="radiogroup" aria-label="Bagian">${Object.keys(NAMA).map(m => `<button role="radio" data-a="mode" data-m="${m}">${NAMA[m]}</button>`).join('')}</div></div><main class="isi"></main></div></div>`;
  document.querySelectorAll('.saklar button').forEach(b => b.setAttribute('aria-checked', b.dataset.m === mode));
  $('.saklar').style.setProperty('--i', Object.keys(NAMA).indexOf(mode));
  // Di HP: 2 menu, tombol catat di tengah, 1 menu, lalu "Lainnya".
  const menu = HALAMAN[mode], lipat = menu.length > 4, tersembunyi = lipat && menu.findIndex(x => x[0] === halaman) > 2;
  const tb = menu.map(([h, n], i) => `<button class="${lipat && i > 2 ? 'lebih' : ''}" data-a="ke" data-h="${h}" ${h === halaman ? 'aria-current="page"' : ''}>${ik(h)}${n}</button>`);
  tb.splice(2, 0, `<button class="fab" data-a="tambahTrx" ${['masuk', 'keluar'].includes(halaman) ? `data-j="${halaman}"` : ''} aria-label="Catat transaksi">${LEKUK}<span>${ik('tambah')}</span></button>`);
  if (mode === 'utama') tb.splice(3, 0, `<button class="hp" data-a="cariTrx">${ik('cari')}Cari</button>`);
  $('.nav').innerHTML = tb.join('') + (lipat ? `<button class="lagi" data-a="lagi" ${tersembunyi ? 'aria-current="page"' : ''}>${ik('lagi')}Lainnya</button>` : '');
  const fokus = document.activeElement?.id === 'cari' ? $('#cari').selectionStart : null;
  $('.isi').innerHTML = H[halaman]();
  $('.badan').classList.toggle('lime', !!$('.puncak'));
  document.body.classList.toggle('tutup', tutupSaldo);
  barSistem();
  if (fokus !== null && $('#cari')) { $('#cari').focus(); $('#cari').setSelectionRange(fokus, fokus); }
  $('#tip').hidden = true;
}

// Warna bar atas & bawah Android ngikut isi layar di dekatnya.
let barLama = '';
function barSistem() {
  if (!HP) return;
  const p = !terkunci && $('.puncak'), atas = !!p && scrollY < p.offsetTop + p.offsetHeight - 20, bawah = !terkunci && !!$('.nav'), k = [atas, bawah].join();
  if (k === barLama) return;
  barLama = k;
  HP.warna(atas ? '#a5c41c' : '#0a1202', bawah ? '#dff36f' : '#0a1202', atas, bawah);
}
addEventListener('scroll', barSistem, { passive: true });

// ---------- dialog ----------
const dlg = $('#dlg');
function buka(html, saatSimpan) {
  dlg.innerHTML = `<form novalidate>${html}</form>`;
  const f = $('form', dlg);
  f.onsubmit = async e => {
    e.preventDefault();
    const tb = $('.utama', f), s = $('.salah', f);
    if (tb.disabled) return;
    tb.disabled = true; s.textContent = '';
    try { await saatSimpan(f); dlg.close(); } catch (x) { s.textContent = x.message; }
    tb.disabled = false;
  };
  if (!dlg.open) dlg.showModal();
  return f;
}
const kaki = (hapus, teks = 'Simpan') => `<p class="salah" role="alert"></p><div class="kaki">${hapus ? '<button type="button" class="tb bahaya" data-hapus>Hapus</button>' : ''}<button type="button" class="tb" data-a="tutup">Batal</button><button class="tb utama">${teks}</button></div>`;
const isiNominal = v => `<label class="isian">Nominal<input class="nominal angka" name="jumlah" inputmode="numeric" autocomplete="off" placeholder="Rp0" value="${v ? rp(v) : ''}"></label>`;
const bacaNominal = f => { const n = +f.jumlah.value.replace(/\D/g, ''); if (!n) throw new Error('Isi nominalnya dulu'); return n; };
const BARU = '__baru__';
const opsi = (l, p) => l.map(x => `<option ${x === p ? 'selected' : ''}>${aman(x)}</option>`).join('') + `<option value="${BARU}">+ Tambah baru…</option>`;
const wajibPilih = (f, n) => { const v = f[n].value === BARU ? '' : f[n].value; if (!v) throw new Error('Pilihan belum lengkap'); return v; };
const cariPasangan = t => t && t.pasangan && db[t.pasangan.mode].transaksi.find(x => x.id === t.pasangan.id);
async function hapusItem(koleksi, item, m = mode) {
  const p = cariPasangan(item), semua = [{ mode: m, item }, ...(p ? [{ mode: item.pasangan.mode, item: p }] : [])];
  await ubah(semua.map(x => ({ aksi: 'hapus', mode: x.mode, koleksi, id: x.item.id })));
  dlg.close();
  toast(p ? 'Dihapus di dua sisi' : 'Dihapus', () => ubah(semua.map(x => ({ aksi: 'simpan', mode: x.mode, koleksi, item: x.item }))).catch(e => toast(e.message)));
}
const pasangHapus = (f, koleksi, item, m) => { const b = $('[data-hapus]', f); if (b) b.onclick = () => hapusItem(koleksi, item, m).catch(e => { $('.salah', f).textContent = e.message; }); };

function formTrx(t, utang, m = mode) {
  const lama = t && t.id, kembar = lama && cariPasangan(t);
  const tglAwal = bulan === hariIni().slice(0, 7) ? hariIni() : bulan + '-01';
  const ingatSumber = !lama && ingat('money.sumber.' + m);
  t = { jenis: 'keluar', tanggal: tglAwal, akun: ingat('money.dompet.' + m) || DOMPET[m][0], ...t };
  let sumber = t.sumber || (NAMA[ingatSumber] && ingatSumber) || m;
  const r = (v, n) => `<label><input type="radio" name="jenis" value="${v}" ${t.jenis === v ? 'checked' : ''}><span>${n}</span></label>`;
  const f = buka(`<h2>${utang ? 'Bayar: ' + aman(utang.nama) : (lama ? 'Ubah transaksi ' : 'Catat transaksi ') + NAMA[m].toLowerCase()}</h2>
    <div class="ruas" role="radiogroup" aria-label="Jenis" ${utang || t.utangId || kembar ? 'hidden' : ''}>${r('keluar', 'Keluar')}${r('masuk', 'Masuk')}${r('pindah', 'Pindah')}</div>
    ${isiNominal(t.jumlah)}<div id="tengah"></div><div id="lawan"></div>
    <label class="isian">Tanggal<input type="date" name="tanggal" value="${t.tanggal}"></label>
    <label class="isian">Catatan (boleh kosong)<input name="catatan" maxlength="300" autocomplete="off" value="${aman(t.catatan)}"></label>${kaki(lama)}`,
  async f => {
    const jenis = f.jenis.value, item = { id: t.id || idBaru(), jenis, jumlah: bacaNominal(f), tanggal: f.tanggal.value, akun: wajibPilih(f, 'akun'), catatan: f.catatan.value, dibuat: t.dibuat || Date.now() };
    if (jenis === 'pindah') item.akunKe = wajibPilih(f, 'akunKe'); else item.kategori = wajibPilih(f, 'kategori');
    const luar = bolehSumber() && sumber !== m;
    if (luar) item.sumber = sumber;
    if (t.utangId) item.utangId = t.utangId;
    if (utang && item.jumlah > sisaUtang(utang)) throw new Error('Kelebihan. Sisanya cuma ' + rp(sisaUtang(utang)));
    const ops = [{ aksi: 'simpan', mode: m, koleksi: 'transaksi', item }];
    let sisi = '';
    if (kembar) {
      item.pasangan = t.pasangan; sisi = t.pasangan.mode;
      ops.push({ aksi: 'simpan', mode: sisi, koleksi: 'transaksi', item: { ...kembar, jumlah: item.jumlah, tanggal: item.tanggal } });
    } else if (f.lawan && f.lawan.value) {
      const [mm, kategori, akun] = JSON.parse(f.lawan.value), id = idBaru();
      item.pasangan = { mode: mm, id }; sisi = mm;
      ops.push({ aksi: 'simpan', mode: mm, koleksi: 'transaksi', item: { id, jenis: jenis === 'masuk' ? 'keluar' : 'masuk', kategori, akun, jumlah: item.jumlah, tanggal: item.tanggal, catatan: item.catatan, dibuat: item.dibuat, pasangan: { mode: m, id: item.id } } });
    }
    bulan = item.tanggal.slice(0, 7) || bulan;
    await ubah(ops);
    ingat('money.dompet.' + (luar ? sumber : m), item.akun);
    if (bolehSumber()) ingat('money.sumber.' + m, sumber);
    toast(luar ? `Tersimpan. Saldo ${NAMA[sumber]} dipotong` : sisi ? `Tersimpan di ${NAMA[m]} dan ${NAMA[sisi]}` : 'Tersimpan');
  });
  // Pindah dana antarbagian dan penurunan nilai selalu dari dompet sendiri; selain itu pengeluaran boleh dibayar bagian lain.
  const bolehSumber = () => f.jenis.value === 'keluar' && !kembar && !ANTAR[`${m} keluar ${f.kategori.value}`] && f.kategori.value !== 'Penurunan Nilai';
  const pilihSumber = () => {
    const w = $('#sumber', f); if (!w) return;
    const boleh = bolehSumber(), s = boleh ? sumber : m, isi = new Map(saldoDompet(s)), awal = (t.sumber || m) === s && t.akun, pk = awal || ingat('money.dompet.' + s) || DOMPET[s][0];
    w.innerHTML = `${boleh ? `<label class="isian">Potong saldo dari</label><div class="ruas" role="radiogroup" aria-label="Potong saldo dari">${Object.keys(DOMPET).map(x => `<label><input type="radio" name="sumber" value="${x}" ${x === s ? 'checked' : ''}><span>${NAMA[x]}</span></label>`).join('')}</div>` : ''}
      <label class="isian">Dompet<select name="akun">${daftarUnik(daftarDompet(s), [pk]).map(x => `<option value="${aman(x)}" ${x === pk ? 'selected' : ''}>${aman(x)} · ${rp(isi.get(x) || 0)}</option>`).join('')}<option value="${BARU}">+ Tambah baru…</option></select></label><p class="kecil redup" id="sisa" aria-live="polite"></p>`;
    w.querySelectorAll('[name=sumber]').forEach(x => x.onchange = () => { sumber = x.value; pilihSumber(); $(`[name=sumber][value=${sumber}]`, f).focus(); });
    sisa();
  };
  const sisa = () => {
    const w = $('#sisa', f); if (!w) return;
    const s = bolehSumber() ? sumber : m, akun = f.akun.value, n = +f.jumlah.value.replace(/\D/g, '');
    if (s === 'investasi' && db.investasi.aset.some(a => a.nama === akun)) { w.className = 'kecil redup'; w.textContent = `Saldo ${akun} dibaca langsung dari exchange, jadi baru turun setelah lu tarik dananya dari sana.`; return; }
    const balik = lama && t.jenis === 'keluar' && (t.sumber || m) === s && t.akun === akun ? t.jumlah : 0, jadi = (new Map(saldoDompet(s)).get(akun) || 0) + balik - n;
    w.className = 'kecil ' + (n && jadi < 0 ? 'lewat' : 'redup');
    w.textContent = !n || akun === BARU ? '' : `Saldo ${akun} jadi ${rp(jadi)}${jadi < 0 ? ', kurang' : ''}`;
  };
  let terakhir = null;
  const lawan = () => {
    const kunci = `${m} ${f.jenis.value} ${f.kategori ? f.kategori.value : ''}`, w = $('#lawan', f);
    if (kunci === terakhir) return;
    terakhir = kunci;
    pilihSumber();
    if (kembar) { w.innerHTML = `<p class="kecil redup">Nyambung ke ${NAMA[t.pasangan.mode]}, dompet ${aman(kembar.akun)}. Nominal dan tanggalnya ikut berubah di sana.</p>`; return; }
    const a = ANTAR[kunci];
    if (!a) { w.innerHTML = ''; return; }
    const biasa = lama || kunci === 'bisnis masuk Setor Modal' ? '' : a[0][0] + '|' + (ingat('money.dompet.' + a[0][0]) || DOMPET[a[0][0]][0]);
    w.innerHTML = `<label class="isian">${f.jenis.value === 'masuk' ? 'Uangnya dari' : 'Uangnya ke'}<select name="lawan">${a.flatMap(([mm, k]) => daftarDompet(mm).map(d => `<option value="${aman(JSON.stringify([mm, k, d]))}" ${biasa === mm + '|' + d ? 'selected' : ''}>${NAMA[mm]}: ${aman(d)}</option>`)).join('')}<option value="" ${biasa ? '' : 'selected'}>Jangan dicatat di bagian lain</option></select></label>`;
  };
  const tengah = () => {
    const j = f.jenis.value, dompet = p => opsi(daftarUnik(daftarDompet(m), [p]), p);
    const kat = j === 'pindah' ? '' : daftarKategori(m, j), pk = kat.includes?.(t.kategori) ? t.kategori : kat[0];
    $('#tengah', f).innerHTML = j === 'keluar' ? `<label class="isian">Kategori<select name="kategori">${opsi(kat, pk)}</select></label><div id="sumber"></div>` : `<div class="duak">${j === 'pindah'
      ? `<label class="isian">Dari dompet<select name="akun">${dompet(t.akun)}</select></label><label class="isian">Ke dompet<select name="akunKe">${dompet(t.akunKe || daftarDompet(m).find(x => x !== t.akun))}</select></label>`
      : `<label class="isian">Kategori<select name="kategori">${opsi(kat, pk)}</select></label><label class="isian">Dompet<select name="akun">${dompet(t.akun)}</select></label>`}</div>`;
    if (kembar) f.kategori.disabled = true;
    terakhir = null;
    lawan();
  };
  f.querySelectorAll('[name=jenis]').forEach(x => x.onchange = tengah);
  f.addEventListener('change', () => { lawan(); sisa(); });
  f.addEventListener('input', () => sisa());
  tengah();
  pasangHapus(f, 'transaksi', t, m);
  f.jumlah.focus();
}
function formUtang(u) {
  const lama = !!u, m = mode;
  u = u || { jenis: 'piutang', tanggal: hariIni() };
  const f = buka(`<h2>${lama ? 'Ubah catatan' : 'Catat utang piutang'}</h2><div class="ruas" role="radiogroup" aria-label="Jenis"><label><input type="radio" name="jenis" value="piutang" ${u.jenis === 'piutang' ? 'checked' : ''}><span>Dia utang ke kita</span></label><label><input type="radio" name="jenis" value="utang" ${u.jenis === 'utang' ? 'checked' : ''}><span>Kita utang</span></label></div>
    <label class="isian">Nama orang / toko<input name="nama" maxlength="80" autocomplete="off" value="${aman(u.nama)}"></label>${isiNominal(u.jumlah)}
    <div class="duak"><label class="isian">Tanggal<input type="date" name="tanggal" value="${u.tanggal}"></label><label class="isian">Jatuh tempo<input type="date" name="tempo" value="${u.tempo || ''}"></label></div>
    <label class="isian">Catatan (boleh kosong)<input name="catatan" maxlength="300" autocomplete="off" value="${aman(u.catatan)}"></label>
    <p class="kecil redup">Ini belum mengubah saldo. Saldo berubah waktu lu tekan Bayar.</p>${kaki(lama)}`,
  async f => {
    await ubah([{ aksi: 'simpan', mode: m, koleksi: 'utang', item: { id: u.id || idBaru(), jenis: f.jenis.value, nama: f.nama.value, jumlah: bacaNominal(f), tanggal: f.tanggal.value, tempo: f.tempo.value, catatan: f.catatan.value } }]);
    toast('Tersimpan');
  });
  if (lama && terbayar(u)) f.querySelectorAll('[name=jenis]').forEach(x => x.disabled = !x.checked);
  pasangHapus(f, 'utang', u);
  f.nama.focus();
}
function formAnggaran(a) {
  const lama = !!a, m = mode;
  const kat = daftarKategori(m, 'keluar').filter(k => !BUKAN_LABA.has(k) && (k === a?.kategori || !D().anggaran.some(x => x.kategori === k)));
  a = a || {};
  const f = buka(`<h2>${lama ? 'Ubah' : 'Tambah'} anggaran bulanan</h2><label class="isian">Kategori<select name="kategori">${opsi(kat, a.kategori)}</select></label>${isiNominal(a.jumlah)}${kaki(lama)}`,
    async f => {
      const kategori = wajibPilih(f, 'kategori');
      if (D().anggaran.some(x => x.kategori === kategori && x.id !== a.id)) throw new Error('Kategori ini sudah punya anggaran');
      await ubah([{ aksi: 'simpan', mode: m, koleksi: 'anggaran', item: { id: a.id || idBaru(), kategori, jumlah: bacaNominal(f) } }]);
      toast('Tersimpan');
    });
  pasangHapus(f, 'anggaran', a);
  f.jumlah.focus();
}

dlg.addEventListener('close', () => { if (HP) gambar(); });

// ---------- kejadian ----------
let jamToast;
function toast(teks, batal) {
  const t = $('#toast');
  t.textContent = teks;
  if (batal) { const b = document.createElement('button'); b.textContent = 'Batalkan'; b.onclick = () => { t.classList.remove('ada'); batal(); }; t.append(b); }
  t.classList.add('ada');
  clearTimeout(jamToast);
  jamToast = setTimeout(() => t.classList.remove('ada'), batal ? 7000 : 2500);
}
function unduh(nama, isi, tipe) {
  if (HP) return HP.simpan(nama, isi, tipe);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([isi], { type: tipe }));
  a.download = nama; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const cariId = (k, id) => D()[k].find(x => x.id === id);
const A = {
  mode(b) { if (mode !== b.dataset.m) halaman = 'ringkasan'; mode = b.dataset.m; ingat('money.mode', mode); cari = saring = ''; gambar(); scrollTo(0, 0); },
  ke(b) { if (dlg.open) dlg.close(); halaman = b.dataset.h; gambar(); scrollTo(0, 0); },
  bulan(b) { bulan = geser(bulan, +b.dataset.n); gambar(); $(`.bulan [data-n="${b.dataset.n}"]`).focus(); },
  tutup() { dlg.close(); },
  intip() { tutupSaldo = !tutupSaldo; ingat('money.tutup', tutupSaldo ? '1' : '0'); gambar(); $('.mata').focus(); },
  rinci(b) { rinci = !rinci; $('#rinci').hidden = !rinci; b.setAttribute('aria-expanded', rinci); },
  cariTrx() { halaman = 'transaksi'; gambar(); scrollTo(0, 0); $('#cari').focus(); },
  tambahTrx(b) {
    const j = b && b.dataset.j;
    if (mode !== 'utama') return formTrx(j ? { jenis: j } : undefined);
    dlg.innerHTML = `<h2>Catat di mana?</h2><div class="pilihan">${['pribadi', 'bisnis', 'investasi'].map(m => `<button class="tb" data-a="catatDi" data-m="${m}" data-j="${j || ''}">${NAMA[m]}</button>`).join('')}</div><div class="kaki"><button class="tb" data-a="tutup">Batal</button></div>`;
    dlg.showModal();
  },
  catatDi(b) { formTrx(b.dataset.j ? { jenis: b.dataset.j } : undefined, undefined, b.dataset.m); },
  editTrx(b) { const m = b.dataset.m; formTrx(db[m].transaksi.find(x => x.id === b.dataset.id), undefined, m); },
  lagi() {
    dlg.innerHTML = `<h2>Menu lainnya</h2><div class="pilihan">${HALAMAN[mode].slice(3).map(([h, n]) => `<button class="tb" data-a="ke" data-h="${h}">${ik(h)}${n}</button>`).join('')}</div><div class="kaki"><button class="tb" data-a="tutup">Tutup</button></div>`;
    dlg.showModal();
  },
  async tarik() { await HP.tarikSemua(); const g = HP.bursa().find(x => x.gagal); toast(g ? g.nama + ': ' + g.pesan : 'Harga dan saldo terbaru'); },
  koin(b) {
    const a = db.investasi.aset.find(x => x.id === b.dataset.id), k = a.koin.find(x => x.kode === b.dataset.k);
    const f = buka(`<h2>${aman(k.kode)} di ${aman(a.nama)}</h2><p class="redup">${k.rata ? `Harga beli rata-rata dari riwayat: ${rp(Math.round(k.rata))}.` : 'Riwayat belinya nggak lengkap, misalnya karena kiriman dari wallet lain.'} Isi di bawah kalau mau pakai harga sendiri, kosongkan buat kembali otomatis.</p><label class="isian">Harga beli per 1 ${aman(k.kode)}<input class="nominal angka" name="jumlah" inputmode="numeric" autocomplete="off" placeholder="Rp0" value="${k.manual ? rp(Math.round(k.manual)) : ''}"></label>${kaki(false)}`,
      async f => { const baru = db.investasi.aset.find(x => x.id === a.id), n = +f.jumlah.value.replace(/\D/g, '') || null; await ubah([{ aksi: 'simpan', mode: 'investasi', koleksi: 'aset', item: { ...baru, koin: baru.koin.map(x => x.kode === k.kode ? { ...x, manual: n } : x) } }]); toast('Tersimpan'); });
    f.jumlah.focus();
  },
  bursa(b) {
    const s = HP.bursa().find(x => x.id === b.dataset.id);
    buka(`<h2>Sambungkan ${s.nama}</h2><p class="redup">Pakai key yang izinnya cuma baca. Key disimpan terenkripsi di HP ini aja.</p><label class="isian">API key<input name="key" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label class="isian">Secret key<input type="password" name="secret" autocomplete="off"></label>${kaki(false, 'Sambungkan')}`,
      async f => { $('.utama', f).textContent = 'Mengambil riwayat…'; try { await HP.sambungBursa(s.id, f.key.value, f.secret.value); } finally { $('.utama', f).textContent = 'Sambungkan'; } toast(s.nama + ' tersambung'); });
  },
  putusBursa(b) { HP.putusBursa(b.dataset.id); toast('Diputus. Key-nya dihapus dari HP.'); },
  tambahUtang() { formUtang(); },
  editUtang(b) { formUtang(cariId('utang', b.dataset.id)); },
  bayar(b) {
    const u = cariId('utang', b.dataset.id), masuk = u.jenis === 'piutang';
    formTrx({ jenis: masuk ? 'masuk' : 'keluar', jumlah: sisaUtang(u), tanggal: hariIni(), kategori: masuk ? (mode === 'bisnis' ? 'Penjualan' : 'Pinjaman Kembali') : 'Bayar Pokok Pinjaman', catatan: (masuk ? 'Dibayar ' : 'Bayar ke ') + u.nama, utangId: u.id }, u);
  },
  anggaran(b) { formAnggaran(b.dataset.id && cariId('anggaran', b.dataset.id)); },
  cetak() { if (HP) HP.cetak(); else print(); },
  csv() {
    // awalan =+-@ dikasih kutip supaya Excel tidak menjalankannya sebagai rumus
    const sel = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const l = H.tersaring().map(t => [NAMA[t.m || mode], t.tanggal, t.jenis, t.kategori, t.sumber ? `${t.akun} (${NAMA[t.sumber]})` : t.akun, t.akunKe, t.jumlah, t.catatan]);
    unduh(`money-${mode}-${bulan}.csv`, '\ufeff' + [['Bagian', 'Tanggal', 'Jenis', 'Kategori', 'Dompet', 'Ke dompet', 'Jumlah', 'Catatan'], ...l].map(r => r.map(sel).join(';')).join('\r\n'), 'text/csv');
  },
  async cadangan() { db = await api('data'); unduh(`money-cadangan-${hariIni()}.json`, JSON.stringify(db, null, 1), 'application/json'); },
  pulihkan() { $('#berkas').click(); },
  sambung() {
    buka(`<h2>Sambungkan ke NAS</h2><p class="redup">Isi alamat Money di NAS dan kode aksesnya. Catatan di HP ini digabung sama yang ada di NAS.</p><label class="isian">Alamat<input name="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="http://192.168.1.x:4326" value="${aman(HP.alamat())}"></label><label class="isian">Kode akses NAS<input type="password" name="pw" autocomplete="off"></label>${kaki(false, 'Sambungkan')}`,
      async f => { await HP.sambung(f.url.value, f.pw.value); toast('Tersambung'); });
  },
  async putus() { HP.putus(); toast('Sambungan diputus. Catatan tetap ada di HP.'); },
  async sinkron() { const s = await HP.sinkron(); toast(s || 'Sudah sama dengan NAS'); },
  gantiKode() { layarKode(true, true); },
  async keluar() { await api('keluar', {}); db = null; pintu(true); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) Promise.resolve().then(() => A[b.dataset.a](b)).catch(x => toast(x.message));
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.name === 'jumlah') { const n = t.value.replace(/\D/g, '').slice(0, 13); t.value = n ? rp(+n) : ''; }
  if (t.id === 'cari') { cari = t.value; $('#hasil').innerHTML = H.hasil(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'saring') { saring = t.value; $('#hasil').innerHTML = H.hasil(); }
  if (t.id === 'berkas' && t.files[0] && !terkunci) {
    const file = t.files[0]; t.value = '';
    let isi;
    try { isi = JSON.parse(await file.text()); } catch { return toast('File ini bukan cadangan Money'); }
    if (terkunci) return;
    buka(`<h2>Ganti semua data?</h2><p>Semua catatan sekarang, dari semua bagian, diganti isi <b>${aman(file.name)}</b>. ${HP ? 'Nggak bisa dibatalin, jadi unduh cadangan dulu kalau ragu.' : 'Catatan sekarang dicadangkan dulu di server.'}</p>${kaki(false, 'Ganti data')}`, async () => { await cekServer(isi); const baru = await api('pulihkan', isi); if (terkunci) return; db = baru; gambar(); toast('Data dipulihkan'); });
  }
});
// Pilihan "+ Tambah baru": ganti select jadi isian teks.
document.addEventListener('change', e => {
  const s = e.target;
  if (s.tagName !== 'SELECT' || s.value !== BARU) return;
  const i = document.createElement('input');
  i.name = s.name; i.maxLength = 40; i.placeholder = 'Nama baru'; i.autocomplete = 'off';
  s.replaceWith(i); i.focus();
}, true);
document.addEventListener('keydown', e => {
  if (e.key.toLowerCase() === 'n' && db && !terkunci && !dlg.open && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,select,textarea')) { e.preventDefault(); A.tambahTrx(); }
});
function tip(e) {
  const k = e.target.closest?.('[data-tip]'), t = $('#tip');
  if (!k) { t.hidden = true; return; }
  t.textContent = k.dataset.tip; t.hidden = false;
  const r = k.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + 30;
  t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, x + 14)) + 'px';
  t.style.top = Math.max(8, y - t.offsetHeight - 10) + 'px';
}
for (const n of ['pointermove', 'pointerdown', 'focusin']) document.addEventListener(n, tip);
// Layar diputar / jendela diubah lebarnya: gambar ulang grafik.
let lebarLama = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lebarLama) return; // cuma keyboard yang muncul
  lebarLama = innerWidth;
  if (db && !dlg.open && halaman === 'ringkasan') gambar();
});
// Balik ke aplikasi: ambil data terbaru dari perangkat lain.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !db || dlg.open) return;
  try { const baru = await api('data'); if (!dlg.open && !terkunci && JSON.stringify(baru) !== JSON.stringify(db)) { db = baru; gambar(); } } catch { /* dicoba lagi nanti */ }
});

// ---------- layar kunci (HP) ----------
const PANJANG = 5;
function layarKode(baru, bisaBatal) {
  if (dlg.open) dlg.close();
  terkunci = true;
  document.body.classList.remove('tutup');
  let isi = '', pertama = '';
  const judul = (t, k) => { $('.kunci h1').textContent = t; $('.kunci .ket').textContent = k; };
  $('#app').innerHTML = `<div class="pintu"><div class="kunci"><img src="icon.svg" alt=""><h1></h1><p class="redup ket"></p><div class="bulat" role="img" aria-label="">${'<i></i>'.repeat(PANJANG)}</div><p class="salah" role="alert"></p>
    <div class="papan">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}${bisaBatal ? '<button class="polos" data-k="batal">Batal</button>' : '<span></span>'}<button data-k="0">0</button><button class="polos" data-k="hapus" aria-label="Hapus">${ik('hapus')}</button></div></div></div>`;
  barSistem();
  if (baru) judul('Bikin kode akses', PANJANG + ' angka, dipakai tiap buka aplikasi'); else judul('DarDerDor Money', 'Masukkan kode akses');
  const titik = () => { document.querySelectorAll('.bulat i').forEach((x, i) => x.classList.toggle('isi', i < isi.length)); $('.bulat').setAttribute('aria-label', isi.length + ' dari ' + PANJANG + ' angka terisi'); };
  const gagal = p => { isi = ''; titik(); $('.pintu .salah').textContent = p; const b = $('.bulat'); b.classList.remove('goyang'); void b.offsetWidth; b.classList.add('goyang'); };
  const buka = async () => { terkunci = false; tekanKode = null; $('#app').innerHTML = ''; db = await api('data'); gambar(); };
  let sibuk = false;
  tekanKode = async k => {
    if (sibuk) return;
    if (k === 'batal') return bisaBatal && buka();
    if (k === 'hapus') isi = isi.slice(0, -1); else if (/^\d$/.test(k) && isi.length < PANJANG) isi += k; else return;
    $('.pintu .salah').textContent = ''; titik();
    if (isi.length < PANJANG) return;
    sibuk = true;
    try {
      if (!baru) { const p = await HP.kode.cek(isi); if (p) gagal(p); else await buka(); }
      else if (!pertama) { pertama = isi; isi = ''; titik(); judul('Ulangi kodenya', 'Ketik sekali lagi biar nggak salah'); }
      else if (pertama !== isi) { pertama = ''; judul('Bikin kode akses', PANJANG + ' angka, dipakai tiap buka aplikasi'); gagal('Kodenya belum sama. Ulang dari awal.'); }
      else { await HP.kode.simpan(isi); await buka(); toast('Kode akses aktif'); }
    } catch (e) { if (terkunci) gagal(e.message); else toast(e.message); }
    sibuk = false;
  };
}
let tekanKode = null, ditinggal = 0;
document.addEventListener('click', e => { const b = e.target.closest('.papan [data-k]'); if (b && tekanKode) tekanKode(b.dataset.k); });
document.addEventListener('keydown', e => { if (tekanKode) tekanKode(e.key === 'Backspace' ? 'hapus' : e.key); });
// Ditinggal lebih dari 1 menit: kunci lagi.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ditinggal = Date.now();
  else if (HP && db && !terkunci && Date.now() - ditinggal > 60e3) { layarKode(false); db = null; }
});

// ---------- masuk ----------
function pintu(siap) {
  $('#app').innerHTML = `<div class="pintu"><form><img src="icon.svg" alt=""><div><h1>${siap ? 'DarDerDor Money' : 'Bikin kode akses'}</h1><p class="redup">${siap ? 'Pribadi, bisnis, dan investasi di satu tempat.' : 'Dipakai buat buka Money dari browser dan HP. Minimal 5 karakter.'}</p></div>
    <label class="isian">Kode akses<input type="password" name="pw" autocomplete="${siap ? 'current' : 'new'}-password"></label>${siap ? '' : '<label class="isian">Ulangi kode akses<input type="password" name="pw2" autocomplete="new-password"></label>'}<p class="salah" role="alert"></p><button class="tb utama">${siap ? 'Masuk' : 'Simpan dan mulai'}</button></form></div>`;
  const f = $('.pintu form');
  f.pw.focus();
  f.onsubmit = async e => {
    e.preventDefault();
    try {
      if (!siap && f.pw.value !== f.pw2.value) throw new Error('Kodenya belum sama');
      await api(siap ? 'masuk' : 'mulai', { password: f.pw.value });
      await mulai();
    } catch (x) { $('.salah', f).textContent = x.message; }
  };
}
async function mulai() {
  if (HP) { barSistem(); return layarKode(!HP.kode.ada()); }
  const s = await api('status');
  if (!s.masuk) return pintu(s.siap);
  db = await api('data');
  gambar();
}
// Tombol kembali Android. true = sudah ditangani di sini.
window.tombolKembali = () => {
  if (dlg.open) { dlg.close(); return true; }
  if (db && halaman !== 'ringkasan') { halaman = 'ringkasan'; gambar(); scrollTo(0, 0); return true; }
  return false;
};
mulai().catch(e => { $('#app').innerHTML = `<p class="memuat">${aman(e.message)}</p>`; });
