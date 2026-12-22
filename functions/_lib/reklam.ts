// Astrologların ana sayfadaki ücretli tanıtım videoları. Ödeme havale iledir (functions/_lib/havale.ts).
import type { ReklamDurumu } from '../../src/uye/ortak';
import { belgeSil, simdi, type UyeEnv } from './uyelik';

export type Reklam = {
  id: string; uye_id: string; ad: string; video: string; site: string; baglantilar: string; durum: ReklamDurumu; tutma: number; tutar: number; gun: number;
  odeme_zaman: number | null; deneme: number; iade: number; baslangic: number | null; bitis: number | null; mesaj: string; surum: number; olusturma: number;
};
// Ana sayfada yer tutan reklamlar. ?1 = şimdi
export const YER_TUTAN = `(durum = 'incelemede' OR (durum = 'yayinda' AND bitis > ?1) OR (durum = 'odeme_bekliyor' AND tutma > ?1))`;
export const reklamdaMi = async (env: UyeEnv, belgeId: string) =>
  Boolean(await env.DB.prepare(`SELECT 1 FROM reklamlar WHERE video = ?2 AND ${YER_TUTAN}`).bind(simdi(), belgeId).first());

// Süresi dolanları kapatır ve artık kullanılmayan videoları siler.
export async function reklamTazele(env: UyeEnv) {
  const t = simdi();
  await env.DB.batch([
    env.DB.prepare(`UPDATE reklamlar SET durum = 'suresi_doldu', surum = surum + 1 WHERE durum = 'odeme_bekliyor' AND tutma <= ?`).bind(t),
    env.DB.prepare(`UPDATE reklamlar SET durum = 'bitti', surum = surum + 1 WHERE durum = 'yayinda' AND bitis <= ?`).bind(t),
  ]);
  // Ödemesi yapılmayanın videosu kalır; astrolog yeniden yüklemeden tekrar deneyebilir.
  const eski = await env.DB.prepare(`SELECT b.id FROM belgeler b JOIN reklamlar r ON r.video = b.id WHERE r.durum IN ('bitti', 'reddedildi', 'kaldirildi') LIMIT 5`).all<{ id: string }>();
  for (const b of eski.results) await belgeSil(env, b);
}
