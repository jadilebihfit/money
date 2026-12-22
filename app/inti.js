// Aturan data Money. Dipakai server (Node) dan aplikasi Android, supaya hasilnya selalu sama.
(function (akar) {
'use strict';
const MODE = ['bisnis', 'pribadi'];
const KOLEKSI = ['transaksi', 'utang', 'anggaran'];
const kosong = () => ({ versi: 1, bisnis: { transaksi: [], utang: [], anggaran: [] }, pribadi: { transaksi: [], utang: [], anggaran: [] } });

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
    return t;
  },
  utang(x) {
    return {
      id: idSah(x.id), jenis: pilih(x.jenis, ['piutang', 'utang'], 'Jenis'), nama: teks(x.nama, 80, 'Nama'),
      jumlah: uang(x.jumlah), tanggal: tanggal(x.tanggal, true), tempo: tanggal(x.tempo), catatan: teks(x.catatan, 300),
    };
  },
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
  for (const m of MODE) for (const k of KOLEKSI) {
    if (!Array.isArray(x[m][k])) throw new Salah('File ini bukan cadangan Money');
    db[m][k] = x[m][k].map(i => bersihkan[k](i || {}));
    if (new Set(db[m][k].map(i => i.id)).size !== db[m][k].length) throw new Salah('Cadangan berisi ID ganda');
  }
  return db;
}

const inti = { MODE, KOLEKSI, Salah, kosong, jalankan, periksaCadangan };
if (typeof module === 'object' && module.exports) module.exports = inti; else akar.Inti = inti;
})(this);
