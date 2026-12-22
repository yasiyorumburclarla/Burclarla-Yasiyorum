import type { Mecra } from '../../../src/data/mecra';
import type { MecraSatiri } from '../../_lib/mecra';
import { bagliMi, semaHazirla, simdi, type UyeEnv } from '../../_lib/uyelik';

// GET /vitrin/alan?yer=burc&burc=koc -> o yerde yayındaki reklam ya da null. Tek burca verilen reklam önce gelir.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  const q = new URL(request.url).searchParams;
  let m: MecraSatiri | null = null;
  if (bagliMi(env)) {
    await semaHazirla(env.DB);
    m = await env.DB.prepare(`SELECT * FROM mecralar WHERE yer = ?1 AND burc IN ('', ?2) AND taslak = 0 AND baslangic <= ?3 AND bitis > ?3 ORDER BY burc DESC LIMIT 1`).bind(q.get('yer') || '', q.get('burc') || '', simdi()).first<MecraSatiri>();
  }
  const veri: Mecra | null = m && { id: m.id, marka: m.marka, yazi: m.yazi, adres: m.adres, gorsel: `/vitrin/alan/gorsel/${m.gorsel}` };
  return Response.json(veri, { headers: { 'cache-control': 'public, max-age=60' } });
};
