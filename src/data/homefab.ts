// Ana ekran ustalarının ölçüleri (görselin genişlik/yüksekliğine oran). Görsel değişirse buradan ayarlanır.
// Bütün ustalar sola bakar. body: gövde görseli, sh: gövdedeki omuz, armK: kol ölçeği (gövdeye göre)
// iki parçalı kol (krank): up/on = [eklem x, eklem y, uç x], görseller <id>_ust ve <id>_on
// tek parçalı kol (tamir): arm = [omuz x, omuz y], hit = omuzdan anahtarın ucuna (usta boyuna oran), görsel <id>_arm
export const WORK: any = {
  work_crank_cirak: { body: 'work_crank_cirak', sh: [325 / 394, 415 / 512], armK: 1, up: [65 / 378, 70 / 137, 345 / 378], on: [50 / 360, 66 / 122, 310 / 360] },
};
