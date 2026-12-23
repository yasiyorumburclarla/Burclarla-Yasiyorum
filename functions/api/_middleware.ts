import { hata, oturumDogrula } from '../_lib/ortak';
import { semaHazirla, type UyeEnv } from '../_lib/uyelik';

const ACIK = new Set(['/api/giris', '/api/cikis']);
const VERITABANLI = /^\/api\/(basvuru|belge|ayarlar|randevu|odemeler|reklam|alan|yorumlar|havale|ozet|sorunlar|uye|astrolog|gelir|gecmis|duyurular|site-talepleri|ara$)/;

export const onRequest: PagesFunction<UyeEnv> = async (ctx) => {
  const url = new URL(ctx.request.url);
  // Basit CSRF koruması: değiştiren isteklerde Origin aynı site olmalı
  if (ctx.request.method !== 'GET') {
    const origin = ctx.request.headers.get('origin');
    if (origin && origin !== url.origin) return hata('Geçersiz istek kaynağı', 403);
  }
  if (!ACIK.has(url.pathname)) {
    const oturum = await oturumDogrula(ctx.env, ctx.request);
    if (!oturum) return hata('Giriş gerekli', 401);
    ctx.data.kullanici = oturum.e;
    if (ctx.env.DB && VERITABANLI.test(url.pathname)) await semaHazirla(ctx.env.DB);
  }
  return ctx.next();
};
