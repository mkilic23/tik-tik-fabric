// ---------- level hunisi: hangi level kaç denemede geçiliyor, nerede bırakılıyor ----------
// Veri sadece bu cihazda durur, hiçbir yere gönderilmez. İleride bir sunucu seçilirse setSink ile bağlanır
// (o zaman önce oyuncuya sorulmalı). Test modunda gerçek kayda yazılmaz (bkz. store.ts).
import { lsGet, lsSet } from './store';
import { DIL, yazi } from './dil';

export type LevelRef = { id: string; n: number };           // id kalıcı level kimliği, n oynandığı andaki sıra (0'dan)
export type LoseReason = 'time' | 'boom' | 'rival';
type Ev = { t: number; e: string; id: string; [k: string]: any };
// s başlama, w kazanma, l kayıplar, q yarıda bırakma, c ilk geçişe kadarki deneme sayısı (geçilmediyse yok)
type Row = { n: number; s: number; w: number; l: { time: number; boom: number; rival: number }; q: number; c?: number; f?: number; v?: number; i?: number; };   // f: Sigorta'nın attığı toplam
type Store = { v: 1; lv: Record<string, Row>; ev: Ev[]; open: { id: string; n: number; t: number } | null };

const KEY = 'tiktik-huni', MAX_EV = 300;
let sink: ((ev: Ev) => void) | null = null;
export function setSink(f: typeof sink) { sink = f; }

const S: Store = { v: 1, lv: {}, ev: [], open: null };
try { const o = JSON.parse(lsGet(KEY) || 'null'); if (o && o.v === 1) Object.assign(S, o); } catch (e) {}

const save = () => lsSet(KEY, JSON.stringify(S));
const row = (L: LevelRef) => { const r = S.lv[L.id] = S.lv[L.id] || { n: L.n, s: 0, w: 0, l: { time: 0, boom: 0, rival: 0 }, q: 0 }; r.n = L.n; return r; };
function log(e: string, L: LevelRef, extra = {}) {
  const ev = { t: Date.now(), e, id: L.id, ...extra };
  S.ev.push(ev); if (S.ev.length > MAX_EV) S.ev.splice(0, S.ev.length - MAX_EV);
  if (sink) try { sink(ev); } catch (x) {}
}

export function levelStart(L: LevelRef, extra = {}) {
  row(L).s++; S.open = { id: L.id, n: L.n, t: Date.now() };
  log('level_start', L, { lang: DIL, ...extra }); save();
}
// f: Sigorta kaç kez attı, v: ❄ kaç kez basıldı, i: hiç tamir etmeden sadece ❄ ile kazanılan koşu
const count = (r: Row, x: any, won = false) => { if (x.fuse) r.f = (r.f || 0) + x.fuse; if (x.vent) r.v = (r.v || 0) + x.vent; if (won && x.vent && !x.rep) r.i = (r.i || 0) + 1; };
export function levelWin(L: LevelRef, extra = {}) {
  const r = row(L); r.w++; count(r, extra, true); if (r.c == null) r.c = r.s;
  S.open = null; log('level_win', L, { ...extra, tries: r.c }); save();
}
export function levelLose(L: LevelRef, why: LoseReason, extra = {}) {
  const r = row(L); r.l[why]++; count(r, extra); S.open = null; log('level_lose', L, { why, ...extra }); save();
}
// koşu bitmeden çıkış: 'menu' ana menü, 'restart' yeniden başla, 'closed' uygulama koşu ortasında kapandı
export function levelQuit(L: LevelRef, how: 'menu' | 'restart' | 'closed') {
  row(L).q++; S.open = null; log('quit_in_level', L, { how }); save();
}
// açılışta: önceki oturumda yarım kalan koşu bırakılmış sayılır
if (S.open) levelQuit(S.open, 'closed');

// konsoldan okumak için özet: __g.huni()
export function funnel() {
  return Object.entries(S.lv).sort((a, b) => a[1].n - b[1].n).map(([id, r]) => ({ id, level: r.n + 1, start: r.s, win: r.w, time: r.l.time, boom: r.l.boom, rival: r.l.rival, quit: r.q, triesToClear: r.c ?? null, ...(r.f ? { fuse: r.f } : {}), ...(r.v ? { vent: r.v } : {}), ...(r.i ? { iceOnly: r.i } : {}) }));
}
export function events() { return S.ev.slice(); }
// paylaşmak için düz yazı (geliştirici menüsü "Sonuçları kopyala"); oyuncu kendisi yapıştırır, oyun bir yere göndermez
export function funnelText(ver: string) {
  return [`${yazi('app.name')} ${ver}`, yazi('sonuclar.baslik'),
    ...funnel().map(r => `L${r.level}: ${r.start} / ${r.win} / ${r.time} / ${r.boom} / ${r.rival} / ${r.quit} / ${r.triesToClear ?? '-'}${r.fuse ? yazi('sonuclar.sigorta', { n: r.fuse }) : ''}${r.vent ? yazi('sonuclar.soguk', { n: r.vent, ek: r.iceOnly ? yazi('sonuclar.sadeceSoguk', { n: r.iceOnly }) : '' }) : ''}`)].join('\n');
}
