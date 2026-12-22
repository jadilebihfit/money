'use strict';
const $ = (s, el = document) => el.querySelector(s);
const aman = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const idBaru = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

// ---------- kategori ----------
// Uang yang lewat tapi bukan laba/pendapatan: ikut saldo, tidak ikut laba.
const BUKAN_LABA = new Set(['Saldo Awal', 'Setor Modal', 'Terima Pinjaman', 'Bayar Pokok Pinjaman', 'Tarik Pribadi', 'Pinjamkan Uang', 'Pinjaman Kembali']);
const KATEGORI = {
  bisnis: {
    masuk: ['Penjualan', 'Jasa', 'Pendapatan Lain', 'Setor Modal', 'Terima Pinjaman', 'Pinjaman Kembali', 'Saldo Awal'],
    keluar: ['Stok & Bahan', 'Iklan', 'Gaji Tim', 'Operasional', 'Ongkir', 'Software & Tools', 'Pajak & Admin', 'Lain-lain', 'Tarik Pribadi', 'Bayar Pokok Pinjaman', 'Pinjamkan Uang'],
  },
  pribadi: {
    masuk: ['Gaji', 'Dari Bisnis', 'Bonus', 'Hadiah', 'Pemasukan Lain', 'Terima Pinjaman', 'Pinjaman Kembali', 'Saldo Awal'],
    keluar: ['Makan & Minum', 'Belanja', 'Transportasi', 'Tagihan', 'Tempat Tinggal', 'Kesehatan', 'Keluarga', 'Hiburan', 'Sedekah', 'Lain-lain', 'Bayar Pokok Pinjaman', 'Pinjamkan Uang'],
  },
};
const DOMPET = ['Tunai', 'Bank', 'E-Wallet'];
const HALAMAN = {
  bisnis: [['ringkasan', 'Ringkasan'], ['transaksi', 'Transaksi'], ['utang', 'Utang Piutang'], ['laporan', 'Laba Rugi'], ['atur', 'Pengaturan']],
  pribadi: [['ringkasan', 'Ringkasan'], ['transaksi', 'Transaksi'], ['utang', 'Utang Piutang'], ['anggaran', 'Anggaran'], ['atur', 'Pengaturan']],
};
const IK = {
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
let db = null;
let mode = ingat('money.mode') === 'pribadi' ? 'pribadi' : 'bisnis';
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
const HP = window.buatHP ? window.buatHP({ aman, ubahDb: baru => { db = baru; if (!dlg.open) gambar(); }, segarkan: () => { if (halaman === 'atur' && !dlg.open) gambar(); } }) : null;
const ubah = async ops => { db = await api('ubah', { ops }); gambar(); };

// ---------- hitungan ----------
const D = () => db[mode];
const diBulan = b => D().transaksi.filter(t => t.tanggal.startsWith(b));
function hitung(b) {
  let masuk = 0, keluar = 0;
  for (const t of diBulan(b)) {
    if (t.jenis === 'pindah' || BUKAN_LABA.has(t.kategori)) continue;
    if (t.jenis === 'masuk') masuk += t.jumlah; else keluar += t.jumlah;
  }
  return { masuk, keluar, sisa: masuk - keluar };
}
function perKategori(b, jenis) {
  const m = new Map();
  for (const t of diBulan(b)) if (t.jenis === jenis && !BUKAN_LABA.has(t.kategori)) m.set(t.kategori, (m.get(t.kategori) || 0) + t.jumlah);
  return [...m].sort((a, b) => b[1] - a[1]);
}
function saldoDompet() {
  const m = new Map(), tambah = (a, n) => m.set(a, (m.get(a) || 0) + n);
  for (const t of D().transaksi) {
    if (t.jenis === 'pindah') { tambah(t.akun, -t.jumlah); tambah(t.akunKe, t.jumlah); }
    else tambah(t.akun, t.jenis === 'masuk' ? t.jumlah : -t.jumlah);
  }
  return [...m];
}
const saldo = () => saldoDompet().reduce((a, [, n]) => a + n, 0);
// Yang menambah pembayaran: piutang dibayar = uang masuk, utang dibayar = uang keluar.
const terbayar = u => D().transaksi.filter(t => t.utangId === u.id).reduce((a, t) => a + t.jumlah, 0);
const sisaUtang = u => Math.max(0, u.jumlah - terbayar(u));
const urut = l => [...l].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.dibuat - a.dibuat);
const daftarUnik = (bawaan, pakai) => [...new Set([...bawaan, ...pakai.filter(Boolean)])];
const daftarKategori = (m, j) => daftarUnik(KATEGORI[m][j], db[m].transaksi.filter(t => t.jenis === j).map(t => t.kategori));
const daftarDompet = m => daftarUnik(DOMPET, db[m].transaksi.flatMap(t => [t.akun, t.akunKe]));

// ---------- potongan tampilan ----------
function barisTrx(t) {
  const judul = t.jenis === 'pindah' ? `${t.akun} ke ${t.akunKe}` : t.kategori;
  const ket = t.jenis === 'pindah' ? ['Pindah dompet', t.catatan] : [t.akun, t.catatan];
  const tanda = t.jenis === 'masuk' ? '+' : t.jenis === 'keluar' ? '−' : '';
  return `<li><button class="baris" data-a="editTrx" data-id="${t.id}"><span class="arah ${t.jenis}">${ik(t.jenis)}</span>
    <span style="min-width:0"><span class="t" style="display:block">${aman(judul)}</span><span class="s" style="display:block">${aman(ket.filter(Boolean).join(' · '))}</span></span>
    <span class="n angka">${tanda}${rp(t.jumlah)}</span></button></li>`;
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
const lebarGrafik = setengah => innerWidth < 600 ? 380 : innerWidth <= 1000 ? 760 : setengah ? (mode === 'bisnis' ? 500 : 420) : (mode === 'bisnis' ? 680 : 860);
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
function grafikSaldo() {
  const bl = Array.from({ length: 6 }, (_, i) => geser(bulan, i - 5));
  const data = bl.map(b => D().transaksi.reduce((a, t) => a + (t.jenis === 'pindah' || t.tanggal.slice(0, 7) > b ? 0 : t.jenis === 'masuk' ? t.jumlah : -t.jumlah), 0));
  return `<header><h2>${mode === 'bisnis' ? 'Kas' : 'Tabungan'} akhir bulan</h2></header>` + (data.some(Boolean) ? garis([{ nama: 'Saldo', warna: 'var(--aksen)', data, isi: true }], bl.map(b => namaBulan(b, 'short')), i => namaBulan(bl[i]), true) : hampa('Grafik muncul setelah ada transaksi.'));
}
function batangKategori() {
  let l = perKategori(bulan, 'keluar');
  if (!l.length) return hampa('Belum ada pengeluaran bulan ini.');
  if (l.length > 6) l = [...l.slice(0, 5), [`${l.length - 5} kategori lain`, l.slice(5).reduce((a, x) => a + x[1], 0)]];
  const maks = Math.max(...l.map(x => x[1]));
  return `<div class="btg">${l.map(([k, n]) => `<div><div class="atas"><span>${aman(k)}</span><b class="angka">${rp(n)}</b></div><div class="rel"><i style="width:${n / maks * 100}%"></i></div></div>`).join('')}</div>`;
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
const H = {
  ringkasan() {
    const k = hitung(bulan), l = hitung(geser(bulan, -1)), s = saldo();
    const tagih = D().utang.filter(u => sisaUtang(u) && u.tempo).sort((a, b) => a.tempo.localeCompare(b.tempo)).slice(0, 4);
    if (mode === 'bisnis') return kepala('Ringkasan bisnis', pilihBulan() + tbUtama) + `<div class="petak">
      <section class="kotak p12 sorot"><div><p class="redup">Laba bersih ${namaBulan(bulan)}</p><p class="besar angka ${k.sisa < 0 ? 'min' : ''}">${rp(k.sisa)}</p><p class="redup kecil">${banding(k.sisa, l.sisa)}</p></div>
        <div class="deret"><div><span class="redup kecil">Omzet</span><b class="angka">${rp(k.masuk)}</b></div><div><span class="redup kecil">Biaya</span><b class="angka">${rp(k.keluar)}</b></div><div><span class="redup kecil">Margin</span><b class="angka">${k.masuk ? persen(k.sisa / k.masuk) : '–'}</b></div></div></section>
      <section class="kotak p8">${grafikBerjalan()}</section>
      <section class="kotak p4"><header><h2>Biaya terbesar</h2></header>${batangKategori()}</section>
      <section class="kotak p6">${grafik()}</section>
      <section class="kotak p6">${grafikSaldo()}</section>
      <section class="kotak p7">${terbaru()}</section>
      <div class="p5" style="display:grid;gap:16px;align-content:start"><section class="kotak">${dompetKotak()}<div class="btg" style="margin-top:14px;border-top:1px solid var(--garis);padding-top:14px"><div class="atas"><b>Total kas</b><b class="angka ${s < 0 ? 'min' : ''}">${rp(s)}</b></div></div></section>
      <section class="kotak"><header><h2>Jatuh tempo</h2><button data-a="ke" data-h="utang">Kelola</button></header>${tagih.length ? `<ul class="daftar">${tagih.map(barisUtang).join('')}</ul>` : hampa('Nggak ada tagihan yang nunggu.')}</section></div></div>`;
    return kepala('Uang pribadi', pilihBulan() + tbUtama) + `<div class="petak">
      <section class="kotak sapa p12"><p class="redup">Uang lu sekarang</p><p class="besar angka ${s < 0 ? 'min' : ''}">${rp(s)}</p>
        <div class="dua"><div><span class="redup kecil">Masuk ${namaBulan(bulan)}</span><b class="angka">${rp(k.masuk)}</b></div><div><span class="redup kecil">Keluar</span><b class="angka">${rp(k.keluar)}</b></div><div><span class="redup kecil">Sisa bulan ini</span><b class="angka">${rp(k.sisa)}</b></div></div></section>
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
    return kepala('Pengaturan') + `<div class="atur"><section class="kotak"><h2>Cadangan data</h2><p>Satu file berisi semua catatan, bisnis dan pribadi. Server juga bikin cadangan otomatis tiap hari, disimpan 30 hari.</p><div class="kaki"><button class="tb" data-a="cadangan">Unduh cadangan</button><button class="tb" data-a="pulihkan">Pulihkan dari file</button></div><input type="file" id="berkas" accept=".json,application/json" hidden></section>
      <section class="kotak"><h2>Perangkat ini</h2><p>Keluar kalau ini bukan perangkat lu sendiri.</p><button class="tb" data-a="keluar">Keluar</button></section></div>`;
  },
};

function gambar() {
  if (!db) return;
  if (!HALAMAN[mode].some(h => h[0] === halaman)) halaman = 'ringkasan';
  document.body.dataset.mode = mode;
  const latar = mode === 'bisnis' ? '#0f1217' : '#edf3ee';
  $('meta[name=theme-color]').content = latar;
  if (HP) HP.warna(latar, mode === 'pribadi');
  if (!$('.kerangka')) $('#app').innerHTML = `<div class="kerangka"><aside class="sisi"><div class="merek"><img src="icon.svg" alt=""><span><small>DarDerDor</small>Money</span></div>
    <div class="saklar" role="radiogroup" aria-label="Mode catatan"><button role="radio" data-a="mode" data-m="bisnis">Bisnis</button><button role="radio" data-a="mode" data-m="pribadi">Pribadi</button></div><nav class="nav" aria-label="Menu"></nav></aside><main class="isi"></main></div>`;
  document.querySelectorAll('.saklar button').forEach(b => b.setAttribute('aria-checked', b.dataset.m === mode));
  $('.nav').innerHTML = HALAMAN[mode].map(([h, n]) => `<button data-a="ke" data-h="${h}" ${h === halaman ? 'aria-current="page"' : ''}>${ik(h)}${n}</button>`).join('');
  $('.isi').innerHTML = H[halaman]();
  $('#tip').hidden = true;
}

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
async function hapusItem(koleksi, item) {
  const m = mode;
  await ubah([{ aksi: 'hapus', mode: m, koleksi, id: item.id }]);
  dlg.close();
  toast('Dihapus', () => ubah([{ aksi: 'simpan', mode: m, koleksi, item }]).catch(e => toast(e.message)));
}
const pasangHapus = (f, koleksi, item) => { const b = $('[data-hapus]', f); if (b) b.onclick = () => hapusItem(koleksi, item).catch(e => { $('.salah', f).textContent = e.message; }); };

function formTrx(t, utang) {
  const lama = t && t.id, m = mode;
  const tglAwal = bulan === hariIni().slice(0, 7) ? hariIni() : bulan + '-01';
  t = { jenis: 'keluar', tanggal: tglAwal, akun: ingat('money.dompet.' + m) || 'Tunai', ...t };
  const r = (v, n) => `<label><input type="radio" name="jenis" value="${v}" ${t.jenis === v ? 'checked' : ''}><span>${n}</span></label>`;
  const f = buka(`<h2>${utang ? 'Bayar: ' + aman(utang.nama) : (lama ? 'Ubah transaksi' : 'Catat transaksi ' + m)}</h2>
    <div class="ruas" role="radiogroup" aria-label="Jenis" ${utang || t.utangId ? 'hidden' : ''}>${r('keluar', 'Keluar')}${r('masuk', 'Masuk')}${r('pindah', 'Pindah')}</div>
    ${isiNominal(t.jumlah)}<div id="tengah"></div>
    <label class="isian">Tanggal<input type="date" name="tanggal" value="${t.tanggal}"></label>
    <label class="isian">Catatan (boleh kosong)<input name="catatan" maxlength="300" autocomplete="off" value="${aman(t.catatan)}"></label>
    <label class="centang" id="ikut" hidden><input type="checkbox" name="ikut" checked><span>Catat juga sebagai uang masuk di Pribadi</span></label>${kaki(lama)}`,
  async f => {
    const jenis = f.jenis.value, item = { id: t.id || idBaru(), jenis, jumlah: bacaNominal(f), tanggal: f.tanggal.value, akun: wajibPilih(f, 'akun'), catatan: f.catatan.value, dibuat: t.dibuat || Date.now() };
    if (jenis === 'pindah') item.akunKe = wajibPilih(f, 'akunKe'); else item.kategori = wajibPilih(f, 'kategori');
    if (t.utangId) item.utangId = t.utangId;
    if (utang && item.jumlah > sisaUtang(utang)) throw new Error('Kelebihan. Sisanya cuma ' + rp(sisaUtang(utang)));
    const ops = [{ aksi: 'simpan', mode: m, koleksi: 'transaksi', item }];
    const dobel = !$('#ikut', f).hidden && f.ikut.checked;
    if (dobel) ops.push({ aksi: 'simpan', mode: 'pribadi', koleksi: 'transaksi', item: { ...item, id: idBaru(), jenis: 'masuk', kategori: 'Dari Bisnis' } });
    bulan = item.tanggal.slice(0, 7) || bulan;
    await ubah(ops);
    ingat('money.dompet.' + m, item.akun);
    toast(dobel ? 'Tersimpan di Bisnis dan Pribadi' : 'Tersimpan');
  });
  const ikut = () => { $('#ikut', f).hidden = !!lama || m !== 'bisnis' || f.jenis.value !== 'keluar' || f.kategori?.value !== 'Tarik Pribadi'; };
  const tengah = () => {
    const j = f.jenis.value, dompet = p => opsi(daftarUnik(daftarDompet(m), [p]), p);
    const kat = j === 'pindah' ? '' : daftarKategori(m, j), pk = kat.includes?.(t.kategori) ? t.kategori : kat[0];
    $('#tengah', f).innerHTML = `<div class="duak">${j === 'pindah'
      ? `<label class="isian">Dari dompet<select name="akun">${dompet(t.akun)}</select></label><label class="isian">Ke dompet<select name="akunKe">${dompet(t.akunKe || daftarDompet(m).find(x => x !== t.akun))}</select></label>`
      : `<label class="isian">Kategori<select name="kategori">${opsi(kat, pk)}</select></label><label class="isian">Dompet<select name="akun">${dompet(t.akun)}</select></label>`}</div>`;
    ikut();
  };
  f.querySelectorAll('[name=jenis]').forEach(x => x.onchange = tengah);
  f.addEventListener('change', ikut);
  tengah();
  pasangHapus(f, 'transaksi', t);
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
  mode(b) { mode = b.dataset.m; ingat('money.mode', mode); cari = saring = ''; gambar(); },
  ke(b) { halaman = b.dataset.h; gambar(); scrollTo(0, 0); },
  bulan(b) { bulan = geser(bulan, +b.dataset.n); gambar(); $(`.bulan [data-n="${b.dataset.n}"]`).focus(); },
  tutup() { dlg.close(); },
  tambahTrx() { formTrx(); },
  editTrx(b) { formTrx(cariId('transaksi', b.dataset.id)); },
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
    const l = H.tersaring().map(t => [t.tanggal, t.jenis, t.kategori, t.akun, t.akunKe, t.jumlah, t.catatan]);
    unduh(`money-${mode}-${bulan}.csv`, '\ufeff' + [['Tanggal', 'Jenis', 'Kategori', 'Dompet', 'Ke dompet', 'Jumlah', 'Catatan'], ...l].map(r => r.map(sel).join(';')).join('\r\n'), 'text/csv');
  },
  async cadangan() { db = await api('data'); unduh(`money-cadangan-${hariIni()}.json`, JSON.stringify(db, null, 1), 'application/json'); },
  pulihkan() { $('#berkas').click(); },
  sambung() {
    buka(`<h2>Sambungkan ke NAS</h2><p class="redup">Isi alamat Money di NAS dan password-nya. Catatan di HP ini digabung sama yang ada di NAS.</p><label class="isian">Alamat<input name="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="http://192.168.1.x:4326" value="${aman(HP.alamat())}"></label><label class="isian">Password<input type="password" name="pw" autocomplete="off"></label>${kaki(false, 'Sambungkan')}`,
      async f => { await HP.sambung(f.url.value, f.pw.value); toast('Tersambung'); });
  },
  async putus() { HP.putus(); toast('Sambungan diputus. Catatan tetap ada di HP.'); },
  async sinkron() { const s = await HP.sinkron(); toast(s || 'Sudah sama dengan NAS'); },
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
  if (t.id === 'berkas' && t.files[0]) {
    const file = t.files[0]; t.value = '';
    let isi;
    try { isi = JSON.parse(await file.text()); } catch { return toast('File ini bukan cadangan Money'); }
    buka(`<h2>Ganti semua data?</h2><p>Semua catatan sekarang, bisnis dan pribadi, diganti isi <b>${aman(file.name)}</b>. ${HP ? 'Nggak bisa dibatalin, jadi unduh cadangan dulu kalau ragu.' : 'Catatan sekarang dicadangkan dulu di server.'}</p>${kaki(false, 'Ganti data')}`, async () => { db = await api('pulihkan', isi); gambar(); toast('Data dipulihkan'); });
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
  if (e.key.toLowerCase() === 'n' && db && !dlg.open && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,select,textarea')) { e.preventDefault(); formTrx(); }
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
  try { const baru = await api('data'); if (!dlg.open && JSON.stringify(baru) !== JSON.stringify(db)) { db = baru; gambar(); } } catch { /* dicoba lagi nanti */ }
});

// ---------- masuk ----------
function pintu(siap) {
  $('#app').innerHTML = `<div class="pintu"><form><img src="icon.svg" alt=""><div><h1>${siap ? 'Masuk ke DarDerDor Money' : 'Bikin password dulu'}</h1><p class="redup">${siap ? 'Catatan bisnis dan pribadi lu.' : 'Dipakai di semua perangkat. Minimal 6 karakter.'}</p></div>
    <label class="isian">Password<input type="password" name="pw" autocomplete="${siap ? 'current' : 'new'}-password"></label>${siap ? '' : '<label class="isian">Ulangi password<input type="password" name="pw2" autocomplete="new-password"></label>'}<p class="salah" role="alert"></p><button class="tb utama">${siap ? 'Masuk' : 'Simpan dan mulai'}</button></form></div>`;
  const f = $('.pintu form');
  f.pw.focus();
  f.onsubmit = async e => {
    e.preventDefault();
    try {
      if (!siap && f.pw.value !== f.pw2.value) throw new Error('Password-nya belum sama');
      await api(siap ? 'masuk' : 'mulai', { password: f.pw.value });
      await mulai();
    } catch (x) { $('.salah', f).textContent = x.message; }
  };
}
async function mulai() {
  document.body.dataset.mode = mode;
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
