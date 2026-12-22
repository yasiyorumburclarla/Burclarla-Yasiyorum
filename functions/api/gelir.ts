import { hata, json } from '../_lib/ortak';
import { NET, randevuTazele } from '../_lib/randevu';
import { ayBasi, ayEkle, donem, ertesiGun, gunBasi, SONUCLANDI, tarihMi, TOPLAMLAR } from '../_lib/rapor';
import { bagliMi, type UyeEnv } from '../_lib/uyelik';

// GET /api/gelir?bas=YYYY-MM-DD&bit=YYYY-MM-DD (ikisi de dahil). dokum=1 ile Excel için tek tek satırlar döner.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!bagliMi(env)) return json({ bagli: false });
  const p = new URL(request.url).searchParams, bas = p.get('bas'), bit = p.get('bit');
  if (!tarihMi(bas) || !tarihMi(bit) || bas > bit) return hata('Tarihleri kontrol et. Başlangıç bitişten sonra olamaz.');
  await randevuTazele(env);
  const a = gunBasi(bas), z = gunBasi(ertesiGun(bit)), ARALIK = `${SONUCLANDI} AND baslangic >= ?1 AND baslangic < ?2`;
  if (p.get('dokum')) {
    const [r, k] = await env.DB.batch<any>([
      env.DB.prepare(`SELECT baslangic AS zaman, (SELECT kod FROM havaleler h WHERE h.hedef = randevular.id) AS kod, danisan_ad, astrolog_ad, tur, sure, durum, tutar, iade, tutar - iade - ${NET} AS komisyon, ${NET} AS net, aktarim, deneme FROM randevular WHERE ${ARALIK} ORDER BY baslangic LIMIT 10000`).bind(a, z),
      env.DB.prepare('SELECT odeme_zaman AS zaman, (SELECT kod FROM havaleler h WHERE h.hedef = reklamlar.id) AS kod, ad, tutar, iade, deneme FROM reklamlar WHERE odeme_zaman >= ? AND odeme_zaman < ? ORDER BY odeme_zaman LIMIT 10000').bind(a, z),
    ]);
    return json({ randevular: r.results, reklamlar: k.results });
  }
  // Tek ay içindeki aralık, bir önceki ayın aynı günleriyle kıyaslanır.
  const tekAy = bas.slice(0, 7) === bit.slice(0, 7), tamAy = tekAy && bas === ayBasi(bas) && ertesiGun(bit).slice(0, 7) !== bit.slice(0, 7);
  const oncekiBas = ayEkle(bas, -1), oncekiBit = tamAy ? gunBasi(ayBasi(bas)) : gunBasi(ertesiGun(ayEkle(bit, -1)));
  const ilkAy = ayEkle(ayBasi(bit), -5);
  const [ozet, onceki, [hizmet, astrolog, neden, aylar]] = await Promise.all([
    donem(env, a, z), tekAy ? donem(env, gunBasi(oncekiBas), oncekiBit) : null,
    env.DB.batch<any>([
      env.DB.prepare(`SELECT tur, SUM(tutar - iade) AS odeme FROM randevular WHERE ${ARALIK} GROUP BY tur HAVING odeme > 0 ORDER BY odeme DESC`).bind(a, z),
      env.DB.prepare(`SELECT astrolog_id AS id, MAX(astrolog_ad) AS ad, ${TOPLAMLAR} FROM randevular WHERE ${ARALIK} GROUP BY astrolog_id ORDER BY odeme DESC LIMIT 200`).bind(a, z),
      env.DB.prepare(`SELECT durum, SUM(iade) AS toplam, COUNT(*) AS adet FROM randevular WHERE ${ARALIK} AND iade > 0 GROUP BY durum ORDER BY adet DESC LIMIT 1`).bind(a, z),
      env.DB.prepare(`SELECT strftime('%Y-%m', baslangic + 10800, 'unixepoch') AS ay, SUM(tutar - iade) AS odeme, SUM(tutar - iade - ${NET}) AS komisyon FROM randevular WHERE ${ARALIK} GROUP BY ay`).bind(gunBasi(ilkAy), gunBasi(ayEkle(ayBasi(bit), 1))),
    ]),
  ]);
  return json({
    bagli: true, ozet, onceki, tamAy, hizmet: hizmet.results, astrologlar: astrolog.results, iadeNedeni: neden.results[0] ?? null,
    aylar: Array.from({ length: 6 }, (_, i) => { const ay = ayEkle(ilkAy, i).slice(0, 7); return aylar.results.find((x: any) => x.ay === ay) || { ay, odeme: 0, komisyon: 0 }; }),
  });
};
