import { hata, json } from '../_lib/ortak';
import { bagliMi, govde, kayitYaz, type UyeEnv } from '../_lib/uyelik';

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  const r = await env.DB.prepare(`SELECT y.randevu_id AS id, r.danisan_ad, r.astrolog_ad, r.durum, y.puan, y.metin, y.yanit, y.gizli, y.gizli_neden, y.zaman
    FROM yorumlar y JOIN randevular r ON r.id = y.randevu_id ORDER BY y.zaman DESC LIMIT 200`).all();
  return json({ bagli: true, liste: r.results });
};
// POST { id, gizli, neden } Yönetici yorumu değiştiremez, yalnızca nedenini yazarak gizler ya da yeniden gösterir.
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const g = await govde(request), neden = String(g.neden ?? '').trim().slice(0, 300), id = String(g.id);
  if (g.gizli && !neden) return hata('Neden gizlediğini yaz. Danışan ve astrolog görür.');
  const s = await env.DB.prepare('UPDATE yorumlar SET gizli = ?, gizli_neden = ? WHERE randevu_id = ?').bind(g.gizli ? 1 : 0, g.gizli ? neden : '', id).run();
  if (!s.meta.changes) return hata('Değerlendirme bulunamadı', 404);
  await kayitYaz(env, String(data.kullanici || 'yönetici'), g.gizli ? `Değerlendirme gizlendi: ${neden}` : 'Değerlendirme yeniden gösterildi', id).run();
  return json({ tamam: true });
};
