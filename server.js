// Money: server kecil tanpa dependensi. Data disimpan di data/ (tidak ikut repo).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 4326;
const DATA = process.env.MONEY_DATA || path.join(__dirname, 'data');
const APP = path.join(__dirname, 'app');
const F_CATATAN = path.join(DATA, 'catatan.json');
const F_AKUN = path.join(DATA, 'akun.json');
const D_CADANGAN = path.join(DATA, 'cadangan');
fs.mkdirSync(D_CADANGAN, { recursive: true });

const MODE = ['bisnis', 'pribadi'];
const KOLEKSI = ['transaksi', 'utang', 'anggaran'];
const kosong = () => ({ versi: 1, bisnis: { transaksi: [], utang: [], anggaran: [] }, pribadi: { transaksi: [], utang: [], anggaran: [] } });

// Kalau file ada tapi rusak: lempar error. Jangan pernah dianggap kosong, nanti ketimpa.
function baca(file, bawaan) {
  let isi;
  try { isi = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return bawaan; throw e; }
  return JSON.parse(isi);
}
function tulis(file, obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function cadangkan(nama) {
  if (!fs.existsSync(F_CATATAN)) return;
  const tujuan = path.join(D_CADANGAN, nama + '.json');
  if (!fs.existsSync(tujuan)) fs.copyFileSync(F_CATATAN, tujuan);
  const harian = fs.readdirSync(D_CADANGAN).filter(f => /^harian-/.test(f)).sort();
  for (const f of harian.slice(0, -30)) fs.unlinkSync(path.join(D_CADANGAN, f));
}
function simpanCatatan(db) {
  cadangkan('harian-' + new Date().toISOString().slice(0, 10));
  tulis(F_CATATAN, db);
}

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

// ---------- password & sesi ----------
const hashPw = (pw, garam) => new Promise((ok, gagal) => crypto.scrypt(pw, garam, 64, (e, h) => e ? gagal(e) : ok(h.toString('hex'))));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const UMUR = 60 * 24 * 3600e3;
const gagalLogin = new Map();

function tokenDari(req) {
  const m = /(?:^|;\s*)money=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return m && m[1];
}
function sudahMasuk(req) {
  const t = tokenDari(req), akun = t && baca(F_AKUN, null);
  return !!akun && (akun.sesi[sha(t)] || 0) > Date.now();
}
function bukaSesi(akun, res) {
  const t = crypto.randomBytes(32).toString('hex');
  for (const k in akun.sesi) if (akun.sesi[k] < Date.now()) delete akun.sesi[k];
  akun.sesi[sha(t)] = Date.now() + UMUR;
  tulis(F_AKUN, akun);
  res.setHeader('Set-Cookie', `money=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${UMUR / 1000}`);
}
const passwordBaru = v => {
  if (typeof v !== 'string' || v.length < 6 || v.length > 200) throw new Salah('Password minimal 6 karakter');
  return v;
};

function badan(req, maks) {
  return new Promise((ok, gagal) => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return gagal(new Salah('Harus JSON', 415));
    const potongan = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > maks) { gagal(new Salah('Data terlalu besar', 413)); req.destroy(); } else potongan.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(potongan).toString('utf8')) || {}); } catch { gagal(new Salah('JSON rusak')); } });
    req.on('error', gagal);
  });
}

async function api(req, res, rute) {
  const kirim = (obj, kode = 200) => {
    res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(obj));
  };
  if (rute === 'GET status') return kirim({ siap: !!baca(F_AKUN, null), masuk: sudahMasuk(req) });

  if (rute === 'POST mulai') {
    const pw = passwordBaru((await badan(req, 1e4)).password);
    const garam = crypto.randomBytes(16).toString('hex');
    const hash = await hashPw(pw, garam);
    if (baca(F_AKUN, null)) throw new Salah('Password sudah pernah dibuat', 409);
    bukaSesi({ garam, hash, sesi: {} }, res);
    return kirim({ ok: true });
  }
  if (rute === 'POST masuk') {
    const ip = req.socket.remoteAddress;
    const g = gagalLogin.get(ip);
    if (g && g.n >= 8 && Date.now() < g.sampai) throw new Salah('Terlalu banyak percobaan. Coba lagi 5 menit lagi.', 429);
    const pw = String((await badan(req, 1e4)).password || '');
    const a = baca(F_AKUN, null);
    if (!a) throw new Salah('Password belum dibuat', 409);
    const h = await hashPw(pw, a.garam);
    if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(a.hash, 'hex'))) {
      const lama = g && Date.now() < g.sampai ? g.n : 0;
      gagalLogin.set(ip, { n: lama + 1, sampai: Date.now() + 5 * 60e3 });
      throw new Salah('Password salah', 401);
    }
    gagalLogin.delete(ip);
    bukaSesi(baca(F_AKUN, a), res);
    return kirim({ ok: true });
  }

  if (!sudahMasuk(req)) throw new Salah('Belum masuk', 401);

  if (rute === 'GET data') return kirim(baca(F_CATATAN, kosong()));
  if (rute === 'POST ubah') {
    const { ops } = await badan(req, 1e6);
    if (!Array.isArray(ops) || !ops.length || ops.length > 50) throw new Salah('Perintah tidak valid');
    // baca-ubah-tulis sinkron: dua perangkat yang menyimpan bareng tidak saling menimpa
    const db = baca(F_CATATAN, kosong());
    ops.forEach(o => jalankan(db, o));
    simpanCatatan(db);
    return kirim(db);
  }
  if (rute === 'POST pulihkan') {
    const db = periksaCadangan(await badan(req, 3e7));
    cadangkan('sebelum-pulihkan-' + Date.now());
    simpanCatatan(db);
    return kirim(db);
  }
  if (rute === 'POST keluar') {
    const a = baca(F_AKUN, null);
    delete a.sesi[sha(tokenDari(req))];
    tulis(F_AKUN, a);
    res.setHeader('Set-Cookie', 'money=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return kirim({ ok: true });
  }
  throw new Salah('Tidak ditemukan', 404);
}

const TIPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:");
  try {
    const p = decodeURIComponent(req.url.split('?')[0]);
    if (p.startsWith('/api/')) return await api(req, res, req.method + ' ' + p.slice(5));
    const file = path.join(APP, p === '/' ? 'index.html' : p);
    if (!file.startsWith(APP + path.sep) || !TIPE[path.extname(file)] || !fs.existsSync(file)) throw new Salah('Tidak ditemukan', 404);
    res.writeHead(200, { 'Content-Type': TIPE[path.extname(file)], 'Cache-Control': file.endsWith('.woff2') ? 'max-age=31536000' : 'no-cache' });
    res.end(fs.readFileSync(file));
  } catch (e) {
    const kode = e instanceof Salah ? e.kode : e instanceof URIError ? 400 : 500;
    if (kode === 500) console.error(e);
    if (res.headersSent) return res.end();
    res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ salah: kode === 500 ? 'Server gagal membaca atau menyimpan data. Cek log.' : e.message }));
  }
});
server.listen(PORT, () => console.log('Money jalan di http://localhost:' + server.address().port));
