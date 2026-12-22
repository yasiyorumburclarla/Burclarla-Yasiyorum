import { epostaDuzelt } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { ANAHTAR, COK_DENEME, cokDeneme, govde, ipAnahtari, oturumAc, sifreDogru, type Uye, type UyeIslev } from '../_lib/uyelik';

export const onRequestPost: UyeIslev = async ({ request, env }) => {
  const g = await govde(request);
  const email = epostaDuzelt(g.email);
  if (!email || !ANAHTAR.test(g.anahtar)) return hata('E-posta veya şifre hatalı', 401);
  const [a, b] = await Promise.all([cokDeneme(env, `giris:${email}:${ipAnahtari(request)}`, 8, 900), cokDeneme(env, `giris:${ipAnahtari(request)}`, 40, 900)]);
  if (a || b) return COK_DENEME();
  const uye = await env.DB.prepare('SELECT * FROM uyeler WHERE email = ?').bind(email).first<Uye>();
  if (!(await sifreDogru(uye, g.anahtar))) return hata('E-posta veya şifre hatalı', 401);
  if (await env.DB.prepare('SELECT 1 FROM dondurulan WHERE uye_id = ?').bind(uye!.id).first()) return hata('Hesabın donduruldu. Ayrıntı için İletişim sayfasındaki adrese yaz.', 403);
  return json({ tamam: true }, 200, { 'set-cookie': await oturumAc(env, uye!.id) });
};
