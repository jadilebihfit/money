const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');

const PORT = 14396, U = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'money-tes-'));
let proses, cookie = '';
const kirim = (p, b, c = cookie) => fetch(U + '/api/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: c }, body: JSON.stringify(b) });
const ambil = (p, c = cookie) => fetch(U + '/api/' + p, { headers: { cookie: c } });
const trx = o => ({ id: 'aaaaaaaa1', jenis: 'masuk', jumlah: 50000, tanggal: '2026-12-22', akun: 'Tunai', kategori: 'Penjualan', ...o });
const simpan = (item, mode = 'bisnis') => ({ ops: [{ aksi: 'simpan', mode, koleksi: 'transaksi', item }] });

before(async () => {
  proses = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, MONEY_DATA: dir } });
  await new Promise(ok => proses.stdout.once('data', ok));
});
after(async () => { const mati = new Promise(ok => proses.once('exit', ok)); proses.kill(); await mati; fs.rmSync(dir, { recursive: true }); });

test('data terkunci sebelum masuk', async () => {
  assert.equal((await ambil('data')).status, 401);
  assert.equal((await kirim('ubah', simpan(trx()))).status, 401);
});
test('bikin password, cuma bisa sekali', async () => {
  assert.equal((await kirim('mulai', { password: '123' })).status, 400);
  const r = await kirim('mulai', { password: 'rahasia1' });
  assert.equal(r.status, 200);
  cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await kirim('mulai', { password: 'lainnya1' })).status, 409);
});
test('bisnis dan pribadi terpisah', async () => {
  const d = await (await kirim('ubah', simpan(trx()))).json();
  assert.equal(d.bisnis.transaksi.length, 1);
  assert.equal(d.pribadi.transaksi.length, 0);
});
test('simpan ulang = edit, bukan dobel', async () => {
  const d = await (await kirim('ubah', simpan(trx({ jumlah: 70000 })))).json();
  assert.deepEqual(d.bisnis.transaksi.map(t => t.jumlah), [70000]);
});
test('input ngawur ditolak dan tidak tersimpan sebagian', async () => {
  for (const o of [{ jumlah: -1 }, { jumlah: 1.5 }, { tanggal: '2026-02-31' }, { kategori: '' }, { jenis: 'x' }, { jenis: 'pindah', akunKe: 'Tunai' }])
    assert.equal((await kirim('ubah', simpan(trx(o)))).status, 400, JSON.stringify(o));
  const ops = [...simpan(trx({ id: 'bbbbbbbb2' })).ops, ...simpan(trx({ jumlah: 0 })).ops];
  assert.equal((await kirim('ubah', { ops })).status, 400);
  assert.equal((await (await ambil('data')).json()).bisnis.transaksi.length, 1);
});
test('simpan barengan tidak ada yang hilang', async () => {
  await Promise.all(Array.from({ length: 20 }, (_, i) => kirim('ubah', simpan(trx({ id: 'bareng00' + i }), 'pribadi'))));
  assert.equal((await (await ambil('data')).json()).pribadi.transaksi.length, 20);
});
test('cadangan bisa dipulihkan, file asing ditolak', async () => {
  const d = await (await ambil('data')).json();
  assert.equal((await kirim('pulihkan', { halo: 1 })).status, 400);
  const r = await (await kirim('pulihkan', d)).json();
  assert.equal(r.pribadi.transaksi.length, 20);
});
test('file di luar app tidak bisa dibuka', async () => {
  for (const p of ['/..%2fserver.js', '/..%2f..%2fdata%2fakun.json', '/data/catatan.json']) assert.equal((await fetch(U + p)).status, 404);
});
test('sumber dana bagian lain tersimpan, yang ngawur ditolak', async () => {
  const st = await (await ambil('status')).json(); assert(st.fitur.includes('sumber'));
  const awal = await (await ambil('data')).json(), x = { ...trx({ jenis: 'keluar', kategori: 'Iklan' }), id: 'sumberdana01', sumber: 'pribadi' };
  const s = i => ({ ops: [{ aksi: 'simpan', mode: 'bisnis', koleksi: 'transaksi', item: i }] });
  assert.equal((await (await kirim('ubah', s(x))).json()).bisnis.transaksi.find(t => t.id === x.id).sumber, 'pribadi');
  assert.equal((await kirim('ubah', s({ ...x, sumber: 'tetangga' }))).status, 400);
  assert.equal((await kirim('pulihkan', awal)).status, 200);
});
test('file data rusak tidak ditimpa', async () => {
  const f = path.join(dir, 'catatan.json'), asli = fs.readFileSync(f);
  fs.writeFileSync(f, '{rusak');
  assert.equal((await kirim('ubah', simpan(trx()))).status, 500);
  assert.equal(fs.readFileSync(f, 'utf8'), '{rusak');
  fs.writeFileSync(f, asli);
});
test('bagian investasi: aset exchange tersimpan, angka ngawur ditolak', async () => {
  const item = { id: 'bursatokocrypto', nama: 'Tokocrypto', waktu: 1, kas: 10.5, koin: [{ kode: 'BTC', jumlah: 0.1, harga: 100, harga24: null, rata: null }] };
  const op = i => ({ ops: [{ aksi: 'simpan', mode: 'investasi', koleksi: 'aset', item: i }] });
  assert.equal((await (await kirim('ubah', op(item))).json()).investasi.aset[0].koin[0].jumlah, 0.1);
  for (const x of [{ kas: -1 }, { kas: null }, { koin: 'x' }, { koin: [{ kode: '', jumlah: 1, harga: 1 }] }]) assert.equal((await kirim('ubah', op({ ...item, ...x }))).status, 400);
});
test('data versi lama dibuka tanpa kehilangan isi', async () => {
  const d = await (await ambil('data')).json(), lama = { versi: 1, bisnis: { transaksi: d.bisnis.transaksi, utang: [], anggaran: [] }, pribadi: { transaksi: d.pribadi.transaksi, utang: [], anggaran: [] } };
  fs.writeFileSync(path.join(dir, 'catatan.json'), JSON.stringify(lama));
  const b = await (await ambil('data')).json();
  assert.equal(b.pribadi.transaksi.length, 20); assert.deepEqual(b.investasi.aset, []);
  assert.equal((await kirim('pulihkan', lama)).status, 200);
});
test('keluar mencabut sesi', async () => {
  await kirim('keluar', {});
  assert.equal((await ambil('data')).status, 401);
});
test('salah password berkali-kali dikunci', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await kirim('masuk', { password: 'salah' + i })).status, 401);
  assert.equal((await kirim('masuk', { password: 'rahasia1' })).status, 429);
});
