// Ana ekran ustalarının ölçüleri (görselin genişlik/yüksekliğine oran). Görsel değişirse buradan ayarlanır.
// Bütün ustalar sola bakar. body: gövde görseli, sh: gövdedeki omuz, armK: kol ölçeği (gövdeye göre)
// iki parçalı kol (krank): up/on = [eklem x, eklem y, uç x], görseller <id>_ust ve <id>_on
// tek parçalı kol (tamir, çizimde sağa uzanır, kodda aynalanır): rest = duruş açısı (+ yukarı), arm = [omuz x, omuz y], hit = omuzdan anahtarın ucuna (usta boyuna oran), görsel <id>_arm
export const WORK: any = {
  work_crank_cirak: { body: 'work_crank_cirak', sh: [325 / 394, 415 / 512], armK: 1, up: [65 / 378, 70 / 137, 345 / 378], on: [50 / 360, 66 / 122, 310 / 360] },
  work_crank_nuri: { body: 'work_nuri', sh: [335 / 370, 400 / 512], armK: 0.95, up: [60 / 411, 62 / 125, 375 / 411], on: [45 / 336, 65 / 116, 285 / 336] },
  work_tamir_nuri: { body: 'work_nuri', sh: [335 / 370, 400 / 512], armK: 0.68, arm: [60 / 445, 185 / 292], rest: -16, hit: [-0.47, -0.1] },
  work_tamir_usta: { body: 'work_tamir_usta', sh: [305 / 363, 370 / 512], armK: 0.68, arm: [55 / 439, 182 / 294], rest: -16, hit: [-0.47, -0.1] },
};
