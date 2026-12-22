import { hata, json } from '../_lib/ortak';
import { BEKLIYOR, HAZIR, NET, randevuTazele } from '../_lib/randevu';
import { bagliMi, govde, kayitYaz, simdi, type UyeEnv } from '../_lib/uyelik';

// Tutarlar kuruş
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false });
  await randevuTazele(env);
  const t = simdi();
  const [ozet, astrologlar, hareketler, reklam] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT COALESCE(SUM(tutar), 0) AS tahsilat, COALESCE(SUM(iade), 0) AS iade, COALESCE(SUM(CASE WHEN durum <> 'onaylandi' THEN tutar - iade - ${NET} END), 0) AS platform,
      COALESCE(SUM(CASE WHEN aktarim IS NOT NULL THEN ${NET} END), 0) AS aktarilan, COALESCE(SUM(1 - deneme), 0) AS gercek FROM randevular WHERE odeme_zaman IS NOT NULL`),
    env.DB.prepare(`SELECT a.*, i.iban, i.ad AS ibanAd, i.zaman AS ibanZaman, i.onceki AS ibanOnceki FROM (SELECT astrolog_id AS id, MAX(astrolog_ad) AS ad,  COALESCE(SUM(CASE WHEN ${HAZIR} THEN ${NET} END), 0) AS hazir, COALESCE(SUM(${HAZIR}), 0) AS hazirAdet, COALESCE(SUM(CASE WHEN ${BEKLIYOR} THEN ${NET} END), 0) AS bekleyen
      FROM randevular WHERE odeme_zaman IS NOT NULL AND aktarim IS NULL GROUP BY astrolog_id HAVING hazir > 0 OR bekleyen > 0) a LEFT JOIN ibanlar i ON i.uye_id = a.id ORDER BY a.hazir DESC`).bind(t),
    env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, baslangic, durum, tutar, iade, ${NET} AS net, tutar - iade - ${NET} AS pay, odeme_zaman, aktarim, deneme FROM randevular WHERE odeme_zaman IS NOT NULL ORDER BY odeme_zaman DESC LIMIT 200`),
    env.DB.prepare('SELECT COALESCE(SUM(tutar - iade), 0) AS toplam FROM reklamlar WHERE odeme_zaman IS NOT NULL'),
  ]);
  return json({ bagli: true, ozet: { ...ozet.results[0], reklam: reklam.results[0].toplam }, astrologlar: astrologlar.results, hareketler: hareketler.results });
};

// POST { astrolog, toplam, iban } Hazır tutarların astroloğa gönderildiğini işaretler; kendisi para göndermez.
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const g = await govde(request), id = String(g.astrolog), t = simdi();
  if (!Number.isInteger(g.toplam) || g.toplam <= 0) return hata('Aktarılacak tutar yok');
  const hesap = await env.DB.prepare('SELECT iban FROM ibanlar WHERE uye_id = ?').bind(id).first<{ iban: string }>();
  if (!hesap) return hata('Astrolog henüz IBAN eklemedi', 409);
  if (g.iban !== hesap.iban) return hata('Astroloğun IBAN’ı bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  // Ekranda görülen toplam ile kayıtlardaki toplam aynı değilse hiçbir şey işaretlenmez.
  const r = await env.DB.prepare(`UPDATE randevular SET aktarim = ?1, surum = surum + 1 WHERE astrolog_id = ?2 AND ${HAZIR} AND (SELECT SUM(${NET}) FROM randevular WHERE astrolog_id = ?2 AND ${HAZIR}) = ?3 RETURNING id`).bind(t, id, g.toplam).all<{ id: string }>();
  if (!r.results.length) return hata('Tutar bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  await env.DB.batch([
    ...r.results.map((x) => kayitYaz(env, String(data.kullanici || 'yönetici'), 'Astroloğa gönderildi olarak işaretlendi', x.id)),
    env.DB.prepare(`UPDATE ibanlar SET onceki = '' WHERE uye_id = ? AND iban = ?`).bind(id, hesap.iban),
  ]);
  return json({ tamam: true, adet: r.results.length });
};
