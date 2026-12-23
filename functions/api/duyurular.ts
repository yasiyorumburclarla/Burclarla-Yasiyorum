import { BURCLAR } from '../../src/data/burclar';
import { BASLIK_EN_UZUN, BILDIRIM_TURLERI, DUYURU_TURLERI, METIN_EN_UZUN } from '../../src/uygulama/bildirim-turleri';
import { type Duyuru, duyuruIlerlet, HEDEF } from '../_lib/duyuru';
import { hata, json } from '../_lib/ortak';
import { bagliMi, govde, kayitYaz, rastgele, simdi, type UyeEnv } from '../_lib/uyelik';

// GET: kaç telefon neye izin vermiş ve son duyurular. Kimin izin verdiği dönmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false });
  const [s, b, l] = await env.DB.batch<any>([
    env.DB.prepare('SELECT COUNT(*) AS cihaz, COALESCE(SUM(randevu AND uye_id IS NOT NULL), 0) AS randevu, COALESCE(SUM(haftalik), 0) AS haftalik, COALESCE(SUM(tanitim), 0) AS tanitim FROM aboneler'),
    env.DB.prepare(`SELECT burc, SUM(haftalik) AS haftalik, SUM(tanitim) AS tanitim FROM aboneler WHERE burc <> '' GROUP BY burc`),
    env.DB.prepare('SELECT id, tur, burc, baslik, metin, adres, durum, hedef, giden, olusturma FROM duyurular ORDER BY olusturma DESC LIMIT 30'),
  ]);
  return json({ bagli: true, sayi: s.results[0], burclar: Object.fromEntries(b.results.map((x) => [x.burc, x])), liste: l.results });
};

// POST { eylem: 'gonder', tur, burc, baslik, metin, adres, hedef } | { eylem: 'ilerlet' } | { eylem: 'durdur', id }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı henüz bağlanmadı', 503);
  const g = await govde(request), DB = env.DB, kim = String(data.kullanici || 'yönetici'), t = simdi();
  if (g.eylem === 'ilerlet') return json({ devam: await duyuruIlerlet(env) });
  if (g.eylem === 'durdur') {
    const s = await DB.prepare(`UPDATE duyurular SET durum = 'durduruldu' WHERE id = ? AND durum = 'gidiyor'`).bind(String(g.id)).run();
    if (!s.meta.changes) return hata('Bu duyuru zaten gönderildi', 409);
    await kayitYaz(env, kim, 'Bildirim gönderimi durduruldu', 'duyuru').run();
    return json({ tamam: true });
  }
  if (g.eylem !== 'gonder') return hata('Bilinmeyen işlem');
  const baslik = String(g.baslik ?? '').trim(), metin = String(g.metin ?? '').trim(), adres = String(g.adres ?? ''), burc = String(g.burc ?? '');
  if (!DUYURU_TURLERI.includes(g.tur)) return hata('Türü seç');
  if (!baslik || baslik.length > BASLIK_EN_UZUN) return hata(`Başlık yaz, en fazla ${BASLIK_EN_UZUN} karakter`);
  if (!metin || metin.length > METIN_EN_UZUN) return hata(`Metin yaz, en fazla ${METIN_EN_UZUN} karakter`);
  if (!/^\/(?![/\\])[\x21-\x7e]{0,200}$/.test(adres)) return hata('Açılacak sayfa sitedeki bir adres olmalı, örneğin /burcum/');
  if (burc && !BURCLAR.some((b) => b.slug === burc)) return hata('Bilinmeyen burç');
  const h = await DB.prepare(`SELECT COUNT(*) AS n, COALESCE(MAX(no), 0) AS son FROM aboneler WHERE ${HEDEF(g.tur)}`).bind(burc).first<{ n: number; son: number }>();
  if (!h!.n) return hata('Bu seçime uyan, izin vermiş telefon yok');
  // Yönetici gördüğü sayıya onay verir; bu arada belirgin değiştiyse yeniden sorulur.
  if (Math.abs(h!.n - Number(g.hedef)) > Math.max(5, h!.n * 0.1)) return hata(`Alıcı sayısı değişti, şu an ${h!.n} telefon. Yeniden onayla.`, 409);
  const id = rastgele(8);
  const s = await DB.prepare(`INSERT INTO duyurular SELECT ?1, ?2, ?3, ?4, ?5, ?6, 'gidiyor', 0, ?7, ?8, 0, ?9
    WHERE NOT EXISTS (SELECT 1 FROM duyurular WHERE durum = 'gidiyor' OR (baslik = ?4 AND metin = ?5 AND burc = ?3 AND olusturma > ?9 - 3600))`)
    .bind(id, g.tur, burc, baslik, metin, adres, h!.son, h!.n, t).run();
  if (!s.meta.changes) return hata('Aynı duyuru son bir saatte gönderildi ya da başka bir gönderim sürüyor.', 409);
  await kayitYaz(env, kim, `Bildirim gönderildi (${BILDIRIM_TURLERI[g.tur as Duyuru['tur']].ad}), ${h!.n} telefon`, 'duyuru').run();
  return json({ id }, 201);
};
