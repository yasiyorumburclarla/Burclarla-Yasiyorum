// Üyelik ve başvuru için tarayıcı ile sunucunun birlikte kullandığı sabitler ve denetimler.
export const METIN_SURUMU = '2026-12-26-taslak'; // Aydınlatma metni ve üyelik koşulları değişince güncelle.
export const SIFRE_EN_AZ = 10;
export const EPOSTA_KALIBI = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const epostaDuzelt = (s: unknown) => String(s ?? '').trim().toLowerCase();

export const KATEGORILER = ['İlişki', 'Doğum haritası', 'Kariyer', 'Yıllık öngörü'];
export const ETIKETLER = ['İlişki', 'Uyum haritası', 'Doğum haritası', 'Yükselen burç', 'Kariyer', 'Zamanlama', 'Yıllık öngörü', 'Gezegen geçişleri'];
export const HIZMET_TURLERI = ['goruntulu', 'yazisma', 'sesli'] as const;
export type HizmetTuru = (typeof HIZMET_TURLERI)[number];
export type Hizmet = { tur: HizmetTuru; sure: number; fiyat: number }; // sure: dakika

export const DURUMLAR = {
  taslak: 'Taslak', gonderildi: 'Gönderildi', incelemede: 'İncelemede', ek_belge: 'Ek belge bekleniyor',
  onaylandi: 'Onaylandı', reddedildi: 'Reddedildi', askida: 'Askıda',
} as const;
export type Durum = keyof typeof DURUMLAR;
export const DUZENLENEBILIR: Durum[] = ['taslak', 'ek_belge', 'reddedildi', 'onaylandi'];

export const BELGE_TURLERI = { foto: 'Profil fotoğrafı', video: 'Tanıtım videosu', reklam: 'Reklam videosu', sertifika: 'Sertifika veya diploma', ek: 'Ek belge' } as const;
export type BelgeTuru = keyof typeof BELGE_TURLERI;
export const TEK_DOSYA: string[] = ['foto', 'video', 'reklam']; // Yenisi yüklenince yayında olmayan eskisi silinir; onaydan sonra herkese açıktır.
export const enBuyuk = (tur: string) => (tur === 'video' || tur === 'reklam' ? 24 : 5) * 1024 * 1024; // KV değer sınırı 25 MiB
export const VIDEO_EN_UZUN = 60; // saniye
// Astroloğun videosunu paylaştığı hesaplar
export const BAGLANTILAR = { instagram: ['Instagram', 'instagram.com'], youtube: ['YouTube', 'youtube.com', 'youtu.be'], tiktok: ['TikTok', 'tiktok.com'] } as const;
export type BaglantiTuru = keyof typeof BAGLANTILAR;
export const BELGE_EN_COK = 8;

// Astrolog, açık her hizmet türünde her süre için ayrı fiyat belirler. Hepsi panelden değişir.
export type Kurallar = { komisyon: number; iptalSaat: number; gecIptalIade: number; itirazGun: number; reklamFiyat: number; reklamGun: number; reklamEnCok: number; fiyatMin: number; fiyatMax: number; sureler: number[]; acikHizmetler: HizmetTuru[] };
export const VARSAYILAN_KURALLAR: Kurallar = { komisyon: 25, iptalSaat: 24, gecIptalIade: 50, itirazGun: 3, reklamFiyat: 1500, reklamGun: 30, reklamEnCok: 6, fiyatMin: 300, fiyatMax: 2500, sureler: [30, 45], acikHizmetler: ['goruntulu', 'yazisma'] };
export const gecerliHizmetler = (h: Hizmet[], k: Kurallar) => h.filter((x) => k.acikHizmetler.includes(x.tur) && k.sureler.includes(x.sure));

export const SAAT_BILINMIYOR = 'bilinmiyor';
export type Dogum = { tarih: string; saat: string; yer: string };
// Danışan doğum bilgilerini denetler; sorun varsa okunur hata döner.
export function dogumOku(g: any): Dogum | string {
  const tarih = String(g?.dogumTarihi ?? ''), saat = g?.saatBilinmiyor ? SAAT_BILINMIYOR : String(g?.dogumSaati ?? ''), yer = String(g?.dogumYeri ?? '').trim().slice(0, 80);
  const d = new Date(`${tarih}T00:00:00Z`);
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(tarih) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== tarih) return 'Doğum tarihini yaz';
  d.setUTCFullYear(d.getUTCFullYear() + 18);
  if (+d > Date.now()) return 'Üyelik 18 yaşından büyükler içindir';
  if (saat !== SAAT_BILINMIYOR && !/^([01]\d|2[0-3]):[0-5]\d$/.test(saat)) return 'Doğum saatini yaz ya da “bilmiyorum” kutusunu işaretle';
  if (yer.length < 2) return 'Doğum yerini yaz';
  return { tarih, saat, yer };
}

export type BasvuruAlanlari = {
  adSoyad: string; gorunenAd: string; telefon: string; baslik: string; kategori: string; etiketler: string[];
  deneyim: number | null; egitim: string; hakkinda: string; baglantilar: Partial<Record<BaglantiTuru, string>>; hizmetler: Hizmet[];
};
export const BOS_BASVURU: BasvuruAlanlari = {
  adSoyad: '', gorunenAd: '', telefon: '', baslik: '', kategori: '', etiketler: [], deneyim: null, egitim: '', hakkinda: '', baglantilar: {}, hizmetler: [],
};

const metin = (v: unknown, uzunluk: number) => (typeof v === 'string' ? v.trim().slice(0, uzunluk) : '');
const baglanti = (v: unknown, siteler: readonly string[]) => {
  const s = metin(v, 300);
  if (!s) return '';
  try { const u = new URL(/^[a-z]+:/i.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) && !u.username && siteler.some((x) => u.hostname === x || u.hostname.endsWith(`.${x}`)) ? u.href : ''; } catch { return ''; }
};

export function baglantilariTemizle(g: any) {
  const b: Partial<Record<BaglantiTuru, string>> = {};
  for (const [tur, [, ...siteler]] of Object.entries(BAGLANTILAR)) {
    const u = baglanti(g?.[tur], siteler);
    if (u) b[tur as BaglantiTuru] = u;
  }
  return b;
}
// Reklamdaki web sitesi. Mesajlaşma bağlantısı kabul edilmez; boşsa '', geçersizse null.
export function siteOku(v: unknown): string | null {
  const s = metin(v, 300);
  if (!s) return '';
  try {
    const u = new URL(/^[a-z]+:/i.test(s) ? s : `https://${s}`);
    if (!/^https?:$/.test(u.protocol) || u.username || !/\.[a-z]{2,}$/i.test(u.hostname) || /(^|\.)(wa\.me|whatsapp\.com|t\.me|telegram\.(me|org))$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}
export const REKLAM_DURUM = { odeme_bekliyor: 'Ödeme bekleniyor', incelemede: 'İnceleniyor', yayinda: 'Yayında', bitti: 'Süresi bitti', reddedildi: 'Reddedildi', kaldirildi: 'Yayından kaldırıldı', suresi_doldu: 'Ödeme süresi doldu' } as const;
export type ReklamDurumu = keyof typeof REKLAM_DURUM;

// Gelen veriyi yalnızca bilinen alanlara indirger.
export function basvuruTemizle(g: any): BasvuruAlanlari {
  const deneyim = g?.deneyim === '' || g?.deneyim == null ? NaN : Number(g.deneyim);
  const hizmetler: Hizmet[] = [];
  for (const h of Array.isArray(g?.hizmetler) ? g.hizmetler.slice(0, 20) : []) {
    const sure = Number(h?.sure);
    if (!HIZMET_TURLERI.includes(h?.tur) || !Number.isInteger(sure) || hizmetler.some((x) => x.tur === h.tur && x.sure === sure)) continue;
    hizmetler.push({ tur: h.tur, sure, fiyat: Math.round(Number(h.fiyat)) || 0 });
  }
  const baglantilar = baglantilariTemizle(g?.baglantilar);
  return {
    adSoyad: metin(g?.adSoyad, 80), gorunenAd: metin(g?.gorunenAd, 40), telefon: metin(g?.telefon, 20), baslik: metin(g?.baslik, 60),
    kategori: KATEGORILER.includes(g?.kategori) ? g.kategori : '',
    etiketler: ETIKETLER.filter((e) => Array.isArray(g?.etiketler) && g.etiketler.includes(e)).slice(0, 4),
    deneyim: Number.isInteger(deneyim) && deneyim >= 0 && deneyim <= 70 ? deneyim : null,
    egitim: metin(g?.egitim, 1500), hakkinda: metin(g?.hakkinda, 2000), baglantilar, hizmetler,
  };
}

// Göndermeye engel eksikleri okunur cümlelerle döndürür.
export function basvuruEksikleri(b: BasvuruAlanlari, belgeler: { tur: string }[], k: Kurallar): string[] {
  const e: string[] = [];
  if (b.adSoyad.split(/\s+/).length < 2) e.push('Adını ve soyadını yaz.');
  if (!b.gorunenAd) e.push('Vitrinde görünecek adını yaz.');
  if (b.telefon.replace(/\D/g, '').length < 10) e.push('Telefon numaranı yaz.');
  if (!b.baslik) e.push('Uzmanlığını bir satırda anlat.');
  if (!b.kategori) e.push('Ana uzmanlık alanını seç.');
  if (!b.etiketler.length) e.push('En az bir konu seç.');
  if (b.deneyim === null) e.push('Kaç yıllık deneyimin olduğunu yaz.');
  if (b.egitim.length < 10) e.push('Astroloji eğitimini anlat.');
  if (b.hakkinda.length < 80) e.push('Hakkında yazısı en az 80 karakter olmalı.');
  const h = gecerliHizmetler(b.hizmetler, k), turler = new Set(h.map((x) => x.tur));
  if (!h.length) e.push('En az bir hizmet seç.');
  else if (h.length < turler.size * k.sureler.length) e.push(`Seçtiğin her hizmette ${k.sureler.join(' ve ')} dakika için ayrı fiyat yaz.`);
  if (h.some((x) => x.fiyat < k.fiyatMin || x.fiyat > k.fiyatMax)) e.push(`Fiyatlar ${k.fiyatMin} ile ${k.fiyatMax} TL arasında olmalı.`);
  if (!belgeler.some((x) => x.tur === 'foto')) e.push('Profil fotoğrafını yükle.');
  if (!belgeler.some((x) => x.tur === 'sertifika')) e.push('En az bir sertifika ya da diploma yükle.');
  return e;
}

export const slugYap = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/[çğıöşüâî]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c]!)
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
