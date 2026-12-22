import { json } from '../_lib/ortak';
import { randevuTazele } from '../_lib/randevu';
import { bagliMi, type UyeEnv } from '../_lib/uyelik';

// Sorun bildirilen randevular. Ayrıntı ve karar: /api/randevu/[id]
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  await randevuTazele(env);
  const r = await env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, sorun, sorun_kim, sorun_durum, baslangic, tutar, iade, (SELECT MAX(zaman) FROM kayitlar k WHERE k.hedef = r.id AND k.eylem = 'Sorun bildirildi') AS bildirim
    FROM randevular r WHERE sorun_durum <> '' ORDER BY sorun_durum = 'acik' DESC, bildirim DESC LIMIT 200`).all();
  return json({ bagli: true, liste: r.results });
};
