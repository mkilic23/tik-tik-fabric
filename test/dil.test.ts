import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type TS from 'typescript';
import { DILLER, buyuk, yazi } from '../src/dil';
import { TR } from '../src/dil/tr';
import { EN, EN_SHORT } from '../src/dil/en';

const ts: typeof TS = createRequire(join(process.cwd(), 'package.json'))('typescript');   // paketlenmeden, node_modules'tan
const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
// fillLine'ın doldurduğu yerler: çağrıda verilmez
const LATE = ['ad', 'ben', 'win'];

// kaynak taraması: dil dosyası, level paketleri (level fikirleri oyunda görünmez) ve ölçüm araçları hariç
const files = (readdirSync('src', { recursive: true }) as string[]).filter(f => f.endsWith('.ts') && !/^(dil|sim)[\\/]/.test(f));
// yazı değil: yumuşatma adları, yazı tipi, notalar, kayıt alanları, tuş ve nesne adları; 'Usta' ve 'Boss' kayıtta boş isim sayılır, 'SIĞMADI' geliştirici uyarısı
const OK = /^(Back|Quad|Sine|Cubic|Bounce)\.|Fredoka|^[A-G][a-g\dm]* .*[A-G]|^[a-z]+\w*$|^\w+_$|^(Enter|Zone|Usta|Boss|SIĞMADI)$/;
const calls: { f: string; key: string; args: string[] }[] = [], loose: string[] = [];
for (const f of files) {
  const sf = ts.createSourceFile(f, readFileSync(join('src', f), 'utf8'), ts.ScriptTarget.Latest, true);
  const at = (x: TS.Node) => `${f}:${sf.getLineAndCharacterOfPosition(x.getStart()).line + 1}`;
  const visit = (x: TS.Node) => {
    if (ts.isImportDeclaration(x)) return;
    if (ts.isCallExpression(x) && x.expression.getText() === 'yazi') {
      const [k, a] = x.arguments;
      assert.ok(ts.isStringLiteral(k), `${at(x)}: anahtar düz yazı olmalı`);
      calls.push({ f: at(x), key: (k as TS.StringLiteral).text, args: a ? (a as TS.ObjectLiteralExpression).properties.map(p => p.name.getText()) : [] });
      if (a) visit(a);
      return;
    }
    const s = ts.isStringLiteralLike(x) ? x.text : ts.isTemplateExpression(x) ? [x.head.text, ...x.templateSpans.map(q => q.literal.text)].join('§') : '';
    if (s && !OK.test(s) && (/[çğıöşüÇĞİÖŞÜ]/.test(s) || /[A-Z][a-z]{2,}/.test(s) || /[a-z]{3,} [a-z]{3,}/.test(s))) loose.push(`${at(x)}: ${s}`);
    ts.forEachChild(x, visit);
  };
  visit(sf);
}

test('oyuncuya görünen yazı yalnız dil dosyasında', () => assert.deepEqual(loose, []));

test('her çağrı metindeki boş yerleri doldurur', () => {
  const bad = calls.filter(c => {
    const want = params(TR[c.key] || ''), late = !c.args.length && want.every(p => LATE.includes(p));
    return !(c.key in TR) || (!late && want.join() !== [...c.args].sort().join());
  });
  assert.deepEqual(bad, []);
});

test('dil dosyasında kullanılmayan anahtar yok', () => {
  const used = new Set(calls.map(c => c.key));
  assert.deepEqual(Object.keys(TR).filter(k => !used.has(k) && k !== 'app.short'), []);
});

for (const [dil, M] of Object.entries(DILLER)) test(`${dil}: anahtarlar ve boş yerler Türkçe ile aynı`, () => {
  assert.deepEqual(Object.keys(M).sort(), Object.keys(TR).sort());
  for (const k of Object.keys(TR)) { assert.ok(M[k].trim(), k); assert.deepEqual(params(M[k]), params(TR[k]), k); }
});

test('kısa haller var olan anahtarlar için ve gerçekten kısa', () => {
  for (const [k, s] of Object.entries(EN_SHORT)) { assert.ok(k in EN, k); assert.deepEqual(params(s), params(EN[k]), k); assert.ok(s.length < EN[k].length, k); }
});

test('İngilizce ana ekran kaydı dil dosyasıyla aynı, ikonlar Türkçe kayıtla ortak', () => {
  const m = (f: string) => JSON.parse(readFileSync(`public/${f}.webmanifest`, 'utf8')), a = m('manifest'), b = m('manifest-en');
  assert.equal(b.name, EN['app.name']); assert.equal(b.short_name, EN['app.short']); assert.deepEqual({ ...b, name: 0, short_name: 0, lang: 0 }, { ...a, name: 0, short_name: 0, lang: 0 });
});

test('oyunun adı sayfada ve ana ekran kaydında dil dosyasıyla aynı', () => {
  const html = readFileSync('index.html', 'utf8'), man = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.ok(html.includes(`<title>${TR['app.name']}</title>`));
  assert.ok(html.includes(`name="apple-mobile-web-app-title" content="${TR['app.short']}"`));
  assert.deepEqual([man.name, man.short_name], [TR['app.name'], TR['app.short']]);
});

test('yer doldurma ve Türkçe büyük harf', () => {
  assert.equal(yazi('genel.level', { n: 5 }), 'Level 5');
  assert.equal(yazi('hikaye.giris').includes('{ad}'), true);
  assert.equal(buyuk('Gevşek Vidalar istim'), 'GEVŞEK VİDALAR İSTİM');
});
