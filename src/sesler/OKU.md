# Sesler

`tools/sesler.py` üretir; elle düzenleme yapma, betiği değiştirip yeniden çalıştır. Dosya adı `src/audio.ts` içindeki `sfx` tablosunda ve `src/music.ts` içinde geçer. Toplam ~280 KB, mono mp3 (her telefonda açılır).

| Ad | Ne |
|---|---|
| `n_<çalgı>_<nota>` | Müziğin ve makinelerin enstrüman notaları (MIDI numarası) |
| `d_*` | Davul ve ziller |
| `mk_*` | Makinelerin üretim vuruşları (krank, pres, basıcı) |
| diğerleri | Dokunma, mini oyun, uyarı ve sonuç sesleri |

## Kaynak ve lisans (hepsi ticari kullanıma açık)

- **Efekt kayıtları:** SFX Kit by Wyzowl, CC0 1.0 (https://wyzowl.com/sfx-kit/, npm `@fastmotion/sfx` 0.7.0). İsim vermek gerekmez.
- **Enstrümanlar ve kısa ezgiler:** FluidR3 GM soundfont ile çalındı, MIT lisansı (aşağıda).
- **`buhar`:** betik üretir, kaynak yok.
- **Besteler** (`src/music.ts`, `JINGLE`): bu oyun için yazıldı.

FluidR3 GM — Copyright (c) 2000-2002, 2008 Frank Wen; Copyright (c) 2008 Toby Smithe

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
