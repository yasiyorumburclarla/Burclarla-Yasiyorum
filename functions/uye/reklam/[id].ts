import { havaleVazgec } from '../../_lib/havale';
import { hata, json } from '../../_lib/ortak';
import { type Reklam, reklamTazele } from '../../_lib/reklam';
import { govde, type UyeIslev } from '../../_lib/uyelik';

// POST { eylem: 'vazgec' } Ödeme bildirimi ortak uçtadır: /uye/havale/[id]
export const onRequestPost: UyeIslev = async ({ request, env, data, params }) => {
  const g = await govde(request);
  await reklamTazele(env);
  const r = await env.DB.prepare('SELECT * FROM reklamlar WHERE id = ? AND uye_id = ?').bind(String(params.id), data.uye!.id).first<Reklam>();
  if (!r) return hata('Reklam bulunamadı', 404);
  if (g.eylem !== 'vazgec') return hata('Bilinmeyen işlem');
  if (r.durum !== 'odeme_bekliyor' || !(await havaleVazgec(env, r.id).run()).meta.changes) return hata('Bu reklamdan artık buradan vazgeçilemez', 409);
  await env.DB.prepare(`UPDATE reklamlar SET durum = 'suresi_doldu', surum = surum + 1 WHERE id = ? AND durum = 'odeme_bekliyor'`).bind(r.id).run();
  return json({ tamam: true });
};
