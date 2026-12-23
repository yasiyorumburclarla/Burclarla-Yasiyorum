import { trTarih } from '../../src/uye/randevu';
import { HAVALE_TABLOSU, IADE_BORCU } from '../_lib/havale';
import { json } from '../_lib/ortak';
import { HAZIR, NET, randevuTazele } from '../_lib/randevu';
import { ayBasi, ayEkle, donem, gunBasi } from '../_lib/rapor';
import { reklamTazele } from '../_lib/reklam';
import { bagliMi, simdi, type UyeEnv } from '../_lib/uyelik';

// Genel bakış: yöneticiyi bekleyen işler, bugünkü randevular ve bu ayın toplamları
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false });
  await Promise.all([randevuTazele(env), reklamTazele(env)]);
  const t = simdi(), bugun = trTarih(t), gun = gunBasi(bugun), ay = gunBasi(ayBasi(bugun)), sonrakiAy = gunBasi(ayEkle(ayBasi(bugun), 1));
  const [havale, iade, sorun, basvuru, reklam, aktarim, randevular, uye, site] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT COUNT(*) AS adet, SUM(h.tutar) AS toplam, MIN(h.bildirim) AS ilk FROM havaleler h WHERE h.durum = 'bekliyor' AND h.bildirim IS NOT NULL`),
    env.DB.prepare(`SELECT COUNT(*) AS adet, SUM(${IADE_BORCU}) AS toplam FROM ${HAVALE_TABLOSU} WHERE ${IADE_BORCU} > 0`),
    env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, sorun_kim, (SELECT MAX(zaman) FROM kayitlar k WHERE k.hedef = r.id AND k.eylem = 'Sorun bildirildi') AS ilk, COUNT(*) OVER () AS adet FROM randevular r WHERE sorun_durum = 'acik' ORDER BY ilk LIMIT 1`),
    env.DB.prepare(`SELECT id, json_extract(alanlar, '$.adSoyad') AS ad, guncelleme / 1000 AS ilk, COUNT(*) OVER () AS adet FROM basvurular WHERE durum IN ('gonderildi', 'incelemede') OR (durum = 'onaylandi' AND degisiklik = 1) ORDER BY guncelleme LIMIT 1`),
    env.DB.prepare(`SELECT ad, tutar, odeme_zaman AS ilk, COUNT(*) OVER () AS adet FROM reklamlar WHERE durum = 'incelemede' ORDER BY odeme_zaman LIMIT 1`),
    env.DB.prepare(`SELECT COUNT(DISTINCT astrolog_id) AS adet, SUM(${NET}) AS toplam FROM randevular WHERE ${HAZIR}`).bind(t),
    env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, tur, sure, baslangic, bitis, durum, sorun_durum FROM randevular WHERE baslangic >= ? AND baslangic < ? AND durum IN ('onaylandi', 'tamamlandi', 'gelmedi_danisan', 'gelmedi_astrolog') ORDER BY baslangic LIMIT 50`).bind(gun, gun + 86400),
    env.DB.prepare('SELECT COUNT(*) AS adet FROM uyeler WHERE olusturma >= ?').bind(ay),
    env.DB.prepare(`SELECT u.ad, s.olusturma AS ilk, COUNT(*) OVER () AS adet FROM site_talepleri s JOIN uyeler u ON u.id = s.uye_id WHERE s.durum = 'yeni' ORDER BY s.olusturma LIMIT 1`),
  ]);
  return json({
    bagli: true, simdi: t, havale: havale.results[0], iade: iade.results[0], sorun: sorun.results[0] ?? null, basvuru: basvuru.results[0] ?? null, reklam: reklam.results[0] ?? null, aktarim: aktarim.results[0], site: site.results[0] ?? null,
    randevular: randevular.results, ay: { ...(await donem(env, ay, sonrakiAy)), yeniUye: uye.results[0].adet },
  });
};
