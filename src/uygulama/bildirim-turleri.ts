// Bildirim türleri. Tarayıcı, üye tarafı, panel ve sunucu birlikte kullanır.
export const BILDIRIM_TURLERI = {
  randevu: { ad: 'Randevu ve ödemeler', metin: 'Randevu ve ödeme onayı, saat değişikliği, görüşmeden önce hatırlatma', uyelik: true },
  mesaj: { ad: 'Yeni mesaj', metin: 'Görüşme odasında sen yokken yazılanlar', uyelik: true },
  haftalik: { ad: 'Haftalık burç yorumu', metin: 'Yeni haftanın yorumu çıkınca', uyelik: false },
  tanitim: { ad: 'Duyuru ve tanıtımlar', metin: 'Yenilikler, yeni astrologlar ve kampanyalar. Yalnızca bunu açarsan gönderilir.', uyelik: false },
} as const;
export type BildirimTuru = keyof typeof BILDIRIM_TURLERI;
export const TUR_ADLARI = Object.keys(BILDIRIM_TURLERI) as BildirimTuru[];
export type Tercih = Record<BildirimTuru, boolean> & { burc: string };
// Yöneticinin yazıp gönderebildiği türler
export const DUYURU_TURLERI = ['haftalik', 'tanitim'] as const;
export type DuyuruTuru = (typeof DUYURU_TURLERI)[number];
export const BASLIK_EN_UZUN = 50, METIN_EN_UZUN = 140;
