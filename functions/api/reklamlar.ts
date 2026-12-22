import { json } from '../_lib/ortak';
import { type Reklam, reklamTazele } from '../_lib/reklam';
import { ayarlariOku, bagliMi, type UyeEnv } from '../_lib/uyelik';

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  await reklamTazele(env);
  const [r, { reklamAcik, kurallar }] = await Promise.all([
    env.DB.prepare(`SELECT id, ad, video, site, baglantilar, durum, tutar, gun, odeme_zaman, deneme, iade, baslangic, bitis, mesaj, surum FROM reklamlar WHERE odeme_zaman IS NOT NULL ORDER BY durum = 'incelemede' DESC, durum = 'yayinda' DESC, odeme_zaman DESC LIMIT 100`).all<Reklam>(),
    ayarlariOku(env),
  ]);
  return json({ bagli: true, acik: reklamAcik, enCok: kurallar.reklamEnCok, liste: r.results.map((x) => ({ ...x, baglantilar: JSON.parse(x.baglantilar) })) });
};
