import { ayarlariOku, bagliMi, semaHazirla, simdi, type UyeEnv } from '../_lib/uyelik';

// GET /vitrin/reklamlar -> ana sayfada yayındaki tanıtım videoları. Vitrinden kalkan astroloğun reklamı da görünmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return Response.json({ acik: false, fiyat: 0, liste: [] });
  await semaHazirla(env.DB);
  const r = await env.DB.prepare(`SELECT p.slug, p.ad, p.alan, p.foto, r.video, r.site, r.baglantilar FROM reklamlar r JOIN profiller p ON p.uye_id = r.uye_id
    WHERE r.durum = 'yayinda' AND r.bitis > ? AND p.goster = 1 ORDER BY r.baslangic DESC LIMIT 20`).bind(simdi()).all<Record<string, string>>();
  const { reklamAcik, kurallar } = await ayarlariOku(env);
  return Response.json({ acik: reklamAcik, fiyat: kurallar.reklamFiyat, liste: r.results.map((x) => ({ id: x.slug, ad: x.ad, alan: x.alan, foto: `/vitrin/dosya/${x.foto}`, video: `/vitrin/dosya/${x.video}`, site: x.site, baglantilar: JSON.parse(x.baglantilar) })) }, { headers: { 'cache-control': 'public, max-age=60' } });
};
