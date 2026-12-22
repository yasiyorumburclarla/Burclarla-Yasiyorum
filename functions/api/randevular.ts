import { json } from '../_lib/ortak';
import { randevuTazele } from '../_lib/randevu';
import { ayarlariOku, bagliMi, type UyeEnv } from '../_lib/uyelik';

// Danışanın notu ve doğum bilgileri yöneticiye gönderilmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  await randevuTazele(env);
  const [r, a] = await Promise.all([
    env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, tur, sure, baslangic, bitis, durum, tutar, iade, deneme, sorun_durum FROM randevular WHERE durum <> 'suresi_doldu' ORDER BY sorun_durum = 'acik' DESC, baslangic DESC LIMIT 300`).all(),
    ayarlariOku(env),
  ]);
  return json({ bagli: true, acik: a.randevuAcik, liste: r.results });
};
