import { ayarlar, hata, json } from '../_lib/ortak';
import { epostaDene, type UyeEnv } from '../_lib/uyelik';

// Yalnızca yöneticinin kendi adresine deneme e-postası gönderir.
export const onRequestPost: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!env.RESEND_API_KEY) return hata('RESEND_API_KEY kaydı eksik. Ekledikten sonra sitenin yeniden yayınlanması gerekir.', 409);
  const kime = ayarlar(env).email;
  const sorun = await epostaDene(env, kime, 'Deneme e-postası', 'Bu iletiyi aldıysan sitenin e-posta gönderimi çalışıyor.', { ad: 'Paneli aç', adres: `${new URL(request.url).origin}/admin/` });
  return sorun ? hata(sorun, 424) : json({ kime });
};
