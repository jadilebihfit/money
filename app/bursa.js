// Ambil saldo investasi dari Indodax dan Tokocrypto. HANYA membaca: tidak ada kode order atau penarikan di sini.
// minta(url, header) -> Promise<{kode, isi}>. Di HP lewat jembatan Android, di tes lewat fetch.
(function (akar) {
'use strict';
const HARI = 864e5, MINGGU = 7 * HARI;
const NAMA = { indodax: 'Indodax', tokocrypto: 'Tokocrypto' };
const crypto = akar.crypto && akar.crypto.subtle ? akar.crypto : require('crypto').webcrypto;
async function hmac256(rahasia, pesan) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(rahasia), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(pesan)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
const angka = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
async function json(minta, url, header) {
  const r = await minta(url, header || {});
  if (!r.kode) throw new Error('Nggak bisa nyambung ke exchange. Cek internet.');
  let j; try { j = JSON.parse(r.isi); } catch { throw new Error('Exchange lagi gangguan (kode ' + r.kode + ')'); }
  return { kode: r.kode, j };
}
const ditolak = (nama, pesan) => new Error(/credential|api-?key|signature|1022|-2014|-2015|not found/i.test(pesan) ? `${nama} menolak API key ini. Cek lagi key dan secret-nya.` : `${nama}: ${String(pesan).slice(0, 120)}`);

const PENGAMBIL = {
  async indodax(kunci, minta) {
    const sr = (await json(minta, 'https://indodax.com/api/server_time')).j.server_time, geser = sr ? sr - Date.now() : 0;
    const tanda = async (path, isi) => {
      const q = new URLSearchParams({ ...isi, timestamp: Math.round(Date.now() + geser), recvWindow: 10000 }).toString();
      const { kode, j } = await json(minta, 'https://api.indodax.com' + path + '?' + q, { 'X-APIKEY': kunci.key, Sign: await hmac256(kunci.secret, q) });
      if (kode !== 200) throw ditolak('Indodax', j.msg || j.error || j.message || kode);
      return j;
    };
    const akun = await tanda('/api/v2/account', {}), isi = akun.balances || (akun.data && akun.data.balances);
    if (!Array.isArray(isi)) throw new Error('Balasan Indodax tidak dikenali');
    const s = (await json(minta, 'https://indodax.com/api/summaries')).j;
    const saldo = isi.map(b => ({ kode: String(b.asset).toUpperCase(), jumlah: angka(b.free) + angka(b.locked) })).filter(b => b.jumlah);
    return {
      saldo,
      async harga(k) { const p = k.toLowerCase(); return { harga: angka(s.tickers && s.tickers[p + '_idr'] && s.tickers[p + '_idr'].last), harga24: angka(s.prices_24h && s.prices_24h[p + 'idr']) }; },
      // Riwayat dibatasi 7 hari per permintaan: mundur per minggu sampai semua isi saldo ketemu asalnya (maks. 2 tahun).
      async riwayat(k, jumlah, lama, progres) {
        const kini = Date.now() + geser, ambil = async (a, b) => {
          const semua = []; let akhir = b;
          for (let i = 0; i < 20; i++) {
            const j = await tanda('/api/v2/myTrades', { symbol: k.toLowerCase() + 'idr', startTime: Math.round(a), endTime: Math.round(akhir), limit: 1000, sort: 'desc' }), l = Array.isArray(j) ? j : j.data || [];
            semua.push(...l.map(t => ({ id: String(t.tradeId), w: +t.time, beli: !!t.isBuyer, q: angka(t.qty), rp: angka(t.quoteQty) || angka(t.qty) * angka(t.price) })));
            if (l.length < 1000) break;
            akhir = Math.min(...l.map(t => +t.time));
          }
          return semua;
        };
        let t = lama ? lama.t.slice() : [], dari = lama ? lama.sampai - 6e4 : kini;
        if (lama) for (let a = dari; a < kini; a += MINGGU - 1000) t.push(...await ambil(a, Math.min(kini, a + MINGGU - 1000)));
        else {
          let sisa = jumlah;
          for (let i = 0; i < 104 && sisa > jumlah * .02; i++) {
            if (progres) progres(`${k}: mundur ${i + 1} minggu`);
            const baru = await ambil(dari - MINGGU + 1000, dari);
            t.push(...baru); baru.forEach(x => { sisa += x.beli ? -x.q : x.q; });
            dari -= MINGGU - 1000;
          }
        }
        return { sampai: kini, t };
      },
    };
  },

  async tokocrypto(kunci, minta) {
    const U = 'https://www.tokocrypto.com/open/v1', S = 'https://www.tokocrypto.site/api/v3';
    const sr = (await json(minta, U + '/common/time')).j.timestamp, geser = sr ? sr - Date.now() : 0;
    const tanda = async (path, isi) => {
      const q = new URLSearchParams({ ...isi, recvWindow: 10000, timestamp: Math.round(Date.now() + geser) }).toString();
      const { j } = await json(minta, `${U}${path}?${q}&signature=${await hmac256(kunci.secret, q)}`, { 'X-MBX-APIKEY': kunci.key });
      if (j.code !== 0) throw ditolak('Tokocrypto', `${j.msg || ''} ${j.code}`);
      return j.data;
    };
    const akun = await tanda('/account/spot', {});
    if (!Array.isArray(akun.accountAssets)) throw new Error('Balasan Tokocrypto tidak dikenali');
    const saldo = akun.accountAssets.map(b => ({ kode: String(b.asset).toUpperCase(), jumlah: Math.max(angka(b.total), angka(b.free) + angka(b.locked)) })).filter(b => b.jumlah);
    const tiket = async s => { const { kode, j } = await json(minta, `${S}/ticker/24hr?symbol=${encodeURIComponent(s)}`); return kode === 200 && angka(j.lastPrice) ? { harga: angka(j.lastPrice), harga24: angka(j.openPrice) } : null; };
    let usdt, kurs;
    const dolar = () => usdt = usdt || tiket('USDTIDR');
    // kurs USDT per hari, buat pembelian yang dibayar pakai USDT
    const kursHari = async w => { kurs = kurs || (await json(minta, `${S}/klines?symbol=USDTIDR&interval=1d&limit=1000`)).j; if (!Array.isArray(kurs) || !kurs.length || w < kurs[0][0]) return 0; let r = 0; for (const k of kurs) if (k[0] <= w) r = angka(k[4]); return r; };
    return {
      saldo,
      async harga(k) {
        if (k === 'BIDR') return { harga: 1, harga24: 1 };
        const l = await tiket(k + 'IDR'); if (l) return l;
        const a = await tiket(k + 'USDT'), b = a && await dolar();
        return b ? { harga: a.harga * b.harga, harga24: a.harga24 * b.harga24 } : { harga: 0, harga24: 0 };
      },
      async riwayat(k, jumlah, lama, progres) {
        const t = [];
        for (const q of ['IDR', 'BIDR', 'USDT']) {
          if (q === k) continue;
          if (progres) progres(`${k}: riwayat ${q}`);
          let akhir = 0; const ada = new Set();
          for (let i = 0; i < 20; i++) {
            const d = await tanda('/orders/trades', { symbol: `${k}_${q}`, limit: 1000, ...(akhir ? { endTime: akhir } : {}) }), l = (d && d.list) || [], baru = l.filter(x => !ada.has(x.tradeId));
            for (const x of baru) { ada.add(x.tradeId); const n = angka(x.quoteQty) || angka(x.qty) * angka(x.price); t.push({ id: q + x.tradeId, w: +x.time, beli: !!x.isBuyer, q: angka(x.qty), rp: q === 'USDT' ? n * await kursHari(+x.time) : n }); }
            if (l.length < 1000 || !baru.length) break;
            akhir = Math.min(...l.map(x => +x.time));
          }
        }
        return { sampai: Date.now(), t };
      },
    };
  },
};

// Harga beli rata-rata per koin (rupiah). null kalau riwayat belinya tidak cukup, misalnya koin kiriman dari wallet lain.
function rataBeli(t, jumlah) {
  let q = 0, modal = 0;
  const unik = [...new Map(t.map(x => [x.id, x])).values()].sort((a, b) => a.w - b.w);
  for (const x of unik) {
    if (x.beli) { if (!x.rp) return null; q += x.q; modal += x.rp; }
    else if (q > 0) { const s = Math.min(1, x.q / q); modal *= 1 - s; q *= 1 - s; }
  }
  return q > 0 && q >= jumlah * .9 ? modal / q : null;
}

// lama = {koin: {KODE: {jumlah, rata, riwayat}}} dari pengambilan sebelumnya, supaya riwayat tidak diunduh ulang terus.
async function tarik(jenis, kunci, minta, lama, progres) {
  const s = await PENGAMBIL[jenis](kunci, minta), jejak = { koin: {} }, koin = [];
  let kas = 0;
  for (const b of s.saldo) {
    if (b.kode === 'IDR') { kas += b.jumlah; continue; }
    const h = await s.harga(b.kode), l = lama && lama.koin && lama.koin[b.kode];
    let j = l;
    if (!l || l.jumlah !== b.jumlah) {
      if (h.harga * b.jumlah < 1000) j = { jumlah: b.jumlah, rata: null, riwayat: l && l.riwayat }; // recehan: tidak usah dicari riwayatnya
      else { const r = await s.riwayat(b.kode, b.jumlah, l && l.riwayat, progres); r.t = [...new Map(r.t.map(x => [x.id, x])).values()]; j = { jumlah: b.jumlah, rata: rataBeli(r.t, b.jumlah), riwayat: r }; }
    }
    jejak.koin[b.kode] = j;
    koin.push({ kode: b.kode, jumlah: b.jumlah, harga: h.harga, harga24: h.harga24 || null, rata: j.rata });
  }
  koin.sort((a, b) => b.jumlah * b.harga - a.jumlah * a.harga);
  return { aset: { id: 'bursa' + jenis, nama: NAMA[jenis], waktu: Date.now(), kas, koin }, jejak };
}
const Bursa = { NAMA, tarik, rataBeli };
if (typeof module === 'object' && module.exports) module.exports = Bursa; else akar.Bursa = Bursa;
})(typeof window === 'object' ? window : globalThis);
