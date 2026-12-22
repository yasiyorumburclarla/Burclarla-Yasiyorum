import { basvuruEksikleri, basvuruTemizle, BOS_BASVURU, DUZENLENEBILIR, type Durum, METIN_SURUMU } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { ayarlariOku, belgeleriAl, govde, kayitYaz, simdi, type UyeEnv, type UyeIslev, yoneticiyeHaber } from '../_lib/uyelik';

type Satir = { id: string; durum: Durum; alanlar: string; degisiklik: number; mesaj: string; gonderme: number | null; guncelleme: number };
const oku = (env: UyeEnv, uyeId: string) => env.DB.prepare('SELECT * FROM basvurular WHERE uye_id = ?').bind(uyeId).first<Satir>();

export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const id = data.uye!.id;
  const [b, belgeler, profil] = await Promise.all([
    oku(env, id), belgeleriAl(env, id),
    env.DB.prepare('SELECT slug, goster, foto, video FROM profiller WHERE uye_id = ?').bind(id).first<{ slug: string; goster: number; foto: string; video: string | null }>(),
  ]);
  return json({
    durum: b?.durum || null, alanlar: b ? JSON.parse(b.alanlar) : { ...BOS_BASVURU, gorunenAd: data.uye!.ad }, degisiklik: Boolean(b?.degisiklik),
    mesaj: b?.mesaj || '', gonderme: b?.gonderme || null, profil: profil && { slug: profil.slug, goster: Boolean(profil.goster) },
    belgeler: belgeler.filter((x) => x.tur !== 'reklam').map(({ id, tur, ad, mime, boyut }) => ({ id, tur, ad, mime, boyut, yayinda: id === profil?.foto || id === profil?.video })),
  });
};

// { alanlar, gonder?, beyanlar? } Taslağı kaydeder; gonder: true ise incelemeye yollar.
export const onRequestPut: UyeIslev = async ({ request, env, data, waitUntil }) => {
  const uye = data.uye!, g = await govde(request), alanlar = basvuruTemizle(g.alanlar), ayar = await ayarlariOku(env);
  const b = await oku(env, uye.id);
  if (!ayar.basvuruAcik && b?.durum !== 'onaylandi' && b?.durum !== 'ek_belge') return hata('Astrolog başvuruları şu an kapalı', 403);
  if (b && !DUZENLENEBILIR.includes(b.durum)) return hata('Başvurun incelenirken değiştirilemez', 409);
  let durum: Durum = b?.durum || 'taslak', degisiklik = b?.degisiklik || 0, gonderme = b?.gonderme ?? null, beyan: string | null = null;
  if (g.gonder) {
    if (env.RESEND_API_KEY && !uye.dogrulandi) return hata('Önce e-posta adresini doğrula');
    const eksik = basvuruEksikleri(alanlar, await belgeleriAl(env, uye.id), ayar.kurallar);
    if (eksik.length) return json({ hata: 'Başvuruda eksikler var', eksikler: eksik }, 422);
    if (!g.beyanlar?.dogruluk || !g.beyanlar?.aydinlatma || !g.beyanlar?.yayin) return hata('Göndermeden önce kutuları işaretle');
    beyan = JSON.stringify({ surum: METIN_SURUMU, zaman: simdi() });
    if (durum === 'onaylandi') degisiklik = 1; else { durum = 'gonderildi'; gonderme = simdi(); }
  } else if (durum === 'onaylandi') return hata('Yayındaki profilin değişiklikleri onaya gönderilerek kaydedilir');
  // Durum koşulu, panelden aynı anda yapılan bir işlemin üzerine yazmayı engeller.
  const r = await env.DB.prepare(`INSERT INTO basvurular (id, uye_id, durum, alanlar, degisiklik, beyan, gonderme, guncelleme) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
    ON CONFLICT (uye_id) DO UPDATE SET durum = ?3, alanlar = ?4, degisiklik = ?5, beyan = COALESCE(?6, beyan), gonderme = ?7, guncelleme = ?8 WHERE durum = ?9`)
    .bind(b?.id || crypto.randomUUID(), uye.id, durum, JSON.stringify(alanlar), degisiklik, beyan, gonderme, Date.now(), b?.durum || 'taslak').run();
  if (!r.meta.changes) return hata('Başvurunun durumu bu arada değişti. Sayfayı yenile.', 409);
  if (g.gonder) {
    await kayitYaz(env, 'üye', durum === 'onaylandi' ? 'Profil değişikliği gönderildi' : 'Başvuru gönderildi', uye.id).run();
    waitUntil(yoneticiyeHaber(env, new URL(request.url).origin, durum === 'onaylandi' ? 'Onay bekleyen profil değişikliği var' : 'Yeni astrolog başvurusu var'));
  }
  return json({ durum, degisiklik: Boolean(degisiklik) });
};
