// Aturan data Money. Dipakai server (Node) dan aplikasi Android, supaya hasilnya selalu sama.
(function (akar) {
'use strict';
const MODE = ['bisnis', 'pribadi', 'investasi'];
// aset = isi akun exchange terakhir, riwayat = nilai exchange per hari
const KOLEKSI = ['transaksi', 'utang', 'anggaran', 'aset', 'riwayat'];
const kosong = () => ({ versi: 2, ...Object.fromEntries(MODE.map(m => [m, Object.fromEntries(KOLEKSI.map(k => [k, []]))])) });
// Data dari versi lama belum punya bagian investasi: ditambah kosong, isinya tidak diubah.
const lengkapi = db => { const k = kosong(); for (const m of MODE) k[m] = { ...k[m], ...db[m] }; return k; };

// ---------- validasi ----------
class Salah extends Error { constructor(pesan, kode = 400) { super(pesan); this.kode = kode; } }
const teks = (v, maks, wajib) => {
  const s = typeof v === 'string' ? v.trim().slice(0, maks) : '';
  if (wajib && !s) throw new Salah(wajib + ' wajib diisi');
  return s;
};
const uang = v => {
  if (!Number.isSafeInteger(v) || v <= 0 || v > 1e14) throw new Salah('Nominal tidak valid');
  return v;
};
const angka = v => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e18) throw new Salah('Angka tidak valid'); return v; };
const tanggal = (v, wajib) => {
  if (!v && !wajib) return '';
  const cocok = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const d = cocok && new Date(v + 'T00:00:00Z');
  if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== v) throw new Salah('Tanggal tidak valid');
  return v;
};
const pilih = (v, daftar, nama) => { if (!daftar.includes(v)) throw new Salah(nama + ' tidak valid'); return v; };
const idSah = v => { if (typeof v !== 'string' || !/^[a-z0-9]{8,40}$/.test(v)) throw new Salah('ID tidak valid'); return v; };

const bersihkan = {
  transaksi(x) {
    const t = {
      id: idSah(x.id), jenis: pilih(x.jenis, ['masuk', 'keluar', 'pindah'], 'Jenis'), jumlah: uang(x.jumlah),
      tanggal: tanggal(x.tanggal, true), akun: teks(x.akun, 40, 'Dompet'), catatan: teks(x.catatan, 300),
      dibuat: Number.isFinite(x.dibuat) ? x.dibuat : Date.now(),
    };
    if (t.jenis === 'pindah') {
      t.akunKe = teks(x.akunKe, 40, 'Dompet tujuan');
      if (t.akunKe === t.akun) throw new Salah('Dompet asal dan tujuan harus beda');
    } else t.kategori = teks(x.kategori, 40, 'Kategori');
    if (x.utangId) t.utangId = idSah(x.utangId);
    // catatan kembarannya di bagian lain, misalnya Tarik Pribadi (bisnis) dan Dari Bisnis (pribadi)
    if (x.pasangan) t.pasangan = { mode: pilih(x.pasangan.mode, MODE, 'Mode'), id: idSah(x.pasangan.id) };
    // dibayar pakai uang bagian lain: akun = dompet di bagian itu, biayanya tetap di bagian ini
    if (x.sumber && t.jenis === 'keluar' && !t.pasangan) t.sumber = pilih(x.sumber, MODE, 'Sumber dana');
    return t;
  },
  utang(x) {
    return {
      id: idSah(x.id), jenis: pilih(x.jenis, ['piutang', 'utang'], 'Jenis'), nama: teks(x.nama, 80, 'Nama'),
      jumlah: uang(x.jumlah), tanggal: tanggal(x.tanggal, true), tempo: tanggal(x.tempo), catatan: teks(x.catatan, 300),
    };
  },
  aset(x) {
    if (!Array.isArray(x.koin) || x.koin.length > 500) throw new Salah('Daftar koin tidak valid');
    return {
      id: idSah(x.id), nama: teks(x.nama, 40, 'Nama'), waktu: angka(x.waktu), kas: angka(x.kas),
      koin: x.koin.map(k => ({ kode: teks(k.kode, 20, 'Kode koin'), jumlah: angka(k.jumlah), harga: angka(k.harga), harga24: k.harga24 == null ? null : angka(k.harga24), rata: k.rata == null ? null : angka(k.rata), manual: k.manual == null ? null : angka(k.manual) })),
    };
  },
  riwayat(x) { return { id: idSah(x.id), bursa: teks(x.bursa, 40, 'Bursa'), tanggal: tanggal(x.tanggal, true), nilai: angka(x.nilai) }; },
  anggaran(x) { return { id: idSah(x.id), kategori: teks(x.kategori, 40, 'Kategori'), jumlah: uang(x.jumlah) }; },
};

function jalankan(db, op) {
  if (!op || typeof op !== 'object') throw new Salah('Perintah tidak valid');
  const daftar = db[pilih(op.mode, MODE, 'Mode')][pilih(op.koleksi, KOLEKSI, 'Koleksi')];
  if (op.aksi === 'hapus') {
    const i = daftar.findIndex(x => x.id === op.id);
    if (i >= 0) daftar.splice(i, 1);
  } else if (op.aksi === 'simpan') {
    const item = bersihkan[op.koleksi](op.item || {});
    const i = daftar.findIndex(x => x.id === item.id);
    if (i >= 0) daftar[i] = item; else daftar.push(item);
  } else throw new Salah('Aksi tidak valid');
}
function periksaCadangan(x) {
  const db = kosong();
  if (!x || typeof x !== 'object' || !x.bisnis || !x.pribadi) throw new Salah('File ini bukan cadangan Money');
  for (const m of ['bisnis', 'pribadi']) if (!Array.isArray(x[m].transaksi)) throw new Salah('File ini bukan cadangan Money');
  x = lengkapi(x);
  for (const m of MODE) for (const k of KOLEKSI) {
    if (!Array.isArray(x[m][k])) throw new Salah('File ini bukan cadangan Money');
    db[m][k] = x[m][k].map(i => bersihkan[k](i || {}));
    if (new Set(db[m][k].map(i => i.id)).size !== db[m][k].length) throw new Salah('Cadangan berisi ID ganda');
  }
  return db;
}

// Server versi lama membuang 'sumber' diam-diam, jadi penyimpan harus memastikan dulu servernya sudah paham.
const FITUR = ['sumber'];
const paham = (status, isi) => !JSON.stringify(isi).includes('"sumber"') || (status.fitur || []).includes('sumber');
const inti = { FITUR, paham, MODE, KOLEKSI, Salah, kosong, lengkapi, jalankan, periksaCadangan };
if (typeof module === 'object' && module.exports) module.exports = inti; else akar.Inti = inti;
})(this);
