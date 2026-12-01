// ---------- 🖼 Görsel altyapısı (cerceveli-arayuz B7): src/assets/*.png|webp varsa onu, yoksa kod çizimini kullan ----------
// ASSET: anahtar (dosya adı, uzantısız) → url (build'de tek dosyaya gömülür)
const files = import.meta.glob('./assets/*.{png,webp}', { eager: true, import: 'default' }) as Record<string, string>;
export const ASSET: Record<string, string> = {};
Object.keys(files).forEach(p => { ASSET[p.replace(/^.*\//, '').replace(/\.(png|webp)$/, '')] = files[p]; });
// resimler modül yüklenir yüklenmez çözülmeye başlar (yazı tipiyle paralel). Oyun en fazla `cap` ms bekler;
// geç gelenler yüklendiği anda dokulara eklenir (o ana kadar çizilen yerde kod çizimi kalır, sonraki sahnede görsel gelir)
const IMG: Record<string, HTMLImageElement> = {};
let GAME = null;
const addOne = (key) => { if (GAME && IMG[key] && !GAME.textures.exists('asset_' + key)) GAME.textures.addImage('asset_' + key, IMG[key]); };
const ALL = Promise.all(Object.keys(ASSET).map(key => new Promise<void>(res => {
  const im = new Image(); im.onload = () => { IMG[key] = im; addOne(key); res(); }; im.onerror = () => res(); im.src = ASSET[key];
})));
export function preloadAssets(cap = 600): Promise<void> {
  return Promise.race([ALL.then(() => {}), new Promise<void>(r => setTimeout(r, cap))]);
}
export function registerAssets(game) {
  GAME = game;
  const add = () => Object.keys(IMG).forEach(addOne);
  add(); game.events.once('ready', add);
}
export const hasAsset = (scene, key) => !!scene && !!scene.textures && scene.textures.exists('asset_' + key);
// s kutusuna sığan resim (yoksa null)
export function assetImage(scene, key, s) {
  if (!hasAsset(scene, key)) return null;
  const im = scene.add.image(0, 0, 'asset_' + key);
  im.setScale(s / Math.max(im.width, im.height));
  return im;
}
