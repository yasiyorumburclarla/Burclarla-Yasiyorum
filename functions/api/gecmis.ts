import { hata, json } from '../_lib/ortak';
import { bagliMi, type UyeEnv } from '../_lib/uyelik';

// Kaydın türü, yazılan eylemden ve neyle ilgili olduğundan bulunur.
const TUR = `CASE WHEN k.eylem LIKE 'Ödeme hesabı%' THEN 'dikkat' WHEN k.eylem LIKE 'Havale%' OR k.eylem LIKE 'Para geldi%' OR k.eylem LIKE '%gönderildi olarak%' THEN 'para'
  WHEN k.hedef = 'ayarlar' THEN 'ayar' WHEN r.id IS NOT NULL THEN 'randevu' WHEN m.id IS NOT NULL THEN 'reklam' WHEN k.eylem LIKE 'Üye hesabı%' OR k.eylem = 'Hesap silindi' THEN 'uye' ELSE 'astrolog' END`;
const TURLER = ['para', 'randevu', 'astrolog', 'uye', 'reklam', 'ayar'];

// GET /api/gecmis?tur=&once=<id>&adet=50 Panelde ve üyelik tarafında yapılan işlemler, yeniden eskiye
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  const p = new URL(request.url).searchParams, tur = p.get('tur') || '', once = Number(p.get('once')) || Number.MAX_SAFE_INTEGER, adet = Math.min(5000, Math.max(1, Math.trunc(Number(p.get('adet'))) || 50));
  if (tur && !TURLER.includes(tur)) return hata('Bilinmeyen tür');
  // Ödeme hesabı değişiklikleri "dikkat" etiketiyle hem tümünde hem para sekmesinde görünür.
  const r = await env.DB.prepare(`SELECT * FROM (SELECT k.id, k.zaman, k.kim, k.eylem, ${TUR} AS tur, r.id AS randevu, r.baslangic, r.danisan_ad, r.astrolog_ad, m.ad AS reklam, u.id AS uye, u.ad AS uye_ad, p.ad AS vitrin
    FROM kayitlar k LEFT JOIN randevular r ON r.id = k.hedef LEFT JOIN reklamlar m ON m.id = k.hedef LEFT JOIN uyeler u ON u.id = k.hedef LEFT JOIN profiller p ON p.uye_id = k.hedef WHERE k.id < ?1)
    WHERE ?2 = '' OR tur = ?2 OR (?2 = 'para' AND tur = 'dikkat') ORDER BY id DESC LIMIT ?3`).bind(once, tur, adet + 1).all<{ id: number }>();
  return json({ bagli: true, liste: r.results.slice(0, adet), devam: r.results.length > adet });
};
