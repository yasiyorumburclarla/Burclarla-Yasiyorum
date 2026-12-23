// Hesabı, başvuruyu, profili ve belgeleri kalıcı olarak siler. Üyenin kendisi ve yönetici aynı kurallarla kullanır.
import { HAVALE_TABLOSU, IADE_BORCU } from './havale';
import { BEKLIYOR, DOLU, HAZIR } from './randevu';
import { belgeleriAl, kayitYaz, simdi, type UyeEnv } from './uyelik';

// Silmeye engel varsa okunur nedeni, silindiyse null döner.
export async function hesapSil(env: UyeEnv, id: string, kim: string): Promise<string | null> {
  const acik = await env.DB.prepare(`SELECT SUM(${DOLU} AND bitis > ?1) AS randevu, SUM(sorun_durum = 'acik') AS sorun, SUM(astrolog_id = ?2 AND ((${HAZIR}) OR (${BEKLIYOR}))) AS odeme FROM randevular WHERE danisan_id = ?2 OR astrolog_id = ?2`).bind(simdi(), id).first<{ randevu: number; sorun: number; odeme: number }>();
  if (acik?.randevu) return 'Yaklaşan randevu var. Önce iptal edilmeli ya da bitmesi beklenmeli.';
  if (acik?.sorun || acik?.odeme) return 'Kapanmamış bir ödeme ya da sorun bildirimi var. Hesap, bunlar sonuçlanınca silinebilir.';
  const odeme = await env.DB.prepare(`SELECT 1 FROM ${HAVALE_TABLOSU} WHERE h.uye_id = ? AND ((h.durum = 'bekliyor' AND h.bildirim IS NOT NULL) OR ${IADE_BORCU} > 0)`).bind(id).first();
  if (odeme) return 'Kontrol edilen bir havale ya da gönderilmeyi bekleyen iade var. Hesap, bunlar sonuçlanınca silinebilir.';
  await Promise.all((await belgeleriAl(env, id)).map((b) => env.BELGELER.delete(b.id)));
  await env.DB.batch([
    ...['belgeler', 'profiller', 'basvurular', 'takvimler', 'oturumlar', 'jetonlar', 'ibanlar', 'astrolog_ayar', 'dondurulan', 'aboneler', 'site_talepleri'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE uye_id = ?`).bind(id)),
    env.DB.prepare(`DELETE FROM sinyaller WHERE randevu_id IN (SELECT id FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1)`).bind(id),
    env.DB.prepare(`DELETE FROM mesajlar WHERE randevu_id IN (SELECT id FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1)`).bind(id),
    env.DB.prepare('DELETE FROM sorun_yanit WHERE randevu_id IN (SELECT id FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1)').bind(id),
    env.DB.prepare('DELETE FROM yorumlar WHERE danisan_id = ?1 OR astrolog_id = ?1').bind(id),
    env.DB.prepare(`UPDATE reklamlar SET durum = CASE WHEN durum IN ('odeme_bekliyor', 'incelemede', 'yayinda') THEN 'kaldirildi' ELSE durum END, uye_id = 'silindi', ad = 'Silinmiş astrolog', site = '', baglantilar = '{}', surum = surum + 1 WHERE uye_id = ?`).bind(id),
    env.DB.prepare(`UPDATE havaleler SET uye_id = 'silindi', ad = 'Silinmiş üye' WHERE uye_id = ?`).bind(id),
    // Ödeme kaydı kalır, kişiyle bağı kesilir.
    env.DB.prepare(`UPDATE randevular SET danisan_id = 'silindi', danisan_ad = 'Silinmiş üye', konu = '', sorun = '' WHERE danisan_id = ?`).bind(id),
    env.DB.prepare(`UPDATE randevular SET astrolog_id = 'silindi', astrolog_ad = 'Silinmiş astrolog', sorun = '' WHERE astrolog_id = ?`).bind(id),
    env.DB.prepare('DELETE FROM uyeler WHERE id = ?').bind(id),
    kayitYaz(env, kim, 'Hesap silindi', id),
  ]);
  return null;
}
