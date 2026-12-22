import { BAGLANTILAR, type BaglantiTuru, baglantilariTemizle, METIN_SURUMU, siteOku } from '../../../src/uye/ortak';
import { type Havale, havaleAyari, havaleEkle, havaleGorunumu } from '../../_lib/havale';
import { hata, json } from '../../_lib/ortak';
import { type Reklam, reklamTazele, YER_TUTAN } from '../../_lib/reklam';
import { ayarlariOku, COK_DENEME, cokDeneme, govde, simdi, type UyeIslev } from '../../_lib/uyelik';

export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const id = data.uye!.id, t = simdi();
  await reklamTazele(env);
  const [r, profil, yer, video] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT * FROM reklamlar WHERE uye_id = ? AND (durum <> 'suresi_doldu' OR EXISTS (SELECT 1 FROM havaleler h WHERE h.hedef = reklamlar.id AND h.durum = 'bekliyor' AND h.bildirim IS NOT NULL)) ORDER BY olusturma DESC LIMIT 20`).bind(id),
    env.DB.prepare('SELECT baglantilar, goster FROM profiller WHERE uye_id = ?').bind(id),
    env.DB.prepare(`SELECT COUNT(*) AS n, MIN(CASE WHEN durum = 'yayinda' THEN bitis END) AS ilk FROM reklamlar WHERE ${YER_TUTAN}`).bind(t),
    env.DB.prepare(`SELECT id FROM belgeler WHERE uye_id = ? AND tur = 'reklam' AND id NOT IN (SELECT video FROM reklamlar WHERE durum <> 'suresi_doldu') ORDER BY olusturma DESC LIMIT 1`).bind(id),
  ]);
  const son = await env.DB.prepare(`SELECT * FROM havaleler WHERE uye_id = ? AND tur = 'reklam' AND olusturma > ? ORDER BY olusturma DESC LIMIT 1`).bind(id, t - 14 * 86400).first<Havale>();
  return json({
    havale: await havaleGorunumu(env, son, true), profil: Boolean(profil.results[0]?.goster), baglantilar: JSON.parse(profil.results[0]?.baglantilar || '{}'), dolu: yer.results[0].n, ilkBosalma: yer.results[0].ilk, video: video.results[0]?.id || null,
    liste: (r.results as Reklam[]).map(({ uye_id, ...x }) => ({ ...x, baglantilar: JSON.parse(x.baglantilar) })),
  });
};

// POST { video, site, baglantilar, fiyat, kosullar } Ana sayfadaki yeri ödeme için kısa süre ayırır.
export const onRequestPost: UyeIslev = async ({ request, env, data }) => {
  const uye = data.uye!, g = await govde(request), t = simdi(), { kurallar: k, reklamAcik } = await ayarlariOku(env);
  if (!reklamAcik) return hata('Video reklamları şu an kapalı', 403);
  if (await cokDeneme(env, `reklam:${uye.id}`, 20, 3600)) return COK_DENEME();
  const p = await env.DB.prepare('SELECT ad FROM profiller WHERE uye_id = ? AND goster = 1').bind(uye.id).first<{ ad: string }>();
  if (!p) return hata('Reklam vermek için profilinin onaylı ve vitrinde olması gerekir', 403);
  if (!g.kosullar) return hata('Devam etmek için kutuyu işaretle');
  if (g.fiyat !== k.reklamFiyat) return hata('Ücret bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  const site = siteOku(g.site);
  if (site === null) return hata('Web sitesi adresi geçersiz. WhatsApp ve Telegram bağlantısı eklenemez.');
  const baglantilar = baglantilariTemizle(g.baglantilar);
  for (const [t, [ad]] of Object.entries(BAGLANTILAR)) if (g.baglantilar?.[t] && !baglantilar[t as BaglantiTuru]) return hata(`${ad} bağlantısı geçersiz`);
  if (!(await env.DB.prepare(`SELECT 1 FROM belgeler WHERE id = ? AND uye_id = ? AND tur = 'reklam'`).bind(String(g.video), uye.id).first())) return hata('Önce videonu yükle');
  await env.DB.batch([
    env.DB.prepare(`UPDATE havaleler SET durum = 'vazgecti' WHERE uye_id = ?1 AND tur = 'reklam' AND durum = 'bekliyor' AND bildirim IS NULL`).bind(uye.id),
    env.DB.prepare(`UPDATE reklamlar SET durum = 'suresi_doldu', surum = surum + 1 WHERE uye_id = ?1 AND durum = 'odeme_bekliyor' AND id IN (SELECT hedef FROM havaleler WHERE uye_id = ?1 AND durum = 'vazgecti')`).bind(uye.id),
  ]);
  const havale = await havaleAyari(env);
  const id = crypto.randomUUID();
  // Yer sınırı ve "astrolog başına bir reklam" kuralı ekleme ile aynı komutta denetlenir.
  const r = await env.DB.prepare(`INSERT INTO reklamlar (id, uye_id, ad, video, site, baglantilar, durum, tutma, tutar, gun, beyan, olusturma)
    SELECT ?2, ?3, ?4, ?5, ?6, ?7, 'odeme_bekliyor', ?8, ?9, ?10, ?11, ?1
    WHERE (SELECT COUNT(*) FROM reklamlar WHERE ${YER_TUTAN}) < ?12 AND NOT EXISTS (SELECT 1 FROM reklamlar WHERE uye_id = ?3 AND ${YER_TUTAN})`)
    .bind(t, id, uye.id, p.ad, String(g.video), site, JSON.stringify(baglantilar), t + havale.saat * 3600, k.reklamFiyat * 100, k.reklamGun, METIN_SURUMU, k.reklamEnCok).run();
  if (!r.meta.changes) return hata('Şu an yer yok ya da zaten bir reklamın var.', 409);
  await havaleEkle(env, 'reklam', id, uye.id, p.ad, k.reklamFiyat * 100, havale.deneme, t).run();
  return json({ id }, 201);
};
