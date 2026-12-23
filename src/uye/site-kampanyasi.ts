// Astrologlara web sitesi kampanyası: tarayıcı ile sunucunun birlikte kullandığı kurallar. Yalnızca astrologlar görür.
export type SiteKampanyasi = { acik: boolean; fiyat: number; normalFiyat: number; bitis: string }; // fiyatlar TL, normalFiyat kampanya bitince geçerli olan, bitis: son gün (YYYY-AA-GG, Türkiye saati)
export const VARSAYILAN_SITE_KAMPANYASI: SiteKampanyasi = { acik: true, fiyat: 2500, normalFiyat: 5000, bitis: '2027-01-31' };
export const HEDIYE_VIDEO_SANIYE = 45;
export const PAKET = ['Alan adı, hosting ve SSL (ilk yıl dahil)', 'Ana sayfa, Hakkımda, Hizmetlerimiz, SSS ve İletişim sayfaları', 'WhatsApp düğmesi'];
export const kampanyaSuruyor = (k: SiteKampanyasi, an = Date.now()) => k.acik && an <= Date.parse(`${k.bitis}T23:59:59+03:00`);
const yaz = (bitis: string, o: Intl.DateTimeFormatOptions) => new Date(`${bitis}T12:00:00Z`).toLocaleDateString('tr-TR', { ...o, timeZone: 'UTC' });
export const kampanyaAdi = (k: Pick<SiteKampanyasi, 'bitis'>) => `${yaz(k.bitis, { month: 'long', year: 'numeric' })} kampanyası`;
export const sonGun = (k: Pick<SiteKampanyasi, 'bitis'>) => yaz(k.bitis, { day: 'numeric', month: 'long', year: 'numeric' });

export const SITE_DURUM = { yeni: 'Aranacak', gorusuldu: 'Görüşüldü', yapiliyor: 'Yapılıyor', teslim: 'Teslim edildi', vazgecti: 'Vazgeçti' } as const;
export type SiteDurumu = keyof typeof SITE_DURUM;
export const ALAN_ADI = { yok: 'Yok', var: 'Var', bilmiyorum: 'Bilmiyorum' } as const;
export type AlanAdi = keyof typeof ALAN_ADI;
export type SiteTalebi = { telefon: string; alan_adi: AlanAdi; mesaj: string; fiyat: number; durum: SiteDurumu; olusturma: number };
