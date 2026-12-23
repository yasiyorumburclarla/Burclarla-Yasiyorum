import { hata, json } from '../_lib/ortak';
import { ANAHTAR, COK_DENEME, cokDeneme, govde, rastgele, sifreDogru, sifreOzeti, type UyeIslev } from '../_lib/uyelik';

// Şifre değiştirme: diğer cihazlardaki oturumlar kapanır.
export const onRequestPut: UyeIslev = async ({ request, env, data }) => {
  const g = await govde(request), uye = data.uye!;
  if (await cokDeneme(env, `sifre:${uye.id}`, 8, 900)) return COK_DENEME();
  if (!(await sifreDogru(uye, g.eski))) return hata('Şu anki şifren hatalı', 403);
  if (!ANAHTAR.test(g.yeni)) return hata('Yeni şifre okunamadı');
  const tuz = rastgele(16);
  await env.DB.batch([
    env.DB.prepare('UPDATE uyeler SET tuz = ?, sifre = ? WHERE id = ?').bind(tuz, await sifreOzeti(tuz, g.yeni), uye.id),
    env.DB.prepare('DELETE FROM oturumlar WHERE uye_id = ? AND ozet <> ?').bind(uye.id, data.oturum),
    env.DB.prepare('UPDATE aboneler SET uye_id = NULL, oturum = NULL WHERE uye_id = ? AND oturum <> ?').bind(uye.id, data.oturum),
  ]);
  return json({ tamam: true });
};
