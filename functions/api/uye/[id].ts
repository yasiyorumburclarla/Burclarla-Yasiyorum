import { hesapSil } from '../../_lib/hesap';
import { hata, json } from '../../_lib/ortak';
import { DOLU, randevuTazele } from '../../_lib/randevu';
import { bagliMi, govde, kayitYaz, simdi, SURE, type UyeEnv } from '../../_lib/uyelik';

type Satir = { id: string; ad: string; email: string; rol: string; dogrulandi: number; olusturma: number };
const oku = async (env: UyeEnv, id: unknown) => (bagliMi(env) ? env.DB.prepare('SELECT id, ad, email, rol, dogrulandi, olusturma FROM uyeler WHERE id = ?').bind(String(id)).first<Satir>() : null);

// Doğum bilgileri yöneticiye gönderilmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const u = await oku(env, params.id);
  if (!u) return hata('Üye bulunamadı', 404);
  await randevuTazele(env);
  const [ozet, randevular, giris, donuk, kayitlar] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT COUNT(*) AS adet, COALESCE(SUM(durum = 'tamamlandi'), 0) AS tamam, COALESCE(SUM(tutar - iade), 0) AS odeme, COALESCE(SUM(iade), 0) AS iade, COALESCE(SUM(durum = 'onaylandi' AND bitis > ?2), 0) AS yaklasan,
      MAX(CASE WHEN sorun_durum = 'acik' THEN id END) AS sorun FROM randevular WHERE danisan_id = ?1 AND odeme_zaman IS NOT NULL`).bind(u.id, simdi()),
    env.DB.prepare(`SELECT id, danisan_ad, astrolog_ad, tur, sure, baslangic, durum, tutar, sorun_durum FROM randevular WHERE (danisan_id = ?1 OR astrolog_id = ?1) AND durum <> 'suresi_doldu' ORDER BY baslangic DESC LIMIT 20`).bind(u.id),
    env.DB.prepare('SELECT MAX(bitis) AS bitis FROM oturumlar WHERE uye_id = ?').bind(u.id),
    env.DB.prepare('SELECT neden, zaman FROM dondurulan WHERE uye_id = ?').bind(u.id),
    env.DB.prepare('SELECT zaman, kim, eylem FROM kayitlar WHERE hedef = ? ORDER BY id DESC LIMIT 20').bind(u.id),
  ]);
  const bitis = giris.results[0]?.bitis;
  return json({ ...u, ozet: ozet.results[0], randevular: randevular.results, giris: bitis ? bitis - SURE : null, donuk: donuk.results[0] ?? null, kayitlar: kayitlar.results });
};

// POST { eylem: 'dondur' | 'ac' | 'sil', neden?, onay? }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data }) => {
  const u = await oku(env, params.id);
  if (!u) return hata('Üye bulunamadı', 404);
  const g = await govde(request), kim = String(data.kullanici || 'yönetici'), neden = String(g.neden ?? '').trim().slice(0, 300), t = simdi();
  if (g.eylem === 'dondur') {
    if (!neden) return hata('Neden dondurduğunu yaz. Yalnızca sen görürsün.');
    if (await env.DB.prepare('SELECT 1 FROM profiller WHERE uye_id = ? AND goster = 1').bind(u.id).first()) return hata('Bu üyenin astrolog profili vitrinde. Önce astrolog sayfasından askıya al.', 409);
    if (await env.DB.prepare(`SELECT 1 FROM randevular WHERE ${DOLU} AND bitis > ?1 AND (danisan_id = ?2 OR astrolog_id = ?2)`).bind(t, u.id).first()) return hata('Bu üyenin yaklaşan randevusu var. Önce randevuyu iptal et ya da bitmesini bekle.', 409);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO dondurulan VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(u.id, neden, t),
      env.DB.prepare('DELETE FROM oturumlar WHERE uye_id = ?').bind(u.id),
      env.DB.prepare('UPDATE aboneler SET uye_id = NULL, oturum = NULL WHERE uye_id = ?').bind(u.id),
      kayitYaz(env, kim, 'Üye hesabı donduruldu', u.id),
    ]);
    return json({ tamam: true });
  }
  if (g.eylem === 'ac') {
    await env.DB.batch([env.DB.prepare('DELETE FROM dondurulan WHERE uye_id = ?').bind(u.id), kayitYaz(env, kim, 'Üye hesabı yeniden açıldı', u.id)]);
    return json({ tamam: true });
  }
  if (g.eylem === 'sil') {
    if (String(g.onay ?? '').trim().toLowerCase() !== u.email.toLowerCase()) return hata('Silmek için üyenin e-posta adresini aynen yaz');
    const engel = await hesapSil(env, u.id, kim);
    return engel ? hata(engel, 409) : json({ tamam: true });
  }
  return hata('Bilinmeyen işlem');
};
