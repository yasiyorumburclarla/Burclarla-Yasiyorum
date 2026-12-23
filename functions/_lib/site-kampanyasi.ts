import { type SiteKampanyasi, VARSAYILAN_SITE_KAMPANYASI } from '../../src/uye/site-kampanyasi';
import type { Uye, UyeEnv } from './uyelik';

export async function siteKampanyasiOku(env: UyeEnv): Promise<SiteKampanyasi> {
  const r = await env.DB.prepare(`SELECT deger FROM ayarlar WHERE anahtar = 'site_kampanyasi'`).first<{ deger: string }>();
  return { ...VARSAYILAN_SITE_KAMPANYASI, ...(r ? JSON.parse(r.deger) : {}) };
}
// Astrolog olarak kaydolan ya da astrolog başvurusu yapan üye. Danışana kampanya hiçbir uçtan dönmez.
export const astrologMu = async (env: UyeEnv, uye: Uye) =>
  uye.rol === 'astrolog' || Boolean(await env.DB.prepare('SELECT 1 FROM basvurular WHERE uye_id = ?').bind(uye.id).first());
