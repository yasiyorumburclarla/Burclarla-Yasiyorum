import { epostaDuzelt } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { ANAHTAR, COK_DENEME, cokDeneme, govde, ipAnahtari, jetonKullan, rastgele, sifreOzeti, type UyeIslev } from '../_lib/uyelik';

export const onRequestPost: UyeIslev = async ({ request, env }) => {
  const g = await govde(request);
  if (await cokDeneme(env, `yenile:${ipAnahtari(request)}`, 10, 3600)) return COK_DENEME();
  if (!ANAHTAR.test(g.anahtar)) return hata('Şifre okunamadı');
  const id = await jetonKullan(env, g.jeton, 'sifre');
  if (!id) return hata('Bağlantının süresi dolmuş. Yeni bir bağlantı iste.', 410);
  const tuz = rastgele(16);
  // Anahtar e-postaya bağlı türetildiği için adres de eşleşmeli.
  const r = await env.DB.prepare('UPDATE uyeler SET tuz = ?, sifre = ?, dogrulandi = 1 WHERE id = ? AND email = ?').bind(tuz, await sifreOzeti(tuz, g.anahtar), id, epostaDuzelt(g.email)).run();
  if (!r.meta.changes) return hata('Bağlantı geçersiz. Yeni bir bağlantı iste.', 410);
  await env.DB.batch(['DELETE FROM oturumlar WHERE uye_id = ?', 'UPDATE aboneler SET uye_id = NULL, oturum = NULL WHERE uye_id = ?'].map((s) => env.DB.prepare(s).bind(id)));
  return json({ tamam: true });
};
