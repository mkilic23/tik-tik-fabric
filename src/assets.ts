// ---------- 🖼 Görsel altyapısı (cerceveli-arayuz B7): src/assets/*.png|webp varsa onu, yoksa kod çizimini kullan ----------
// ASSET: anahtar (dosya adı, uzantısız) → url (build'de tek dosyaya gömülür)
const files = import.meta.glob('./assets/*.{png,webp}', { eager: true, import: 'default' }) as Record<string, string>;
export const ASSET: Record<string, string> = {};
Object.keys(files).forEach(p => { ASSET[p.replace(/^.*\//, '').replace(/\.(png|webp)$/, '')] = files[p]; });
// oyun açılmadan önce resimleri çöz (en fazla 2 sn); sonra dokulara ekle → ilk sahne de görselli çizilir
const IMG: Record<string, HTMLImageElement> = {};
export function preloadAssets(): Promise<void> {
  const all = Object.keys(ASSET).map(key => new Promise<void>(res => { const im = new Image(); im.onload = () => { IMG[key] = im; res(); }; im.onerror = () => res(); im.src = ASSET[key]; }));
  return Promise.race([Promise.all(all).then(() => {}), new Promise<void>(r => setTimeout(r, 2000))]);
}
export function registerAssets(game) {
  const add = () => Object.keys(IMG).forEach(key => { if (!game.textures.exists('asset_' + key)) game.textures.addImage('asset_' + key, IMG[key]); });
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
