import { bosSaatler } from '../../src/uye/randevu';
import { hata, json } from '../_lib/ortak';
import { type Profil, profilAc } from '../_lib/profil';
import { astrologAyari, doluSaatler, takvimAl } from '../_lib/randevu';
import { ayarlariOku, bagliMi, semaHazirla, simdi, type UyeEnv } from '../_lib/uyelik';

// GET /vitrin/musaitlik?astrolog=<ad>&sure=30 -> astroloğun kartı, hizmetleri ve boş saatleri. Dolu saatlerin nedeni söylenmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!bagliMi(env)) return hata('Randevular henüz açılmadı', 503);
  await semaHazirla(env.DB);
  const q = new URL(request.url).searchParams, sure = Number(q.get('sure'));
  const [{ kurallar, randevuAcik }, satir] = await Promise.all([ayarlariOku(env), env.DB.prepare('SELECT * FROM profiller WHERE slug = ? AND goster = 1').bind(String(q.get('astrolog'))).first<Profil>()]);
  if (!satir) return hata('Astrolog bulunamadı', 404);
  const { ad, alan, foto, hizmetler } = profilAc(satir, kurallar);
  const takvim = randevuAcik && kurallar.sureler.includes(sure) && (await astrologAyari(env, satir.uye_id)).randevu ? await takvimAl(env, satir.uye_id) : null;
  const gunler = takvim ? bosSaatler(takvim, sure, await doluSaatler(env, satir.uye_id), simdi()) : [];
  return json({ acik: randevuAcik, ad, alan, foto, hizmetler, gunler });
};
