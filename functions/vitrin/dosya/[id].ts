import { hata } from '../../_lib/ortak';
import { bagliMi, type Belge, belgeSun, semaHazirla, simdi, type UyeEnv } from '../../_lib/uyelik';

// Yalnızca yayındaki bir profilin fotoğrafı ve videosu ile yayındaki reklam videosu herkese açıktır.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params, request }) => {
  if (!bagliMi(env)) return hata('Bulunamadı', 404);
  await semaHazirla(env.DB);
  const b = await env.DB.prepare(`SELECT b.* FROM profiller p JOIN belgeler b ON b.uye_id = p.uye_id WHERE b.id = ?1 AND p.goster = 1
    AND (b.id IN (p.foto, p.video) OR EXISTS (SELECT 1 FROM reklamlar r WHERE r.video = b.id AND r.durum = 'yayinda' AND r.bitis > ?2))`).bind(String(params.id), simdi()).first<Belge>();
  return b ? belgeSun(env, b, request, true) : hata('Bulunamadı', 404);
};
