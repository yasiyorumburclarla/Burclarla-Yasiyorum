// Danışan değerlendirmeleri. Yalnızca tamamlanan randevunun gizlenmemiş yorumu herkese görünür.
import type { Puan } from '../../src/data/hizmetler';
import type { UyeEnv } from './uyelik';

const GORUNUR = `FROM yorumlar y JOIN randevular r ON r.id = y.randevu_id WHERE y.gizli = 0 AND r.durum = 'tamamlandi'`;
export async function puanlar(env: UyeEnv): Promise<Map<string, Puan>> {
  const r = await env.DB.prepare(`SELECT y.astrolog_id AS id, AVG(y.puan) AS ort, COUNT(*) AS adet ${GORUNUR} GROUP BY y.astrolog_id`).all<Puan & { id: string }>();
  return new Map(r.results.map(({ id, ort, adet }) => [id, { ort, adet }]));
}
export type Yorum = { ad: string; puan: number; metin: string; yanit: string; zaman: number; deneme: number };
export async function astrologYorumlari(env: UyeEnv, astrologId: string) {
  const [p, l] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT AVG(y.puan) AS ort, COUNT(*) AS adet ${GORUNUR} AND y.astrolog_id = ?`).bind(astrologId),
    env.DB.prepare(`SELECT y.ad, y.puan, y.metin, y.yanit, y.zaman, r.deneme ${GORUNUR} AND y.astrolog_id = ? ORDER BY y.zaman DESC LIMIT 30`).bind(astrologId),
  ]);
  return { puan: p.results[0] as Puan, liste: l.results as Yorum[] };
}
// Herkese görünen ad: "Deniz Kaya" -> "D***"
export const kisaAd = (ad: string) => `${[...ad.trim()][0]?.toLocaleUpperCase('tr') ?? ''}***`;
