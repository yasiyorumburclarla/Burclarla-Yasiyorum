import { gecerliHizmetler, type Hizmet } from '../../src/uye/ortak';
import { bosSaatler, TUTMA_SURESI } from '../../src/uye/randevu';
import { hata, json } from '../_lib/ortak';
import type { Profil } from '../_lib/profil';
import { DOLU, doluSaatler, type Randevu, randevuTazele, takvimAl, uyeGorunumu } from '../_lib/randevu';
import { ayarlariOku, COK_DENEME, cokDeneme, govde, simdi, type UyeIslev } from '../_lib/uyelik';

export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const id = data.uye!.id;
  await randevuTazele(env);
  const r = await env.DB.prepare(`SELECT * FROM randevular WHERE (danisan_id = ?1 OR astrolog_id = ?1) AND durum <> 'suresi_doldu' AND NOT (astrolog_id = ?1 AND durum = 'odeme_bekliyor') ORDER BY baslangic DESC LIMIT 200`).bind(id).all<Randevu>();
  return json(r.results.map((x) => ({ ...uyeGorunumu(x, id), konu: '' })));
};

// POST { astrolog, tur, sure, fiyat, baslangic, konu, kosullar } Saati ödeme için kısa süre ayırır.
export const onRequestPost: UyeIslev = async ({ request, env, data }) => {
  const uye = data.uye!, g = await govde(request), t = simdi(), { kurallar: k, randevuAcik } = await ayarlariOku(env);
  if (!randevuAcik) return hata('Randevular henüz açılmadı', 403);
  if (await cokDeneme(env, `randevu:${uye.id}`, 20, 3600)) return COK_DENEME();
  if (env.RESEND_API_KEY && !uye.dogrulandi) return hata('Önce e-posta adresini doğrula');
  if (!uye.dogum_tarihi || !uye.dogum_saati || !uye.dogum_yeri) return hata('Önce hesabında doğum bilgilerini tamamla');
  if (!g.kosullar) return hata('Devam etmek için iptal koşullarını onayla');
  const p = await env.DB.prepare('SELECT * FROM profiller WHERE slug = ? AND goster = 1').bind(String(g.astrolog)).first<Profil>();
  if (!p) return hata('Astrolog bulunamadı', 404);
  if (p.uye_id === uye.id) return hata('Kendinden randevu alamazsın');
  const h = gecerliHizmetler(JSON.parse(p.hizmetler) as Hizmet[], k).find((x) => x.tur === g.tur && x.sure === g.sure);
  if (!h) return hata('Bu hizmet şu an sunulmuyor', 409);
  if (h.fiyat !== g.fiyat) return hata('Fiyat bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  // Danışanın yarım kalan önceki seçimi, yenisini engellemesin.
  await env.DB.prepare(`UPDATE randevular SET durum = 'suresi_doldu', surum = surum + 1 WHERE danisan_id = ? AND durum = 'odeme_bekliyor'`).bind(uye.id).run();
  const takvim = await takvimAl(env, p.uye_id), bas = Number(g.baslangic), bit = bas + h.sure * 60;
  if (!takvim || !bosSaatler(takvim, h.sure, await doluSaatler(env, p.uye_id), t).some((x) => x.saatler.includes(bas))) return hata('Bu saat artık boş değil. Başka bir saat seç.', 409);
  const id = crypto.randomUUID();
  // Çakışma denetimi ekleme ile aynı komutta yapılır; aynı saati iki kişi alamaz.
  const r = await env.DB.prepare(`INSERT INTO randevular (id, danisan_id, astrolog_id, danisan_ad, astrolog_ad, tur, sure, baslangic, bitis, durum, konu, tutma, tutar, komisyon, iptal_saat, gec_iade, itiraz_gun, olusturma)
    SELECT ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'odeme_bekliyor', ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?1
    WHERE NOT EXISTS (SELECT 1 FROM randevular WHERE ${DOLU} AND baslangic < ?10 AND bitis > ?9 AND (astrolog_id IN (?3, ?4) OR danisan_id IN (?3, ?4)))`)
    .bind(t, id, uye.id, p.uye_id, uye.ad, p.ad, h.tur, h.sure, bas, bit, String(g.konu ?? '').trim().slice(0, 1000), t + TUTMA_SURESI, h.fiyat * 100, k.komisyon, k.iptalSaat, k.gecIptalIade, k.itirazGun).run();
  if (!r.meta.changes) return hata('Bu saatte başka bir randevu var. Başka bir saat seç.', 409);
  return json({ id }, 201);
};
