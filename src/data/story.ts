export const STORY = {
  intro: [
    'Hoş geldin, {ad}! Ben {ben}. Makineleri yerleştir, ısınınca soğut, kazanı patlatma!',
  ],
  win: [
    'Helal olsun, {ad}! Festival fenerleri senin sayende yanıyor! Ama dur, limandan bir haber var...',
  ],
  again: [
    'Yeni fabrika, {ad}! Makineler sıfırdan, bakalım bu sefer kaç yıldız toplayacaksın. Hadi bakalım!',
  ],
  // her levelden önce eşlikçinin anlattıkları (level numarası 0'dan); {ad} = oyuncunun ismi, {ben} = eşlikçi, {win} = kazanma ünlemi
  rounds: {
    1: ['Makineler ısınır: ! çıkınca dokun, mini oyunu tam zamanında bitir!'],
    2: ['Fan köşesindeki 2x2 alanı serinletir. Kalabalık köşeye koy!'],
    3: ['Basıcı 💎 basar. 💎 ile ❄ düğmesi bütün makineleri serinletir.'],
    4: ['Hurdalıkta Halka ve Plaka buldum. Bakalım nereye takacaksın!'],
    5: ['Kazana dikkat! Sıcak makine çoğalırsa basınç 100 olur, atölye uçar.'],
    6: ['Boru çatladı, buhar sızıyor! Fan ile üstünü kapat.'],
    7: ['Bugün bir makine ara ara altın gibi parlayacak: ona yetiş!'],
    10: ['{ad}, şehir sırayla istiyor: önce ✦, sonra 💎, sonra yine ✦.'],
    11: ['Belediye bütün sokak fenerlerini bize emanet etti!'],
    14: ['Dün gece biri atölyenin önünde dolaşıyordu... Paslı Rıza mı?'],
    16: ['Paslı Rıza yarış istiyor: kırmızı çubuğundan önce bitir!'],
    17: ['Vidaların yarısı gevşemiş! Bu kesin Rıza\'nın işi.'],
    21: ['Festival komitesi bizi izlemeye geldi, {ad}!'],
    26: ['Rıza özür diledi. Finalden önce bir level daha!'],
  },
  chapter: [
    null,
    ['{win} Şehir Siparişi başlıyor, {ad}! Burada makineler daha çabuk ısınır.'],
    ['{win} Bölüm 2: Fenerler Festivali, {ad}! Her şey daha hızlı.'],
    ['{win} Liman Deposu bizi bekliyor, {ad}! Gemi kalkmadan yetişelim.'],
    ['{win} Bölüm 3: Döküm Ocağı, {ad}! Burası cayır cayır.'],
    ['{win} Bölüm 4: Çiçek Serası, {ad}! Çiçekler sıcağı sevmez.'],
    ['{win} Bölüm 5: Saat Kulesi, {ad}! Burada her şey zamanla değişir.'],
  ],
  boom: ['Eyvah!'],
};
