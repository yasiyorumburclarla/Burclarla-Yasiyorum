import { trTarih } from '../../../src/uye/randevu';
import { hata, json } from '../../_lib/ortak';
import { astrologAyari, HAZIR, NET, randevuTazele, takvimAl } from '../../_lib/randevu';
import { ayBasi, ayEkle, gunBasi, SONUCLANDI } from '../../_lib/rapor';
import { ayarlariOku, bagliMi, govde, kayitYaz, simdi, type UyeEnv } from '../../_lib/uyelik';
import { astrologYorumlari } from '../../_lib/yorum';

const oku = async (env: UyeEnv, id: unknown) => (bagliMi(env)
  ? env.DB.prepare(`SELECT p.uye_id, p.slug, p.ad, p.alan, p.hizmetler, p.goster, p.olusturma, b.id AS basvuru, b.durum, b.degisiklik, b.guncelleme, b.ic_not, u.email FROM profiller p JOIN basvurular b ON b.uye_id = p.uye_id JOIN uyeler u ON u.id = p.uye_id WHERE p.uye_id = ?`).bind(String(id)).first<any>()
  : null);

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const p = await oku(env, params.id);
  if (!p) return hata('Astrolog bulunamadı', 404);
  await randevuTazele(env);
  const t = simdi(), bugun = trTarih(t), bas = gunBasi(ayBasi(bugun)), bit = gunBasi(ayEkle(ayBasi(bugun), 1));
  const [[ay, hazir, son, yaklasan], ayar, { kurallar }, takvim, yorum] = await Promise.all([
    env.DB.batch<any>([
      env.DB.prepare(`SELECT COALESCE(SUM(durum = 'tamamlandi'), 0) AS gorusme, COALESCE(SUM(durum LIKE 'iptal%'), 0) AS iptal, COALESCE(SUM(${NET}), 0) AS kazanc FROM randevular WHERE astrolog_id = ? AND ${SONUCLANDI} AND baslangic >= ? AND baslangic < ?`).bind(p.uye_id, bas, bit),
      env.DB.prepare(`SELECT COUNT(*) AS adet, COALESCE(SUM(${NET}), 0) AS toplam FROM randevular WHERE astrolog_id = ?2 AND ${HAZIR}`).bind(t, p.uye_id),
      env.DB.prepare(`SELECT id, danisan_ad, tur, sure, baslangic, durum, tutar, sorun_durum FROM randevular WHERE astrolog_id = ? AND durum <> 'suresi_doldu' ORDER BY baslangic DESC LIMIT 10`).bind(p.uye_id),
      env.DB.prepare(`SELECT COUNT(*) AS adet FROM randevular WHERE astrolog_id = ? AND durum = 'onaylandi' AND baslangic > ?`).bind(p.uye_id, t),
    ]),
    astrologAyari(env, p.uye_id), ayarlariOku(env), takvimAl(env, p.uye_id), astrologYorumlari(env, p.uye_id),
  ]);
  return json({
    ...p, hizmetler: JSON.parse(p.hizmetler), ayar, genelKomisyon: kurallar.komisyon, sureler: kurallar.sureler, acikHizmetler: kurallar.acikHizmetler,
    takvim: takvim && { ...takvim, kapali: takvim.kapali.filter((x) => x >= bugun) }, puan: yorum.puan, ay: ay.results[0], hazir: hazir.results[0], randevular: son.results, yaklasan: yaklasan.results[0].adet,
  });
};

// POST { goster, one_cikan, randevu, komisyon } Komisyon boşsa genel oran geçerli olur. Değişiklik yalnızca yeni randevulara uygulanır.
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data }) => {
  const p = await oku(env, params.id);
  if (!p) return hata('Astrolog bulunamadı', 404);
  const g = await govde(request), bos = g.komisyon === null || g.komisyon === '' || g.komisyon === undefined, komisyon = bos ? null : Number(g.komisyon);
  if (komisyon !== null && (!Number.isInteger(komisyon) || komisyon < 0 || komisyon > 90)) return hata('Komisyon 0 ile 90 arasında tam sayı olmalı');
  if (g.goster && p.durum !== 'onaylandi') return hata('Askıdaki profil vitrinde gösterilemez. Önce askıdan çıkar.', 409);
  const eski = await astrologAyari(env, p.uye_id), yeni = { goster: g.goster ? 1 : 0, one_cikan: g.one_cikan ? 1 : 0, randevu: g.randevu ? 1 : 0 };
  const oran = (k: number | null) => (k === null ? 'genel oran' : `%${k}`);
  const degisen = [
    yeni.goster !== p.goster && (yeni.goster ? 'vitrinde gösterildi' : 'vitrinden gizlendi'), yeni.one_cikan !== eski.one_cikan && (yeni.one_cikan ? 'öne çıkarıldı' : 'öne çıkarma kapatıldı'),
    yeni.randevu !== eski.randevu && (yeni.randevu ? 'yeni randevuya açıldı' : 'yeni randevuya kapatıldı'), komisyon !== eski.komisyon && `komisyon ${oran(eski.komisyon)} yerine ${oran(komisyon)}`,
  ].filter(Boolean);
  if (!degisen.length) return json({ tamam: true });
  await env.DB.batch([
    env.DB.prepare('INSERT INTO astrolog_ayar VALUES (?1, ?2, ?3, ?4) ON CONFLICT (uye_id) DO UPDATE SET one_cikan = ?2, randevu = ?3, komisyon = ?4').bind(p.uye_id, yeni.one_cikan, yeni.randevu, komisyon),
    env.DB.prepare('UPDATE profiller SET goster = ? WHERE uye_id = ?').bind(yeni.goster, p.uye_id),
    kayitYaz(env, String(data.kullanici || 'yönetici'), `Astrolog ayarı: ${degisen.join(', ')}`, p.uye_id),
  ]);
  return json({ tamam: true });
};
