import { type Env, hata, oturumDogrula } from '../_lib/ortak';

const ACIK = new Set(['/api/giris', '/api/cikis']);

export const onRequest: PagesFunction<Env> = async (ctx) => {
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
  }
  return ctx.next();
};
