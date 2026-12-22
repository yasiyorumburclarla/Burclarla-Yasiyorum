import { hata, json } from '../../_lib/ortak';
import { type Reklam, reklamTazele } from '../../_lib/reklam';
import { govde, kayitYaz, simdi, type UyeIslev, yoneticiyeHaber } from '../../_lib/uyelik';

// POST { eylem: 'ode' | 'vazgec' }
export const onRequestPost: UyeIslev = async ({ request, env, data, params, waitUntil }) => {
  const g = await govde(request);
  await reklamTazele(env);
  const r = await env.DB.prepare('SELECT * FROM reklamlar WHERE id = ? AND uye_id = ?').bind(String(params.id), data.uye!.id).first<Reklam>();
  if (!r) return hata('Reklam bulunamadı', 404);
  if (r.durum !== 'odeme_bekliyor') return hata(r.durum === 'suresi_doldu' ? 'Ayrılan süre doldu. Yeniden dene.' : 'Bu reklam için ödeme beklenmiyor', 409);
  if (g.eylem !== 'ode' && g.eylem !== 'vazgec') return hata('Bilinmeyen işlem');
  // Gerçek ödeme bağlanınca ödeme sonucu burada sağlayıcının sunucusundan doğrulanmalı ve deneme = 0 yazılmalı.
  const s = g.eylem === 'ode'
    ? await env.DB.prepare(`UPDATE reklamlar SET durum = 'incelemede', odeme_zaman = ?, deneme = 1, surum = surum + 1 WHERE id = ? AND surum = ?`).bind(simdi(), r.id, r.surum).run()
    : await env.DB.prepare(`UPDATE reklamlar SET durum = 'suresi_doldu', surum = surum + 1 WHERE id = ? AND surum = ?`).bind(r.id, r.surum).run();
  if (!s.meta.changes) return hata('Reklam bu arada değişti. Sayfayı yenile.', 409);
  if (g.eylem === 'ode') {
    await kayitYaz(env, 'astrolog', 'Reklam için deneme ödemesi yapıldı', r.id).run();
    waitUntil(yoneticiyeHaber(env, new URL(request.url).origin, 'Onay bekleyen video reklamı var', 'reklamlar'));
  }
  return json({ tamam: true });
};
