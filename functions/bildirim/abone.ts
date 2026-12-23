// Telefonun bildirim izni ve tercihleri. Üye olmayanlar da haftalık yorum ve duyuru bildirimlerini açabilir.
// Kaydı, yalnızca o telefonun bildiği uzun bildirim adresi tanıtır.
import { BURCLAR } from '../../src/data/burclar';
import { TUR_ADLARI } from '../../src/uygulama/bildirim-turleri';
import { type Abone, ADRES_KALIBI, b64Oku, gonder, vapidAl } from '../_lib/itme';
import { hata, json } from '../_lib/ortak';
import { bagliMi, COK_DENEME, cokDeneme, govde, ipAnahtari, oturumOku, rastgele, semaHazirla, simdi, type UyeEnv } from '../_lib/uyelik';

const boyu = (s: unknown, n: number) => { try { return typeof s === 'string' && s.length < 200 && b64Oku(s).length === n; } catch { return false; } };

export const onRequest: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!bagliMi(env)) return hata('Bildirimler henüz açılmadı', 503);
  if (request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin) return hata('Geçersiz istek kaynağı', 403);
  await semaHazirla(env.DB);
  const { uye, oturum } = await oturumOku(env, request);
  if (request.method === 'GET') return json({ anahtar: (await vapidAl(env)).acik, uye: Boolean(uye) });
  if (request.method !== 'POST') return hata('Bilinmeyen işlem', 405);
  if (await cokDeneme(env, `abone:${ipAnahtari(request)}`, 60, 600)) return COK_DENEME();

  // POST { adres, p256dh, auth, eylem: 'oku' | 'yaz' | 'sil' | 'dene', tercih? }
  const g = await govde(request), DB = env.DB, adres = String(g.adres ?? '');
  if (!ADRES_KALIBI.test(adres)) return hata('Bu tarayıcının bildirim adresi desteklenmiyor');
  if (g.eylem === 'sil') { await DB.prepare('DELETE FROM aboneler WHERE adres = ?').bind(adres).run(); return json({ tamam: true }); }
  if (g.eylem === 'yaz') {
    if (!boyu(g.p256dh, 65) || !boyu(g.auth, 16)) return hata('Bildirim anahtarı okunamadı');
    const t = g.tercih || {}, burc = BURCLAR.some((b) => b.slug === t.burc) ? t.burc : '';
    // Giriş yapılmamışsa var olan üye bağı korunur; çıkışta bağ sunucuda kesilir (cikis.ts).
    await DB.prepare(`INSERT INTO aboneler (adres, p256dh, auth, uye_id, oturum, randevu, mesaj, haftalik, tanitim, burc, olusturma) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
      ON CONFLICT (adres) DO UPDATE SET p256dh = ?2, auth = ?3, uye_id = COALESCE(?4, uye_id), oturum = COALESCE(?5, oturum), randevu = ?6, mesaj = ?7, haftalik = ?8, tanitim = ?9, burc = ?10`)
      .bind(adres, g.p256dh, g.auth, uye?.id ?? null, oturum, ...TUR_ADLARI.map((a) => (t[a] === true ? 1 : 0)), burc, simdi()).run();
  }
  // Aynı telefonda başka biri giriş yaptıysa bağ ona geçer.
  if (g.eylem === 'oku' && uye) await DB.prepare('UPDATE aboneler SET uye_id = ?, oturum = ? WHERE adres = ? AND oturum IS NOT ?').bind(uye.id, oturum, adres, oturum).run();
  const a = await DB.prepare('SELECT * FROM aboneler WHERE adres = ?').bind(adres).first<Abone & Record<string, unknown>>();
  if (g.eylem === 'dene') {
    if (!a) return hata('Önce bildirimleri aç', 409);
    if (await cokDeneme(env, `dene:${a.no}`, 5, 600)) return COK_DENEME();
    return (await gonder(env, [a], { baslik: 'Bildirimler çalışıyor', metin: 'Seçtiğin haberler bundan sonra buraya gelecek.', adres: '/bildirimler/', etiket: `dene-${rastgele(4)}` }, 600)) ? json({ tamam: true }) : hata('Bildirim gönderilemedi. Kapatıp yeniden açmayı dene.', 409);
  }
  return json({ tercih: a ? { ...Object.fromEntries(TUR_ADLARI.map((x) => [x, a[x] === 1])), burc: a.burc } : null });
};
