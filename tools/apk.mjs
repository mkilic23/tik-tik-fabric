// Android deneme paketi: oyunu derler, android/ içine koyar, imzalı APK üretir.
// Gerekenler: ANDROID_HOME (platform 36), Java 17+, TIKTIK_IMZA (imza bilgisi dosyası; repoda durmaz).
// npm run apk            → android/app/build/outputs/apk/release/app-release.apk
// Yayınlamak için çıkan dosyayı public/tik-tik-fabrika.apk olarak kopyala (indirme sayfası onu verir). Oyun sürümleri
// uygulamaya kendiliğinden iner; paket yalnız android/ değişince yenilenir.
// npm run apk -- --sinama → kendi anahtarımız olmadan sınama paketi (debug); tools/apk-test.mjs bunu dener
// Derleme kimliği canlı sayfayla aynı olsun diye son commit'ten alınır; yayındaki sürümden (main) üret.
import { execSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';

const run = (c, o = {}) => execSync(c, { stdio: 'inherit', ...o });
const sinama = process.argv.includes('--sinama');
if (!sinama && !process.env.TIKTIK_IMZA) { console.error('TIKTIK_IMZA yok: imzasız paket telefona kurulmaz.'); process.exit(1); }
const sha = execSync('git rev-parse HEAD').toString().trim();
run('npm run build', { env: { ...process.env, GITHUB_SHA: sha } });
const to = 'android/app/src/main/assets/oyun';
rmSync(to, { recursive: true, force: true });
for (const f of ['index.html', 'surum.json', 'manifest.webmanifest', 'icons']) cpSync(`dist/${f}`, `${to}/${f}`, { recursive: true });
run(`./gradlew --no-daemon -q ${sinama ? 'assembleDebug' : 'assembleRelease'}`, { cwd: 'android' });
console.log(sinama ? 'android/app/build/outputs/apk/debug/app-debug.apk' : 'android/app/build/outputs/apk/release/app-release.apk');
