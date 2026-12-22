'use strict';
// Khusus aplikasi Android: data disimpan di HP, sinkron ke NAS kalau disambungkan.
// Di browser biasa file ini tidak melakukan apa-apa.
if (window.MoneyAndroid) window.buatHP = ({ aman, ubahDb, segarkan }) => {
  const N = window.MoneyAndroid, { MODE, KOLEKSI, kosong, lengkapi, jalankan, periksaCadangan } = window.Inti, Bursa = window.Bursa;
  const salin = x => JSON.parse(JSON.stringify(x));

  // antrian = perubahan yang belum sampai ke NAS
  const mentah = N.baca();
  let S = mentah ? JSON.parse(mentah) : { db: kosong(), antrian: [], nas: null, alamat: '' };
  S.db = lengkapi(S.db);
  let pesan = '', berjalan = null;
  function simpanHP(baru) {
    if (!N.tulis(JSON.stringify(baru))) throw new Error('Gagal menyimpan. Cek sisa memori HP.');
    S = baru;
  }

  // ---------- jaringan (lewat Android, bukan fetch) ----------
  const tunggu = new Map(); let no = 0;
  window.balasanHP = (id, kode, cookie, isi) => { const f = tunggu.get(id); tunggu.delete(id); if (f) f({ kode, cookie, isi }); };
  async function minta(nas, p, badan) {
    const r = await new Promise(ok => { const id = ++no; tunggu.set(id, ok); N.http(id, badan === undefined ? 'GET' : 'POST', nas.url + '/api/' + p, nas.cookie || '', badan === undefined ? '' : JSON.stringify(badan)); });
    if (!r.kode) throw new Error('NAS nggak kejangkau. Cek Wi-Fi dan alamatnya.');
    let j; try { j = JSON.parse(r.isi); } catch { throw new Error('Alamat itu bukan Money.'); }
    if (r.kode !== 200) { const e = new Error(j.salah || 'NAS menolak permintaan'); e.kode = r.kode; throw e; }
    return { j, cookie: r.cookie };
  }

  async function putaran() {
    const nas = S.nas;
    try {
      while (S.nas === nas && S.antrian.length) {
        const kirim = S.antrian.slice(0, 50);
        await minta(nas, 'ubah', { ops: kirim });
        if (S.nas !== nas) return '';
        simpanHP({ ...S, antrian: S.antrian.filter(o => !kirim.includes(o)) });
      }
      const { j } = await minta(nas, 'data');
      if (S.nas !== nas) return '';
      const db = periksaCadangan(j);
      S.antrian.forEach(o => jalankan(db, o)); // yang dicatat selama sinkron berjalan
      const beda = JSON.stringify(db) !== JSON.stringify(S.db);
      if (beda) { simpanHP({ ...S, db }); ubahDb(salin(db)); }
      pesan = '';
    } catch (e) { pesan = e.kode === 401 ? 'Perlu masuk lagi: sambungkan ulang ke NAS.' : e.message; }
    segarkan();
    return pesan;
  }
  function sinkron() {
    if (!S.nas) return Promise.resolve('Belum disambungkan ke NAS');
    return berjalan ||= putaran().finally(() => { berjalan = null; if (S.nas && S.antrian.length && !pesan) sinkron(); });
  }
  setInterval(() => { if (!document.hidden) sinkron(); }, 60e3);
  setInterval(() => { if (!document.hidden) tarikSemua(); }, 180e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { sinkron(); tarikSemua(); } });
  setTimeout(() => { sinkron(); tarikSemua(); }, 300);

  // Snapshot exchange yang belum terkirim cukup yang terakhir saja.
  const padat = (lama, baru) => [...lama.filter(o => !(['aset', 'riwayat'].includes(o.koleksi) && baru.some(b => b.koleksi === o.koleksi && b.id === o.id && (b.item || b).id === (o.item || o).id))), ...baru];
  function terapkan(ops, tambahan) {
    const db = salin(S.db);
    ops.forEach(o => jalankan(db, o));
    simpanHP({ ...S, ...tambahan, db, antrian: S.nas ? padat(S.antrian, ops) : [] });
    if (S.nas) sinkron();
    return salin(db);
  }

  // ---------- exchange ----------
  // Key dienkripsi Android Keystore, cuma ada di HP ini: tidak ikut ke NAS dan tidak ikut cadangan.
  let kunci = JSON.parse(N.rahasiaBaca() || '{}');
  const simpanKunci = baru => { if (!N.rahasiaTulis(JSON.stringify(baru))) throw new Error('Gagal menyimpan key di HP'); kunci = baru; };
  const status = {};
  const mintaBursa = (url, header) => new Promise(ok => { const id = ++no; tunggu.set(id, ok); N.ambil(id, url, JSON.stringify(header)); });
  const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function simpanAset(j, { aset, jejak }) {
    const lama = S.db.investasi.aset.find(a => a.id === aset.id);
    for (const k of aset.koin) { const l = lama && lama.koin.find(x => x.kode === k.kode); k.manual = l ? l.manual : null; }
    const nilai = aset.kas + aset.koin.reduce((a, k) => a + k.jumlah * k.harga, 0), tgl = hariIni();
    ubahDb(terapkan([{ aksi: 'simpan', mode: 'investasi', koleksi: 'aset', item: aset },
      { aksi: 'simpan', mode: 'investasi', koleksi: 'riwayat', item: { id: j + tgl.replace(/-/g, ''), bursa: aset.nama, tanggal: tgl, nilai } }], { jejak: { ...S.jejak, [j]: jejak } }));
  }
  async function tarik(j) {
    const k = kunci[j];
    if (!k || (status[j] && status[j].sibuk)) return;
    status[j] = { sibuk: true, pesan: 'Lagi mengambil data…' }; segarkan();
    try {
      const h = await Bursa.tarik(j, k, mintaBursa, (S.jejak || {})[j], p => { status[j].pesan = p; segarkan(); });
      if (kunci[j] === k) simpanAset(j, h);
      status[j] = { sibuk: false, pesan: '' };
    } catch (e) { status[j] = { sibuk: false, pesan: e.message, gagal: true }; }
    segarkan();
  }
  const tarikSemua = () => Promise.all(Object.keys(kunci).map(tarik));

  return {
    async api(p, badan) {
      if (p === 'status') return { siap: true, masuk: true };
      if (p === 'data') return salin(S.db);
      if (p === 'ubah') {
        return terapkan(badan.ops);
      }
      if (p === 'pulihkan') {
        const db = periksaCadangan(badan);
        if (S.nas) { if (berjalan) await berjalan; await minta(S.nas, 'pulihkan', db); }
        simpanHP({ ...S, db, antrian: [] });
        return salin(db);
      }
      throw new Error('Tidak tersedia di HP');
    },
    async sambung(url, password) {
      url = url.trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(url)) url = 'http://' + url;
      if (berjalan) await berjalan;
      const nas = { url, cookie: '' };
      nas.cookie = ((await minta(nas, 'masuk', { password })).cookie || '').split(';')[0];
      const { j } = await minta(nas, 'data'), db = periksaCadangan(j), ops = [];
      // gabungkan: yang cuma ada di HP dikirim ke NAS. Kalau sama-sama ada, versi NAS yang dipakai.
      for (const mode of MODE) for (const koleksi of KOLEKSI) for (const item of S.db[mode][koleksi]) {
        if (db[mode][koleksi].some(x => x.id === item.id || (koleksi === 'anggaran' && x.kategori === item.kategori))) continue;
        ops.push({ aksi: 'simpan', mode, koleksi, item });
      }
      ops.forEach(o => jalankan(db, o));
      simpanHP({ ...S, db, antrian: ops, nas, alamat: url });
      ubahDb(salin(db));
      const gagal = await sinkron();
      if (gagal) throw new Error(gagal);
    },
    putus() { simpanHP({ ...S, nas: null, antrian: [] }); pesan = ''; segarkan(); },
    sinkron,
    tarikSemua,
    bursa: () => Object.keys(Bursa.NAMA).map(id => ({ id, nama: Bursa.NAMA[id], ada: !!kunci[id], ...status[id] })),
    async sambungBursa(j, key, secret) {
      key = key.trim(); secret = secret.trim();
      if (!key || !secret) throw new Error('Isi API key dan secret-nya');
      const k = { key, secret };
      // coba dulu; key yang ditolak tidak disimpan
      const h = await Bursa.tarik(j, k, mintaBursa, null, null);
      simpanKunci({ ...kunci, [j]: k });
      simpanAset(j, h);
      status[j] = { sibuk: false, pesan: '' };
    },
    putusBursa(j) {
      const { [j]: _, ...sisa } = kunci; simpanKunci(sisa); delete status[j];
      const { [j]: __, ...jejak } = S.jejak || {};
      ubahDb(terapkan([{ aksi: 'hapus', mode: 'investasi', koleksi: 'aset', id: 'bursa' + j }], { jejak }));
    },
    alamat: () => S.alamat || '',
    warna: (hex, terang) => N.warna(hex, terang),
    simpan: (nama, isi, tipe) => N.simpan(nama, isi, tipe),
    cetak: () => N.cetak(),
    pengaturan() {
      const n = S.antrian.length;
      const status = !S.nas ? 'Belum disambungkan. Money tetap jalan penuh tanpa NAS.'
        : `${aman(S.nas.url)}<br>${pesan ? aman(pesan) + (n ? ` ${n} perubahan nunggu dikirim.` : '') : n ? 'Lagi mengirim…' : 'Tersambung.'}`;
      return `<div class="atur"><section class="kotak"><h2>Exchange kripto</h2><p>Saldo dan untung rugi dibaca otomatis tiap app dibuka. Bikin API key di exchange dengan izin baca aja.</p>${this.bursa().map(b => `<div class="barbur"><span><b>${b.nama}</b><span class="kecil ${b.gagal ? 'lewat' : 'redup'}">${b.pesan ? aman(b.pesan) : b.ada ? 'Tersambung' : 'Belum disambungkan'}</span></span>${b.ada ? `<button class="tb" data-a="bursa" data-id="${b.id}">Ganti key</button><button class="tb bahaya" data-a="putusBursa" data-id="${b.id}">Putuskan</button>` : `<button class="tb" data-a="bursa" data-id="${b.id}">Sambungkan</button>`}</div>`).join('')}</section><section class="kotak"><h2>Sinkron ke NAS</h2><p>${status}</p><div class="kaki">${S.nas
        ? '<button class="tb" data-a="sinkron">Sinkron sekarang</button><button class="tb" data-a="sambung">Sambungkan ulang</button><button class="tb bahaya" data-a="putus">Putuskan</button>'
        : '<button class="tb" data-a="sambung">Sambungkan ke NAS</button>'}</div></section>
        <section class="kotak"><h2>Cadangan data</h2><p>Catatan disimpan di HP ini dan ikut hilang kalau aplikasinya dihapus. Simpan cadangan sebelum ganti HP.</p><div class="kaki"><button class="tb" data-a="cadangan">Simpan cadangan</button><button class="tb" data-a="pulihkan">Pulihkan dari file</button></div><input type="file" id="berkas" hidden></section></div>`;
    },
  };
};
