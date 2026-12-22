// /hizmetler/ sayfaları. alan: Astrologlar sayfasındaki uzmanlık filtresi (panelde profilin kategorisi).
import type { IKON } from './ikonlar';
export type HizmetSayfasi = { slug: string; ad: string; kisa: string; ikon: keyof typeof IKON; alan?: string; baslik: string; giris: string; anlatim: string[]; sorular: string[]; adim: string; sss: [string, string][] };
export const HIZMETLER: HizmetSayfasi[] = [
  { slug: 'dogum-haritasi', ad: 'Doğum haritası', kisa: 'Doğduğun an gökyüzü nasıldı?', ikon: 'yildiz', alan: 'Doğum haritası', baslik: 'Doğduğun an gökyüzü nasıldı?', giris: 'Doğum haritası o anın fotoğrafıdır. Bir astrologla birlikte okursun, sorularını o sırada sorarsın.',
    anlatim: ['Güneş burcun haritanın yalnızca bir parçası. Ay duygularını, yükselen burcun dışarıya verdiğin ilk izlenimi, evler ise hayatın hangi alanında ne yaşadığını anlatır.'],
    sorular: ['Neden hep aynı şeyde takılıyorum?', 'Yükselenim ne söylüyor?', 'Güçlü yanımı nerede kullanırım?', 'Ay burcum ne anlatıyor?'], adim: 'Haritanı hazırlar, önemli yerleri işaretler.',
    sss: [['Doğum saatimi bilmiyorsam olur mu?', 'Olur. Yükselen ve evler saate bağlıdır, bu yüzden o bölümler eksik kalır. Randevu alırken “Bilmiyorum” seçeneğini işaretlersin.']] },
  { slug: 'iliski-uyumu', ad: 'İlişki uyumu', kisa: 'İki haritayı yan yana okumak', ikon: 'kisi', alan: 'İlişki', baslik: 'İki harita yan yana gelince ne olur?', giris: 'Uyum yalnızca burçlara bakmak değildir. Astrolog iki doğum haritasını karşılaştırır, ikinizin nerede kolaylaştığını anlatır.',
    anlatim: ['Venüs neyi sevdiğini, Mars nasıl adım attığını, Ay ise neye ihtiyaç duyduğunu gösterir. İki haritada bunların birbirine nasıl baktığı ilişkinin tonunu verir.'],
    sorular: ['Neden hep aynı konuda tartışıyoruz?', 'Birbirimize ne katıyoruz?', 'İlişkide neye ihtiyacım var?', 'Yeniden denemeye değer mi?'], adim: 'İki haritayı karşılaştırır, ortak noktaları çıkarır.',
    sss: [['Partnerimin bilgilerini vermem gerekir mi?', 'Karşılaştırma için onun doğum bilgisi de gerekir. Paylaşmadan önce onun iznini al.']] },
  { slug: 'kariyer', ad: 'Kariyer ve zamanlama', kisa: 'İş değişikliği ve yön soruları', ikon: 'grafik', alan: 'Kariyer', baslik: 'Hangi işte kendin gibi hissedersin?', giris: 'Haritandaki çalışma biçimini ve önündeki dönemlerin temasını birlikte konuşursunuz.',
    anlatim: ['Astrolog haritanın iş, para ve görünürlükle ilgili evlerine bakar. Nasıl çalıştığını, neyin seni yorduğunu ve hangi dönemlerin hareketli göründüğünü anlatır.'],
    sorular: ['İş değiştirmeyi düşünüyorum, neye bakmalıyım?', 'Tek başıma mı, ekiple mi?', 'Neden çabuk sıkılıyorum?', 'Önümdeki dönem ne anlatıyor?'], adim: 'Haritandaki iş alanlarını ve yakın dönemi inceler.',
    sss: [['Yatırım ya da iş kararı için güvenebilir miyim?', 'Yorumlar farkındalık içindir, finans ya da hukuk danışmanlığı değildir. Kararı kendi araştırmanla ver.']] },
  { slug: 'yillik-ongoru', ad: 'Yıllık öngörü', kisa: 'Önündeki on iki ayın temaları', ikon: 'takvim', alan: 'Yıllık öngörü', baslik: 'Önündeki yılın teması ne?', giris: 'Gezegenlerin önümüzdeki on iki ayda haritanın hangi alanlarından geçtiğine birlikte bakarsınız.',
    anlatim: ['Yavaş gezegenler uzun, hızlı gezegenler kısa temalar getirir. Astrolog bunları aylara yayar, sen de hangi dönemde neye ağırlık vereceğini düşünürsün.'],
    sorular: ['Bu yıl hangi konular öne çıkıyor?', 'Ne zaman yavaşlamalıyım?', 'Retrolar bana nasıl dokunuyor?', 'Doğum günümden sonra ne değişiyor?'], adim: 'On iki ayın geçişlerini haritanla karşılaştırır.',
    sss: [['Kesin tarih veriyor musunuz?', 'Hayır. Dönemlerin teması konuşulur, kesin olay ya da tarih söylenmez.']] },
  { slug: 'numeroloji', ad: 'Numeroloji', kisa: 'Adının ve doğum tarihinin sayıları', ikon: 'liste', baslik: 'Doğum tarihindeki sayılar ne anlatır?', giris: 'Numeroloji, adının harflerini ve doğum tarihini sayılara çevirip yorumlayan eski bir gelenektir.',
    anlatim: ['En bilineni yaşam yolu sayısıdır: doğum tarihindeki bütün rakamlar tek haneye inene kadar toplanır. Astroloğun bu sayıyı haritanla birlikte de okuyabilir.'],
    sorular: ['Yaşam yolu sayım kaç?', 'Adım hangi sayıyı taşıyor?', 'Bu yıl hangi sayının yılı?', 'Tekrar eden sayılar ne demek?'], adim: 'Adının ve doğum tarihinin sayılarını çıkarır.',
    sss: [['Her astrolog numeroloji bakıyor mu?', 'Hayır. Profildeki uzmanlık alanlarına bak, orada yazıyorsa bu konuda randevu alabilirsin.']] },
];
