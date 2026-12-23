import { SITE_DURUM } from '../../src/uye/site-kampanyasi';
import { hata, json } from '../_lib/ortak';
import { siteKampanyasiOku } from '../_lib/site-kampanyasi';
import { bagliMi, govde, kayitYaz, type UyeEnv } from '../_lib/uyelik';

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  const [kampanya, r] = await Promise.all([
    siteKampanyasiOku(env),
    env.DB.prepare(`SELECT s.uye_id AS id, u.ad, u.email, s.telefon, s.alan_adi, s.mesaj, s.fiyat, s.durum, s.olusturma FROM site_talepleri s JOIN uyeler u ON u.id = s.uye_id ORDER BY s.durum = 'yeni' DESC, s.olusturma DESC LIMIT 300`).all(),
  ]);
  return json({ bagli: true, kampanya, liste: r.results });
};

// { eylem: 'durum', id, durum } ya da { eylem: 'kampanya', acik, fiyat, normalFiyat, bitis }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const g = await govde(request), kim = String(data.kullanici || 'yönetici');
  if (g.eylem === 'durum') {
    if (!Object.hasOwn(SITE_DURUM, String(g.durum))) return hata('Geçersiz durum');
    const r = await env.DB.prepare('UPDATE site_talepleri SET durum = ? WHERE uye_id = ?').bind(g.durum, String(g.id)).run();
    if (!r.meta.changes) return hata('Talep bulunamadı', 404);
    await kayitYaz(env, kim, `Web sitesi talebi: ${SITE_DURUM[g.durum as keyof typeof SITE_DURUM]}`, String(g.id)).run();
    return json({ tamam: true });
  }
  if (g.eylem !== 'kampanya') return hata('Geçersiz işlem');
  const fiyat = Number(g.fiyat), normalFiyat = Number(g.normalFiyat), bitis = String(g.bitis ?? ''), d = new Date(`${bitis}T00:00:00Z`);
  if ([fiyat, normalFiyat].some((f) => !Number.isInteger(f) || f < 1 || f > 1000000)) return hata('Fiyatları kontrol et');
  if (normalFiyat <= fiyat) return hata('Normal fiyat kampanya fiyatından yüksek olmalı');
  if (!/^20\d\d-\d\d-\d\d$/.test(bitis) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== bitis) return hata('Son günü kontrol et');
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO ayarlar VALUES ('site_kampanyasi', ?1) ON CONFLICT (anahtar) DO UPDATE SET deger = ?1`).bind(JSON.stringify({ acik: g.acik === true, fiyat, normalFiyat, bitis })),
    kayitYaz(env, kim, 'Web sitesi kampanyası güncellendi', 'ayarlar'),
  ]);
  return json({ tamam: true });
};
