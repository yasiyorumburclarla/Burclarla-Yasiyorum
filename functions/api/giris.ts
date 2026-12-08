import { type Env, ayarlar, cerezYaz, esitMi, hata, json, oturumOlustur } from '../_lib/ortak';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD || !ayarlar(env).gizli) return hata('Panel henüz yapılandırılmamış (Cloudflare ortam değişkenleri eksik).', 500);
  const { email = '', sifre = '' } = (await request.json().catch(() => ({}))) as { email?: string; sifre?: string };
  // Kaba kuvvet denemelerini yavaşlat
  await new Promise((r) => setTimeout(r, 400));
  const emailDogru = esitMi(email.trim().toLowerCase(), ayarlar(env).email);
  const sifreDogru = esitMi(sifre, env.ADMIN_PASSWORD);
  if (!emailDogru || !sifreDogru) return hata('E-posta veya şifre hatalı', 401);
  const deger = await oturumOlustur(env, email.trim().toLowerCase());
  return json({ tamam: true }, 200, { 'set-cookie': cerezYaz(deger) });
};
