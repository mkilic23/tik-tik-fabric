#!/usr/bin/env python3
"""Oyunun ses dosyalarını üretir: src/sesler/*.mp3

Kaynaklar (ikisi de ticari kullanıma açık, ayrıntı src/sesler/OKU.md):
  - SFX Kit by Wyzowl, CC0 1.0 (npm: @fastmotion/sfx, 48 kHz FLAC)
  - FluidR3 GM soundfont, MIT (Ubuntu paketi: fluid-soundfont-gm)

Kullanım:
  apt-get install fluidsynth fluid-soundfont-gm ffmpeg
  npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz     # package/sounds
  python3 tools/sesler.py package/sounds [isim ...]
"""
import glob, os, struct, subprocess, sys, tempfile

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'sesler')

# ---- enstrüman notaları: isim -> (GM program, notalar, süre sn, vuruş gücü)
NOTES = {
    'bas': (32, [40, 45, 50], 0.8, 105),
    'pizz': (45, [50, 57, 64, 71], 0.55, 100),
    'marimba': (12, [60, 67, 74, 81], 0.7, 100),
    'klarnet': (71, [62, 69, 76], 0.6, 88),
    'akordeon': (21, [57, 64, 71], 0.6, 88),
    'celesta': (8, [72, 79, 86], 0.9, 100),
    'timpani': (47, [45], 0.8, 105),
}
# ---- davul (kanal 10): isim -> (nota, süre, güç)
DRUMS = {'kik': (36, 0.25, 90), 'marakas': (70, 0.14, 90), 'rim': (37, 0.16, 80), 'zil': (81, 0.5, 70)}

# ---- kısa ezgiler: isim -> (toplam süre, [(program, başlangıç, süre, nota, güç)])
def arp(p, notes, step, dur, vel, t0=0.0):
    return [(p, t0 + i * step, dur, n, vel) for i, n in enumerate(notes)]
def chord(p, notes, t, dur, vel):
    return [(p, t, dur, n, vel) for n in notes]
JINGLE = {
    'iyi': (0.55, arp(12, [72, 77], 0.07, 0.4, 100)),
    'mukemmel': (0.95, arp(12, [72, 77, 81], 0.06, 0.4, 105) + arp(8, [84, 89, 93], 0.06, 0.6, 105, 0.06)),
    'odul': (0.95, arp(12, [72, 77, 81, 84], 0.075, 0.5, 100) + chord(8, [84, 89], 0.225, 0.6, 95)),
    'altin': (1.2, arp(46, [65, 69, 72, 77, 81, 84, 89], 0.045, 0.8, 100) + arp(8, [89, 93, 96], 0.09, 0.6, 95, 0.32)),
    'basla': (0.9, arp(45, [60, 65], 0.11, 0.25, 110) + chord(12, [72, 77], 0.22, 0.6, 110) + chord(45, [53, 60, 69, 72], 0.22, 0.5, 105) + [(47, 0.22, 0.5, 41, 90)]),
    'soru': (0.7, arp(12, [72, 76], 0.1, 0.4, 100) + [(45, 0, 0.3, 60, 90), (45, 0.1, 0.3, 67, 90)]),
    'kazan': (2.6, [(61, 0, .12, 72, 100), (61, .15, .12, 72, 100), (61, .3, .12, 72, 100), (61, .45, .28, 77, 108), (61, .75, .14, 76, 100), (61, .9, 1.0, 77, 112)]
              + chord(61, [65, 69], .45, .28, 92) + chord(61, [60, 67], .75, .14, 88) + chord(61, [60, 65, 69], .9, 1.0, 98)
              + chord(12, [77, 81, 84], .9, .8, 105) + arp(8, [77, 81, 84, 89, 93], .07, .7, 105, .98)
              + [(47, .45, .3, 41, 100), (47, .9, .9, 41, 112), (32, .45, .28, 41, 100), (32, .9, .9, 41, 105)]),
    'kaybet': (1.7, [(70, 0, .24, 60, 100), (70, .27, .24, 58, 98), (70, .54, .24, 57, 96), (70, .81, .7, 53, 100)]
               + [(45, 0, .2, 48, 95), (45, .27, .2, 46, 95), (45, .54, .2, 45, 95), (45, .81, .5, 41, 105), (47, .81, .6, 41, 80)]),
    'patron': (1.6, [(47, i * .07, .1, 41, 50 + i * 7) for i in range(8)] + [(47, .6, .8, 38, 120)] + chord(58, [38, 45], .6, .8, 112) + chord(57, [50, 53, 57], .6, .7, 96)),
    'zil_uyari': (0.6, [(14, 0, .2, 81, 80), (14, .12, .4, 81, 90)]),
    'tren': (0.35, [(9, 0, .3, 74, 105)]),
    'sayac': (0.7, [(14, 0, .6, 77, 115), (47, 0, .4, 41, 95)]),
    'kalp': (0.7, arp(70, [57, 50], 0.12, 0.3, 95) + arp(45, [57, 50], 0.12, 0.3, 105)),
}

# ---- kayıtlı efektler: isim -> (süre, [(dosya, başlangıç, kazanç dB, hız)], ek filtre)
FX = {
    'dokun': (0.10, [('click-rocker-medium', 0, 0, 1)], ''),
    'al': (0.14, [('click-snap-medium', 0, 0, 1.1)], ''),
    'koy': (0.30, [('mechanical-latch-heavy', 0, 0, 1), ('impact-medium-firm', 0.01, -5, 1.1)], ''),
    'olmaz': (0.32, [('notification-failure-knock', 0, 0, 1)], ''),
    'at': (0.45, [('mechanical-slider-light', 0, 0, 1)], ''),
    'satin': (0.85, [('money-coin-drop', 0, 0, 1), ('mechanical-lock-light', 0, -6, 1)], ''),
    'bozuk': (0.60, [('impact-heavy-hard', 0, 0, 1), ('transform-deflate', 0.05, -4, 1.5)], ''),
    'gevsek': (0.50, [('mechanical-ratchet-heavy', 0, 0, 1), ('impact-light-hard', 0, -4, 0.8)], ''),
    'sigorta': (0.95, [('mechanical-switch-heavy', 0, 0, 0.8), ('digital-power-down', 0.06, -5, 1.1)], ''),
    'karo': (0.40, [('appear-flip-quick', 0, 0, 0.9), ('mechanical-latch-heavy', 0.1, -1, 0.9)], ''),
    'buz': (0.32, [('foley-glass-touch', 0, 0, 1.6), ('foley-glass-touch', 0.05, -3, 2.1), ('click-snap-firm', 0, -4, 1.6), ('foley-glass-touch', 0.12, -6, 2.5)], 'highpass=f=900'),
    'cakili': (0.22, [('impact-heavy-firm', 0, -4, 1.3), ('impact-medium-hard', 0, 0, 0.9), ('foley-wood-touch', 0, 0, 0.9)], 'highpass=f=140,lowpass=f=2500'),
    'zincir': (0.35, [('mechanical-ratchet-light', 0, 0, 1.5), ('money-coin-stack', 0.04, -5, 1.5)], 'highpass=f=1200'),
    'siren': (0.60, [('time-alarm', 0, 0, 1)], ''),
    'patla': (2.4, [('boom-hit-strong', 0, 0, 1), ('cinematic-metal-big', 0.03, -5, 1), ('impact-heavy-hard', 0, -2, 0.8)], ''),
    'nabiz': (0.40, [('impact-deep-soft', 0, 0, 1.6)], ''),
    'sontik': (0.10, [('click-latch-medium', 0, 0, 0.85)], ''),
    'firlat': (0.25, [('swish-soft', 0, 0, 1.3)], ''),
    'sapla': (0.25, [('impact-light-hard', 0, 0, 0.9), ('mechanical-latch-light', 0, -2, 1)], ''),
    'iska': (0.25, [('impact-medium-soft', 0, 0, 0.8)], ''),
    'kilitle': (0.12, [('mechanical-latch-light', 0, 0, 1)], ''),
    'pervane': (0.20, [('swipe-fast-soft', 0, 0, 1.2)], ''),
    'konus': (0.09, [('pop-small-bubble', 0, 0, 0.9)], ''),
    'anahtar': (0.40, [('mechanical-ratchet-light', 0, 0, 1)], ''),
    'mk_krank': (0.16, [('mechanical-ratchet-light', 0, 0, 1.15)], ''),
    'mk_pres': (0.12, [('impact-light-hard', 0, 0, 1.1), ('click-latch-firm', 0, -4, 1)], ''),
    'mk_basici': (0.26, [('money-coin-stack', 0, 0, 1.1)], ''),
}

# tepe noktası keskin, gövdesi kısık kalan sesler: hafif sıkıştırma
COMP = 'acompressor=threshold=-22dB:ratio=4:attack=3:release=90'
SIKI = {'kazan', 'patla', 'bozuk', 'sigorta', 'gevsek', 'n_timpani_45', 'satin', 'al', 'mk_basici'}

def vlq(n):
    b = [n & 127]; n >>= 7
    while n: b.insert(0, 128 | (n & 127)); n >>= 7
    return bytes(b)
def midi(path, notes, drum=False, tail=1.5):
    """notes: (program, başlangıç, süre, nota, güç); 1 tik = 1 ms"""
    progs = sorted({n[0] for n in notes}); ch = {p: 9 if drum else (i if i < 9 else i + 1) for i, p in enumerate(progs)}
    ev = [(0, 0, bytes([0xC0 | ch[p], p])) for p in progs if not drum]
    for p, t, d, n, v in notes:
        ev += [(round(t * 1000), 2, bytes([0x90 | ch[p], n, min(127, v)])), (round((t + d) * 1000), 1, bytes([0x80 | ch[p], n, 0]))]
    ev.sort(key=lambda e: (e[0], e[1])); last = 0; body = b'\0\xff\x51\x03' + (500000).to_bytes(3, 'big')
    for t, _, m in ev: body += vlq(t - last) + m; last = t
    body += vlq(round(tail * 1000)) + b'\xff\x2f\0'
    open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 500) + b'MTrk' + struct.pack('>I', len(body)) + body)
def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
def synth(notes, wav, drum=False):
    mid = wav + '.mid'; midi(mid, notes, drum)
    # hafif oda yankısı sesin içinde: telefonda ayrıca yankı hesaplanmaz
    run('fluidsynth', '-ni', '-q', '-g', '0.6', '-R', '1', '-o', 'synth.reverb.level=0.25', '-o', 'synth.reverb.room-size=0.35', '-C', '0', '-r', '44100', '-O', 'float', '-F', wav, SF2, mid)
def peak(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(e.split('max_volume:')[1].split('dB')[0])
def finish(wav, name, dur, extra='', q='6', rate='32000'):
    """baştaki sessizliği at, kes, sonu yumuşat, tepeyi -2 dB'e getir, mono mp3"""
    if name in SIKI: extra = COMP
    tmp = wav + '.t.wav'; fade = min(0.25, dur * 0.4)
    run('ffmpeg', '-y', '-i', wav, '-ac', '1', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,highpass=f=45,%satrim=0:%.3f,afade=t=out:st=%.3f:d=%.3f' % (extra and extra + ',', dur, dur - fade, fade), '-c:a', 'pcm_f32le', tmp)
    run('ffmpeg', '-y', '-i', tmp, '-af', 'volume=%.2fdB' % (-2 - peak(tmp)), '-ar', rate, '-c:a', 'libmp3lame', '-q:a', q, '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', os.path.join(OUT, name + '.mp3'))

def main():
    kit = {os.path.basename(p)[:-5]: p for p in glob.glob(os.path.join(sys.argv[1], '**', '*.flac'), recursive=True)}
    only = set(sys.argv[2:]); want = lambda n: not only or n in only
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav')
        for k, (p, ns, dur, vel) in NOTES.items():
            for n in ns:
                if want('n_%s_%d' % (k, n)): synth([(p, 0, dur * 0.75, n, vel)], w); finish(w, 'n_%s_%d' % (k, n), dur)
        for k, (n, dur, vel) in DRUMS.items():
            if want('d_' + k): synth([(0, 0, dur, n, vel)], w, True); finish(w, 'd_' + k, dur)
        for k, (dur, notes) in JINGLE.items():
            if want(k): synth(notes, w); finish(w, k, dur, q='5')
        for k, (dur, parts, extra) in FX.items():
            if not want(k): continue
            a = ['ffmpeg', '-y']; f = ''
            for f_, *_ in parts: a += ['-i', kit[f_]]
            for i, (_, t, db, sp) in enumerate(parts):
                f += '[%d]aresample=44100,silenceremove=start_periods=1:start_threshold=-45dB,asetrate=%d,aresample=44100,volume=%gdB,adelay=%d[a%d];' % (i, 44100 * sp, db, t * 1000, i)
            f += ''.join('[a%d]' % i for i in range(len(parts))) + 'amix=inputs=%d:normalize=0' % len(parts)
            run(*a, '-filter_complex', f, '-c:a', 'pcm_f32le', w); finish(w, k, dur, extra, '5', '44100')
        if want('buhar'):   # buhar: süzülmüş gürültü (kaynak yok, burada üretilir)
            run('ffmpeg', '-y', '-f', 'lavfi', '-i', 'anoisesrc=d=1.1:c=pink:r=44100:seed=7', '-af', 'highpass=f=1200,lowpass=f=8000,afade=t=in:d=0.03,afade=t=out:st=0.15:d=0.9:curve=exp', '-c:a', 'pcm_f32le', w); finish(w, 'buhar', 1.0)
        if want('tren_gel'):   # iki yumuşak çuf: süzülmüş gürültü
            run('ffmpeg', '-y', '-f', 'lavfi', '-i', 'anoisesrc=d=0.45:c=pink:r=44100:seed=3', '-af', "highpass=f=350,lowpass=f=3500,volume='if(lt(t,0.17),min(t/0.015,1)*exp(-t*16),0.7*min((t-0.17)/0.015,1)*exp(-(t-0.17)*13))':eval=frame", '-c:a', 'pcm_f32le', w); finish(w, 'tren_gel', 0.4)
    fs = glob.glob(os.path.join(OUT, '*.mp3')); print(len(fs), 'dosya', sum(map(os.path.getsize, fs)) // 1024, 'KB')
main()
