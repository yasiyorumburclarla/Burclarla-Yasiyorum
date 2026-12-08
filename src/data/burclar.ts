export type Burc = {
  slug: string; ad: string; sembol: string; tarih: string;
  element: 'Ateş' | 'Toprak' | 'Hava' | 'Su'; nitelik: 'Öncü' | 'Sabit' | 'Değişken';
  yonetici: string; anahtar: string[]; tanim: string;
};

export const BURCLAR: Burc[] = [
  { slug: 'koc', ad: 'Koç', sembol: '♈\uFE0E', tarih: '21 Mart – 19 Nisan', element: 'Ateş', nitelik: 'Öncü', yonetici: 'Mars', anahtar: ['cesur','girişken','enerjik'], tanim: 'Zodyağın ilk burcu Koç, yeni başlangıçların ve öncülüğün sembolüdür. Harekete geçmekten çekinmez, enerjisiyle çevresini ateşler.' },
  { slug: 'boga', ad: 'Boğa', sembol: '♉\uFE0E', tarih: '20 Nisan – 20 Mayıs', element: 'Toprak', nitelik: 'Sabit', yonetici: 'Venüs', anahtar: ['sabırlı','sadık','keyif ehli'], tanim: 'Boğa, güvenin, istikrarın ve hayatın güzelliklerinden keyif almanın burcudur. Yavaş ama emin adımlarla ilerler.' },
  { slug: 'ikizler', ad: 'İkizler', sembol: '♊\uFE0E', tarih: '21 Mayıs – 20 Haziran', element: 'Hava', nitelik: 'Değişken', yonetici: 'Merkür', anahtar: ['meraklı','iletişimci','çok yönlü'], tanim: 'İkizler, merakın ve iletişimin burcudur. Fikirler arasında hızla dolaşır, öğrenmeyi ve paylaşmayı sever.' },
  { slug: 'yengec', ad: 'Yengeç', sembol: '♋\uFE0E', tarih: '21 Haziran – 22 Temmuz', element: 'Su', nitelik: 'Öncü', yonetici: 'Ay', anahtar: ['şefkatli','sezgisel','koruyucu'], tanim: 'Yengeç, yuvanın, ailenin ve duygusal bağların burcudur. Sezgileri güçlüdür, sevdiklerini korur.' },
  { slug: 'aslan', ad: 'Aslan', sembol: '♌\uFE0E', tarih: '23 Temmuz – 22 Ağustos', element: 'Ateş', nitelik: 'Sabit', yonetici: 'Güneş', anahtar: ['cömert','yaratıcı','karizmatik'], tanim: 'Aslan, kalbin ve yaratıcılığın burcudur. Sahneyi sever, cömertliği ve sıcaklığıyla parlar.' },
  { slug: 'basak', ad: 'Başak', sembol: '♍\uFE0E', tarih: '23 Ağustos – 22 Eylül', element: 'Toprak', nitelik: 'Değişken', yonetici: 'Merkür', anahtar: ['analitik','yardımsever','titiz'], tanim: 'Başak, detayların, düzenin ve hizmetin burcudur. Analitik zekâsıyla her şeyi daha iyi hale getirmek ister.' },
  { slug: 'terazi', ad: 'Terazi', sembol: '♎\uFE0E', tarih: '23 Eylül – 22 Ekim', element: 'Hava', nitelik: 'Öncü', yonetici: 'Venüs', anahtar: ['diplomatik','zarif','adil'], tanim: 'Terazi, uyumun, estetiğin ve ilişkilerin burcudur. Dengeyi arar, adaleti önemser.' },
  { slug: 'akrep', ad: 'Akrep', sembol: '♏\uFE0E', tarih: '23 Ekim – 21 Kasım', element: 'Su', nitelik: 'Sabit', yonetici: 'Plüton / Mars', anahtar: ['tutkulu','derin','kararlı'], tanim: 'Akrep, dönüşümün ve derin duyguların burcudur. Yüzeyde kalmaz, her şeyin özüne iner.' },
  { slug: 'yay', ad: 'Yay', sembol: '♐\uFE0E', tarih: '22 Kasım – 21 Aralık', element: 'Ateş', nitelik: 'Değişken', yonetici: 'Jüpiter', anahtar: ['özgür','iyimser','maceracı'], tanim: 'Yay, keşfin, felsefenin ve özgürlüğün burcudur. Ufkunu genişletmek için hep yeni yollar arar.' },
  { slug: 'oglak', ad: 'Oğlak', sembol: '♑\uFE0E', tarih: '22 Aralık – 19 Ocak', element: 'Toprak', nitelik: 'Öncü', yonetici: 'Satürn', anahtar: ['disiplinli','hırslı','sorumlu'], tanim: 'Oğlak, emeğin, disiplinin ve uzun vadeli hedeflerin burcudur. Zirveye adım adım tırmanır.' },
  { slug: 'kova', ad: 'Kova', sembol: '♒\uFE0E', tarih: '20 Ocak – 18 Şubat', element: 'Hava', nitelik: 'Sabit', yonetici: 'Uranüs / Satürn', anahtar: ['yenilikçi','bağımsız','insancıl'], tanim: 'Kova, yeniliğin, dostluğun ve geleceğin burcudur. Kalıpları kırar, topluluk için düşünür.' },
  { slug: 'balik', ad: 'Balık', sembol: '♓\uFE0E', tarih: '19 Şubat – 20 Mart', element: 'Su', nitelik: 'Değişken', yonetici: 'Neptün / Jüpiter', anahtar: ['hayalperest','empatik','sanatsal'], tanim: 'Balık, hayal gücünün, şefkatin ve sezginin burcudur. Duyguları derin, ruhu sanatçıdır.' },
];

export const burcBul = (slug: string) => BURCLAR.find((b) => b.slug === slug)!;

const AYLAR = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
export const tarihYaz = (d: Date) => `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const aralikYaz = (a: Date, b: Date) =>
  a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${b.getUTCDate()} ${AYLAR[b.getUTCMonth()]} ${b.getUTCFullYear()}`
    : `${a.getUTCDate()} ${AYLAR[a.getUTCMonth()]} – ${tarihYaz(b)}`;
