<img src="app/icon-180.png" width="90" alt="">

# DarDerDor Money

Aplikasi keuangan dengan empat bagian: **Utama**, **Pribadi**, **Bisnis**, dan **Investasi**. Pindah bagian lewat toggle di atas.

- **Utama**: total semua saldo (rekening + bisnis + investasi), pemasukan dan pengeluaran gabungan.
- **Investasi**: saldo Tokocrypto dan Indodax otomatis, harga beli rata-rata, untung rugi, perubahan 24 jam.
- Pindah dana antarbagian cukup dicatat sekali, sisi lainnya ikut tercatat, berubah, dan terhapus.
- **Bisnis**: laba bersih, omzet, biaya, margin, laporan laba rugi, utang piutang.
- **Pribadi**: isi dompet, anggaran per kategori, pengeluaran terbesar, utang piutang.
- Dikunci kode akses, bisa dibuka dari HP dan PC, ada cadangan harian otomatis.

## Aplikasi Android

Unduh [rilis/money.apk](rilis/money.apk) di HP, buka, lalu izinkan pemasangan dari sumber ini. Butuh Android 8 ke atas.

Catatan disimpan di HP dan bisa dipakai tanpa internet. Kalau mau sama dengan PC, buka Pengaturan > Sambungkan ke NAS. Perubahan yang dicatat di luar jangkauan NAS dikirim otomatis begitu tersambung lagi.

### Exchange

Di aplikasi Android, buka Pengaturan > Exchange kripto. Pakai API key dengan izin **baca saja**. Key dienkripsi Android Keystore, hanya ada di HP itu, dan tidak ikut ke NAS atau cadangan. Aplikasi tidak punya kode untuk order atau penarikan.

Bangun ulang: naikkan `VERSI` di `android/bangun.js`, lalu `node android/bangun.js` (JDK 17+, Android SDK platform 36). Kunci tanda tangan ada di `rahasia/`, tidak ikut repo. **Cadangkan**: kalau hilang, pembaruan tidak bisa dipasang di atas versi lama.

## Server di PC atau NAS

Butuh Node 18+, tanpa `npm install`.

```
npm start
```

Buka http://localhost:4326 lalu bikin kode akses.

### Di NAS Synology

Container Manager > Project > Create, pilih folder `docker/money` yang berisi `compose.yaml` (salinannya di `docker/compose.yaml`). Setelah jalan, buka `http://<IP NAS>:4326`.

Jalankan di satu tempat saja (NAS **atau** PC), karena keduanya memakai folder `data/` yang sama. Kalau `server.js` berubah, restart container-nya. Perubahan di `app/` cukup refresh.

## Data

Semua catatan ada di `data/`, yang **tidak ikut ke repo** ini. Cadangan harian ada di `data/cadangan/` (30 hari terakhir).

Lupa kode akses di browser: hapus `data/akun.json`, lalu buka lagi dan bikin baru. Kode di HP terpisah dan tidak bisa direset tanpa memasang ulang aplikasi, jadi sinkronkan ke NAS atau simpan cadangan. Catatan tetap aman.

Jangan buka port 4326 langsung ke internet tanpa HTTPS.

## Tes

```
npm test
```
