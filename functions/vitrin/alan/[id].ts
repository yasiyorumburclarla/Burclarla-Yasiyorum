import { bagliMi, cokDeneme, ipAnahtari, semaHazirla, simdi, type UyeEnv } from '../../_lib/uyelik';

const ALAN = { gosterim: 'gosterim', tiklama: 'tiklama' } as const;
// POST /vitrin/alan/<id>, gövde: "gosterim" ya da "tiklama". Yalnızca yayındaki reklam sayılır; ziyaretçi kaydı tutulmaz.
export const onRequestPost: PagesFunction<UyeEnv> = async ({ request, env, params }) => {
  const bitti = new Response(null, { status: 204 }), url = new URL(request.url), tur = (await request.text()).slice(0, 20);
  if (request.headers.get('origin') !== url.origin || !Object.hasOwn(ALAN, tur) || !bagliMi(env)) return bitti;
  await semaHazirla(env.DB);
  const alan = ALAN[tur as keyof typeof ALAN], id = String(params.id);
  // Aynı kişinin üst üste saydırmasını sınırlar.
  if (await cokDeneme(env, `alan:${tur}:${id}:${ipAnahtari(request)}`, tur === 'tiklama' ? 3 : 20, 3600)) return bitti;
  await env.DB.prepare(`UPDATE mecralar SET ${alan} = ${alan} + 1 WHERE id = ?1 AND taslak = 0 AND baslangic <= ?2 AND bitis > ?2`).bind(id, simdi()).run();
  return bitti;
};
