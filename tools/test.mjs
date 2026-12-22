// Birim testleri: npm test [dosya adı parçası]. test/*.test.ts dosyalarını derleyip node:test ile koşar.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../test', import.meta.url)), pick = process.argv[2] || '';
const files = readdirSync(dir).filter(f => f.endsWith('.test.ts') && f.includes(pick)).map(f => join(dir, f));
if (!files.length) { console.error('test bulunamadı:', pick); process.exit(1); }
const out = mkdtempSync(join(tmpdir(), 'tiktik-test-'));
await build({ entryPoints: files, outdir: out, bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' }, logLevel: 'warning' });
const r = spawnSync(process.execPath, ['--test', ...readdirSync(out).map(f => join(out, f))], { stdio: 'inherit' });
rmSync(out, { recursive: true, force: true });
process.exit(r.status ?? 1);
