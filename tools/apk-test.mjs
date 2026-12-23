// Sınama paketini açık bir Android emülatöründe dener (önce: npm run apk -- --sinama).
// Oyunun kendisini değil, paketin işlerini yoklar: internetsiz açılış, yazı tipi, kopyalama, geri tuşu,
// ilerleme taşıma, üstüne kurulum ve canlı sayfadaki yeni sürüme kendiliğinden geçiş.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const APK = 'android/app/build/outputs/apk/debug/app-debug.apk';
const ID = 'io.github.mkilic23.tiktik.deneme', ANA = ID + '/io.github.mkilic23.tiktik.MainActivity';
const SHOT = process.env.EKRAN || 'ekran';
mkdirSync(SHOT, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 64e6 });
const sh = c => adb('shell', c).toString().trim();
const bekle = ms => new Promise(r => setTimeout(r, ms));
const foto = n => writeFileSync(`${SHOT}/${n}.png`, adb('exec-out', 'screencap', '-p'));
let hata = 0;
const say = (ad, ok, ek = '') => { console.log(`${ok ? 'TAMAM' : 'HATA '} ${ad}${ek !== '' ? ': ' + ek : ''}`); if (!ok) hata++; };

async function js(ifade) {
  const pid = sh(`pidof ${ID}`);
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const sayfa = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(p => p.type === 'page');
  const w = new WebSocket(sayfa.webSocketDebuggerUrl);
  try {
    return await new Promise((ok, ko) => {
      setTimeout(() => ko(new Error('cevap yok')), 15e3);
      w.onerror = ko;
      w.onopen = () => w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: ifade, awaitPromise: true, returnByValue: true } }));
      w.onmessage = e => { const r = JSON.parse(e.data).result; r.exceptionDetails ? ko(new Error(JSON.stringify(r.exceptionDetails).slice(0, 400))) : ok(r.result.value); };
    });
  } finally { w.close(); }
}
async function olana(ifade, sn = 60) {
  let son;
  for (const bit = Date.now() + sn * 1e3; Date.now() < bit; await bekle(1000)) { try { son = await js(ifade); if (son) return son; } catch (e) { son = e.message; } }
  return false;
}
const ac = () => sh(`am start -W -n ${ANA}`);
const MENU = '!!(window.__menu && __menu.scene.isActive())';
const DERLEME = "fetch('./surum.json').then(r => r.json()).then(v => v.build)";
const odak = () => sh('dumpsys window | grep mCurrentFocus');

// uygulama ortada kapanırsa nedeni loga yazılır (çökme, donma, bellek)
process.on('uncaughtException', e => {
  console.log('HATA  sınama yarıda kaldı: ' + e.message);
  try { console.log(sh('logcat -d -b crash | tail -60')); } catch (x) { /* cihaz yok */ }
  try { console.log(sh(`logcat -d -b events | grep -E 'am_(anr|crash|kill|proc_died|low_memory)' | tail -15`)); } catch (x) { /* yok */ }
  try { console.log(sh(`logcat -d -b main,system | grep -E 'ANR in|Reason:|Load:|lowmemorykiller|chromium|TikTik|${ID}' | tail -60`)); } catch (x) { /* yok */ }
  process.exit(1);
});

// 1. internetsiz ilk açılış
// ekran kartsız emülatör tam çözünürlükte boğulup sistem uygulamalarını dondurur: küçük ekran, sakinleşene kadar bekleme
sh('settings put global hide_error_dialogs 1');
sh('wm size 480x1066; wm density 186');
for (let i = 0; i < 30 && +sh('cat /proc/loadavg').split(' ')[0] > 3; i++) await bekle(3000);
console.log('yük: ' + sh('cat /proc/loadavg'));
// ağ gerçekten kesilmeden açılırsa uygulama canlı sürümü hemen indirir ve paketteki derleme görülmez; açılıştan hemen sonra komut tutmayabilir
const agVar = () => / 0% packet loss/.test(sh('ping -c1 -W2 8.8.8.8 || true') + sh('ping -c1 -W2 mkilic23.github.io || true'));
for (let i = 0; i < 15; i++) { sh('cmd connectivity airplane-mode enable; svc wifi disable; svc data disable'); await bekle(2000); if (!agVar()) break; }
sh('am force-stop com.android.launcher3');   // yavaş emülatörde donan ana ekranın uyarısı oyunun önünü kapatmasın
say('internet kapalı', !agVar());
adb('install', '-r', APK);
ac();
say('internetsiz açılış', await olana(MENU, 120));
await bekle(4000);
foto('1_ilk_acilis');
const paket = JSON.parse(readFileSync('android/app/src/main/assets/oyun/surum.json')).build;
const acilan = await js(DERLEME);
say('paketteki derleme', acilan === paket, `${acilan} / ${paket}`);
say('yazı tipi', await js("document.fonts.load('700 20px Fredoka', 'Aş').then(f => f.length)") === 2);

// 2. kopyalama: telefonun panosuna yazar, yapıştırınca geri gelir
await js("(() => { const i = document.createElement('input'); i.id = 'sinama'; i.style.cssText = 'position:fixed;left:10%;top:85%;width:80%;height:40px;z-index:9;font-size:20px'; document.body.append(i); return navigator.clipboard.writeText('SONUÇ şğı 123'); })()");
const [w, h] = sh('wm size').match(/Override size: (\d+)x(\d+)/).slice(1).map(Number);
sh(`input tap ${w >> 1} ${Math.round(h * 0.84)}`);
await bekle(3000);
sh('input keyevent 279');
await bekle(1000);
foto('2_klavye');
say('kopyala ve yapıştır', await js('sinama.value') === 'SONUÇ şğı 123', await js('sinama.value'));
say('klavye açılınca oyun küçülmez', await js('innerHeight === screen.height || innerHeight > screen.height * .8'), await js('innerHeight + " / " + screen.height'));
await js('sinama.remove()');
sh('input keyevent 4');   // klavyeyi kapatır
await bekle(1500);

// 3. ilerleme taşıma
const kayit = await js("(() => { __g.saveMeta(); const m = JSON.parse(localStorage.getItem('tiktik-meta')); m.unlocked = 12; m.seenIntro = true; m.nameAsked = true; m.tutorialDone = true; return JSON.stringify({ 'tiktik-meta': JSON.stringify(m), 'baska': 'x' }); })()");
sh(`am start -a android.intent.action.VIEW -d 'tiktikdeneme://tasi?d=${encodeURIComponent(kayit).replace(/'/g, '%27')}'`);
await bekle(3000);
foto('3_tasi_soru');
sh('uiautomator dump /sdcard/u.xml');
const dugme = sh('cat /sdcard/u.xml').match(/resource-id="android:id\/button1"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
say('taşıma sorusu çıkar', !!dugme);
if (dugme) sh(`input tap ${(+dugme[1] + +dugme[3]) >> 1} ${(+dugme[2] + +dugme[4]) >> 1}`);
await bekle(3000);
say('taşınan ilerleme', await olana(`${MENU} && JSON.parse(localStorage.getItem('tiktik-meta')).unlocked === 12`));
say('yabancı kayıt alınmaz', await js("localStorage.getItem('baska') === null"));
await bekle(3000);
foto('4_tasindi');

// 4. geri tuşu: başka sekmeden Atölye'ye, Atölye'den dışarı; ilerleme kapanıp açılınca durur
await js("__menu.scene.restart({ tab: 'shop' }); 0");
await bekle(2500);
sh('input keyevent 4');
await bekle(2500);
say('geri tuşu ana sekmeye döner', await js('__menu.tab') === 'home' && odak().includes(ID));
sh('input keyevent 4');
await bekle(2500);
say('ana sekmede geri tuşu uygulamadan çıkar', !odak().includes(ID), odak());

// 5. üstüne kurulum ilerlemeyi silmez
adb('install', '-r', APK);
ac();
say('üstüne kurulumda ilerleme kalır', await olana(`${MENU} && JSON.parse(localStorage.getItem('tiktik-meta')).unlocked === 12`, 120));

// 6. internet gelince canlı sürüme geçiş (canlı sayfa sınama sırasında değişebilir; paketinkinden farklı olması yeter)
sh('cmd connectivity airplane-mode disable; svc wifi enable; svc data enable');
for (let i = 0; i < 30 && !agVar(); i++) await bekle(2000);
sh(`am force-stop ${ID}`);
ac();
const inen = await olana(`${DERLEME}.then(b => b !== '${paket}' && b)`, 90);
say('yeni sürüm iner', !!inen, inen);
sh(`am force-stop ${ID}`);
ac();
say('yeni sürüm açılır, ilerleme durur', await olana(`${MENU} && !document.documentElement.innerHTML.includes('${paket}') && JSON.parse(localStorage.getItem('tiktik-meta')).unlocked === 12`, 120));
await bekle(4000);
foto('5_yeni_surum');
const cokme = sh(`logcat -d -b crash | grep -A3 ${ID} || true`);
say('çökme yok', !cokme, cokme.slice(0, 600));
process.exit(hata ? 1 : 0);
