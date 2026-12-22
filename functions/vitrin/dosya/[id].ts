import { hata } from '../../_lib/ortak';
import { bagliMi, type Belge, belgeSun, semaHazirla, type UyeEnv } from '../../_lib/uyelik';

// Yalnızca yayındaki bir profilin fotoğrafı ve videosu herkese açıktır.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params, request }) => {
  if (!bagliMi(env)) return hata('Bulunamadı', 404);
  await semaHazirla(env.DB);
  const b = await env.DB.prepare(`SELECT b.* FROM profiller p JOIN belgeler b ON b.id IN (p.foto, p.video) WHERE b.id = ? AND p.goster = 1`).bind(String(params.id)).first<Belge>();
  return b ? belgeSun(env, b, request, true) : hata('Bulunamadı', 404);
};
