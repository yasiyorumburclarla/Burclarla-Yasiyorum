import { hata, json } from '../_lib/ortak';
import { COK_DENEME, cokDeneme, dogrulamaGonder, govde, jetonKullan, type UyeIslev } from '../_lib/uyelik';

// { jeton } ile doğrular; jetonsuz istek giriş yapmış üyeye yeni bağlantı gönderir.
export const onRequestPost: UyeIslev = async ({ request, env, data }) => {
  const { jeton } = await govde(request);
  if (jeton) {
    const id = await jetonKullan(env, jeton, 'dogrula');
    if (!id) return hata('Bağlantının süresi dolmuş. Hesabından yenisini iste.', 410);
    await env.DB.prepare('UPDATE uyeler SET dogrulandi = 1 WHERE id = ?').bind(id).run();
    return json({ tamam: true });
  }
  if (!data.uye) return hata('Giriş yapman gerekiyor', 401);
  if (await cokDeneme(env, `dogrula:${data.uye.id}`, 3, 3600)) return COK_DENEME();
  return (await dogrulamaGonder(env, data.uye, new URL(request.url).origin)) ? json({ tamam: true }) : hata('E-posta gönderilemedi. Daha sonra tekrar dene.', 502);
};
