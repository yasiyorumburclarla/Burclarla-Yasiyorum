import type { Havale } from '../../_lib/havale';
import { hata, json } from '../../_lib/ortak';
import { kayitYaz, simdi, type UyeIslev, yoneticiyeHaber } from '../../_lib/uyelik';

const EN_COK_KONTROL = 3, GEC_BILDIRIM = 7 * 86400;
// POST: "Ödemeyi yaptım". Yönetici karar verene kadar saat (randevu başlayana dek) ya da reklam yeri (3 gün) ayrılı kalır.
export const onRequestPost: UyeIslev = async ({ request, env, data, params, waitUntil }) => {
  const id = data.uye!.id, t = simdi(), DB = env.DB;
  const h = await DB.prepare('SELECT * FROM havaleler WHERE id = ? AND uye_id = ?').bind(String(params.id), id).first<Havale>();
  if (!h) return hata('Sipariş bulunamadı', 404);
  if (h.durum !== 'bekliyor' || h.bildirim) return hata(h.bildirim ? 'Bunu zaten bildirdin, kontrol ediyoruz' : 'Bu sipariş için ödeme beklenmiyor', 409);
  if (h.olusturma + GEC_BILDIRIM < t) return hata('Bu sipariş çok eski. İletişim sayfasından bize yaz.', 409);
  const n = await DB.prepare(`SELECT COUNT(*) AS n FROM havaleler WHERE uye_id = ? AND durum = 'bekliyor' AND bildirim IS NOT NULL`).bind(id).first<{ n: number }>();
  if (n!.n >= EN_COK_KONTROL) return hata(`Kontrol bekleyen ${EN_COK_KONTROL} ödemen var. Önce onların sonuçlanmasını bekle.`, 409);
  const [s] = await DB.batch([
    DB.prepare(`UPDATE havaleler SET bildirim = ? WHERE id = ? AND durum = 'bekliyor' AND bildirim IS NULL`).bind(t, h.id),
    h.tur === 'randevu'
      ? DB.prepare(`UPDATE randevular SET tutma = baslangic, surum = surum + 1 WHERE id = ? AND durum = 'odeme_bekliyor' AND tutma > ?`).bind(h.hedef, t)
      : DB.prepare(`UPDATE reklamlar SET tutma = ?1 + 259200, surum = surum + 1 WHERE id = ?2 AND durum = 'odeme_bekliyor' AND tutma > ?1`).bind(t, h.hedef),
    kayitYaz(env, 'üye', `Havale bildirildi, ${h.kod}`, h.hedef),
  ]);
  if (!s.meta.changes) return hata('Sipariş bu arada değişti. Sayfayı yenile.', 409);
  waitUntil(yoneticiyeHaber(env, new URL(request.url).origin, `Kontrol bekleyen havale var (${h.kod})`, 'odemeler'));
  return json({ tamam: true });
};
