import { ALAN_ADI, kampanyaSuruyor, type SiteTalebi } from '../../src/uye/site-kampanyasi';
import { hata, json } from '../_lib/ortak';
import { astrologMu, siteKampanyasiOku } from '../_lib/site-kampanyasi';
import { COK_DENEME, cokDeneme, govde, kayitYaz, simdi, type UyeEnv, type UyeIslev, yoneticiyeHaber } from '../_lib/uyelik';

const talepOku = (env: UyeEnv, id: string) => env.DB.prepare('SELECT telefon, alan_adi, mesaj, fiyat, durum, olusturma FROM site_talepleri WHERE uye_id = ?').bind(id).first<SiteTalebi>();

export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const uye = data.uye!;
  if (!(await astrologMu(env, uye))) return json({ kampanya: null, talep: null, telefon: '' });
  const [k, talep, b] = await Promise.all([
    siteKampanyasiOku(env), talepOku(env, uye.id),
    env.DB.prepare(`SELECT json_extract(alanlar, '$.telefon') AS telefon FROM basvurular WHERE uye_id = ?`).bind(uye.id).first<{ telefon: string | null }>(),
  ]);
  return json({ kampanya: kampanyaSuruyor(k) ? { fiyat: k.fiyat, normalFiyat: k.normalFiyat, bitis: k.bitis } : null, talep, telefon: b?.telefon || '' });
};

// Talebi kaydeder. Yönetici henüz aramadıysa aynı form talebi günceller; ilk fiyat korunur.
export const onRequestPost: UyeIslev = async ({ request, env, data, waitUntil }) => {
  const uye = data.uye!;
  if (!(await astrologMu(env, uye))) return hata('Bu kampanya yalnızca astrologlar için', 403);
  const g = await govde(request), k = await siteKampanyasiOku(env), eski = await talepOku(env, uye.id);
  if (!eski && !kampanyaSuruyor(k)) return hata('Kampanya sona erdi', 403);
  const telefon = String(g.telefon ?? '').trim().slice(0, 20), rakam = telefon.replace(/\D/g, '').length;
  if (rakam < 10 || rakam > 15) return hata('Telefon numaranı kontrol et');
  if (!Object.hasOwn(ALAN_ADI, String(g.alanAdi))) return hata('Alan adın olup olmadığını seç');
  if (await cokDeneme(env, `site-talebi:${uye.id}`, 10, 3600)) return COK_DENEME();
  const r = await env.DB.prepare(`INSERT INTO site_talepleri (uye_id, telefon, alan_adi, mesaj, fiyat, durum, olusturma) VALUES (?1, ?2, ?3, ?4, ?5, 'yeni', ?6)
    ON CONFLICT (uye_id) DO UPDATE SET telefon = ?2, alan_adi = ?3, mesaj = ?4 WHERE durum = 'yeni'`)
    .bind(uye.id, telefon, String(g.alanAdi), String(g.mesaj ?? '').trim().slice(0, 1000), k.fiyat, simdi()).run();
  if (!r.meta.changes) return hata('Talebin işleme alındı, buradan değiştirilemez', 409);
  if (!eski) {
    await kayitYaz(env, 'üye', 'Web sitesi istendi', uye.id).run();
    waitUntil(yoneticiyeHaber(env, new URL(request.url).origin, 'Yeni web sitesi talebi var', 'siteler'));
  }
  return json({ talep: await talepOku(env, uye.id) }, eski ? 200 : 201);
};
