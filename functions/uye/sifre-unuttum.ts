import { epostaDuzelt } from '../../src/uye/ortak';
import { hata, json } from '../_lib/ortak';
import { COK_DENEME, cokDeneme, epostaGonder, govde, ipAnahtari, jetonUret, type UyeIslev } from '../_lib/uyelik';

export const onRequestPost: UyeIslev = async ({ request, env, waitUntil }) => {
  if (!env.RESEND_API_KEY) return hata('Şifre yenileme e-postası henüz açılmadı.', 503);
  const email = epostaDuzelt((await govde(request)).email);
  const [a, b] = await Promise.all([cokDeneme(env, `unuttum:${email}`, 3, 3600), cokDeneme(env, `unuttum:${ipAnahtari(request)}`, 10, 3600)]);
  if (a || b) return COK_DENEME();
  // Yanıt, hesabın var olup olmadığını belli etmez.
  waitUntil((async () => {
    const uye = await env.DB.prepare('SELECT id FROM uyeler WHERE email = ?').bind(email).first<{ id: string }>();
    if (!uye) return;
    const j = await jetonUret(env, uye.id, 'sifre', 3600);
    await epostaGonder(env, email, 'Şifreni yenile', 'Yeni şifre belirlemek için aşağıdaki düğmeye bas. Bağlantı bir saat geçerlidir.\nBunu sen istemediysen bir şey yapmana gerek yok.', { ad: 'Yeni şifre belirle', adres: `${new URL(request.url).origin}/sifre-yenile/#${encodeURIComponent(email)}/${j}` });
  })());
  return json({ tamam: true });
};
