import { hata } from '../_lib/ortak';
import { bagliMi, oturumOku, semaHazirla, type UyeIslev } from '../_lib/uyelik';

// Giriş yapmadan kullanılabilen adresler; geri kalan her şey oturum ister.
const ACIK = new Set(['/uye/durum', '/uye/kayit', '/uye/giris', '/uye/cikis', '/uye/sifre-unuttum', '/uye/sifre-yenile', '/uye/dogrula']);

export const onRequest: UyeIslev = async (ctx) => {
  const { request, env, data } = ctx;
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) return hata('Geçersiz istek kaynağı', 403);
  data.uye = null; data.oturum = null;
  const yol = url.pathname.replace(/\/$/, '');
  if (!bagliMi(env)) return yol === '/uye/durum' ? ctx.next() : hata('Üyelik henüz açılmadı', 503);
  await semaHazirla(env.DB);
  Object.assign(data, await oturumOku(env, request));
  if (!data.uye && !ACIK.has(yol)) return hata('Giriş yapman gerekiyor', 401);
  return ctx.next();
};
