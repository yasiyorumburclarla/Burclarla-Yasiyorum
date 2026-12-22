import { json } from '../_lib/ortak';
import { sade, sadeSql } from '../_lib/rapor';
import { bagliMi, type UyeEnv } from '../_lib/uyelik';

const RANDEVU = `(SELECT COUNT(*) FROM randevular r WHERE r.danisan_id = u.id AND r.odeme_zaman IS NOT NULL)`;
const DONUK = `u.id IN (SELECT uye_id FROM dondurulan)`;
const SUZGEC: Record<string, string> = { tumu: '1', alan: `${RANDEVU} > 0`, almayan: `${RANDEVU} = 0`, donuk: DONUK };

// GET /api/uyeler?suz=tumu|alan|almayan|donuk&q=&atla=0&adet=50 Danışanlar. Doğum bilgileri bu listeye hiç girmez.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ request, env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [], sayilar: {} });
  const p = new URL(request.url).searchParams, suz = SUZGEC[p.get('suz') || ''] || '1', q = sade(p.get('q')), atla = Math.max(0, Math.trunc(Number(p.get('atla'))) || 0), adet = Math.min(1000, Math.max(1, Math.trunc(Number(p.get('adet'))) || 50));
  const kosul = `u.rol = 'danisan' AND (?1 = '' OR INSTR(${sadeSql('u.ad')}, ?1) OR INSTR(LOWER(u.email), ?1))`;
  const [l, s] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT u.id, u.ad, u.email, u.dogrulandi, u.olusturma, ${RANDEVU} AS randevu, (SELECT COALESCE(SUM(tutar - iade), 0) FROM randevular r WHERE r.danisan_id = u.id AND r.odeme_zaman IS NOT NULL) AS odeme,
      ${DONUK} AS donuk, EXISTS (SELECT 1 FROM randevular r WHERE r.danisan_id = u.id AND r.sorun_durum = 'acik') AS sorun FROM uyeler u WHERE ${kosul} AND ${suz} ORDER BY u.olusturma DESC, u.id LIMIT ?2 OFFSET ?3`).bind(q, adet, atla),
    env.DB.prepare(`SELECT ${Object.entries(SUZGEC).map(([a, k]) => `COALESCE(SUM(${k}), 0) AS ${a}`).join(', ')} FROM uyeler u WHERE ${kosul}`).bind(q),
  ]);
  return json({ bagli: true, liste: l.results, sayilar: s.results[0] });
};
