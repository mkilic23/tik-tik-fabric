// Level paketlerini okur ve her level tek satır olacak şekilde yazar (farklar okunaklı kalsın)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../src/data/packs/', import.meta.url));
export function listPacks() { return readdirSync(dir).filter(f => /^pack-\d+\.json$/.test(f)).sort().map(f => ({ file: dir + f, data: JSON.parse(readFileSync(dir + f, 'utf8')) })); }
export function savePack({ file, data }) { writeFileSync(file, `{\n"id": ${JSON.stringify(data.id)},\n"levels": [\n${data.levels.map(L => JSON.stringify(L)).join(',\n')}\n]\n}\n`); }
export const packPath = (n) => dir + `pack-${String(n).padStart(3, '0')}.json`;
