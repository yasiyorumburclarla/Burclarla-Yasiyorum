import { dogumOku, EPOSTA_KALIBI, epostaDuzelt, METIN_SURUMU } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { ANAHTAR, ayarlariOku, COK_DENEME, cokDeneme, dogrulamaGonder, govde, ipAnahtari, oturumAc, rastgele, sifreOzeti, simdi, type UyeIslev } from '../_lib/uyelik';

export const onRequestPost: UyeIslev = async ({ request, env, waitUntil }) => {
  if (!(await ayarlariOku(env)).uyelikAcik) return hata('Üyelik henüz açılmadı', 403);
  const g = await govde(request);
  const email = epostaDuzelt(g.email), ad = String(g.ad ?? '').trim().slice(0, 60);
  if (!ad) return hata('Adını yaz');
  if (!EPOSTA_KALIBI.test(email) || email.length > 200) return hata('Geçerli bir e-posta yaz');
  if (!ANAHTAR.test(g.anahtar)) return hata('Şifre okunamadı, sayfayı yenileyip tekrar dene');
  if (g.kosullar !== true || g.aydinlatma !== true || g.yetiskin !== true) return hata('Devam etmek için kutuları işaretle');
  // Danışan doğum bilgilerini vermek zorundadır; astrologdan istenmez.
  const rol = g.rol === 'astrolog' ? 'astrolog' : 'danisan', dogum = rol === 'danisan' ? dogumOku(g) : null;
  if (typeof dogum === 'string') return hata(dogum);
  if (await cokDeneme(env, `kayit:${ipAnahtari(request)}`, 10, 3600)) return COK_DENEME();
  const id = crypto.randomUUID(), tuz = rastgele(16);
  const r = await env.DB.prepare('INSERT INTO uyeler (id, email, ad, tuz, sifre, rol, dogum_tarihi, dogum_saati, dogum_yeri, metin_surumu, olusturma) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING')
    .bind(id, email, ad, tuz, await sifreOzeti(tuz, g.anahtar), rol, dogum?.tarih ?? null, dogum?.saat ?? null, dogum?.yer ?? null, METIN_SURUMU, simdi()).run();
  if (!r.meta.changes) return hata('Bu e-posta ile bir hesap var. Giriş yapmayı dene.', 409);
  waitUntil(dogrulamaGonder(env, { id, email }, new URL(request.url).origin));
  return json({ tamam: true }, 201, { 'set-cookie': await oturumAc(env, id) });
};
