// ---------- 🖼 Görsel altyapısı (cerceveli-arayuz B7): src/assets/*.png|webp varsa onu, yoksa kod çizimini kullan ----------
// ASSET: anahtar (dosya adı, uzantısız) → url (build'de tek dosyaya gömülür)
const files = import.meta.glob('./assets/*.{png,webp}', { eager: true, import: 'default' }) as Record<string, string>;
export const ASSET: Record<string, string> = {};
Object.keys(files).forEach(p => { ASSET[p.replace(/^.*\//, '').replace(/\.(png|webp)$/, '')] = files[p]; });
// oyun açılırken resimleri dokulara ekle (yüklenmeden önce çizilen yerde kod çizimi görünür)
export function registerAssets(game) {
  Object.keys(ASSET).forEach(key => {
    const img = new Image();
    img.onload = () => { if (!game.textures.exists('asset_' + key)) game.textures.addImage('asset_' + key, img); };
    img.src = ASSET[key];
  });
}
export const hasAsset = (scene, key) => !!scene && !!scene.textures && scene.textures.exists('asset_' + key);
// s kutusuna sığan resim (yoksa null)
export function assetImage(scene, key, s) {
  if (!hasAsset(scene, key)) return null;
  const im = scene.add.image(0, 0, 'asset_' + key);
  im.setScale(s / Math.max(im.width, im.height));
  return im;
}
