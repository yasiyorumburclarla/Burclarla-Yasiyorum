// Randevu için tarayıcı ile sunucunun birlikte kullandığı kurallar. Bütün saatler Türkiye saatidir (UTC+3, yaz saati yok).
export const RANDEVU_DURUM = {
  odeme_bekliyor: 'Ödeme bekleniyor', onaylandi: 'Onaylandı', tamamlandi: 'Tamamlandı', suresi_doldu: 'Ödeme süresi doldu',
  iptal_danisan: 'Danışan iptal etti', iptal_astrolog: 'Astrolog iptal etti', iptal_yonetim: 'Yönetim iptal etti',
  gelmedi_danisan: 'Danışan gelmedi', gelmedi_astrolog: 'Astrolog gelmedi',
} as const;
export type RandevuDurumu = keyof typeof RANDEVU_DURUM;

export const EN_ERKEN = 3 * 3600; // Randevu en geç 3 saat önceden alınır.
export const ACIK_GUN = 28; // Takvim bugünden itibaren kaç gün ileriyi gösterir.
export const ADIM = 30; // dakika
export const ODA_ERKEN = 10 * 60; // Görüşme odası randevudan bu kadar saniye önce açılır.
export const MESAJ_EN_UZUN = 2000;
export const KONU_SAKLAMA_GUN = 30; // Danışanın notu görüşmeden bu kadar gün sonra silinir.
export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

const TR = 3 * 3600;
export const trTarih = (sn: number) => new Date((sn + TR) * 1000).toISOString().slice(0, 10);
export const trSaat = (sn: number) => new Date((sn + TR) * 1000).toISOString().slice(11, 16);
export const zamanYaz = (sn: number) => new Date(sn * 1000).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// Tutarlar kuruş olarak saklanır.
export const para = (kurus: number) => {
  const [tam, kesir] = (Math.round(kurus) / 100).toFixed(2).split('.');
  return `${tam.replace(/\B(?=(\d{3})+$)/g, '.')}${kesir === '00' ? '' : `,${kesir}`} TL`;
};
export const kesinti = (tutar: number, iade: number, komisyon: number) => Math.round(((tutar - iade) * komisyon) / 100);
// Danışan şimdi iptal ederse kaç kuruş iade alır?
export const iptalIadesi = (r: { tutar: number; baslangic: number; iptal_saat: number; gec_iade: number }, simdi: number) =>
  r.baslangic - simdi >= r.iptal_saat * 3600 ? r.tutar : Math.round((r.tutar * r.gec_iade) / 100);
export const iptalKurali = (k: { iptalSaat: number; gecIptalIade: number }) =>
  `Randevudan ${k.iptalSaat} saat öncesine kadar iptal edersen ücretin tamamı, daha geç iptal edersen %${k.gecIptalIade} kadarı iade edilir. Görüşmeye katılmazsan iade yapılmaz. Astrolog iptal eder ya da gelmezse tamamını geri alırsın.`;

// saatler: '1' (pazartesi) … '7' (pazar) -> [başlangıç, bitiş] aralıkları. kapali: tek tek kapatılan günler.
export type Takvim = { alim: boolean; saatler: Record<string, [string, string][]>; kapali: string[] };
export const BOS_TAKVIM: Takvim = { alim: true, saatler: {}, kapali: [] };
const dakika = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const SAAT = /^(([01]\d|2[0-3]):(00|30)|24:00)$/;

// Gelen takvimi denetler; sorun varsa okunur hata döner.
export function takvimOku(g: any): Takvim | string {
  const saatler: Takvim['saatler'] = {};
  for (let gun = 1; gun <= 7; gun++) {
    const liste = Array.isArray(g?.saatler?.[gun]) ? g.saatler[gun].slice(0, 4) : [];
    const temiz: [string, string][] = [];
    for (const a of liste) {
      const [bas, bit] = [String(a?.[0]), String(a?.[1])];
      if (!SAAT.test(bas) || !SAAT.test(bit) || dakika(bas) >= dakika(bit)) return `${GUNLER[gun - 1]} için bitiş saati başlangıçtan sonra olmalı`;
      temiz.push([bas, bit]);
    }
    temiz.sort((a, b) => dakika(a[0]) - dakika(b[0]));
    if (temiz.some((a, i) => i && dakika(a[0]) < dakika(temiz[i - 1][1]))) return `${GUNLER[gun - 1]} saatleri birbiriyle çakışıyor`;
    if (temiz.length) saatler[gun] = temiz;
  }
  const kapali = [...new Set((Array.isArray(g?.kapali) ? g.kapali : []).map(String))].filter((x) => /^20\d\d-[01]\d-[0-3]\d$/.test(x as string)).sort().slice(0, 100) as string[];
  return { alim: g?.alim !== false, saatler, kapali };
}

// Seçilebilir başlangıç saatleri, güne göre. dolu: [başlangıç, bitiş] saniye çiftleri.
export function bosSaatler(t: Takvim, sure: number, dolu: [number, number][], simdi: number) {
  const gunler: { tarih: string; saatler: number[] }[] = [];
  if (!t.alim) return gunler;
  for (let i = 0; i < ACIK_GUN; i++) {
    const tarih = trTarih(simdi + i * 86400), geceYarisi = Date.parse(`${tarih}T00:00:00+03:00`) / 1000;
    if (t.kapali.includes(tarih)) continue;
    const haftaGunu = new Date(`${tarih}T00:00:00Z`).getUTCDay() || 7, saatler: number[] = [];
    for (const [bas, bit] of t.saatler[haftaGunu] || [])
      for (let d = dakika(bas); d + sure <= dakika(bit); d += ADIM) {
        const b = geceYarisi + d * 60;
        if (b >= simdi + EN_ERKEN && !dolu.some(([x, y]) => x < b + sure * 60 && y > b)) saatler.push(b);
      }
    if (saatler.length) gunler.push({ tarih, saatler });
  }
  return gunler;
}

// ---------- değerlendirme ----------
export const PUAN_GUN = 14; // Görüşme bittikten sonra kaç gün puan verilebilir
export const YORUM_EN_UZUN = 1000;
export const puanVerilebilir = (r: { durum: RandevuDurumu; bitis: number }, t: number) => r.durum === 'tamamlandi' && t >= r.bitis && t <= r.bitis + PUAN_GUN * 86400;
