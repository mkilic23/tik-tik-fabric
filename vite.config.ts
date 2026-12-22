import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VERSION } from './src/version';

// Her derlemenin kimliği: sayfanın içine ve surum.json'a yazılır; açık kalan oyun yenisini bununla fark eder (src/update.ts).
const BUILD = (process.env.GITHUB_SHA || '').slice(0, 10) || Date.now().toString(36);

// Tek dosyalık çıktı: aynı build hem GitHub Pages'te hem önizleme linkinde çalışır.
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify('b:' + BUILD) },
  plugins: [viteSingleFile(), {
    name: 'surum',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'surum.json', source: JSON.stringify({ surum: VERSION, build: 'b:' + BUILD }) }); },
  }],
  build: { chunkSizeWarningLimit: 2000 },
});
