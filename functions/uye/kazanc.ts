import { ibanDuzelt, ibanGecerli } from '../../src/uye/havale';
import { hata, json } from '../_lib/ortak';
import { BEKLIYOR, HAZIR, NET, randevuTazele } from '../_lib/randevu';
import { govde, kayitYaz, simdi, type UyeIslev } from '../_lib/uyelik';

// Astroloğun kazancı ve bunun gönderileceği hesap. IBAN'ı yalnızca kendisi ve yönetici görür. Tutarlar kuruş.
export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const id = data.uye!.id, t = simdi();
  await randevuTazele(env);
  const [iban, liste, ozet] = await env.DB.batch<any>([
    env.DB.prepare('SELECT iban, ad FROM ibanlar WHERE uye_id = ?').bind(id),
    env.DB.prepare(`SELECT id, danisan_ad, baslangic, bitis + itiraz_gun * 86400 AS gun, tutar, iade, komisyon, deneme, aktarim, sorun_durum = 'acik' AS sorunlu, ${NET} AS net, durum = 'onaylandi' AS yaklasan, ${HAZIR} AS hazir
      FROM randevular WHERE astrolog_id = ?2 AND odeme_zaman IS NOT NULL AND ${NET} > 0 ORDER BY baslangic DESC LIMIT 200`).bind(t, id),
    env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN ${HAZIR} THEN ${NET} END), 0) AS hazir, COALESCE(SUM(CASE WHEN ${BEKLIYOR} OR (durum = 'onaylandi' AND odeme_zaman IS NOT NULL) THEN ${NET} END), 0) AS bekleyen,
      COALESCE(SUM(CASE WHEN aktarim IS NOT NULL THEN ${NET} END), 0) AS gonderilen FROM randevular WHERE astrolog_id = ?2`).bind(t, id),
  ]);
  return json({ hesap: iban.results[0] || null, ozet: ozet.results[0], liste: liste.results });
};

// PUT { iban, ad }
export const onRequestPut: UyeIslev = async ({ request, env, data }) => {
  const g = await govde(request), iban = ibanDuzelt(g.iban), ad = String(g.ad ?? '').trim().slice(0, 100), id = data.uye!.id;
  if (!(await env.DB.prepare('SELECT 1 FROM profiller WHERE uye_id = ?').bind(id).first())) return hata('Bu bölüm yalnızca onaylı astrologlar içindir', 403);
  if (!ibanGecerli(iban)) return hata('IBAN hatalı. TR ile başlayan 26 karakteri kontrol et.');
  if (!ad) return hata('Hesap sahibinin adını yaz');
  // onceki: değişikliği yönetici bir sonraki ödemede görsün diye saklanır, ödeme işaretlenince temizlenir.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO ibanlar (uye_id, iban, ad, zaman) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (uye_id) DO UPDATE SET
      onceki = CASE WHEN iban <> ?2 AND onceki = '' THEN iban WHEN onceki = ?2 THEN '' ELSE onceki END, zaman = CASE WHEN iban <> ?2 THEN ?4 ELSE zaman END, iban = ?2, ad = ?3`).bind(id, iban, ad, simdi()),
    kayitYaz(env, 'astrolog', 'Ödeme hesabı kaydedildi', id),
  ]);
  return json({ tamam: true });
};
