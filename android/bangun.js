// Bikin rilis/money.apk tanpa Gradle. Butuh JDK 17+ dan Android SDK (platform 36, build-tools 34+).
// Naikkan VERSI tiap rilis supaya HP mau memasang pembaruan.
const VERSI = 4, NAMA_VERSI = '2.2';
const UJI = process.argv[2] === '--uji'; // varian debuggable untuk tes di emulator, jangan dibagikan
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');

const AKAR = path.join(__dirname, '..');
const SDK = process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const BT = path.join(SDK, 'build-tools', fs.readdirSync(path.join(SDK, 'build-tools')).filter(v => /^\d+\.\d+\.\d+$/.test(v)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop());
const JAR = path.join(SDK, 'platforms', 'android-36', 'android.jar');
const K = fs.mkdtempSync(path.join(os.tmpdir(), 'money-apk-'));
const j = (...p) => path.join(K, ...p);
const jalan = (alat, ...a) => execFileSync(alat, a, { stdio: ['ignore', 'inherit', 'inherit'] });
const java = a => process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', a) : a;

// Kunci tanda tangan: dibuat sekali. Kalau hilang, pembaruan tidak bisa dipasang di atas versi lama.
const R = path.join(AKAR, 'rahasia'), KUNCI = path.join(R, 'money.jks'), SANDI = path.join(R, 'money.jks.txt');
if (!fs.existsSync(KUNCI)) {
  fs.mkdirSync(R, { recursive: true });
  fs.writeFileSync(SANDI, crypto.randomBytes(24).toString('hex'));
  jalan(java('keytool'), '-genkeypair', '-keystore', KUNCI, '-storepass:file', SANDI, '-alias', 'money', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '18250', '-dname', 'CN=Money');
}
try {
  fs.cpSync(path.join(AKAR, 'app'), j('assets', 'app'), { recursive: true, filter: f => !f.endsWith('Thumbs.db') });
  fs.mkdirSync(j('kelas')); fs.mkdirSync(j('dex'));
  jalan(path.join(BT, 'aapt2'), 'compile', '--dir', path.join(__dirname, 'res'), '-o', j('res.zip'));
  jalan(path.join(BT, 'aapt2'), 'link', '-o', j('a.apk'), '-I', JAR, '--manifest', path.join(__dirname, 'AndroidManifest.xml'), '--java', j('gen'),
    '--min-sdk-version', '26', '--target-sdk-version', '36', '--version-code', String(VERSI), '--version-name', NAMA_VERSI, ...(UJI ? ['--debug-mode'] : []), j('res.zip'));
  const PKG = ['id', 'jadilebihfit', 'money'];
  jalan(java('javac'), '-Xlint:-options', '--release', '8', '-encoding', 'UTF-8', '-classpath', JAR, '-d', j('kelas'), j('gen', ...PKG, 'R.java'), path.join(__dirname, 'src', ...PKG, 'MainActivity.java'));
  const kelas = fs.readdirSync(j('kelas', ...PKG)).map(f => j('kelas', ...PKG, f));
  jalan(java('java'), '-cp', path.join(BT, 'lib', 'd8.jar'), 'com.android.tools.r8.D8', '--release', '--lib', JAR, '--min-api', '26', '--output', j('dex'), ...kelas);
  jalan(java('jar'), 'uMf', j('a.apk'), '-C', j('dex'), 'classes.dex', '-C', K, 'assets'); // aset lewat jar: aapt2 di Windows menulis nama file dengan \ dan tidak terbaca Android
  jalan(path.join(BT, 'zipalign'), '-f', '4', j('a.apk'), j('b.apk'));
  jalan(java('java'), '-jar', path.join(BT, 'lib', 'apksigner.jar'), 'sign', '--ks', KUNCI, '--ks-pass', 'file:' + SANDI, '--out', j('money.apk'), j('b.apk'));
  jalan(java('java'), '-jar', path.join(BT, 'lib', 'apksigner.jar'), 'verify', '--print-certs', j('money.apk'));
  fs.mkdirSync(path.join(AKAR, 'rilis'), { recursive: true });
  const hasil = UJI ? path.join(os.tmpdir(), 'money-uji.apk') : path.join(AKAR, 'rilis', 'money.apk');
  fs.copyFileSync(j('money.apk'), hasil);
  console.log(`Jadi: ${hasil} v${NAMA_VERSI} (${Math.round(fs.statSync(j('money.apk')).size / 1024)} KB)`);
} finally { fs.rmSync(K, { recursive: true, force: true }); }
